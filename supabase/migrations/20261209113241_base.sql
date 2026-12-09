-- Base: extensions, default privileges, enums, i18n_text domain, private schema.
-- Design source: docs/superpowers/plans/2026-12-09-phase-1-nen-mong.md ("Thiết kế dữ liệu").

create extension if not exists btree_gist with schema extensions;

-- New objects in public are NOT exposed to the Data API roles by default.
-- Every table grants exactly what its RLS model needs (matches hosted Supabase behaviour since 2026-10-30).
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke execute on functions from anon, authenticated, public;

-- Enums -----------------------------------------------------------------------
create type public.user_role as enum ('customer', 'staff', 'admin');
create type public.car_status as enum ('available', 'holding', 'reserved', 'sold');
create type public.car_condition as enum ('new', 'used');
create type public.body_type as enum ('coupe', 'convertible', 'roadster', 'sedan', 'suv', 'hatchback');
create type public.fuel_type as enum ('petrol', 'diesel', 'hybrid', 'electric');
create type public.media_type as enum ('image', 'video', 'panorama');
create type public.option_type as enum ('paint', 'wheel', 'interior');
create type public.booking_status as enum ('pending', 'confirmed', 'rejected', 'cancelled', 'completed');
create type public.inquiry_status as enum ('new', 'in_progress', 'closed');
create type public.order_status as enum
  ('pending_payment', 'deposit_paid', 'cancelled', 'expired', 'refunded', 'completed');
create type public.payment_status as enum ('pending', 'succeeded', 'failed', 'refunded');
create type public.conversation_kind as enum ('staff', 'bot');
create type public.conversation_status as enum ('open', 'handed_off', 'closed');
create type public.sender_type as enum ('customer', 'staff', 'bot');

-- Bilingual display text: {"vi": "...", "en": "..."} (SRS 6.3).
create domain public.i18n_text as jsonb
  -- NULL is allowed (nullable columns); a present value must carry both languages as strings.
  check (
    value is null
    or (
      jsonb_typeof(value) = 'object'
      and coalesce(jsonb_typeof(value -> 'vi') = 'string', false)
      and coalesce(jsonb_typeof(value -> 'en') = 'string', false)
    )
  );

-- Private schema: helper and SECURITY DEFINER functions, never exposed through the Data API.
create schema if not exists private;
revoke all on schema private from public;

create function private.set_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;
