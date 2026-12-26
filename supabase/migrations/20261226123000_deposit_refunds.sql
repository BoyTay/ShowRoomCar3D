-- Cancelling a paid order, giving deposits back, and finishing a sale (FR-43,
-- FR-46). For the server only, like the steps in 20261224152000_deposits.sql,
-- and with the same lock order: car, order, payment. Every step writes its own
-- line in audit_logs, in the same transaction.

alter table public.orders
  add column cancelled_at timestamptz,
  add column cancelled_by text check (cancelled_by in ('customer', 'showroom')),
  -- What staff wrote when the showroom cancelled. The customer reads it.
  add column cancel_reason text check (char_length(cancel_reason) <= 500);

alter table public.payments
  -- When the gateway was last asked for a refund; cleared once it answered.
  add column refund_started_at timestamptz,
  -- The gateway's code for the last refusal, or 'no_answer'.
  add column refund_error text,
  add column refunded_at timestamptz,
  add column refund_raw jsonb;

-- Settings staff can change: a slip of the pen must not close or give away
-- deposits.
alter table public.app_settings
  add constraint app_settings_deposit_rate check (
    key <> 'deposit_rate'
    or case when jsonb_typeof(value) = 'number'
            then (value #>> '{}')::numeric between 0.01 and 0.5 else false end),
  add constraint app_settings_hold_minutes check (
    key <> 'hold_minutes'
    or case when jsonb_typeof(value) = 'number'
            then (value #>> '{}')::numeric between 5 and 60
                 and (value #>> '{}')::numeric % 1 = 0 else false end);

-- An order that already let its car go must not free it a second time: by then
-- it can be held by someone else's order (cancelled -> refunded).
create or replace function private.sync_car_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  case new.status
    when 'pending_payment' then
      update public.cars set status = 'holding' where id = new.car_id;
    when 'deposit_paid' then
      update public.cars set status = 'reserved' where id = new.car_id;
    when 'completed' then
      update public.cars set status = 'sold' where id = new.car_id;
    else
      if tg_op = 'UPDATE' and old.status in ('pending_payment', 'deposit_paid') then
        update public.cars set status = 'available'
        where id = new.car_id and status in ('holding', 'reserved');
      end if;
  end case;
  return new;
end $$;

-- Cancel ------------------------------------------------------------------------------
-- By the customer (their own paid order) or by the showroom (a waiting or a
-- paid one). A deposit goes back when the showroom cancels, or within 24 hours
-- of paying. `p_expect_refund` is what the customer was told: when time ran out
-- in between, nothing happens and they are asked again.
-- `result`: not_found, closed, too_late, cancelled.
create function public.cancel_order(
  p_order uuid, p_actor uuid, p_by text, p_reason text default null,
  p_expect_refund boolean default false)
returns table (result text, car_id uuid, refund boolean)
language plpgsql set search_path = '' as $$
declare
  v_order public.orders;
  v_paid boolean;
  v_refund boolean;
begin
  if p_by not in ('customer', 'showroom') then
    raise exception 'cancel_order: unknown side %', p_by;
  end if;
  select * into v_order from public.orders o
  where o.id = p_order and (p_by = 'showroom' or o.user_id = p_actor);
  if not found then
    return query select 'not_found'::text, null::uuid, false;
    return;
  end if;
  perform 1 from public.cars c where c.id = v_order.car_id for update;
  select * into v_order from public.orders o where o.id = p_order for update;

  v_paid := v_order.status = 'deposit_paid';
  if not v_paid and not (p_by = 'showroom' and v_order.status = 'pending_payment') then
    return query select 'closed'::text, v_order.car_id, false;
    return;
  end if;
  v_refund := v_paid
    and (p_by = 'showroom' or now() < v_order.paid_at + interval '24 hours');
  if p_by = 'customer' and p_expect_refund and not v_refund then
    return query select 'too_late'::text, v_order.car_id, false;
    return;
  end if;

  update public.orders set status = 'cancelled', cancelled_at = now(),
    cancelled_by = p_by, cancel_reason = nullif(btrim(p_reason), '')
  where id = p_order;
  if v_refund then
    update public.payments set refund_due = true
    where order_id = p_order and status = 'succeeded';
  end if;
  if p_by = 'showroom' then
    insert into public.notifications (user_id, type, payload)
    values (v_order.user_id, 'order_cancelled', jsonb_build_object('order_id', p_order));
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (p_actor, 'order.cancelled', 'orders', p_order::text,
    jsonb_build_object('by', p_by, 'was', v_order.status, 'refund', v_refund));
  return query select 'cancelled'::text, v_order.car_id, v_refund;
end $$;

-- Refund -------------------------------------------------------------------------------
-- Two steps around the call to the gateway. The first hands out the payment to
-- one caller at a time; after two minutes without an answer the next may try,
-- and the gateway itself refuses to pay the same money back twice.
-- No row: nothing to give back, or someone is on it.
create function public.begin_refund(p_payment uuid)
returns setof public.payments
language sql set search_path = '' as $$
  update public.payments
  set refund_started_at = now(), refund_error = null
  where id = p_payment and status = 'succeeded' and refund_due
    and (refund_started_at is null or refund_started_at < now() - interval '2 minutes')
  returning *;
$$;

-- `p_error` null: the gateway took the refund.
create function public.finish_refund(
  p_payment uuid, p_actor uuid, p_error text, p_payload jsonb)
returns boolean
language plpgsql set search_path = '' as $$
declare
  v_order public.orders;
  v_payment public.payments;
begin
  select o.* into v_order from public.payments p
    join public.orders o on o.id = p.order_id
    where p.id = p_payment for update of o;
  if not found then return false; end if;
  select * into v_payment from public.payments where id = p_payment for update;
  if v_payment.status <> 'succeeded' or not v_payment.refund_due then
    return false;
  end if;

  if p_error is not null then
    update public.payments
    set refund_started_at = null, refund_error = p_error, refund_raw = p_payload
    where id = p_payment;
  else
    update public.payments
    set status = 'refunded', refund_due = false, refunded_at = now(),
      refund_started_at = null, refund_error = null, refund_raw = p_payload
    where id = p_payment;
    -- An order that is still on (paid twice), or whose deposit is kept, stays
    -- as it is.
    update public.orders o set status = 'refunded'
    where o.id = v_order.id and o.status in ('cancelled', 'expired')
      and not exists (select 1 from public.payments p
                      where p.order_id = o.id and p.status = 'succeeded');
    insert into public.notifications (user_id, type, payload)
    values (v_order.user_id, 'deposit_refunded', jsonb_build_object('order_id', v_order.id));
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (p_actor,
    case when p_error is null then 'payment.refunded' else 'payment.refund_failed' end,
    'payments', p_payment::text,
    jsonb_build_object('order_id', v_order.id, 'amount', v_payment.amount)
      || case when p_error is null then '{}'::jsonb
              else jsonb_build_object('error', p_error) end);
  return true;
end $$;

-- Sold ----------------------------------------------------------------------------------
create function public.complete_order(p_order uuid, p_actor uuid)
returns table (result text, car_id uuid)
language plpgsql set search_path = '' as $$
declare
  v_car uuid;
begin
  select o.car_id into v_car from public.orders o where o.id = p_order;
  if not found then
    return query select 'not_found'::text, null::uuid;
    return;
  end if;
  perform 1 from public.cars c where c.id = v_car for update;
  update public.orders set status = 'completed'
  where id = p_order and status = 'deposit_paid';
  if not found then
    return query select 'closed'::text, v_car;
    return;
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id)
  values (p_actor, 'order.completed', 'orders', p_order::text);
  return query select 'completed'::text, v_car;
end $$;

-- Privileges -------------------------------------------------------------------------------
revoke execute on function
  public.cancel_order(uuid, uuid, text, text, boolean),
  public.begin_refund(uuid),
  public.finish_refund(uuid, uuid, text, jsonb),
  public.complete_order(uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.cancel_order(uuid, uuid, text, text, boolean),
  public.begin_refund(uuid),
  public.finish_refund(uuid, uuid, text, jsonb),
  public.complete_order(uuid, uuid)
to service_role;
