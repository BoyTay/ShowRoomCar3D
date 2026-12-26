begin;
\ir _helpers.psql
\ir _catalog_fixture.psql
select plan(38);

create temp table ids as select
  tests.uid('khach.a@showroom.test') as a, tests.uid('khach.b@showroom.test') as b,
  tests.uid('staff@showroom.test') as s,
  '30000000-0000-0000-0000-00000000000a'::uuid as x;
create temp table o (step text primary key, id uuid, pay uuid);
-- An order of p_user on car x, paid.
create function pg_temp.paid(p_step text, p_user uuid) returns void language plpgsql as $$
declare v_order uuid; v_pay public.payments;
begin
  select c.order_id into v_order from ids, create_deposit_order(p_user, x) c;
  select * into v_pay from start_payment(p_user, v_order, 'vnpay');
  perform settle_payment('vnpay', v_pay.transaction_ref, v_pay.amount, true, p_step, '{}');
  insert into o values (p_step, v_order, v_pay.id);
end $$;
create function pg_temp.o(p_step text) returns uuid language sql as $$ select id from o where step = p_step $$;
create function pg_temp.p(p_step text) returns uuid language sql as $$ select pay from o where step = p_step $$;
create function pg_temp.st(p_step text) returns text language sql as $$ select status::text from orders where id = pg_temp.o(p_step) $$;
create function pg_temp.car() returns text language sql as $$ select status::text from cars, ids where id = x $$;

-- The customer, in time -------------------------------------------------------------
select pg_temp.paid('one', a) from ids;
select is((select c.result from ids, cancel_order(pg_temp.o('one'), b, 'customer') c), 'not_found', 'nobody cancels the order of someone else');
select is((select count(*) from begin_refund(pg_temp.p('one'))), 0::bigint, 'a kept deposit is not given back');
select results_eq($$select c.result, c.refund from ids, cancel_order(pg_temp.o('one'), a, 'customer', null, true) c$$,
  $$values ('cancelled'::text, true)$$, 'within 24 hours the deposit goes back');
select is(pg_temp.car(), 'available', '... and the car is free');
select is((select refund_due from payments where id = pg_temp.p('one')), true, '... the refund is due');
select is((select cancelled_by from orders where id = pg_temp.o('one')), 'customer', '... who cancelled is kept');
select is((select count(*) from audit_logs, ids where action = 'order.cancelled' and entity_id = pg_temp.o('one')::text and actor_id = a), 1::bigint, '... and logged');
select is((select c.result from ids, cancel_order(pg_temp.o('one'), a, 'customer') c), 'closed', 'twice is once');

-- The refund -------------------------------------------------------------------------
select is((select count(*) from begin_refund(pg_temp.p('one'))), 1::bigint, 'a refund starts');
select is((select count(*) from begin_refund(pg_temp.p('one'))), 0::bigint, '... for one caller at a time');
select is((select finish_refund(pg_temp.p('one'), a, '99', '{}') from ids), true, 'the gateway refuses');
select is((select refund_error from payments where id = pg_temp.p('one')), '99', '... why is kept');
select is(pg_temp.st('one'), 'cancelled', '... the order waits');

-- Someone else has the car by the time the money goes back.
select pg_temp.paid('two', b) from ids;
select is(pg_temp.car(), 'reserved', 'the next customer reserves the car');
select is((select count(*) from begin_refund(pg_temp.p('one'))), 1::bigint, 'after a refusal it can be tried again');
select is((select finish_refund(pg_temp.p('one'), s, null, '{}') from ids), true, 'the gateway takes it');
select is(pg_temp.st('one'), 'refunded', '... the order is refunded');
select is(pg_temp.car(), 'reserved', '... and the car stays with the next customer');
select is((select status::text from payments where id = pg_temp.p('one')), 'refunded', '... the payment too');
select is((select finish_refund(pg_temp.p('one'), s, null, '{}') from ids), false, 'an answer twice changes nothing');
select is((select count(*) from notifications, ids where user_id = a and type = 'deposit_refunded'), 1::bigint, 'the customer is told once');
select is((select count(*) from audit_logs where action in ('payment.refunded', 'payment.refund_failed') and entity_id = pg_temp.p('one')::text), 2::bigint, 'both answers are logged');

-- The customer, too late --------------------------------------------------------------
update orders set paid_at = now() - interval '24 hours' where id = pg_temp.o('two');
select is((select c.result from ids, cancel_order(pg_temp.o('two'), b, 'customer', null, true) c), 'too_late', 'told of a refund that ran out, they are asked again');
select is(pg_temp.st('two'), 'deposit_paid', '... and the order stays');
select results_eq($$select c.result, c.refund from ids, cancel_order(pg_temp.o('two'), b, 'customer') c$$,
  $$values ('cancelled'::text, false)$$, 'after 24 hours they can still cancel');
select is((select refund_due from payments where id = pg_temp.p('two')), false, '... without the deposit');

-- The showroom ----------------------------------------------------------------------------
select pg_temp.paid('three', a) from ids;
update orders set paid_at = now() - interval '9 days' where id = pg_temp.o('three');
select is((select c.refund from ids, cancel_order(pg_temp.o('three'), s, 'showroom', ' Xe bị xước ') c), true, 'the showroom always gives it back');
select is((select cancel_reason from orders where id = pg_temp.o('three')), 'Xe bị xước', '... with its reason');
select is((select count(*) from notifications, ids where user_id = a and type = 'order_cancelled'), 1::bigint, '... and tells the customer');

insert into o select 'four', c.order_id from ids, create_deposit_order(a, x) c;
select is((select c.result from ids, cancel_order(pg_temp.o('four'), a, 'customer') c), 'closed', 'a waiting order is not cancelled by its customer this way');
select results_eq($$select c.result, c.refund from ids, cancel_order(pg_temp.o('four'), s, 'showroom') c$$,
  $$values ('cancelled'::text, false)$$, 'the showroom can cancel a waiting order');

-- Sold ---------------------------------------------------------------------------------------
select is((select c.result from ids, complete_order(pg_temp.o('four'), s) c), 'closed', 'only a paid order is completed');
select pg_temp.paid('five', a) from ids;
select is((select c.result from ids, complete_order(pg_temp.o('five'), s) c), 'completed', 'a paid order is completed');
select is(pg_temp.car(), 'sold', '... and its car sold');

-- Settings and privileges --------------------------------------------------------------------------
select throws_ok($$update app_settings set value = '0.9' where key = 'deposit_rate'$$, '23514', null, 'no deposit of 90%');
select throws_ok($$update app_settings set value = '"15"' where key = 'hold_minutes'$$, '23514', null, 'minutes are a number');
select tests.login_as('khach.a@showroom.test');
select throws_ok($$select * from public.cancel_order(gen_random_uuid(), gen_random_uuid(), 'showroom')$$, '42501', null, 'customers cannot call it themselves');
select throws_ok($$select public.finish_refund(gen_random_uuid(), null, null, '{}')$$, '42501', null, '... nor record refunds');
select tests.logout();

select * from finish();
rollback;
