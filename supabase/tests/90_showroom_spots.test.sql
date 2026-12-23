begin;
\ir _helpers.psql
select plan(11);

-- Fixtures (as postgres): an empty hall and three cars.
delete from showroom_slots;
insert into brands (id, name, slug) values ('90000000-0000-0000-0000-000000000001', 'Spot Brand', 'spot-brand');
insert into car_models (id, brand_id, name, slug, body_type)
  values ('90000000-0000-0000-0000-000000000002', '90000000-0000-0000-0000-000000000001', 'Spot', 'spot', 'coupe');
insert into cars (id, model_id, slug, year, price, condition, fuel_type, is_published)
select ('90000000-0000-0000-0000-00000000001' || i)::uuid, '90000000-0000-0000-0000-000000000002',
       'spot-' || i, 2024, 1000000000, 'new', 'petrol', true
from generate_series(1, 3) i;
insert into showroom_slots (car_id, spot) values
  ('90000000-0000-0000-0000-000000000011', 'T1'), ('90000000-0000-0000-0000-000000000012', 'L2');

select tests.login_as_anon();
select throws_ok($$select place_car('90000000-0000-0000-0000-000000000013', 'T2')$$, '42501', null,
  'anon cannot place cars');

select tests.login_as('khach.a@showroom.test');
select throws_ok($$select place_car('90000000-0000-0000-0000-000000000013', 'T2')$$, '42501', null,
  'a customer cannot place cars');
select lives_ok($$select place_car('90000000-0000-0000-0000-000000000011', null)$$,
  'a customer taking a car out changes nothing');

select tests.login_as('staff@showroom.test');
prepare hall as select right(car_id::text, 1) || ':' || spot from showroom_slots order by car_id;
select results_eq('hall', array['1:T1', '2:L2'], 'the hall is as it was');
select throws_ok($$select place_car('90000000-0000-0000-0000-000000000013', 'T1')$$, '23505', null,
  'a car without a place cannot push another one out');
select throws_ok($$select place_car('90000000-0000-0000-0000-000000000013', 'T99')$$, '23514', null,
  'unknown places are refused');
select lives_ok($$select place_car('90000000-0000-0000-0000-000000000013', 'T2')$$, 'staff fill a free place');
select lives_ok($$select place_car('90000000-0000-0000-0000-000000000011', 'L2')$$, 'staff pick a taken place');
select results_eq('hall', array['1:L2', '2:T1', '3:T2'], 'the two cars traded places');
select place_car('90000000-0000-0000-0000-000000000012', null);
select place_car('90000000-0000-0000-0000-000000000013', 'T2');
select results_eq('hall', array['1:L2', '3:T2'], 'a car leaves the hall; its own place again changes nothing');
select throws_ok($$insert into showroom_slots (car_id, spot) values ('90000000-0000-0000-0000-000000000012', 'T2')$$,
  '23505', null, 'one car per place');

select * from finish();
rollback;
