begin;
\ir _helpers.psql
\ir _catalog_fixture.psql
select plan(39);

create temp table ids as select
  tests.uid('khach.a@showroom.test') as a, tests.uid('khach.b@showroom.test') as b,
  '30000000-0000-0000-0000-00000000000a'::uuid as x,
  '30000000-0000-0000-0000-00000000000b'::uuid as y;
create temp table got (step text primary key, result text, order_id uuid, ref text);
create function pg_temp.order_of(p_step text) returns uuid language sql as
  $$ select order_id from got where step = p_step $$;
create function pg_temp.pay(p_ref text, p_amount bigint, p_ok boolean, p_event text) returns text
language sql as $$ select result from public.settle_payment('vnpay', p_ref, p_amount, p_ok, p_event, '{}') $$;

-- High enough to leave the amounts below alone; 44 tests the ceiling.
update app_settings set value = '1000000000' where key = 'max_deposit';

-- Create -------------------------------------------------------------------------
insert into got select 'a-x', c.result, c.order_id from ids, create_deposit_order(a, x) c;
select is((select result from got where step = 'a-x'), 'created', 'a free car can be ordered');
select is((select deposit_amount from orders where id = pg_temp.order_of('a-x')), 500000000::bigint, 'the deposit is 5% of the stored price');
select is((select expires_at - created_at from orders where id = pg_temp.order_of('a-x')), interval '15 minutes', 'the car is held for 15 minutes');
select isnt((select policy_accepted_at from orders where id = pg_temp.order_of('a-x')), null, 'when the terms were accepted is kept');
select is((select status::text from cars, ids where id = x), 'holding', 'the car is held');
select results_eq($$select c.result, c.order_id from ids, create_deposit_order(a, x) c$$,
  $$select 'existing'::text, pg_temp.order_of('a-x')$$, 'asking again gives the same order');
select is((select c.result from ids, create_deposit_order(a, y) c), 'other_pending', 'one waiting order per customer');
select is((select c.result from ids, create_deposit_order(b, x) c), 'unavailable', 'a held car is not given to someone else');
select is((select c.result from ids, create_deposit_order(b, gen_random_uuid()) c), 'unavailable', 'an unknown car');

update cars set is_published = false where id = (select y from ids);
select is((select c.result from ids, create_deposit_order(b, y) c), 'unavailable', 'a hidden car');
update cars set is_published = true where id = (select y from ids);

-- Pay ------------------------------------------------------------------------------
select is((select count(*) from ids, start_payment(b, pg_temp.order_of('a-x'), 'vnpay')), 0::bigint, 'nobody pays the order of someone else');
insert into got select 'pay-1', 'p', p.order_id, p.transaction_ref from ids, start_payment(a, pg_temp.order_of('a-x'), 'vnpay') p;
insert into got select 'pay-2', 'p', p.order_id, p.transaction_ref from ids, start_payment(a, pg_temp.order_of('a-x'), 'vnpay') p;
select isnt((select ref from got where step = 'pay-1'), (select ref from got where step = 'pay-2'), 'every visit to the gateway has its own reference');
select is(pg_temp.pay('nope', 500000000, true, 'e0'), 'not_found', 'an unknown reference');
select is(pg_temp.pay((select ref from got where step = 'pay-1'), 1, true, 'e1'), 'amount_mismatch', 'a wrong amount');
select is((select status::text from orders where id = pg_temp.order_of('a-x')), 'pending_payment', '... changes nothing');
select is(pg_temp.pay((select ref from got where step = 'pay-1'), 500000000, false, 'e2'), 'failed', 'a refused payment');
select is((select status::text from orders where id = pg_temp.order_of('a-x')), 'pending_payment', '... leaves time to try again');
select is(pg_temp.pay((select ref from got where step = 'pay-2'), 500000000, true, 'e3'), 'paid', 'a payment that went through');
select is((select status::text from orders where id = pg_temp.order_of('a-x')), 'deposit_paid', '... pays the deposit');
select is((select status::text from cars, ids where id = x), 'reserved', '... and reserves the car');
select isnt((select paid_at from orders where id = pg_temp.order_of('a-x')), null, '... and starts the 24 hours');
select is((select count(*) from notifications, ids where user_id = a and type = 'deposit_paid'), 1::bigint, '... and tells the customer');
select is(pg_temp.pay((select ref from got where step = 'pay-2'), 500000000, true, 'e3'), 'already', 'the same answer twice');
select is(pg_temp.pay((select ref from got where step = 'pay-2'), 500000000, false, 'e4'), 'already', 'a refusal after a success');
select is((select count(*) from notifications, ids where user_id = a and type = 'deposit_paid'), 1::bigint, '... nobody is told twice');
select is(pg_temp.pay((select ref from got where step = 'pay-1'), 500000000, true, 'e5'), 'refund_due', 'paying a second time');
select is((select refund_due from payments where transaction_ref = (select ref from got where step = 'pay-1')), true, '... is marked for a refund');
select is((select count(*) from ids, start_payment(a, pg_temp.order_of('a-x'), 'vnpay')), 0::bigint, 'a paid order takes no more payments');

-- Expiry ----------------------------------------------------------------------------
insert into got select 'b-y', c.result, c.order_id from ids, create_deposit_order(b, y) c;
insert into got select 'pay-3', 'p', p.order_id, p.transaction_ref from ids, start_payment(b, pg_temp.order_of('b-y'), 'vnpay') p;
select is(private.expire_orders(), 0, 'an order in time stays');
update orders set expires_at = now() - interval '1 second' where id = pg_temp.order_of('b-y');
select is(private.expire_orders(), 1, 'an overdue order expires');
select is((select status::text from cars, ids where id = y), 'available', '... and frees the car');
select is(pg_temp.pay((select ref from got where step = 'pay-3'), 600000000, true, 'e6'), 'paid', 'late money is kept while the car is free');
select is((select status::text from cars, ids where id = y), 'reserved', '... and reserves it');

update orders set status = 'cancelled' where id = pg_temp.order_of('b-y');
insert into got select 'b-y2', c.result, c.order_id from ids, create_deposit_order(b, y) c;
insert into got select 'pay-4', 'p', p.order_id, p.transaction_ref from ids, start_payment(b, pg_temp.order_of('b-y2'), 'vnpay') p;
update orders set expires_at = now() - interval '1 second' where id = pg_temp.order_of('b-y2');
select is((select c.result from ids, create_deposit_order(tests.uid('staff@showroom.test'), y) c), 'created', 'an overdue order does not hold the car until the job runs');
select is(pg_temp.pay((select ref from got where step = 'pay-4'), 600000000, true, 'e7'), 'refund_due', 'late money is refunded once the car is taken');

-- Cancel ------------------------------------------------------------------------------
insert into got select 's-y', 'x', id from orders, ids where car_id = y and status = 'pending_payment';
select is((select cancel_pending_order(a, pg_temp.order_of('s-y')) from ids), false, 'nobody cancels the order of someone else');
select is(cancel_pending_order(tests.uid('staff@showroom.test'), pg_temp.order_of('s-y')), true, 'a waiting order can be cancelled');
select is((select cancel_pending_order(a, pg_temp.order_of('a-x')) from ids), false, 'a paid one cannot, not this way');

-- Privileges ----------------------------------------------------------------------------
select tests.login_as('khach.a@showroom.test');
select throws_ok($$select * from public.settle_payment('vnpay', 'x', 1, true, 'e', '{}')$$,
  '42501', null, 'customers cannot settle payments');
select tests.logout();

select * from finish();
rollback;
