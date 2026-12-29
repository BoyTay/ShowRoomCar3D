begin;
\ir _helpers.psql
select plan(14);

-- Conversations and messages -----------------------------------------------------------
select tests.login_as('khach.a@showroom.test');
select lives_ok(format($$insert into conversations (id, customer_id, kind)
  values ('50000000-0000-0000-0000-000000000001', %L, 'staff')$$, tests.uid('khach.a@showroom.test')),
  'customer opens own conversation');
select throws_ok(format($$insert into conversations (customer_id, kind) values (%L, 'staff')$$,
  tests.uid('khach.b@showroom.test')), '42501', null, 'customer cannot open a conversation for someone else');
select lives_ok(format($$insert into messages (conversation_id, sender_type, sender_id, content)
  values ('50000000-0000-0000-0000-000000000001', 'customer', %L, 'Xin chào')$$,
  tests.uid('khach.a@showroom.test')), 'customer writes in own conversation');
select throws_ok(format($$insert into messages (conversation_id, sender_type, sender_id, content)
  values ('50000000-0000-0000-0000-000000000001', 'staff', %L, 'giả nhân viên')$$,
  tests.uid('khach.a@showroom.test')), '42501', null, 'customer cannot post as staff');
select throws_ok(format($$insert into messages (conversation_id, sender_type, sender_id, content)
  values ('50000000-0000-0000-0000-000000000001', 'customer', %L, '')$$,
  tests.uid('khach.a@showroom.test')), '23514', null, 'empty message is rejected');

select tests.login_as('khach.b@showroom.test');
select is((select count(*) from messages), 0::bigint, 'B cannot read A''s messages');
select throws_ok(format($$insert into messages (conversation_id, sender_type, sender_id, content)
  values ('50000000-0000-0000-0000-000000000001', 'customer', %L, 'xen ngang')$$,
  tests.uid('khach.b@showroom.test')), '42501', null, 'B cannot write into A''s conversation');

select tests.login_as('staff@showroom.test');
select cmp_ok((select count(*) from messages), '>=', 1::bigint, 'staff reads conversations');
select lives_ok(format($$insert into messages (conversation_id, sender_type, sender_id, content)
  values ('50000000-0000-0000-0000-000000000001', 'staff', %L, 'Chào anh')$$,
  tests.uid('staff@showroom.test')), 'staff replies');

-- Exchange rates ---------------------------------------------------------------------
select tests.logout();
insert into exchange_rates (currency, rate_per_vnd, fetched_at, source) values ('USD', 0.0000393, now(), 'test');
select tests.login_as_anon();
select cmp_ok((select count(*) from exchange_rates), '>=', 1::bigint, 'anon reads exchange rates');
select tests.login_as('khach.a@showroom.test');
select throws_ok($$insert into exchange_rates (currency, rate_per_vnd, fetched_at, source)
  values ('EUR', 1, now(), 'x')$$, '42501', null, 'customers cannot write exchange rates');

-- Audit logs --------------------------------------------------------------------------
select tests.logout();
insert into audit_logs (actor_id, action, entity) values (tests.uid('admin@showroom.test'), 'test', 'profiles');
select tests.login_as('staff@showroom.test');
select is((select count(*) from audit_logs), 0::bigint, 'staff cannot read audit logs');
select tests.login_as('admin@showroom.test');
select cmp_ok((select count(*) from audit_logs), '>=', 1::bigint, 'admin reads audit logs');

-- Whole schema -------------------------------------------------------------------------
select is((select count(*)::int from pg_tables where schemaname = 'public'), 23,
  'schema has the 22 SRS tables and rate_limits');

select * from finish();
rollback;
