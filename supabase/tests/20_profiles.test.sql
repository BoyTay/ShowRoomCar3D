begin;
\ir _helpers.psql
select plan(15);

-- Signup trigger ---------------------------------------------------------------
insert into auth.users (id, email, raw_user_meta_data, aud, role) values
  ('10000000-0000-0000-0000-000000000001', 'new.email@showroom.test',
   '{"full_name": "Test", "terms_version": "2026-12"}', 'authenticated', 'authenticated'),
  ('10000000-0000-0000-0000-000000000002', 'sneaky@showroom.test',
   '{"full_name": "Sneaky", "role": "admin"}', 'authenticated', 'authenticated'),
  ('10000000-0000-0000-0000-000000000003', 'google@showroom.test',
   '{"name": "Google User", "avatar_url": "https://example.test/a.png"}', 'authenticated', 'authenticated');

select results_eq(
  $$select role::text, full_name, terms_version, terms_accepted_at is not null
    from profiles where id = '10000000-0000-0000-0000-000000000001'$$,
  $$values ('customer', 'Test', '2026-12', true)$$,
  'email signup creates a customer profile with consent recorded');

select is((select role::text from profiles where id = '10000000-0000-0000-0000-000000000002'),
  'customer', 'role in user metadata is ignored');

select results_eq(
  $$select full_name, avatar_url, terms_version is null
    from profiles where id = '10000000-0000-0000-0000-000000000003'$$,
  $$values ('Google User', 'https://example.test/a.png', true)$$,
  'OAuth signup takes name and avatar, records no consent');

update auth.users set email = 'renamed@showroom.test' where id = '10000000-0000-0000-0000-000000000001';
select is((select email from profiles where id = '10000000-0000-0000-0000-000000000001'),
  'renamed@showroom.test', 'email change is synced to profiles');

-- Customer ---------------------------------------------------------------------
select tests.login_as('khach.a@showroom.test');
select is((select count(*) from profiles), 1::bigint, 'customer sees only own profile');
select is(tests.affected(format($$update profiles set full_name = 'A2' where id = %L$$,
  tests.uid('khach.a@showroom.test'))), 1::bigint, 'customer updates own profile');
select is(tests.affected(format($$update profiles set full_name = 'hacked' where id = %L$$,
  tests.uid('khach.b@showroom.test'))), 0::bigint, 'customer cannot update another profile');
select throws_ok(format($$update profiles set role = 'admin' where id = %L$$,
  tests.uid('khach.a@showroom.test')), '42501', null, 'customer cannot change own role');
select throws_ok($$insert into profiles (id, email) values (gen_random_uuid(), 'x@y.z')$$,
  '42501', null, 'customer cannot insert profiles');

-- Staff ------------------------------------------------------------------------
select tests.login_as('staff@showroom.test');
select cmp_ok((select count(*) from profiles), '>=', 4::bigint, 'staff reads all profiles');
select throws_ok(format($$update profiles set role = 'admin' where id = %L$$,
  tests.uid('staff@showroom.test')), '42501', null, 'staff cannot change own role');

-- Anonymous --------------------------------------------------------------------
select tests.login_as_anon();
select throws_ok($$select count(*) from profiles$$, '42501', null, 'anon cannot read profiles');

-- Service role (postgres) ------------------------------------------------------
select tests.logout();
select lives_ok(format($$update profiles set role = 'staff' where id = %L$$,
  tests.uid('khach.b@showroom.test')), 'service role can change roles');
select throws_ok(format($$update profiles set role = 'customer' where id = %L$$,
  tests.uid('admin@showroom.test')), 'P0001', 'last_admin', 'cannot demote the last admin');
select lives_ok(format($$update profiles set role = 'admin' where id = %L$$,
  tests.uid('staff@showroom.test')), 'a second admin can be added');

select * from finish();
rollback;
