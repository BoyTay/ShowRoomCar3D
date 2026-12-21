-- Demo catalog: 5 SAMPLE concept cars (not real stock). Brand and model names are invented, so the
-- demo uses no car maker's trademark (SRS 9.3). Each car records the licence of its 3D model; the
-- GLB itself (glb_url) is uploaded in admin after `node scripts/glb/concept-cars.mjs` (SRS 9.2).

insert into public.brands (id, name, slug, country) values
  ('b0000000-0000-4000-8000-000000000001', 'Solvane', 'solvane', 'IT'),
  ('b0000000-0000-4000-8000-000000000002', 'Talvik', 'talvik', 'SE'),
  ('b0000000-0000-4000-8000-000000000003', 'Kestralis', 'kestralis', 'GB'),
  ('b0000000-0000-4000-8000-000000000004', 'Orvenne', 'orvenne', 'FR'),
  ('b0000000-0000-4000-8000-000000000005', 'Merovic', 'merovic', 'DE')
on conflict do nothing;

insert into public.car_models (id, brand_id, name, slug, body_type) values
  ('a0000000-0000-4000-8000-000000000001', 'b0000000-0000-4000-8000-000000000001', 'Aria GT', 'solvane-aria-gt', 'coupe'),
  ('a0000000-0000-4000-8000-000000000002', 'b0000000-0000-4000-8000-000000000002', 'Lumen E', 'talvik-lumen-e', 'sedan'),
  ('a0000000-0000-4000-8000-000000000003', 'b0000000-0000-4000-8000-000000000003', 'K9', 'kestralis-k9', 'coupe'),
  ('a0000000-0000-4000-8000-000000000004', 'b0000000-0000-4000-8000-000000000004', 'Vesper', 'orvenne-vesper', 'coupe'),
  ('a0000000-0000-4000-8000-000000000005', 'b0000000-0000-4000-8000-000000000005', 'Nox', 'merovic-nox', 'coupe')
on conflict do nothing;

insert into public.cars (id, model_id, slug, year, price, condition, fuel_type, mileage_km, is_published, description,
                         model_license, model_author, model_source_url, model_downloaded_at) values
  ('c0000000-0000-4000-8000-000000000001', 'a0000000-0000-4000-8000-000000000001', 'solvane-aria-gt-2025', 2025, 16500000000, 'new', 'hybrid', 0, true,
   '{"vi": "Dữ liệu mẫu – xe ý tưởng minh hoạ. Solvane Aria GT 2025: coupe hai chỗ, hybrid V8 4.0L kèm mô-tơ điện, 680 mã lực.", "en": "Sample data – illustrative concept car. 2025 Solvane Aria GT: two-seat coupe, 4.0L V8 hybrid with an electric motor, 680 hp."}',
   'CC-BY-4.0', 'Eric Chadwick, Darmstadt Graphics Group GmbH',
   'https://github.com/KhronosGroup/glTF-Sample-Assets/tree/main/Models/CarConcept', '2026-12-21'),
  ('c0000000-0000-4000-8000-000000000002', 'a0000000-0000-4000-8000-000000000002', 'talvik-lumen-e-2026', 2026, 7900000000, 'new', 'electric', 0, true,
   '{"vi": "Dữ liệu mẫu – xe ý tưởng minh hoạ. Talvik Lumen E 2026: sedan điện bốn cửa, hai mô-tơ, 520 mã lực.", "en": "Sample data – illustrative concept car. 2026 Talvik Lumen E: four-door electric sedan, dual motor, 520 hp."}',
   'CC0-1.0', 'Unity Fan youtube channel',
   'https://sketchfab.com/3d-models/free-concept-car-011-public-domain-cc0-099f72bca4494ef9af317e8d76cd99af', '2026-12-21'),
  ('c0000000-0000-4000-8000-000000000003', 'a0000000-0000-4000-8000-000000000003', 'kestralis-k9-2024', 2024, 17200000000, 'used', 'petrol', 4200, true,
   '{"vi": "Dữ liệu mẫu – xe ý tưởng minh hoạ.", "en": "Sample data – illustrative concept car."}',
   'CC0-1.0', 'Unity Fan youtube channel',
   'https://sketchfab.com/3d-models/free-concept-car-025-public-domain-cc0-e3a65443d3e44c33b594cec591c01c05', '2026-12-21'),
  ('c0000000-0000-4000-8000-000000000004', 'a0000000-0000-4000-8000-000000000004', 'orvenne-vesper-2025', 2025, 22500000000, 'new', 'hybrid', 0, true,
   '{"vi": "Dữ liệu mẫu – xe ý tưởng minh hoạ.", "en": "Sample data – illustrative concept car."}',
   'CC0-1.0', 'Unity Fan youtube channel',
   'https://sketchfab.com/3d-models/free-concept-car-039-public-domain-cc0-f17b9d37e0e34f15b4c2e417a98f5ed6', '2026-12-21'),
  ('c0000000-0000-4000-8000-000000000005', 'a0000000-0000-4000-8000-000000000005', 'merovic-nox-2024', 2024, 12900000000, 'used', 'petrol', 9800, true,
   '{"vi": "Dữ liệu mẫu – xe ý tưởng minh hoạ.", "en": "Sample data – illustrative concept car."}',
   'CC0-1.0', 'Unity Fan youtube channel',
   'https://sketchfab.com/3d-models/free-concept-car-040-public-domain-cc0-9363e93183274ea1bad403ea6fe3ee79', '2026-12-21')
on conflict do nothing;

insert into public.car_specs (car_id, horsepower, torque_nm, top_speed_kmh, accel_0_100, transmission) values
  ('c0000000-0000-4000-8000-000000000001', 680, 800, 325, 2.9, '8-speed DCT'),
  ('c0000000-0000-4000-8000-000000000002', 520, 740, 250, 3.6, '1-speed direct drive'),
  ('c0000000-0000-4000-8000-000000000003', 510, 470, 318, 3.4, '7-speed DCT'),
  ('c0000000-0000-4000-8000-000000000004', 720, 770, 341, 2.8, '7-speed DCT'),
  ('c0000000-0000-4000-8000-000000000005', 450, 560, 300, 4.0, '8-speed automatic')
on conflict do nothing;

-- Showroom slots: an arc of radius 22 m centred on (0, 10), metres and radians, cars facing +Z.
-- theta = -36, -18, 0, 18, 36 degrees for c...01 to c...05; pos_x = 22 sin(theta),
-- pos_z = 10 - 22 cos(theta), rot_y = -theta, rounded to 3 decimals.
insert into public.showroom_slots (car_id, pos_x, pos_y, pos_z, rot_y)
values
  ('c0000000-0000-4000-8000-000000000001', -12.931, 0, -7.798, 0.628),
  ('c0000000-0000-4000-8000-000000000002', -6.798, 0, -10.923, 0.314),
  ('c0000000-0000-4000-8000-000000000003', 0, 0, -12, 0),
  ('c0000000-0000-4000-8000-000000000004', 6.798, 0, -10.923, -0.314),
  ('c0000000-0000-4000-8000-000000000005', 12.931, 0, -7.798, -0.628)
on conflict do nothing;

-- Configuration options: 3 paints, 3 wheels, 3 interiors for every model.
insert into public.config_options (model_id, type, name, price_delta, material_key, value_hex, is_default, sort_order)
select m.id, o.type::public.option_type, o.name::jsonb, o.price_delta, o.material_key, o.value_hex, o.is_default, o.sort_order
from public.car_models m
cross join (values
  ('paint', '{"vi": "Đỏ ruby", "en": "Ruby Red"}', 0, 'body_paint', '#B3121B', true, 1),
  ('paint', '{"vi": "Đen bóng", "en": "Gloss Black"}', 150000000, 'body_paint', '#0B0B0D', false, 2),
  ('paint', '{"vi": "Trắng ngọc trai", "en": "Pearl White"}', 250000000, 'body_paint', '#F2F0EB', false, 3),
  ('wheel', '{"vi": "Mâm tiêu chuẩn", "en": "Standard wheels"}', 0, 'wheel_rim', '#9A9DA1', true, 1),
  ('wheel', '{"vi": "Mâm rèn đen", "en": "Black forged wheels"}', 320000000, 'wheel_rim', '#1C1C1E', false, 2),
  ('wheel', '{"vi": "Mâm carbon", "en": "Carbon wheels"}', 650000000, 'wheel_rim', '#2B2B2B', false, 3),
  ('interior', '{"vi": "Da đen", "en": "Black leather"}', 0, 'interior_main', '#141414', true, 1),
  ('interior', '{"vi": "Da nâu bò", "en": "Tan leather"}', 180000000, 'interior_main', '#8A5A2B', false, 2),
  ('interior', '{"vi": "Alcantara đỏ", "en": "Red Alcantara"}', 220000000, 'interior_main', '#7A1018', false, 3)
) as o(type, name, price_delta, material_key, value_hex, is_default, sort_order)
where m.id::text like 'a0000000-%'
  and not exists (select 1 from public.config_options c where c.model_id = m.id);

-- Seed exchange rates (placeholder until the daily cron runs in Phase 2).
insert into public.exchange_rates (currency, rate_per_vnd, fetched_at, source) values
  ('USD', 0.0000393, now(), 'seed'),
  ('EUR', 0.0000362, now(), 'seed');
