begin;
\ir _helpers.psql
select plan(14);

-- Fixtures (as postgres): one published car, one hidden car.
insert into brands (id, name, slug) values ('20000000-0000-0000-0000-000000000001', 'Test Brand', 'test-brand');
insert into car_models (id, brand_id, name, slug, body_type)
  values ('20000000-0000-0000-0000-000000000002', '20000000-0000-0000-0000-000000000001', 'Model T', 'model-t', 'coupe');
insert into cars (id, model_id, slug, year, price, condition, fuel_type, is_published) values
  ('20000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000002', 'xe-cong-khai', 2024, 10000000000, 'new', 'petrol', true),
  ('20000000-0000-0000-0000-000000000004', '20000000-0000-0000-0000-000000000002', 'xe-an', 2023, 9000000000, 'used', 'petrol', false);
insert into car_specs (car_id, horsepower) values
  ('20000000-0000-0000-0000-000000000003', 600), ('20000000-0000-0000-0000-000000000004', 500);
insert into showroom_slots (car_id, pos_x, pos_y, pos_z) values
  ('20000000-0000-0000-0000-000000000003', 0, 0, 0), ('20000000-0000-0000-0000-000000000004', 6, 0, 0);

-- Anonymous visitor
select tests.login_as_anon();
select results_eq($$select slug from cars where slug like 'xe-%' order by slug$$,
  array['xe-cong-khai'], 'anon sees only published cars');
select is((select count(*) from showroom_slots where car_id in
  ('20000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000004')),
  1::bigint, 'anon sees slots of published cars only');
select throws_ok($$insert into brands (name, slug) values ('X', 'x')$$, '42501', null,
  'anon cannot write brands');

-- Customer
select tests.login_as('khach.a@showroom.test');
select is((select count(*) from car_specs where car_id in
  ('20000000-0000-0000-0000-000000000003', '20000000-0000-0000-0000-000000000004')),
  1::bigint, 'customer sees specs of published cars only');
select is(tests.affected($$update cars set price = 1 where slug = 'xe-cong-khai'$$), 0::bigint,
  'customer cannot update cars');
select throws_ok($$insert into brands (name, slug) values ('X', 'x')$$, '42501', null,
  'customer cannot insert brands');

-- Staff
select tests.login_as('staff@showroom.test');
select is((select count(*) from cars where slug like 'xe-%'), 2::bigint, 'staff sees hidden cars too');
select lives_ok($$insert into brands (name, slug) values ('Staff Brand', 'staff-brand')$$, 'staff inserts brands');
select is(tests.affected($$update brands set country = 'IT' where slug = 'staff-brand'$$), 1::bigint,
  'staff updates brands');
select is(tests.affected($$delete from brands where slug = 'staff-brand'$$), 1::bigint, 'staff deletes brands');

-- Constraints
select tests.logout();
select throws_ok($$insert into cars (model_id, slug, year, price, condition, fuel_type)
  values ('20000000-0000-0000-0000-000000000002', 'free', 2024, 0, 'new', 'petrol')$$,
  '23514', null, 'price must be positive');
select throws_ok($$insert into config_options (model_id, type, name, material_key, value_hex)
  values ('20000000-0000-0000-0000-000000000002', 'paint', '{"vi":"Đỏ","en":"Red"}', 'body_paint', 'red')$$,
  '23514', null, 'value_hex must be #RRGGBB');
select throws_ok($$update cars set description = '{"vi":"chỉ tiếng Việt"}' where slug = 'xe-an'$$,
  '23514', null, 'i18n_text needs both vi and en');
select throws_ok($$insert into config_options (model_id, type, name, material_key)
  values ('20000000-0000-0000-0000-000000000002', 'paint', '{"vi":"Đỏ","en":"Red"}', 'roof')$$,
  '23514', null, 'material_key must follow the GLB naming convention');

select * from finish();
rollback;
