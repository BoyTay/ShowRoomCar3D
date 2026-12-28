-- A ceiling on the deposit (FR-40): banks refuse large card payments, and 5% of
-- a supercar is far above what they let through. And refunds made outside the
-- website (FR-43), for when the gateway cannot be reached: VNPay's test gateway
-- only answers from inside Vietnam.

insert into public.app_settings (key, value, description) values
  ('max_deposit', '50000000', 'Tiền cọc tối đa, đồng (FR-40): ngân hàng từ chối khoản quá lớn')
on conflict (key) do nothing;

alter table public.app_settings
  add constraint app_settings_max_deposit check (
    key <> 'max_deposit'
    or case when jsonb_typeof(value) = 'number'
            then (value #>> '{}')::numeric between 1000000 and 1000000000
                 and (value #>> '{}')::numeric % 1 = 0 else false end);

-- As in 20261224152000_deposits.sql, with the ceiling.
create or replace function public.create_deposit_order(p_user uuid, p_car uuid)
returns table (result text, order_id uuid)
language plpgsql set search_path = '' as $$
declare
  v_car public.cars;
  v_order public.orders;
  v_rate numeric;
  v_minutes integer;
  v_max bigint;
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
                   where key = 'hold_minutes'), 15),
         coalesce((select (value #>> '{}')::bigint from public.app_settings
                   where key = 'max_deposit'), 50000000)
    into v_rate, v_minutes, v_max;

  -- This customer's own overdue order on another car would still count as
  -- pending; it holds nothing any more.
  update public.orders set status = 'expired'
  where user_id = p_user and status = 'pending_payment' and expires_at <= now();

  insert into public.orders
    (user_id, car_id, total_price, deposit_amount, expires_at, policy_accepted_at)
  values
    (p_user, p_car, v_car.price, least(v_max, greatest(1, round(v_car.price * v_rate))),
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

-- Refund by hand ------------------------------------------------------------------------
-- The bank's or VNPay's number of a refund staff made themselves. The customer
-- reads it. Null when the gateway did it.
alter table public.payments
  add column refund_reference text
    check (char_length(refund_reference) between 1 and 100);

-- Records a refund that already happened. False: none is due, or a request to
-- the gateway is still on its way (begin_refund hands out one at a time).
create function public.record_refund(p_payment uuid, p_actor uuid, p_reference text)
returns boolean
language plpgsql set search_path = '' as $$
begin
  -- The order before the payment, as everywhere.
  perform 1 from public.orders o
  where o.id = (select p.order_id from public.payments p where p.id = p_payment)
  for update;
  perform 1 from public.begin_refund(p_payment);
  if not found then return false; end if;
  update public.payments set refund_reference = btrim(p_reference)
  where id = p_payment;
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (p_actor, 'payment.refunded_by_hand', 'payments', p_payment::text,
    jsonb_build_object('reference', btrim(p_reference)));
  return public.finish_refund(p_payment, p_actor, null, '{}');
end $$;

revoke execute on function public.record_refund(uuid, uuid, text)
from public, anon, authenticated;
grant execute on function public.record_refund(uuid, uuid, text) to service_role;
