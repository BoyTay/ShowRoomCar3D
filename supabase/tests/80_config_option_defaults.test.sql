begin;
\ir _helpers.psql
select plan(10);
\ir _catalog_fixture.psql

-- One model with two paints; the first is the default.
insert into config_options (id, model_id, type, name, material_key, is_default) values
  ('31000000-0000-0000-0000-000000000001', '30000000-0000-0000-0000-000000000002', 'paint',
   '{"vi":"Đỏ","en":"Red"}', 'body_paint', true),
  ('31000000-0000-0000-0000-000000000002', '30000000-0000-0000-0000-000000000002', 'paint',
   '{"vi":"Đen","en":"Black"}', 'body_paint', false);

select throws_ok(
  $$update config_options set is_default = true where id = '31000000-0000-0000-0000-000000000002'$$,
  '23505', null, 'two defaults of one type on one model are rejected');

select tests.login_as('staff@showroom.test');

select lives_ok(
  $$select public.save_config_option(
      p_id => '31000000-0000-0000-0000-000000000002',
      p_model_id => '30000000-0000-0000-0000-000000000002', p_type => 'paint',
      p_name => '{"vi":"Đen","en":"Black"}', p_price_delta => 0,
      p_material_key => 'body_paint', p_value_hex => '#000000', p_is_default => true)$$,
  'staff makes another paint the default');
select results_eq(
  $$select id::text from config_options
     where is_default and type = 'paint' and model_id = '30000000-0000-0000-0000-000000000002'$$,
  array['31000000-0000-0000-0000-000000000002'],
  'the previous default was cleared in the same call');

select lives_ok(
  $$select public.save_config_option(
      p_model_id => '30000000-0000-0000-0000-000000000002', p_type => 'wheel',
      p_name => '{"vi":"Mâm","en":"Wheels"}', p_price_delta => 5,
      p_material_key => 'wheel_rim', p_is_default => true)$$,
  'staff inserts a default option of another type (no id, no colour)');
select is(
  (select count(*)::int from config_options
    where is_default and type = 'paint' and model_id = '30000000-0000-0000-0000-000000000002'),
  1, 'defaults of other types are untouched');

-- A failing call (unknown id) must roll back the clearing of the current default.
select throws_ok(
  $$select public.save_config_option(
      p_id => '31000000-0000-0000-0000-0000000000ff',
      p_model_id => '30000000-0000-0000-0000-000000000002', p_type => 'paint',
      p_name => '{"vi":"X","en":"X"}', p_price_delta => 0,
      p_material_key => 'body_paint', p_is_default => true)$$,
  'P0002', 'config option not found', 'unknown id raises not found');
select is(
  (select count(*)::int from config_options
    where is_default and type = 'paint' and model_id = '30000000-0000-0000-0000-000000000002'),
  1, 'the failed call did not lose the default');

select tests.login_as('khach.a@showroom.test');
select throws_ok(
  $$select public.save_config_option(
      p_model_id => '30000000-0000-0000-0000-000000000002', p_type => 'paint',
      p_name => '{"vi":"X","en":"X"}', p_price_delta => 0,
      p_material_key => 'body_paint', p_is_default => false)$$,
  '42501', null, 'customer cannot insert options through the function');

select tests.login_as_anon();
select throws_ok(
  $$select public.save_config_option(
      p_model_id => '30000000-0000-0000-0000-000000000002', p_type => 'paint',
      p_name => '{"vi":"X","en":"X"}', p_price_delta => 0,
      p_material_key => 'body_paint', p_is_default => false)$$,
  '42501', null, 'anon cannot call the function');

select tests.logout();
select is(
  (select count(*)::int from config_options where model_id = '30000000-0000-0000-0000-000000000002'),
  3, 'no stray rows were created');

select * from finish();
rollback;
