-- Customer data: favorites, saved configs, test drives, inquiries, reviews, notifications.

create table public.favorites (
  user_id uuid not null references public.profiles (id) on delete cascade,
  car_id uuid not null references public.cars (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, car_id)
);
create index favorites_car_id_idx on public.favorites (car_id);

create table public.saved_configs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  car_id uuid not null references public.cars (id) on delete cascade,
  name text check (char_length(name) <= 100),
  options_json jsonb not null,
  total_price bigint not null check (total_price > 0), -- VND
  created_at timestamptz not null default now()
);
create index saved_configs_user_id_idx on public.saved_configs (user_id);
create index saved_configs_car_id_idx on public.saved_configs (car_id);

create table public.test_drive_bookings (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  car_id uuid not null references public.cars (id) on delete cascade,
  scheduled_at timestamptz not null,
  ends_at timestamptz not null,
  status public.booking_status not null default 'pending',
  customer_note text check (char_length(customer_note) <= 1000),
  staff_note text check (char_length(staff_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint test_drive_bookings_time_order check (ends_at > scheduled_at),
  -- FR-50: no two live bookings overlap on the same car.
  constraint test_drive_bookings_no_overlap exclude using gist (
    car_id with =, tstzrange(scheduled_at, ends_at) with &&
  ) where (status in ('pending', 'confirmed'))
);
create index test_drive_bookings_user_id_idx on public.test_drive_bookings (user_id);
create trigger test_drive_bookings_set_updated_at
  before update on public.test_drive_bookings
  for each row execute function private.set_updated_at();

create table public.inquiries (
  id uuid primary key default gen_random_uuid(),
  car_id uuid references public.cars (id) on delete set null,
  user_id uuid references public.profiles (id) on delete set null,
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (char_length(email) between 3 and 254),
  phone text check (phone ~ '^\+?[0-9]{9,15}$'),
  message text not null check (char_length(message) between 1 and 2000),
  status public.inquiry_status not null default 'new',
  created_at timestamptz not null default now()
);
create index inquiries_car_id_idx on public.inquiries (car_id);
create index inquiries_user_id_idx on public.inquiries (user_id);
create index inquiries_status_idx on public.inquiries (status, created_at desc);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  car_id uuid not null references public.cars (id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  comment text check (char_length(comment) <= 2000),
  is_approved boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, car_id)
);
create index reviews_car_id_idx on public.reviews (car_id) where is_approved;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  type text not null,
  payload jsonb not null default '{}',
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_id_idx on public.notifications (user_id, created_at desc);

-- Privileges --------------------------------------------------------------------
alter table public.favorites enable row level security;
alter table public.saved_configs enable row level security;
alter table public.test_drive_bookings enable row level security;
alter table public.inquiries enable row level security;
alter table public.reviews enable row level security;
alter table public.notifications enable row level security;

grant select, insert, delete on public.favorites to authenticated;
grant select, insert, update, delete on public.saved_configs to authenticated;
grant select, insert on public.test_drive_bookings to authenticated;
grant update (status, scheduled_at, ends_at, customer_note, staff_note)
  on public.test_drive_bookings to authenticated;
grant insert on public.inquiries to anon, authenticated;
grant select, update on public.inquiries to authenticated;
grant select on public.reviews to anon;
grant select, insert, update, delete on public.reviews to authenticated;
grant select on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- favorites
create policy "favorites: read own or staff" on public.favorites for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_staff()));
create policy "favorites: add own" on public.favorites for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "favorites: remove own" on public.favorites for delete to authenticated
  using ((select auth.uid()) = user_id);

-- saved_configs
create policy "saved_configs: read own or staff" on public.saved_configs for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_staff()));
create policy "saved_configs: insert own" on public.saved_configs for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy "saved_configs: update own" on public.saved_configs for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "saved_configs: delete own" on public.saved_configs for delete to authenticated
  using ((select auth.uid()) = user_id);

-- test_drive_bookings: customers create pending bookings and may only cancel them; staff manage all.
create policy "bookings: read own or staff" on public.test_drive_bookings for select to authenticated
  using ((select auth.uid()) = user_id or (select private.is_staff()));
create policy "bookings: create own pending" on public.test_drive_bookings for insert to authenticated
  with check ((select auth.uid()) = user_id and status = 'pending');
create policy "bookings: customer cancels own" on public.test_drive_bookings for update to authenticated
  using ((select auth.uid()) = user_id and status in ('pending', 'confirmed'))
  with check ((select auth.uid()) = user_id and status = 'cancelled');
create policy "bookings: staff update" on public.test_drive_bookings for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- inquiries: anyone may send a new one; owners and staff read; staff process.
create policy "inquiries: anon sends" on public.inquiries for insert to anon
  with check (user_id is null and status = 'new');
create policy "inquiries: user sends" on public.inquiries for insert to authenticated
  with check ((user_id is null or user_id = (select auth.uid())) and status = 'new');
create policy "inquiries: read own or staff" on public.inquiries for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));
create policy "inquiries: staff update" on public.inquiries for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- reviews: public sees approved ones; authors manage their own (never self-approved); staff moderate.
create policy "reviews: anon reads approved" on public.reviews for select to anon
  using (is_approved);
create policy "reviews: read approved, own or staff" on public.reviews for select to authenticated
  using (is_approved or user_id = (select auth.uid()) or (select private.is_staff()));
create policy "reviews: author inserts" on public.reviews for insert to authenticated
  with check (user_id = (select auth.uid()) and not is_approved);
create policy "reviews: author updates" on public.reviews for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and not is_approved);
create policy "reviews: staff moderate" on public.reviews for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "reviews: author or staff delete" on public.reviews for delete to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));

-- notifications: written by the server only; owners read and mark read.
create policy "notifications: read own" on public.notifications for select to authenticated
  using (user_id = (select auth.uid()));
create policy "notifications: mark own read" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
