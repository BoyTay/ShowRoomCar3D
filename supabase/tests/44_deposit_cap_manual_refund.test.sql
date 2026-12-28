begin;
\ir _helpers.psql
\ir _catalog_fixture.psql
select plan(20);

create temp table ids as select
  tests.uid('khach.a@showroom.test') as a, tests.uid('khach.b@showroom.test') as b,
  tests.uid('staff@showroom.test') as s,
  '30000000-0000-0000-0000-00000000000a'::uuid as x;
create temp table o (step text primary key, id uuid);
create function pg_temp.o(p_step text) returns uuid language sql as $$ select id from o where step = p_step $$;
create function pg_temp.pay() returns public.payments language sql as
  $$ select * from payments where order_id = pg_temp.o('one') $$;

-- The ceiling: car x costs 10 billion ------------------------------------------------
select is((select value from app_settings where key = 'max_deposit'), '50000000'::jsonb, 'the ceiling is there after the migration');
insert into o select 'one', c.order_id from ids, create_deposit_order(a, x) c;
select is((select deposit_amount from orders where id = pg_temp.o('one')), 50000000::bigint, 'the deposit stops at the ceiling');
select is(cancel_pending_order((select a from ids), pg_temp.o('one')), true, '(cancelled)');
update app_settings set value = '600000000' where key = 'max_deposit';
update o set id = (select c.order_id from ids, create_deposit_order(a, x) c);
select is((select deposit_amount from orders where id = pg_temp.o('one')), 500000000::bigint, 'below it, the rate counts');
select throws_ok($$update app_settings set value = '0' where key = 'max_deposit'$$, '23514', null, 'no ceiling of nothing');
select throws_ok($$update app_settings set value = '1500000.5' where key = 'max_deposit'$$, '23514', null, 'whole dong');
select throws_ok($$update app_settings set value = '"50000000"' where key = 'max_deposit'$$, '23514', null, 'a number');

-- Refunded by hand --------------------------------------------------------------------
select settle_payment('vnpay', p.transaction_ref, p.amount, true, 'e', '{}')
from ids, start_payment(a, pg_temp.o('one'), 'vnpay') p;
select is((select record_refund((pg_temp.pay()).id, s, 'FT1') from ids), false, 'a kept deposit is not recorded as refunded');
select cancel_order(pg_temp.o('one'), a, 'customer') from ids;
select is((select count(*) from begin_refund((pg_temp.pay()).id)), 1::bigint, 'VNPay is being asked');
select is((select record_refund((pg_temp.pay()).id, s, 'FT1') from ids), false, '... so nothing is recorded meanwhile');
select finish_refund((pg_temp.pay()).id, a, 'no_answer', '{}') from ids;
select throws_ok($$select record_refund((pg_temp.pay()).id, s, '  ') from ids$$, '23514', null, 'a number is needed');
select is((select record_refund((pg_temp.pay()).id, s, ' FT1 ') from ids), true, 'staff record the refund');
select results_eq($$select p.status::text, p.refund_due, p.refund_error, p.refund_reference from pg_temp.pay() p$$,
  $$values ('refunded'::text, false, null::text, 'FT1'::text)$$, '... the payment is refunded');
select is((select status::text from orders where id = pg_temp.o('one')), 'refunded', '... and the order');
select is((select count(*) from notifications, ids where user_id = a and type = 'deposit_refunded'), 1::bigint, '... and the customer is told');
select is((select details ->> 'reference' from audit_logs, ids where action = 'payment.refunded_by_hand' and actor_id = s and entity_id = (pg_temp.pay()).id::text), 'FT1', '... and who did it is logged');
select is((select record_refund((pg_temp.pay()).id, s, 'FT2') from ids), false, 'twice is once');
select is((select count(*) from begin_refund((pg_temp.pay()).id)), 0::bigint, '... and VNPay is not asked any more');

select tests.login_as('khach.a@showroom.test');
select throws_ok($$select public.record_refund(gen_random_uuid(), null, 'x')$$, '42501', null, 'customers cannot call it');
select results_eq($$select refund_reference from payments where refund_reference is not null$$, $$values ('FT1'::text)$$, '... but read their own number');
select tests.logout();

select * from finish();
rollback;
