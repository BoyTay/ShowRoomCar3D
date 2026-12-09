begin;
\ir _helpers.psql
select plan(11);
-- Storage blocks SQL deletes (the API deletes for real); allow them so RLS is what we test.
set local storage.allow_delete_query = 'true';

select results_eq(
  $$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'avatars'$$,
  $$values (true, 2097152::bigint, array['image/jpeg','image/png','image/webp']::text[])$$,
  'avatars bucket: public, 2 MB, jpeg/png/webp only');

-- Customer A uploads into their own folder ------------------------------------
select tests.login_as('khach.a@showroom.test');

select lives_ok(
  format($$insert into storage.objects (bucket_id, name, owner_id)
           values ('avatars', '%s/avatar.webp', auth.uid()::text)$$, tests.uid('khach.a@showroom.test')),
  'customer can upload into their own avatar folder');

select is(
  tests.affected(format($$update storage.objects set metadata = '{"v":2}'
                          where bucket_id = 'avatars' and name = '%s/avatar.webp'$$,
                        tests.uid('khach.a@showroom.test'))),
  1::bigint, 'customer can replace their own avatar (upsert needs update)');

select throws_ok(
  format($$insert into storage.objects (bucket_id, name, owner_id)
           values ('avatars', '%s/avatar.webp', auth.uid()::text)$$, tests.uid('khach.b@showroom.test')),
  '42501', null, 'customer cannot upload into another user''s folder');

select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', 'avatar.webp')$$,
  '42501', null, 'customer cannot upload outside a user folder');

-- Customer B cannot touch A's file --------------------------------------------
select tests.login_as('khach.b@showroom.test');

select is(
  tests.affected(format($$update storage.objects set metadata = '{"v":3}'
                          where bucket_id = 'avatars' and name = '%s/avatar.webp'$$,
                        tests.uid('khach.a@showroom.test'))),
  0::bigint, 'another customer cannot overwrite the avatar');

select is(
  tests.affected(format($$delete from storage.objects
                          where bucket_id = 'avatars' and name = '%s/avatar.webp'$$,
                        tests.uid('khach.a@showroom.test'))),
  0::bigint, 'another customer cannot delete the avatar');

-- Owner can delete; anon cannot write ------------------------------------------
select tests.login_as('khach.a@showroom.test');
select is(
  tests.affected(format($$delete from storage.objects
                          where bucket_id = 'avatars' and name = '%s/avatar.webp'$$,
                        tests.uid('khach.a@showroom.test'))),
  1::bigint, 'customer can delete their own avatar');

select tests.login_as_anon();
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('avatars', 'x/avatar.webp')$$,
  '42501', null, 'anon cannot upload avatars');

-- avatar_url is written only by the server (updateAvatar), never straight from the API.
select tests.login_as('khach.a@showroom.test');
select throws_ok(
  format($$update public.profiles set avatar_url = 'https://tracker.example/p.gif' where id = '%s'$$,
         tests.uid('khach.a@showroom.test')),
  '42501', null, 'customer cannot point avatar_url at an arbitrary URL');
select is(
  tests.affected(format($$update public.profiles set full_name = 'Still editable' where id = '%s'$$,
                        tests.uid('khach.a@showroom.test'))),
  1::bigint, 'customer can still edit their own name');

select * from finish();
rollback;
