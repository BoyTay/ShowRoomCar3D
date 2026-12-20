-- Demo catalog: 5 SAMPLE cars (not real stock). Final car list and licensed GLB models are chosen before Phase 2.
-- glb_url is left empty until a commercially licensed model is uploaded (SRS 9.2).

insert into public.brands (id, name, slug, country) values
  ('b0000000-0000-4000-8000-000000000001', 'Ferrari', 'ferrari', 'IT'),
  ('b0000000-0000-4000-8000-000000000002', 'Lamborghini', 'lamborghini', 'IT'),
  ('b0000000-0000-4000-8000-000000000003', 'Porsche', 'porsche', 'DE'),
  ('b0000000-0000-4000-8000-000000000004', 'McLaren', 'mclaren', 'GB'),
  ('b0000000-0000-4000-8000-000000000005', 'Aston Martin', 'aston-martin', 'GB')
on conflict do nothing;

insert into public.car_models (id, brand_id, name, slug, body_type) values
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Roma', 'ferrari-roma', 'coupe'),
  ('a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'Huracán EVO', 'lamborghini-huracan-evo', 'coupe'),
  ('a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000003', '911 GT3', 'porsche-911-gt3', 'coupe'),
  ('a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000004', '720S Spider', 'mclaren-720s-spider', 'convertible'),
  ('a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000005', 'Vantage', 'aston-martin-vantage', 'coupe')
on conflict do nothing;

insert into public.cars (id, model_id, slug, year, price, condition, fuel_type, mileage_km, is_published, description) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'ferrari-roma-2020', 2020, 16500000000, 'used', 'petrol', 8500, true,
   '{"vi": "Dữ liệu mẫu – xe trưng bày minh hoạ. Ferrari Roma 2020: coupe 2+2 động cơ V8 3.9L twin-turbo 620 mã lực.", "en": "Sample data – illustrative showroom car. 2020 Ferrari Roma: 2+2 coupe with a 3.9L twin-turbo V8 making 620 hp."}'),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', 'lamborghini-huracan-evo-2023', 2023, 19800000000, 'used', 'petrol', 4200, true,
   '{"vi": "Dữ liệu mẫu – xe trưng bày minh hoạ.", "en": "Sample data – illustrative showroom car."}'),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003', 'porsche-911-gt3-2024', 2024, 17200000000, 'new', 'petrol', 0, true,
   '{"vi": "Dữ liệu mẫu – xe trưng bày minh hoạ.", "en": "Sample data – illustrative showroom car."}'),
  ('c0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000004', 'mclaren-720s-spider-2019', 2019, 22500000000, 'used', 'petrol', 9800, true,
   '{"vi": "Dữ liệu mẫu – xe trưng bày minh hoạ. McLaren 720S Spider 2019: mui trần động cơ V8 4.0L twin-turbo 720 mã lực.", "en": "Sample data – illustrative showroom car. 2019 McLaren 720S Spider: convertible with a 4.0L twin-turbo V8 making 720 hp."}'),
  ('c0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000005', 'aston-martin-vantage-2025', 2025, 18900000000, 'new', 'petrol', 0, true,
   '{"vi": "Dữ liệu mẫu – xe trưng bày minh hoạ.", "en": "Sample data – illustrative showroom car."}')
on conflict do nothing;

insert into public.car_specs (car_id, horsepower, torque_nm, top_speed_kmh, accel_0_100, transmission) values
  ('c0000000-0000-4000-8000-000000000001', 620, 760, 320, 3.4, '8-speed DCT'),
  ('c0000000-0000-4000-8000-000000000002', 640, 600, 325, 2.9, '7-speed DCT'),
  ('c0000000-0000-4000-8000-000000000003', 510, 470, 318, 3.4, '7-speed PDK'),
  ('c0000000-0000-4000-8000-000000000004', 720, 770, 341, 2.9, '7-speed SSG'),
  ('c0000000-0000-4000-8000-000000000005', 665, 800, 325, 3.5, '8-speed automatic')
on conflict do nothing;

-- Showroom slots: one row along X, 6 m apart, cars facing the camera (+Z).
insert into public.showroom_slots (car_id, pos_x, pos_y, pos_z)
select id, (row_number() over (order by id) - 3) * 6, 0, 0
from public.cars where id::text like 'c0000000-%'
on conflict do nothing;

-- Configuration options: 3 paints, 3 wheels, 3 interiors for every model.
insert into public.config_options (model_id, type, name, price_delta, material_key, value_hex, is_default, sort_order)
select m.id, o.type::public.option_type, o.name::jsonb, o.price_delta, o.material_key, o.value_hex, o.is_default, o.sort_order
from public.car_models m
cross join (values
  ('paint', '{"vi": "Đỏ Rosso", "en": "Rosso Red"}', 0, 'body_paint', '#B3121B', true, 1),
  ('paint', '{"vi": "Đen bóng", "en": "Gloss Black"}', 150000000, 'body_paint', '#0B0B0D', false, 2),
  ('paint', '{"vi": "Trắng ngọc trai", "en": "Pearl White"}', 250000000, 'body_paint', '#F2F0EB', false, 3),
  ('wheel', '{"vi": "Mâm tiêu chuẩn", "en": "Standard wheels"}', 0, 'wheel_rim', '#9A9DA1', true, 1),
  ('wheel', '{"vi": "Mâm rèn đen", "en": "Black forged wheels"}', 320000000, 'wheel_rim', '#1C1C1E', false, 2),
  ('wheel', '{"vi": "Mâm carbon", "en": "Carbon wheels"}', 650000000, 'wheel_rim', '#2B2B2B', false, 3),
  ('interior', '{"vi": "Da đen", "en": "Black leather"}', 0, 'interior_main', '#141414', true, 1),
  ('interior', '{"vi": "Da nâu Cuoio", "en": "Cuoio tan leather"}', 180000000, 'interior_main', '#8A5A2B', false, 2),
  ('interior', '{"vi": "Alcantara đỏ", "en": "Red Alcantara"}', 220000000, 'interior_main', '#7A1018', false, 3)
) as o(type, name, price_delta, material_key, value_hex, is_default, sort_order)
where m.id::text like 'a0000000-%'
  and not exists (select 1 from public.config_options c where c.model_id = m.id);

-- Seed exchange rates (placeholder until the daily cron runs in Phase 2).
insert into public.exchange_rates (currency, rate_per_vnd, fetched_at, source) values
  ('USD', 0.0000393, now(), 'seed'),
  ('EUR', 0.0000362, now(), 'seed');
