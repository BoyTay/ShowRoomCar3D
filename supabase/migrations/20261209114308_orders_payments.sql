-- Orders, payments, webhook idempotency, app settings; car status follows order status.
-- Orders and payments are written only by server code using the secret key (SRS 7.1, 7.2).

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete restrict,
  car_id uuid not null references public.cars (id) on delete restrict,
  saved_config_id uuid references public.saved_configs (id) on delete set null,
  total_price bigint not null check (total_price > 0),       -- VND
  deposit_amount bigint not null check (deposit_amount > 0), -- VND
  status public.order_status not null default 'pending_payment',
  expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint orders_deposit_le_total check (deposit_amount <= total_price),
  constraint orders_pending_has_expiry check (status <> 'pending_payment' or expires_at is not null)
);

-- FR-44: at most one active order per car, enforced by the database.
create unique index orders_one_active_per_car on public.orders (car_id)
  where status in ('pending_payment', 'deposit_paid');
create index orders_user_id_idx on public.orders (user_id, created_at desc);
create index orders_saved_config_id_idx on public.orders (saved_config_id);
create index orders_pending_expiry_idx on public.orders (expires_at) where status = 'pending_payment';

create trigger orders_set_updated_at
  before update on public.orders
  for each row execute function private.set_updated_at();

-- Car status follows the order: pending → holding, paid → reserved, completed → sold,
-- cancelled/expired/refunded → available (only if the car is still held, never over a manual 'sold').
create function private.sync_car_status() returns trigger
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
      update public.cars set status = 'available'
      where id = new.car_id and status in ('holding', 'reserved');
  end case;
  return new;
end $$;
revoke execute on function private.sync_car_status() from public;

create trigger orders_sync_car_status
  after insert or update of status on public.orders
  for each row execute function private.sync_car_status();

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete restrict,
  provider text not null,
  transaction_ref text not null,
  amount bigint not null check (amount > 0), -- VND
  status public.payment_status not null default 'pending',
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, transaction_ref)
);
create index payments_order_id_idx on public.payments (order_id);
create trigger payments_set_updated_at
  before update on public.payments
  for each row execute function private.set_updated_at();

-- Webhook idempotency: the same provider event is stored (and processed) once.
create table public.webhook_events (
  id uuid primary key default gen_random_uuid(),
  provider text not null,
  event_id text not null,
  payload jsonb not null,
  processed_at timestamptz,
  created_at timestamptz not null default now(),
  unique (provider, event_id)
);

create table public.app_settings (
  key text primary key,
  value jsonb not null,
  description text,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id) on delete set null
);
create index app_settings_updated_by_idx on public.app_settings (updated_by);
create trigger app_settings_set_updated_at
  before update on public.app_settings
  for each row execute function private.set_updated_at();

-- Privileges --------------------------------------------------------------------
alter table public.orders enable row level security;
alter table public.payments enable row level security;
alter table public.webhook_events enable row level security; -- no grants, no policies: server only
alter table public.app_settings enable row level security;

grant select on public.orders, public.payments to authenticated;
grant select on public.app_settings to anon, authenticated;
grant insert, update on public.app_settings to authenticated;

create policy "orders: read own or staff" on public.orders for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

create policy "payments: read own or staff" on public.payments for select to authenticated
  using ((select private.is_staff()) or exists (
    select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));

create policy "app_settings: public read" on public.app_settings for select to anon, authenticated
  using (true);
create policy "app_settings: admin insert" on public.app_settings for insert to authenticated
  with check ((select private.is_admin()));
create policy "app_settings: admin update" on public.app_settings for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
