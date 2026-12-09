-- LOCAL/CI ONLY: test accounts for pgTAP and E2E. Never load this file into a hosted project.
-- Password for every account below (test value): Showroom!Test2026

with users (id, email, full_name) as (
  values
    ('00000000-0000-4000-8000-00000000000a'::uuid, 'admin@showroom.test', 'Admin Test'),
    ('00000000-0000-4000-8000-00000000000b'::uuid, 'staff@showroom.test', 'Staff Test'),
    ('00000000-0000-4000-8000-00000000000c'::uuid, 'khach.a@showroom.test', 'Khach A'),
    ('00000000-0000-4000-8000-00000000000d'::uuid, 'khach.b@showroom.test', 'Khach B')
)
insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, email_change, email_change_token_new, recovery_token
)
select
  '00000000-0000-0000-0000-000000000000', id, 'authenticated', 'authenticated', email,
  extensions.crypt('Showroom!Test2026', extensions.gen_salt('bf')), now(),
  '{"provider": "email", "providers": ["email"]}',
  jsonb_build_object('full_name', full_name, 'terms_version', '2026-12'),
  now(), now(), '', '', '', ''
from users;

insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)
select gen_random_uuid(), id, id::text,
  jsonb_build_object('sub', id::text, 'email', email, 'email_verified', true),
  'email', now(), now(), now()
from auth.users
where email like '%@showroom.test';

update public.profiles set role = 'admin' where email = 'admin@showroom.test';
update public.profiles set role = 'staff' where email = 'staff@showroom.test';
