begin;
\ir _helpers.psql
select plan(12);

select is(take_rate_limit('t:a', 2, 60), true, 'the first try');
select is(take_rate_limit('t:a', 2, 60), true, 'the last one allowed');
select is(take_rate_limit('t:a', 2, 60), false, 'one too many');
select is(take_rate_limit('t:a', 2, 60), false, '... and it stays refused');
select is((select hits from rate_limits where key = 't:a'), 3, 'refused tries do not pile up');
select is((select expires_at from rate_limits where key = 't:a'), now() + interval '60 seconds', '... or make the wait longer');
select is(take_rate_limit('t:b', 2, 60), true, 'someone else is not held up');

update rate_limits set expires_at = now() where key = 't:a';
select is(take_rate_limit('t:a', 2, 60), true, 'a new window starts from nothing');
select is((select hits from rate_limits where key = 't:a'), 1, '... with this try');

select tests.login_as('khach.a@showroom.test');
select throws_ok($$select take_rate_limit('t:a', 2, 60)$$, '42501', null, 'customers cannot count');
select throws_ok($$delete from rate_limits$$, '42501', null, '... or clear the counts');
select tests.logout();
select is((select count(*) from cron.job where jobname = 'clear-rate-limits'), 1::bigint, 'old counts are cleared');

select * from finish();
rollback;
