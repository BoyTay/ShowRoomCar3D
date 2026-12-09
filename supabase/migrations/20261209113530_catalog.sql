-- Catalog: brands, models, cars and their specs/media/options/showroom slots.
-- Public read (published cars only), staff write.

create table public.brands (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  country text,
  logo_url text,
  description public.i18n_text,
  created_at timestamptz not null default now()
);

create table public.car_models (
  id uuid primary key default gen_random_uuid(),
  brand_id uuid not null references public.brands (id) on delete restrict,
  name text not null,
  slug text not null unique,
  body_type public.body_type not null,
  description public.i18n_text,
  created_at timestamptz not null default now(),
  unique (brand_id, name)
);

create table public.cars (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references public.car_models (id) on delete restrict,
  slug text not null unique,
  vin text unique,
  year int not null check (year between 1950 and 2100),
  price bigint not null check (price > 0), -- VND
  status public.car_status not null default 'available',
  condition public.car_condition not null,
  fuel_type public.fuel_type not null,
  mileage_km int not null default 0 check (mileage_km >= 0),
  description public.i18n_text,
  glb_url text,
  thumbnail_url text,
  is_published boolean not null default false,
  model_license text,
  model_author text,
  model_source_url text,
  model_downloaded_at date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.car_specs (
  car_id uuid primary key references public.cars (id) on delete cascade,
  horsepower int check (horsepower > 0),
  torque_nm int check (torque_nm > 0),
  top_speed_kmh int check (top_speed_kmh > 0),
  accel_0_100 numeric(4, 2) check (accel_0_100 > 0),
  transmission text
);

create table public.car_media (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null references public.cars (id) on delete cascade,
  type public.media_type not null,
  url text not null,
  alt public.i18n_text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.config_options (
  id uuid primary key default gen_random_uuid(),
  model_id uuid not null references public.car_models (id) on delete cascade,
  type public.option_type not null,
  name public.i18n_text not null,
  price_delta bigint not null default 0 check (price_delta >= 0), -- VND
  material_key text not null check (material_key in ('body_paint', 'wheel_rim', 'interior_main')),
  value_hex text check (value_hex ~ '^#[0-9A-Fa-f]{6}$'),
  is_default boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table public.showroom_slots (
  id uuid primary key default gen_random_uuid(),
  car_id uuid not null unique references public.cars (id) on delete cascade,
  pos_x double precision not null,
  pos_y double precision not null,
  pos_z double precision not null,
  rot_y double precision not null default 0,
  scale double precision not null default 1 check (scale > 0)
);

-- FK indexes (unique constraints already index car_specs.car_id and showroom_slots.car_id).
create index car_models_brand_id_idx on public.car_models (brand_id);
create index cars_model_id_idx on public.cars (model_id);
create index cars_published_idx on public.cars (is_published, status);
create index car_media_car_id_idx on public.car_media (car_id, sort_order);
create index config_options_model_id_idx on public.config_options (model_id, type, sort_order);

create trigger cars_set_updated_at
  before update on public.cars
  for each row execute function private.set_updated_at();

-- Privileges --------------------------------------------------------------------
alter table public.brands enable row level security;
alter table public.car_models enable row level security;
alter table public.cars enable row level security;
alter table public.car_specs enable row level security;
alter table public.car_media enable row level security;
alter table public.config_options enable row level security;
alter table public.showroom_slots enable row level security;

grant select on public.brands, public.car_models, public.cars, public.car_specs,
  public.car_media, public.config_options, public.showroom_slots to anon, authenticated;
grant insert, update, delete on public.brands, public.car_models, public.cars, public.car_specs,
  public.car_media, public.config_options, public.showroom_slots to authenticated;

-- Read policies -------------------------------------------------------------------
create policy "brands: public read" on public.brands
  for select to anon, authenticated using (true);
create policy "car_models: public read" on public.car_models
  for select to anon, authenticated using (true);
create policy "config_options: public read" on public.config_options
  for select to anon, authenticated using (true);

create policy "cars: read published" on public.cars
  for select to anon, authenticated
  using (is_published or (select private.is_staff()));

create policy "car_specs: read with car" on public.car_specs
  for select to anon, authenticated
  using (exists (select 1 from public.cars c where c.id = car_id
                 and (c.is_published or (select private.is_staff()))));
create policy "car_media: read with car" on public.car_media
  for select to anon, authenticated
  using (exists (select 1 from public.cars c where c.id = car_id
                 and (c.is_published or (select private.is_staff()))));
create policy "showroom_slots: read with car" on public.showroom_slots
  for select to anon, authenticated
  using (exists (select 1 from public.cars c where c.id = car_id
                 and (c.is_published or (select private.is_staff()))));

-- Staff write policies (same three policies on every catalog table) --------------
do $$
declare
  t text;
begin
  foreach t in array array['brands', 'car_models', 'cars', 'car_specs', 'car_media',
                           'config_options', 'showroom_slots']
  loop
    execute format('create policy "%1$s: staff insert" on public.%1$I for insert to authenticated
                    with check ((select private.is_staff()))', t);
    execute format('create policy "%1$s: staff update" on public.%1$I for update to authenticated
                    using ((select private.is_staff())) with check ((select private.is_staff()))', t);
    execute format('create policy "%1$s: staff delete" on public.%1$I for delete to authenticated
                    using ((select private.is_staff()))', t);
  end loop;
end $$;
