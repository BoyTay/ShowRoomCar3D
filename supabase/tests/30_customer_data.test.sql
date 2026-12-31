begin;
\ir _helpers.psql
\ir _catalog_fixture.psql
select plan(18);

-- Favorites and saved configs ------------------------------------------------------
select tests.login_as('khach.a@showroom.test');
select lives_ok(format($$insert into favorites (user_id, car_id) values (%L, '30000000-0000-0000-0000-00000000000a')$$,
  tests.uid('khach.a@showroom.test')), 'customer adds own favorite');
select throws_ok(format($$insert into favorites (user_id, car_id) values (%L, '30000000-0000-0000-0000-00000000000b')$$,
  tests.uid('khach.b@showroom.test')), '42501', null, 'customer cannot add a favorite for someone else');
select lives_ok(format($$insert into saved_configs (user_id, car_id, options_json, total_price)
  values (%L, '30000000-0000-0000-0000-00000000000a', '{}', 10000000000)$$,
  tests.uid('khach.a@showroom.test')), 'customer saves own config');

-- Test drives (booking itself: 43_test_drives) ------------------------------------------
select tests.logout();
insert into test_drive_bookings (user_id, car_id, scheduled_at, ends_at)
  values (tests.uid('khach.a@showroom.test'), '30000000-0000-0000-0000-00000000000a',
          '2027-01-11 10:00+07', '2027-01-11 11:00+07');
select throws_ok($$insert into test_drive_bookings (user_id, car_id, scheduled_at, ends_at)
  values (tests.uid('khach.b@showroom.test'), '30000000-0000-0000-0000-00000000000a',
          '2027-01-11 10:30+07', '2027-01-11 11:30+07')$$,
  '23P01', null, 'overlapping booking on the same car is rejected');

select tests.login_as('khach.a@showroom.test');
select is((select count(*) from test_drive_bookings), 1::bigint, 'A sees own booking');
select throws_ok($$update test_drive_bookings set status = 'confirmed'$$, '42501', null,
  'customer cannot confirm own booking');

select tests.login_as('khach.b@showroom.test');
select is((select count(*) from favorites), 0::bigint, 'B does not see A''s favorites');
select is((select count(*) from saved_configs), 0::bigint, 'B does not see A''s configs');
select is((select count(*) from test_drive_bookings), 0::bigint, 'B does not see A''s bookings');

select tests.login_as('staff@showroom.test');
select cmp_ok((select count(*) from test_drive_bookings), '>=', 1::bigint, 'staff sees all bookings');
select throws_ok($$update test_drive_bookings set status = 'confirmed'$$, '42501', null,
  'staff decide through the server');
select is((select count(*) from favorites where user_id = tests.uid('khach.a@showroom.test')), 1::bigint,
  'staff sees customer favorites');

-- Inquiries ------------------------------------------------------------------------
select tests.login_as_anon();
select throws_ok($$insert into inquiries (car_id, name, email, message)
  values ('30000000-0000-0000-0000-00000000000a', 'Khách', 'k@example.test', 'Xe còn không?')$$,
  '42501', null, 'inquiries come in through the server, which counts them');
select throws_ok($$select count(*) from inquiries$$, '42501', null, 'anon cannot read inquiries');
select tests.logout();
insert into inquiries (car_id, name, email, message)
  values ('30000000-0000-0000-0000-00000000000a', 'Khách', 'k@example.test', 'Xe còn không?');
select tests.login_as('staff@showroom.test');
select cmp_ok((select count(*) from inquiries), '>=', 1::bigint, 'staff reads inquiries');

-- Reviews -------------------------------------------------------------------------
select tests.login_as('khach.a@showroom.test');
select throws_ok(format($$insert into reviews (user_id, car_id, rating, is_approved)
  values (%L, '30000000-0000-0000-0000-00000000000a', 5, true)$$,
  tests.uid('khach.a@showroom.test')), '42501', null, 'customer cannot self-approve a review');

-- Notifications ----------------------------------------------------------------------
select tests.logout();
insert into notifications (user_id, type) values (tests.uid('khach.a@showroom.test'), 'test');
select tests.login_as('khach.a@showroom.test');
select is(tests.affected($$update notifications set read_at = now()$$), 1::bigint,
  'customer marks own notification read');
select throws_ok($$update notifications set type = 'spoofed'$$, '42501', null,
  'customer cannot change notification type');

select * from finish();
rollback;
