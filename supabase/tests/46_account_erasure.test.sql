begin;
\ir _helpers.psql
\ir _catalog_fixture.psql
select plan(26);

create temp table ids as select
  tests.uid('khach.a@showroom.test') as a, tests.uid('khach.b@showroom.test') as b,
  tests.uid('staff@showroom.test') as s, tests.uid('admin@showroom.test') as ad,
  '30000000-0000-0000-0000-00000000000a'::uuid as x;
grant select on ids to authenticated, anon;
delete from payments where order_id in (select o.id from orders o, ids where o.user_id in (a, b));
delete from orders where user_id in (select a from ids union select b from ids);

-- Who may ask -------------------------------------------------------------------------
select tests.login_as('khach.a@showroom.test');
select throws_ok('select request_erasure(a) from ids', '42501', null, 'customers go through the server');
select throws_ok('select erase_account(a, a) from ids', '42501', null, '... also to erase');
select throws_ok('update profiles set deletion_requested_at = now() where id = (select a from ids)',
  '42501', null, '... and cannot write the column');
select tests.logout();
select is(request_erasure(s), 'staff', 'staff give up the role first') from ids;
select is(erase_account(a, ad), 'not_requested', 'nothing is erased unasked') from ids;

-- Ask, take back ----------------------------------------------------------------------
select is(request_erasure(a), 'requested', 'a customer asks') from ids;
update profiles set deletion_requested_at = '2026-01-01' where id = (select a from ids);
select is(request_erasure(a), 'requested', '... twice') from ids;
select is((select deletion_requested_at from profiles, ids where id = a), '2026-01-01'::timestamptz, '... the first time counts');
select is(withdraw_erasure(a), true, '... and takes it back') from ids;
select is(erase_account(a, ad), 'not_requested', '... which stops the admin') from ids;

-- What stands in the way --------------------------------------------------------------
select request_erasure(a) from ids;
insert into orders (id, user_id, car_id, total_price, deposit_amount, status, expires_at)
  select '40000000-0000-0000-0000-0000000000e1', a, x, 1000, 50, 'deposit_paid', now() from ids;
insert into payments (order_id, provider, transaction_ref, amount, status)
  values ('40000000-0000-0000-0000-0000000000e1', 'test', 'erase-1', 50, 'succeeded');
select is(erase_account(a, ad), 'order', 'not while a car is reserved') from ids;
update orders set status = 'cancelled' where id = '40000000-0000-0000-0000-0000000000e1';
update payments set refund_due = true where transaction_ref = 'erase-1';
select is(erase_account(a, ad), 'refund', '... or money is owed') from ids;
select is(request_erasure(a), 'refund', '... which the customer hears when asking') from ids;
update payments set refund_due = false, status = 'refunded' where transaction_ref = 'erase-1';

-- With an order: emptied ---------------------------------------------------------------
insert into favorites (user_id, car_id) select a, x from ids;
insert into notifications (user_id, type) select a, 'x' from ids;
insert into inquiries (name, email, message) values ('A', 'Khach.A@showroom.test', 'Xin chào');
select is(erase_account(a, ad), 'erased', 'then it goes through') from ids;
select results_eq('select email, full_name, phone, avatar_url, deletion_requested_at, erased_at is not null from profiles, ids where id = a',
  $$select 'erased-' || a || '@showroom.invalid', null::text, null::text, null::text, null::timestamptz, true from ids$$,
  'the profile says nothing about the person');
select results_eq('select email::text, encrypted_password::text, raw_user_meta_data, banned_until > now() from auth.users, ids where id = a',
  $$select 'erased-' || a || '@showroom.invalid', '', '{}'::jsonb, true from ids$$, '... nor does the login, which is closed');
select is((select count(*) from auth.identities, ids where user_id = a), 0::bigint, '... Google included');
select is((select count(*) from favorites, ids where user_id = a)
  + (select count(*) from notifications, ids where user_id = a)
  + (select count(*) from inquiries where lower(email) = 'khach.a@showroom.test'), 0::bigint, 'what they left is gone');
select is((select count(*) from orders o join payments p on p.order_id = o.id, ids where o.user_id = a), 1::bigint, 'the order and its payment stay');
select is(erase_account(a, ad), 'not_requested', 'once is enough') from ids;
select is(request_erasure(a), 'not_found', 'nobody asks for an erased account') from ids;
select set_config('request.jwt.claims', json_build_object('sub', a, 'role', 'authenticated')::text, true),
  set_config('role', 'authenticated', true) from ids;
select is(tests.affected($$update profiles set full_name = 'A' where id = (select a from ids)$$), 0::bigint, 'a session still open cannot fill it again');
select tests.logout();

-- Without an order: gone -----------------------------------------------------------------
select request_erasure(b) from ids;
select is(erase_account(b, ad), 'erased', 'another customer') from ids;
select is((select count(*) from auth.users, ids where id = b), 0::bigint, '... leaves nothing behind');
select is((select count(*) from profiles, ids where id = b), 0::bigint, '... no profile either');
select results_eq($$select details from audit_logs, ids where action = 'account.erased' and entity_id in (a::text, b::text) order by id$$,
  $$values ('{"orders_kept": true}'::jsonb), ('{"orders_kept": false}'::jsonb)$$, 'both are on record, without names');

select * from finish();
rollback;
