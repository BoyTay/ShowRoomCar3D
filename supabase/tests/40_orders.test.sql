begin;
\ir _helpers.psql
\ir _catalog_fixture.psql
select plan(19);

-- Orders are created by the server (service role ~ postgres here).
insert into orders (id, user_id, car_id, total_price, deposit_amount, expires_at) values
  ('40000000-0000-0000-0000-000000000001', tests.uid('khach.a@showroom.test'),
   '30000000-0000-0000-0000-00000000000a', 10000000000, 500000000, now() + interval '15 minutes');
select is((select status::text from cars where id = '30000000-0000-0000-0000-00000000000a'),
  'holding', 'pending order puts the car on hold');

select throws_ok(format($$insert into orders (user_id, car_id, total_price, deposit_amount, expires_at)
  values (%L, '30000000-0000-0000-0000-00000000000a', 10000000000, 500000000, now() + interval '15 minutes')$$,
  tests.uid('khach.b@showroom.test')), '23505', null, 'a car has at most one active order (FR-44)');

update orders set status = 'expired' where id = '40000000-0000-0000-0000-000000000001';
select is((select status::text from cars where id = '30000000-0000-0000-0000-00000000000a'),
  'available', 'expired order releases the car');

select lives_ok(format($$insert into orders (id, user_id, car_id, total_price, deposit_amount, expires_at)
  values ('40000000-0000-0000-0000-000000000002', %L, '30000000-0000-0000-0000-00000000000a',
          10000000000, 500000000, now() + interval '15 minutes')$$,
  tests.uid('khach.b@showroom.test')), 'a released car can be ordered again');

update orders set status = 'deposit_paid' where id = '40000000-0000-0000-0000-000000000002';
select is((select status::text from cars where id = '30000000-0000-0000-0000-00000000000a'),
  'reserved', 'paid deposit reserves the car');
update orders set status = 'completed' where id = '40000000-0000-0000-0000-000000000002';
select is((select status::text from cars where id = '30000000-0000-0000-0000-00000000000a'),
  'sold', 'completed order marks the car sold');

update cars set status = 'sold' where id = '30000000-0000-0000-0000-00000000000b';
insert into orders (id, user_id, car_id, total_price, deposit_amount, status) values
  ('40000000-0000-0000-0000-000000000003', tests.uid('khach.a@showroom.test'),
   '30000000-0000-0000-0000-00000000000b', 12000000000, 600000000, 'cancelled');
select is((select status::text from cars where id = '30000000-0000-0000-0000-00000000000b'),
  'sold', 'an inactive order never overwrites a manually sold car');

select throws_ok(format($$insert into orders (user_id, car_id, total_price, deposit_amount)
  values (%L, '30000000-0000-0000-0000-00000000000a', 1000, 50)$$,
  tests.uid('khach.a@showroom.test')), '23514', null, 'pending order needs expires_at');
select throws_ok(format($$insert into orders (user_id, car_id, total_price, deposit_amount, status)
  values (%L, '30000000-0000-0000-0000-00000000000a', 1000, 2000, 'cancelled')$$,
  tests.uid('khach.a@showroom.test')), '23514', null, 'deposit cannot exceed total');

insert into payments (order_id, provider, transaction_ref, amount, status) values
  ('40000000-0000-0000-0000-000000000002', 'vnpay', 'TX-1', 500000000, 'succeeded');
insert into webhook_events (provider, event_id, payload) values ('vnpay', 'EV-1', '{}');
select throws_ok($$insert into webhook_events (provider, event_id, payload) values ('vnpay', 'EV-1', '{}')$$,
  '23505', null, 'duplicate webhook event is rejected');

-- Customers ---------------------------------------------------------------------
select tests.login_as('khach.b@showroom.test');
select is((select count(*) from orders), 1::bigint, 'B sees only own orders');
select is((select count(*) from payments), 1::bigint, 'B sees payments of own orders');
select throws_ok(format($$insert into orders (user_id, car_id, total_price, deposit_amount, expires_at)
  values (%L, '30000000-0000-0000-0000-00000000000b', 1000, 50, now())$$,
  tests.uid('khach.b@showroom.test')), '42501', null, 'customers cannot insert orders directly');
select throws_ok($$insert into payments (order_id, provider, transaction_ref, amount)
  values ('40000000-0000-0000-0000-000000000002', 'vnpay', 'TX-2', 1)$$, '42501', null,
  'customers cannot insert payments');

select tests.login_as('khach.a@showroom.test');
select is((select count(*) from payments), 0::bigint, 'A does not see B''s payments');

select tests.login_as('admin@showroom.test');
select throws_ok($$select count(*) from webhook_events$$, '42501', null, 'webhook_events is server-only');

-- Settings --------------------------------------------------------------------------
select tests.login_as_anon();
select is((select value from app_settings where key = 'deposit_rate'), '0.05'::jsonb, 'anon reads deposit rate');
select tests.login_as('staff@showroom.test');
select is(tests.affected($$update app_settings set value = '0.5' where key = 'deposit_rate'$$), 0::bigint,
  'staff cannot change settings');
select tests.login_as('admin@showroom.test');
select is(tests.affected($$update app_settings set value = '0.06' where key = 'deposit_rate'$$), 1::bigint,
  'admin changes settings');

select * from finish();
rollback;
