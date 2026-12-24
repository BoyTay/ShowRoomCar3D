-- Deposits (FR-40 to FR-45): order and payment steps, each in one transaction.
-- All of them are for the server only (service_role). They lock the car before
-- the order and the order before the payment, so they never wait on each other
-- in a circle.

create extension if not exists pg_cron with schema pg_catalog;

alter table public.orders
  add column paid_at timestamptz,
  add column policy_accepted_at timestamptz;

-- Money that came in but cannot be kept: the order was cancelled, or the car
-- went to someone else before the bank answered. Staff refund it.
alter table public.payments
  add column refund_due boolean not null default false;
create index payments_refund_due_idx on public.payments (created_at) where refund_due;

-- A customer holds at most one car while paying.
create unique index orders_one_pending_per_user on public.orders (user_id)
  where status = 'pending_payment';

-- Expiry -------------------------------------------------------------------------
create function private.expire_orders() returns integer
language plpgsql set search_path = '' as $$
declare
  v_order record;
  v_count integer := 0;
begin
  for v_order in
    select id, car_id from public.orders
    where status = 'pending_payment' and expires_at <= now()
    order by car_id
  loop
    perform 1 from public.cars where id = v_order.car_id for update;
    update public.orders set status = 'expired'
    where id = v_order.id and status = 'pending_payment' and expires_at <= now();
    if found then v_count := v_count + 1; end if;
  end loop;
  return v_count;
end $$;
revoke execute on function private.expire_orders() from public;

select cron.schedule('expire-orders', '* * * * *', 'select private.expire_orders()');

-- Create ---------------------------------------------------------------------------
-- Holds the car and works out the deposit from the stored price and settings.
-- Asked twice for the same car, it gives back the order already waiting.
-- `result`: created, existing, unavailable, other_pending.
create function public.create_deposit_order(p_user uuid, p_car uuid)
returns table (result text, order_id uuid)
language plpgsql set search_path = '' as $$
declare
  v_car public.cars;
  v_order public.orders;
  v_rate numeric;
  v_minutes integer;
begin
  select * into v_car from public.cars where id = p_car for update;
  if not found or not v_car.is_published then
    return query select 'unavailable'::text, null::uuid;
    return;
  end if;

  -- The job runs once a minute: do not make anyone wait for it.
  update public.orders set status = 'expired'
  where car_id = p_car and status = 'pending_payment' and expires_at <= now();

  select * into v_order from public.orders
  where user_id = p_user and status = 'pending_payment' and expires_at > now();
  if found then
    return query select
      case when v_order.car_id = p_car then 'existing' else 'other_pending' end,
      v_order.id;
    return;
  end if;

  -- Read again: the expiry above may have released it.
  select * into v_car from public.cars where id = p_car;
  if v_car.status <> 'available' then
    return query select 'unavailable'::text, null::uuid;
    return;
  end if;

  select coalesce((select (value #>> '{}')::numeric from public.app_settings
                   where key = 'deposit_rate'), 0.05),
         coalesce((select (value #>> '{}')::integer from public.app_settings
                   where key = 'hold_minutes'), 15)
    into v_rate, v_minutes;

  -- This customer's own overdue order on another car would still count as
  -- pending; it holds nothing any more.
  update public.orders set status = 'expired'
  where user_id = p_user and status = 'pending_payment' and expires_at <= now();

  insert into public.orders
    (user_id, car_id, total_price, deposit_amount, expires_at, policy_accepted_at)
  values
    (p_user, p_car, v_car.price, greatest(1, round(v_car.price * v_rate)),
     now() + make_interval(mins => v_minutes), now())
  returning * into v_order;
  return query select 'created'::text, v_order.id;
exception
  when unique_violation then
    -- Two clicks at once: the other one won.
    select * into v_order from public.orders
    where user_id = p_user and status = 'pending_payment';
    return query select
      case when v_order.id is null then 'unavailable'
           when v_order.car_id = p_car then 'existing'
           else 'other_pending' end,
      v_order.id;
end $$;

-- Pay --------------------------------------------------------------------------------
-- One row per visit to the gateway, which wants a new reference every time.
-- No row: the order is not this customer's, or no longer waiting.
create function public.start_payment(p_user uuid, p_order uuid, p_provider text)
returns setof public.payments
language plpgsql set search_path = '' as $$
declare
  v_order public.orders;
begin
  select * into v_order from public.orders
  where id = p_order and user_id = p_user for update;
  if not found or v_order.status <> 'pending_payment' or v_order.expires_at <= now() then
    return;
  end if;
  return query
    insert into public.payments (order_id, provider, transaction_ref, amount)
    values (p_order, p_provider, replace(gen_random_uuid()::text, '-', ''),
            v_order.deposit_amount)
    returning *;
end $$;

-- Settle ------------------------------------------------------------------------------
-- Records what the gateway said about one payment. The caller has checked the
-- signature. Safe to repeat: the same answer twice changes nothing.
-- `result`: not_found, amount_mismatch, already, paid, refund_due, failed.
create function public.settle_payment(
  p_provider text, p_ref text, p_amount bigint, p_success boolean,
  p_event text, p_payload jsonb)
returns table (result text, order_id uuid, car_id uuid)
language plpgsql set search_path = '' as $$
declare
  v_payment public.payments;
  v_order public.orders;
  v_car public.cars;
  v_keep boolean;
begin
  select o.* into v_order from public.payments p
    join public.orders o on o.id = p.order_id
    where p.provider = p_provider and p.transaction_ref = p_ref;
  if not found then
    return query select 'not_found'::text, null::uuid, null::uuid;
    return;
  end if;

  select * into v_car from public.cars where id = v_order.car_id for update;
  select * into v_order from public.orders where id = v_order.id for update;
  select * into v_payment from public.payments
    where provider = p_provider and transaction_ref = p_ref for update;

  if v_payment.amount is distinct from p_amount then
    return query select 'amount_mismatch'::text, v_order.id, v_order.car_id;
    return;
  end if;

  insert into public.webhook_events (provider, event_id, payload, processed_at)
  values (p_provider, p_event, p_payload, now())
  on conflict (provider, event_id) do nothing;

  -- A refusal after a success, or anything said twice, is old news. A success
  -- after a refusal is not: the customer tried again on the gateway's page.
  if v_payment.status in ('succeeded', 'refunded')
     or (v_payment.status = 'failed' and not p_success) then
    return query select 'already'::text, v_order.id, v_order.car_id;
    return;
  end if;

  if not p_success then
    update public.payments set status = 'failed', raw = p_payload where id = v_payment.id;
    return query select 'failed'::text, v_order.id, v_order.car_id;
    return;
  end if;

  -- Expired while the bank was still working: the order lives again if nobody
  -- else has the car.
  v_keep := v_order.status = 'pending_payment'
    or (v_order.status = 'expired' and v_car.status = 'available' and v_car.is_published);
  update public.payments
    set status = 'succeeded', raw = p_payload, refund_due = not v_keep
    where id = v_payment.id;
  if v_keep then
    update public.orders set status = 'deposit_paid', paid_at = now() where id = v_order.id;
    insert into public.notifications (user_id, type, payload)
    values (v_order.user_id, 'deposit_paid', jsonb_build_object('order_id', v_order.id));
  end if;
  return query select case when v_keep then 'paid' else 'refund_due' end,
    v_order.id, v_order.car_id;
end $$;

-- Give up before paying -----------------------------------------------------------------
create function public.cancel_pending_order(p_user uuid, p_order uuid)
returns boolean
language plpgsql set search_path = '' as $$
declare
  v_car uuid;
begin
  select car_id into v_car from public.orders where id = p_order and user_id = p_user;
  if not found then return false; end if;
  perform 1 from public.cars where id = v_car for update;
  update public.orders set status = 'cancelled'
  where id = p_order and status = 'pending_payment';
  return found;
end $$;

-- Privileges -------------------------------------------------------------------------------
revoke execute on function
  public.create_deposit_order(uuid, uuid),
  public.start_payment(uuid, uuid, text),
  public.settle_payment(text, text, bigint, boolean, text, jsonb),
  public.cancel_pending_order(uuid, uuid)
from public, anon, authenticated;
grant execute on function
  public.create_deposit_order(uuid, uuid),
  public.start_payment(uuid, uuid, text),
  public.settle_payment(text, text, bigint, boolean, text, jsonb),
  public.cancel_pending_order(uuid, uuid)
to service_role;
