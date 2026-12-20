-- Catalog assets: storage buckets for 3D models and media, a licence guard on
-- published models, credit columns on media, and the public car_cards view.

-- Buckets -------------------------------------------------------------------------
-- Public read through the bucket's public URL; only staff write, only under cars/.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('car-models', 'car-models', true, 10485760, array['model/gltf-binary', 'application/octet-stream']),
  ('car-media', 'car-media', true, 31457280, array['image/jpeg', 'image/webp', 'video/mp4'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

do $$
declare
  b text;
begin
  foreach b in array array['car-models', 'car-media']
  loop
    execute format('create policy "%1$s: staff reads" on storage.objects for select to authenticated
                    using (bucket_id = %1$L and (select private.is_staff())
                           and (storage.foldername(name))[1] = ''cars'')', b);
    execute format('create policy "%1$s: staff uploads" on storage.objects for insert to authenticated
                    with check (bucket_id = %1$L and (select private.is_staff())
                                and (storage.foldername(name))[1] = ''cars'')', b);
    execute format('create policy "%1$s: staff replaces" on storage.objects for update to authenticated
                    using (bucket_id = %1$L and (select private.is_staff())
                           and (storage.foldername(name))[1] = ''cars'')
                    with check (bucket_id = %1$L and (select private.is_staff())
                                and (storage.foldername(name))[1] = ''cars'')', b);
    execute format('create policy "%1$s: staff deletes" on storage.objects for delete to authenticated
                    using (bucket_id = %1$L and (select private.is_staff())
                           and (storage.foldername(name))[1] = ''cars'')', b);
  end loop;
end $$;

-- Model licence guard ---------------------------------------------------------------
alter table public.cars
  add constraint cars_model_license_allowed
    check (model_license in ('CC0-1.0', 'CC-BY-4.0', 'Sketchfab-Standard', 'Owned')),
  add constraint cars_glb_needs_attribution
    check (glb_url is null
           or (model_license is not null and model_author is not null and model_source_url is not null));

-- Media credits ---------------------------------------------------------------------
alter table public.car_media
  add column credit text,
  add column license text,
  add column source_url text;

-- Listing view -----------------------------------------------------------------------
-- security_invoker: the caller's RLS on cars/car_models/brands/car_specs applies, so
-- visitors only see published cars while staff also see hidden ones.
create view public.car_cards with (security_invoker = true) as
select
  c.id,
  c.slug,
  c.year,
  c.price,
  c.status,
  c.condition,
  c.fuel_type,
  c.mileage_km,
  c.thumbnail_url,
  c.is_published,
  c.created_at,
  b.slug as brand_slug,
  b.name as brand_name,
  m.name as model_name,
  m.body_type,
  b.name || ' ' || m.name || ' ' || c.year as search_name,
  s.horsepower,
  s.accel_0_100
from public.cars c
join public.car_models m on m.id = c.model_id
join public.brands b on b.id = m.brand_id
left join public.car_specs s on s.car_id = c.id;

grant select on public.car_cards to anon, authenticated;
