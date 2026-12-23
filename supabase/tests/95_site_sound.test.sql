begin;
\ir _helpers.psql
select plan(3);

select results_eq(
  $$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'site-sound'$$,
  $$values (true, 5242880::bigint, array['audio/mpeg']::text[])$$,
  'site-sound bucket: public, 5 MB, mp3 only');

select tests.login_as('khach.a@showroom.test');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('site-sound', 'music.mp3')$$,
  '42501', null, 'a customer cannot add a sound');

select tests.login_as('admin@showroom.test');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('site-sound', 'cars/music.mp3')$$,
  '42501', null, 'nor can the admin, whose files belong to the cars');

select * from finish();
rollback;
