begin;
\ir _helpers.psql
\ir _catalog_fixture.psql
select plan(38);

create temp table ids as select
  tests.uid('khach.a@showroom.test') as a, tests.uid('khach.b@showroom.test') as b,
  tests.uid('staff@showroom.test') as s,
  '30000000-0000-0000-0000-00000000000a'::uuid as x,
  '30000000-0000-0000-0000-00000000000b'::uuid as y;
update cars set is_published = true, status = 'available' where id in (select x from ids union select y from ids);
-- The n-th working day from tomorrow, at an hour in Vietnam.
create function pg_temp.at(p_n int, p_hour numeric) returns timestamptz language sql as $$
  select (d::date + make_interval(mins => (p_hour * 60)::int)) at time zone 'Asia/Ho_Chi_Minh'
  from generate_series((now() at time zone 'Asia/Ho_Chi_Minh')::date + 1,
    (now() at time zone 'Asia/Ho_Chi_Minh')::date + 14, interval '1 day') d
  where extract(isodow from d) < 7 order by d offset p_n - 1 limit 1 $$;
create function pg_temp.sunday() returns timestamptz language sql as $$
  select (d::date + interval '10 hours') at time zone 'Asia/Ho_Chi_Minh'
  from generate_series((now() at time zone 'Asia/Ho_Chi_Minh')::date + 1,
    (now() at time zone 'Asia/Ho_Chi_Minh')::date + 7, interval '1 day') d
  where extract(isodow from d) = 7 $$;
create function pg_temp.book(p_user uuid, p_car uuid, p_at timestamptz) returns text language sql as $$
  select result from book_test_drive(p_user, p_car, p_at, '0912345678', ' Xem xe ') $$;
create function pg_temp.id(p_user uuid, p_car uuid) returns uuid language sql as $$
  select id from test_drive_bookings where user_id = p_user and car_id = p_car and status in ('pending', 'confirmed') $$;

-- Times -----------------------------------------------------------------------------
select is(pg_temp.book(a, x, pg_temp.at(1, 7)), 'bad_time', 'not before 8') from ids;
select is(pg_temp.book(a, x, pg_temp.at(1, 17)), 'bad_time', 'the last visit starts at 16') from ids;
select is(pg_temp.book(a, x, pg_temp.at(1, 10.5)), 'bad_time', 'on the hour only') from ids;
select is(pg_temp.book(a, x, pg_temp.sunday()), 'bad_time', 'not on Sunday') from ids;
select is(pg_temp.book(a, x, now() + interval '1 hour'), 'bad_time', 'not within two hours') from ids;
select is(pg_temp.book(a, x, ((now() at time zone 'Asia/Ho_Chi_Minh')::date + 15 + interval '10 hours') at time zone 'Asia/Ho_Chi_Minh'), 'bad_time', 'not over 14 days ahead') from ids;
select is(pg_temp.book(a, x, null), 'bad_time', 'a time is needed') from ids;

-- Booking ----------------------------------------------------------------------------
select is(pg_temp.book(a, x, pg_temp.at(1, 8)), 'booked', 'the first hour of a day') from ids;
select results_eq($$select status::text, phone, customer_note, ends_at - scheduled_at from test_drive_bookings, ids where id = pg_temp.id(a, x)$$,
  $$values ('pending'::text, '0912345678'::text, 'Xem xe'::text, interval '1 hour')$$, '... waits for staff');
select is(pg_temp.book(a, x, pg_temp.at(2, 8)), 'already', 'one visit per car') from ids;
select is(pg_temp.book(b, x, pg_temp.at(1, 8)), 'taken', 'nobody else gets that hour') from ids;
select is(pg_temp.book(b, x, pg_temp.at(1, 9)), 'booked', '... the next one is free') from ids;
select is(pg_temp.book(a, y, pg_temp.at(1, 8)), 'busy', 'nobody drives two cars at once') from ids;
select is(pg_temp.book(a, y, pg_temp.at(1, 16)), 'booked', 'the last hour, another car') from ids;
insert into test_drive_bookings (user_id, car_id, scheduled_at, ends_at)
  select a, (select id from cars where id not in (x, y) limit 1), pg_temp.at(3, 9), pg_temp.at(3, 10) from ids;
select is((select count(*) from test_drive_bookings, ids where user_id = a and status = 'pending'), 3::bigint, 'three visits ahead');
select is((select pg_temp.book(a, c.id, pg_temp.at(4, 9)) from ids, cars c
  where c.id not in (x, y) and c.is_published and c.status <> 'sold'
    and not exists (select 1 from test_drive_bookings t where t.car_id = c.id) limit 1), 'too_many', '... is the most');

-- Staff ------------------------------------------------------------------------------
select is(decide_test_drive(pg_temp.id(a, x), s, 'confirmed'), true, 'staff confirm') from ids;
select is(decide_test_drive(pg_temp.id(a, x), s, 'confirmed'), false, '... once') from ids;
select is((select count(*) from notifications, ids where user_id = a and type = 'booking_confirmed'), 1::bigint, '... the customer is told');
select is((select count(*) from audit_logs, ids where action = 'booking.confirmed' and actor_id = s and entity_id = pg_temp.id(a, x)::text), 1::bigint, '... and it is logged');
select is(decide_test_drive(pg_temp.id(a, x), s, 'completed'), false, 'no visit is over before it begins') from ids;
select is(move_test_drive(pg_temp.id(b, x), s, pg_temp.at(1, 8)), 'taken', 'a visit does not move onto another') from ids;
select is(move_test_drive(pg_temp.id(b, x), s, pg_temp.sunday()), 'bad_time', '... nor to a Sunday') from ids;
select is(move_test_drive(pg_temp.id(b, x), s, pg_temp.at(2, 11)), 'moved', '... but to a free hour') from ids;
select results_eq($$select status::text, scheduled_at from test_drive_bookings, ids where id = pg_temp.id(b, x)$$,
  $$select 'confirmed'::text, pg_temp.at(2, 11)$$, '... and is confirmed by that');
create temp table r as select pg_temp.id(a, y) as id from ids;
select is(decide_test_drive(r.id, s, 'rejected', ' Xe đang bảo dưỡng '), true, 'staff refuse') from ids, r;
select is((select staff_note from test_drive_bookings join r using (id)), 'Xe đang bảo dưỡng', '... with the reason');
select is(move_test_drive(r.id, s, pg_temp.at(2, 9)), 'closed', 'a refused visit does not move') from ids, r;
select throws_ok(format('select decide_test_drive(%L, %L, ''cancelled'')', pg_temp.id(a, x), s), 'P0001', null, 'only the customer cancels') from ids;

-- The customer -------------------------------------------------------------------------
select is(cancel_test_drive(pg_temp.id(a, x), b), false, 'nobody cancels someone else''s visit') from ids;
select is(cancel_test_drive(pg_temp.id(a, x), a), true, 'the customer cancels') from ids;
select is(pg_temp.book(b, y, pg_temp.at(1, 8)), 'booked', '... and the hour is free') from ids;

-- Over ------------------------------------------------------------------------------------
create temp table past as select pg_temp.id(b, y) as id from ids;
update test_drive_bookings set scheduled_at = now() - interval '30 minutes', ends_at = now() + interval '30 minutes', status = 'confirmed'
  where id = (select id from past);
select is(cancel_test_drive(past.id, b), false, 'a visit under way is not cancelled') from ids, past;
select is(decide_test_drive(past.id, s, 'completed'), true, 'staff note a visit that took place') from ids, past;

-- Sold -------------------------------------------------------------------------------------
update cars set status = 'sold' where id = (select x from ids);
select is((select status::text from test_drive_bookings, ids where user_id = b and car_id = x), 'rejected', 'selling the car calls its visits off');
select is(pg_temp.book(a, x, pg_temp.at(1, 13)), 'unavailable', '... and it takes no more') from ids;

-- Who may ------------------------------------------------------------------------------------
select tests.login_as('khach.a@showroom.test');
select throws_ok($$select book_test_drive(auth.uid(), '30000000-0000-0000-0000-00000000000b', now(), '0912345678')$$, '42501', null, 'the functions are for the server');
select throws_ok($$insert into test_drive_bookings (user_id, car_id, scheduled_at, ends_at)
  values (auth.uid(), '30000000-0000-0000-0000-00000000000b', now(), now() + interval '1 hour')$$, '42501', null, 'no booking past the rules');
select * from finish();
rollback;
