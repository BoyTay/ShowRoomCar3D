begin;
\ir _helpers.psql
select plan(14);

-- Conversations and messages: the server writes, each side reads -------------------------
insert into conversations (id, customer_id, kind)
  values ('50000000-0000-0000-0000-000000000001', tests.uid('khach.a@showroom.test'), 'staff');
insert into messages (conversation_id, sender_type, sender_id, content)
  values ('50000000-0000-0000-0000-000000000001', 'customer', tests.uid('khach.a@showroom.test'), 'Xin chào');
select throws_ok(format($$insert into conversations (customer_id, kind) values (%L, 'staff')$$,
  tests.uid('khach.a@showroom.test')), '23505', null, 'one conversation with staff per customer');
select throws_ok($$insert into messages (conversation_id, sender_type, content)
  values ('50000000-0000-0000-0000-000000000001', 'customer', '')$$, '23514', null, 'empty message is rejected');

select tests.login_as('khach.a@showroom.test');
select is((select count(*) from messages), 1::bigint, 'customer reads own messages');
select throws_ok(format($$insert into conversations (customer_id, kind) values (%L, 'bot')$$,
  tests.uid('khach.a@showroom.test')), '42501', null, 'customer cannot open a conversation past the server');
select throws_ok(format($$insert into messages (conversation_id, sender_type, sender_id, content)
  values ('50000000-0000-0000-0000-000000000001', 'customer', %L, 'Xin chào')$$,
  tests.uid('khach.a@showroom.test')), '42501', null, 'customer cannot write past the server');
select throws_ok('update messages set read_at = now()', '42501', null, 'customer cannot mark messages past the server');

select tests.login_as('khach.b@showroom.test');
select is((select count(*) from messages), 0::bigint, 'B cannot read A''s messages');
select is((select count(*) from conversations), 0::bigint, 'B cannot see A''s conversation');

select tests.login_as('staff@showroom.test');
select cmp_ok((select count(*) from messages), '>=', 1::bigint, 'staff reads conversations');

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
