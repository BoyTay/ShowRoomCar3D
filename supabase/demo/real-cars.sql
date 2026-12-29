-- Seven real cars for the demo, next to the five invented ones of seeds/02_catalog.sql. Not a seed:
-- the tests count on the five cars and on free places in the hall. Run it by hand, in one go
-- (SQL Editor or psql); running it again changes nothing. Then upload each GLB in admin
-- (docs/runbooks/glb-pipeline.md, "Bảy xe thật của bản demo").
--
-- Specifications are the real cars' (sources in the runbook). Prices, mileage and options are
-- illustrative. Brand names are the car makers' trademarks: see content-licensing.md.
begin;

insert into public.brands (id, name, slug, country) values
  ('b0000000-0000-4000-8000-000000000011', 'Lamborghini', 'lamborghini', 'IT'),
  ('b0000000-0000-4000-8000-000000000012', 'Porsche', 'porsche', 'DE'),
  ('b0000000-0000-4000-8000-000000000013', 'Mercedes-AMG', 'mercedes-amg', 'DE'),
  ('b0000000-0000-4000-8000-000000000014', 'Audi', 'audi', 'DE'),
  ('b0000000-0000-4000-8000-000000000015', 'Nissan', 'nissan', 'JP'),
  ('b0000000-0000-4000-8000-000000000016', 'Tesla', 'tesla', 'US')
on conflict do nothing;

insert into public.car_models (id, brand_id, name, slug, body_type) values
  ('a0000000-0000-4000-8000-000000000011', 'b0000000-0000-4000-8000-000000000011', 'Gallardo LP 560-4', 'lamborghini-gallardo-lp560-4', 'coupe'),
  ('a0000000-0000-4000-8000-000000000012', 'b0000000-0000-4000-8000-000000000011', 'Urus', 'lamborghini-urus', 'suv'),
  ('a0000000-0000-4000-8000-000000000013', 'b0000000-0000-4000-8000-000000000012', '911 Turbo', 'porsche-911-turbo', 'coupe'),
  ('a0000000-0000-4000-8000-000000000014', 'b0000000-0000-4000-8000-000000000013', 'GT', 'mercedes-amg-gt', 'coupe'),
  ('a0000000-0000-4000-8000-000000000015', 'b0000000-0000-4000-8000-000000000014', 'R8', 'audi-r8', 'coupe'),
  ('a0000000-0000-4000-8000-000000000016', 'b0000000-0000-4000-8000-000000000015', 'GT-R', 'nissan-gt-r', 'coupe'),
  ('a0000000-0000-4000-8000-000000000017', 'b0000000-0000-4000-8000-000000000016', 'Model 3 Long Range', 'tesla-model-3', 'sedan')
on conflict do nothing;

insert into public.cars (id, model_id, slug, year, price, condition, fuel_type, mileage_km, is_published, description,
                         model_license, model_author, model_source_url, model_downloaded_at) values
  ('c0000000-0000-4000-8000-000000000011', 'a0000000-0000-4000-8000-000000000011', 'lamborghini-gallardo-lp560-4-2010', 2010, 6900000000, 'used', 'petrol', 21000, true,
   '{"vi": "Dữ liệu mẫu, không phải xe đang bán. Gallardo LP 560-4: động cơ V10 5.2L đặt giữa, 560 mã lực, dẫn động bốn bánh.", "en": "Sample data, not a car for sale. Gallardo LP 560-4: mid-mounted 5.2L V10, 560 hp, all-wheel drive."}',
   'CC-BY-4.0', 'Artem P (phanh / brakes: Velstyde, blendswap.com/blend/13152)',
   'https://sketchfab.com/3d-models/lamborghini-gallardo-2010-ff0eb2242d0e42eb8b7034b4db639e56', '2026-12-29'),
  ('c0000000-0000-4000-8000-000000000012', 'a0000000-0000-4000-8000-000000000012', 'lamborghini-urus-2019', 2019, 13500000000, 'used', 'petrol', 28000, true,
   '{"vi": "Dữ liệu mẫu, không phải xe đang bán. Urus: SUV thể thao, động cơ V8 4.0L tăng áp kép, 650 mã lực, dẫn động bốn bánh.", "en": "Sample data, not a car for sale. Urus: sports SUV with a 4.0L twin-turbo V8, 650 hp, all-wheel drive."}',
   'CC-BY-4.0', 'sepp',
   'https://sketchfab.com/3d-models/lamborghini-urus-c9c3ed91224e4980b87b340b9239c908', '2026-12-29'),
  ('c0000000-0000-4000-8000-000000000013', 'a0000000-0000-4000-8000-000000000013', 'porsche-911-turbo-1975', 1975, 8800000000, 'used', 'petrol', 74000, true,
   '{"vi": "Dữ liệu mẫu, không phải xe đang bán. 911 Turbo đời đầu (930): động cơ phẳng 6 xi-lanh 3.0L tăng áp đặt sau, 260 mã lực, hộp số sàn 4 cấp.", "en": "Sample data, not a car for sale. The first 911 Turbo (930): rear-mounted 3.0L turbocharged flat-six, 260 hp, four-speed manual."}',
   'CC-BY-4.0', 'Lionsharp Studios',
   'https://sketchfab.com/3d-models/free-1975-porsche-911-930-turbo-8568d9d14a994b9cae59499f0dbed21e', '2026-12-29'),
  ('c0000000-0000-4000-8000-000000000014', 'a0000000-0000-4000-8000-000000000014', 'mercedes-amg-gt-2015', 2015, 6300000000, 'used', 'petrol', 32000, true,
   '{"vi": "Dữ liệu mẫu, không phải xe đang bán. Mercedes-AMG GT: coupe hai chỗ, động cơ V8 4.0L tăng áp kép, 462 mã lực, dẫn động cầu sau.", "en": "Sample data, not a car for sale. Mercedes-AMG GT: two-seat coupe, 4.0L twin-turbo V8, 462 hp, rear-wheel drive."}',
   'CC-BY-4.0', 'MMC Works',
   'https://sketchfab.com/3d-models/mercedes-benz-amg-gt-2015-4d9e0a8cf9a844149bf6630da83eb97b', '2026-12-29'),
  ('c0000000-0000-4000-8000-000000000015', 'a0000000-0000-4000-8000-000000000015', 'audi-r8-2008', 2008, 2700000000, 'used', 'petrol', 58000, true,
   '{"vi": "Dữ liệu mẫu, không phải xe đang bán. R8 4.2 FSI quattro: động cơ V8 4.2L đặt giữa, 420 mã lực, dẫn động bốn bánh.", "en": "Sample data, not a car for sale. R8 4.2 FSI quattro: mid-mounted 4.2L V8, 420 hp, all-wheel drive."}',
   'CC-BY-4.0', 'IPfuentes',
   'https://sketchfab.com/3d-models/audi-r8-3d-model-d999506c52cf4313aad5220f4af2da6c', '2026-12-29'),
  ('c0000000-0000-4000-8000-000000000016', 'a0000000-0000-4000-8000-000000000016', 'nissan-gt-r-2008', 2008, 3200000000, 'used', 'petrol', 61000, true,
   '{"vi": "Dữ liệu mẫu, không phải xe đang bán. GT-R (R35): động cơ V6 3.8L tăng áp kép, 480 mã lực, dẫn động bốn bánh.", "en": "Sample data, not a car for sale. GT-R (R35): 3.8L twin-turbo V6, 480 hp, all-wheel drive."}',
   'CC-BY-4.0', 'PolyTigr',
   'https://sketchfab.com/3d-models/nissan-gt-r-2008-c8cd27c3c8cf4e2d86da031f1e98f8c8', '2026-12-29'),
  ('c0000000-0000-4000-8000-000000000017', 'a0000000-0000-4000-8000-000000000017', 'tesla-model-3-2021', 2021, 1450000000, 'used', 'electric', 35000, true,
   '{"vi": "Dữ liệu mẫu, không phải xe đang bán. Model 3 Long Range: sedan điện, hai mô-tơ, 441 mã lực, dẫn động bốn bánh.", "en": "Sample data, not a car for sale. Model 3 Long Range: dual-motor electric sedan, 441 hp, all-wheel drive."}',
   'CC-BY-4.0', 'wintrez',
   'https://sketchfab.com/3d-models/tesla-m3-model-3a602469d7874d1397efa67182198705', '2026-12-29')
on conflict do nothing;

insert into public.car_specs (car_id, horsepower, torque_nm, top_speed_kmh, accel_0_100, transmission) values
  ('c0000000-0000-4000-8000-000000000011', 560, 540, 325, 3.7, '6-speed e-gear'),
  ('c0000000-0000-4000-8000-000000000012', 650, 850, 305, 3.6, '8-speed automatic'),
  ('c0000000-0000-4000-8000-000000000013', 260, 343, 250, 5.5, '4-speed manual'),
  ('c0000000-0000-4000-8000-000000000014', 462, 600, 304, 4.0, '7-speed DCT'),
  ('c0000000-0000-4000-8000-000000000015', 420, 430, 301, 4.6, '6-speed R tronic'),
  ('c0000000-0000-4000-8000-000000000016', 480, 588, 310, 3.5, '6-speed DCT'),
  ('c0000000-0000-4000-8000-000000000017', 441, 493, 233, 4.4, '1-speed direct drive')
on conflict do nothing;

-- The hall's seven free places. A place that has been taken since is left alone.
insert into public.showroom_slots (car_id, spot)
select v.car_id::uuid, v.spot
from (values
  ('c0000000-0000-4000-8000-000000000011', 'T2'),
  ('c0000000-0000-4000-8000-000000000012', 'T6'),
  ('c0000000-0000-4000-8000-000000000013', 'T3'),
  ('c0000000-0000-4000-8000-000000000014', 'T7'),
  ('c0000000-0000-4000-8000-000000000015', 'L2'),
  ('c0000000-0000-4000-8000-000000000016', 'L3'),
  ('c0000000-0000-4000-8000-000000000017', 'L1')
) as v(car_id, spot)
where not exists (
  select 1 from public.showroom_slots s where s.car_id = v.car_id::uuid or s.spot = v.spot
);

-- Paints per model, the first as standard; the same three wheel finishes for all. Interiors only
-- where the 3D model has one that can change colour.
insert into public.config_options (model_id, type, name, price_delta, material_key, value_hex, is_default, sort_order)
select ('a0000000-0000-4000-8000-0000000000' || o.model)::uuid, 'paint', o.name::jsonb, o.price_delta, 'body_paint', o.hex, o.sort_order = 1, o.sort_order
from (values
  ('11', '{"vi": "Đỏ", "en": "Red"}', 0, '#A80F12', 1),
  ('11', '{"vi": "Cam", "en": "Orange"}', 60000000, '#D9550B', 2),
  ('11', '{"vi": "Đen", "en": "Black"}', 40000000, '#0B0B0D', 3),
  ('12', '{"vi": "Vàng", "en": "Yellow"}', 0, '#D9A404', 1),
  ('12', '{"vi": "Xám đậm", "en": "Dark grey"}', 90000000, '#2E3135', 2),
  ('12', '{"vi": "Trắng", "en": "White"}', 60000000, '#ECEBE6', 3),
  ('13', '{"vi": "Bạc", "en": "Silver"}', 0, '#A9ABAD', 1),
  ('13', '{"vi": "Xanh lá đậm", "en": "Dark green"}', 70000000, '#12382B', 2),
  ('13', '{"vi": "Đỏ", "en": "Red"}', 50000000, '#A5141B', 3),
  ('14', '{"vi": "Xanh dương", "en": "Blue"}', 0, '#0C2C63', 1),
  ('14', '{"vi": "Bạc", "en": "Silver"}', 40000000, '#B3B6B9', 2),
  ('14', '{"vi": "Vàng", "en": "Yellow"}', 90000000, '#DDAF0A', 3),
  ('15', '{"vi": "Trắng", "en": "White"}', 0, '#ECECEA', 1),
  ('15', '{"vi": "Bạc", "en": "Silver"}', 25000000, '#A7AAAD', 2),
  ('15', '{"vi": "Đỏ", "en": "Red"}', 35000000, '#A3121A', 3),
  ('16', '{"vi": "Đỏ", "en": "Red"}', 0, '#A20F14', 1),
  ('16', '{"vi": "Bạc", "en": "Silver"}', 25000000, '#A9ACAF', 2),
  ('16', '{"vi": "Xám đậm", "en": "Dark grey"}', 25000000, '#33363A', 3),
  ('17', '{"vi": "Đỏ", "en": "Red"}', 0, '#96101A', 1),
  ('17', '{"vi": "Trắng", "en": "White"}', 15000000, '#ECEBE8', 2),
  ('17', '{"vi": "Xanh dương", "en": "Blue"}', 15000000, '#123A7A', 3)
) as o(model, name, price_delta, hex, sort_order)
where not exists (
  select 1 from public.config_options c
  where c.model_id = ('a0000000-0000-4000-8000-0000000000' || o.model)::uuid
);

insert into public.config_options (model_id, type, name, price_delta, material_key, value_hex, is_default, sort_order)
select m.id, o.type::public.option_type, o.name::jsonb, o.price_delta, o.material_key, o.value_hex, o.sort_order = 1, o.sort_order
from public.car_models m
cross join (values
  ('wheel', '{"vi": "Mâm bạc", "en": "Silver wheels"}', 0, 'wheel_rim', '#9A9DA1', 1),
  ('wheel', '{"vi": "Mâm đen", "en": "Black wheels"}', 45000000, 'wheel_rim', '#1C1C1E', 2),
  ('wheel', '{"vi": "Mâm đồng", "en": "Bronze wheels"}', 60000000, 'wheel_rim', '#6B4A2B', 3),
  ('interior', '{"vi": "Da đen", "en": "Black leather"}', 0, 'interior_main', '#141414', 1),
  ('interior', '{"vi": "Da nâu bò", "en": "Tan leather"}', 70000000, 'interior_main', '#8A5A2B', 2),
  ('interior', '{"vi": "Da đỏ", "en": "Red leather"}', 70000000, 'interior_main', '#7A1018', 3)
) as o(type, name, price_delta, material_key, value_hex, sort_order)
where m.id between 'a0000000-0000-4000-8000-000000000011' and 'a0000000-0000-4000-8000-000000000017'
  -- Urus, 911 and R8: no interior that can change colour.
  and not (o.type = 'interior' and right(m.id::text, 2) in ('12', '13', '15'))
  and not exists (
    select 1 from public.config_options c
    where c.model_id = m.id and c.type = o.type::public.option_type
  );

commit;

select c.slug, s.spot, count(o.id) as options
from public.cars c
left join public.showroom_slots s on s.car_id = c.id
left join public.config_options o on o.model_id = c.model_id
where c.id between 'c0000000-0000-4000-8000-000000000011' and 'c0000000-0000-4000-8000-000000000017'
group by c.slug, s.spot
order by s.spot;
