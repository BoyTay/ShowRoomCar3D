begin;
\ir _helpers.psql
select plan(18);
-- Storage blocks SQL deletes (the API deletes for real); allow them so RLS is what we test.
set local storage.allow_delete_query = 'true';
\ir _catalog_fixture.psql

-- One hidden car on top of the fixture's two published cars.
insert into cars (id, model_id, slug, year, price, condition, fuel_type, is_published)
  values ('30000000-0000-0000-0000-00000000000c', '30000000-0000-0000-0000-000000000002',
          'fixture-hidden', 2022, 8000000000, 'used', 'petrol', false);

-- Buckets -------------------------------------------------------------------------
select results_eq(
  $$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'car-models'$$,
  $$values (true, 10485760::bigint, array['model/gltf-binary', 'application/octet-stream']::text[])$$,
  'car-models bucket: public, 10 MB, glb only');
select results_eq(
  $$select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'car-media'$$,
  $$values (true, 31457280::bigint, array['image/jpeg', 'image/webp', 'video/mp4']::text[])$$,
  'car-media bucket: public, 30 MB, jpeg/webp/mp4 only');

-- Storage policies ----------------------------------------------------------------
select tests.login_as('staff@showroom.test');
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('car-models', 'cars/30000000-0000-0000-0000-00000000000a/model/a.glb')$$,
  'staff can upload a model under cars/');
select lives_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('car-media', 'cars/30000000-0000-0000-0000-00000000000a/gallery/a.webp')$$,
  'staff can upload media under cars/');
select throws_ok(
  $$insert into storage.objects (bucket_id, name) values ('car-models', 'other/a.glb')$$,
  '42501', null, 'staff cannot upload outside cars/');

-- A validated object cannot be replaced: signed uploads only insert, so staff have no UPDATE.
select is(
  tests.affected($$update storage.objects set metadata = '{"v":2}'
                   where bucket_id = 'car-models' and name like 'cars/%'$$),
  0::bigint, 'staff cannot overwrite a stored model');
select is(
  tests.affected($$update storage.objects set metadata = '{"v":2}'
                   where bucket_id = 'car-media' and name like 'cars/%'$$),
  0::bigint, 'staff cannot overwrite stored media');

select tests.login_as('khach.a@showroom.test');
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('car-media', 'cars/30000000-0000-0000-0000-00000000000a/gallery/b.webp')$$,
  '42501', null, 'customer cannot upload car media');
select is(
  tests.affected($$delete from storage.objects where bucket_id = 'car-models'$$),
  0::bigint, 'customer cannot delete car models');

select tests.login_as_anon();
select throws_ok(
  $$insert into storage.objects (bucket_id, name)
    values ('car-models', 'cars/30000000-0000-0000-0000-00000000000a/model/c.glb')$$,
  '42501', null, 'anon cannot upload car models');

-- car_cards view (security_invoker, so cars RLS applies) --------------------------
select tests.login_as_anon();
select results_eq(
  $$select slug from car_cards where slug like 'fixture-%' order by slug$$,
  array['fixture-x', 'fixture-y'],
  'anon sees only published cars in car_cards');
select tests.login_as('staff@showroom.test');
select results_eq(
  $$select slug from car_cards where slug like 'fixture-%' order by slug$$,
  array['fixture-hidden', 'fixture-x', 'fixture-y'],
  'staff sees hidden cars in car_cards too');

-- Licence guard ---------------------------------------------------------------------
select tests.logout();
select throws_ok(
  $$update cars set model_license = 'CC-BY-NC-4.0' where slug = 'fixture-x'$$,
  '23514', null, 'a non-commercial licence is rejected');
select throws_ok(
  $$update cars set glb_url = 'x', model_license = null where slug = 'fixture-x'$$,
  '23514', null, 'a model needs its licence, author and source before it is set');
select lives_ok(
  $$update cars set glb_url = 'x', model_license = 'CC-BY-4.0', model_author = 'Author',
      model_source_url = 'https://example.com/model' where slug = 'fixture-x'$$,
  'a model with licence, author and source is accepted');

-- Media credits ---------------------------------------------------------------------
select has_column('car_media', 'credit', 'car_media.credit exists');
select has_column('car_media', 'license', 'car_media.license exists');
select has_column('car_media', 'source_url', 'car_media.source_url exists');

select * from finish();
rollback;
