-- Accounts: profiles, role helpers, signup/email-sync triggers, role guard.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  full_name text check (char_length(full_name) <= 100),
  phone text check (phone ~ '^\+?[0-9]{9,15}$'),
  avatar_url text,
  role public.user_role not null default 'customer',
  locale text not null default 'vi' check (locale in ('vi', 'en')),
  terms_accepted_at timestamptz,
  terms_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index profiles_role_idx on public.profiles (role) where role <> 'customer';

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function private.set_updated_at();

-- Role helpers (SECURITY DEFINER so they can read profiles without RLS recursion).
create function private.current_user_role() returns public.user_role
language sql stable security definer set search_path = '' as $$
  select role from public.profiles where id = (select auth.uid())
$$;

create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_user_role() in ('staff', 'admin'), false)
$$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(private.current_user_role() = 'admin', false)
$$;

grant usage on schema private to anon, authenticated;
revoke execute on all functions in schema private from public;
grant execute on function private.current_user_role(), private.is_staff(), private.is_admin()
  to anon, authenticated;

-- New auth user -> profile. Role is always 'customer'; metadata is user-controlled and never trusted for roles.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url, terms_accepted_at, terms_version)
  values (
    new.id,
    new.email,
    left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'), 100),
    new.raw_user_meta_data ->> 'avatar_url',
    case when new.raw_user_meta_data ? 'terms_version' then now() end,
    new.raw_user_meta_data ->> 'terms_version'
  );
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.sync_profile_email() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end $$;

create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row when (new.email is distinct from old.email)
  execute function private.sync_profile_email();

-- Only the service role / database owner may change roles, and never remove the last admin.
create function private.guard_role_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.role is distinct from old.role then
    if current_user not in ('service_role', 'postgres', 'supabase_admin') then
      raise exception 'role can only be changed by the service role' using errcode = '42501';
    end if;
    if old.role = 'admin' and not exists (
      select 1 from public.profiles where role = 'admin' and id <> old.id
    ) then
      raise exception 'last_admin' using errcode = 'P0001',
        hint = 'Promote another admin before demoting this one.';
    end if;
  end if;
  return new;
end $$;

create trigger profiles_guard_role
  before update of role on public.profiles
  for each row execute function private.guard_role_change();

-- Privileges and RLS ------------------------------------------------------------
alter table public.profiles enable row level security;

grant select on public.profiles to authenticated;
grant update (full_name, phone, avatar_url, locale, terms_accepted_at, terms_version)
  on public.profiles to authenticated;

create policy "profiles: read own" on public.profiles
  for select to authenticated
  using ((select auth.uid()) = id);

create policy "profiles: staff read all" on public.profiles
  for select to authenticated
  using ((select private.is_staff()));

create policy "profiles: update own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);
