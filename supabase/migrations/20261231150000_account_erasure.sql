-- Erasing an account (FR-24, NFR-14). The customer asks on their profile and may
-- take it back; an admin then carries it out. For the server only.
--
-- Orders and their payments stay, as the record of money received. The account
-- behind them is emptied: no name, address, phone, picture or way to sign in.
-- Without any order, the account itself goes.

alter table public.profiles
  -- Neither column is granted for update: customers go through the server.
  add column deletion_requested_at timestamptz,
  add column erased_at timestamptz;
create index profiles_deletion_requested_idx
  on public.profiles (deletion_requested_at) where deletion_requested_at is not null;

-- A session outlives the account by up to an hour: it must not fill it again.
drop policy "profiles: update own" on public.profiles;
create policy "profiles: update own" on public.profiles
  for update to authenticated
  using ((select auth.uid()) = id and erased_at is null)
  with check ((select auth.uid()) = id and erased_at is null);

-- What stands in the way: `staff` (take the role away first), `order` (a car is
-- held or reserved), `refund` (money is still owed). Null: nothing.
create function private.erasure_blocker(p_user uuid) returns text
language sql stable set search_path = '' as $$
  select case
    when exists (select 1 from public.profiles
                 where id = p_user and role <> 'customer') then 'staff'
    when exists (select 1 from public.orders where user_id = p_user
                 and (status = 'deposit_paid'
                      or status = 'pending_payment' and expires_at > now())) then 'order'
    when exists (select 1 from public.payments p
                 join public.orders o on o.id = p.order_id
                 where o.user_id = p_user and p.refund_due) then 'refund'
  end
$$;

-- `requested`, `not_found`, or what stands in the way. Asked twice, the first time counts.
create function public.request_erasure(p_user uuid) returns text
language plpgsql set search_path = '' as $$
declare
  v_blocker text := private.erasure_blocker(p_user);
begin
  if v_blocker is not null then return v_blocker; end if;
  update public.profiles
  set deletion_requested_at = coalesce(deletion_requested_at, now())
  where id = p_user and erased_at is null;
  return case when found then 'requested' else 'not_found' end;
end $$;

create function public.withdraw_erasure(p_user uuid) returns boolean
language plpgsql set search_path = '' as $$
begin
  update public.profiles set deletion_requested_at = null
  where id = p_user and deletion_requested_at is not null and erased_at is null;
  return found;
end $$;

-- The part in the auth schema, which the server's own role may not write.
create function private.close_login(p_user uuid, p_delete boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_delete then
    delete from auth.users where id = p_user;
    return;
  end if;
  delete from auth.sessions where user_id = p_user;
  delete from auth.identities where user_id = p_user;
  delete from auth.one_time_tokens where user_id = p_user;
  -- The new address reaches profiles by the trigger on auth.users.
  update auth.users set
    email = 'erased-' || p_user || '@showroom.invalid',
    phone = null, encrypted_password = '', raw_user_meta_data = '{}',
    email_change = '', banned_until = now() + interval '100 years'
  where id = p_user;
end $$;

-- `erased`, `not_requested` (taken back meanwhile, or done already), or what
-- stands in the way. Files in Storage are the caller's part.
create function public.erase_account(p_user uuid, p_actor uuid) returns text
language plpgsql set search_path = '' as $$
declare
  v_profile public.profiles;
  v_blocker text;
  v_orders boolean;
begin
  -- Also keeps a new order from starting: that needs this row.
  select * into v_profile from public.profiles where id = p_user for update;
  if not found or v_profile.deletion_requested_at is null
    or v_profile.erased_at is not null then
    return 'not_requested';
  end if;
  v_blocker := private.erasure_blocker(p_user);
  if v_blocker is not null then return v_blocker; end if;

  -- Questions sent without signing in carry the address only.
  delete from public.inquiries
  where user_id = p_user or lower(email) = lower(v_profile.email);
  select exists (select 1 from public.orders where user_id = p_user) into v_orders;

  if v_orders then
    delete from public.conversations where customer_id = p_user;
    delete from public.notifications where user_id = p_user;
    delete from public.reviews where user_id = p_user;
    delete from public.test_drive_bookings where user_id = p_user;
    delete from public.favorites where user_id = p_user;
    delete from public.saved_configs where user_id = p_user;
    perform private.close_login(p_user, false);
    update public.profiles set
      full_name = null, phone = null, avatar_url = null,
      deletion_requested_at = null, erased_at = now()
    where id = p_user;
  else
    -- Everything else hangs on the profile and goes with it.
    perform private.close_login(p_user, true);
  end if;

  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (p_actor, 'account.erased', 'profiles', p_user::text,
    jsonb_build_object('orders_kept', v_orders));
  return 'erased';
end $$;

revoke execute on function
  private.erasure_blocker(uuid), private.close_login(uuid, boolean),
  public.request_erasure(uuid),
  public.withdraw_erasure(uuid), public.erase_account(uuid, uuid)
from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function
  private.erasure_blocker(uuid), private.close_login(uuid, boolean),
  public.request_erasure(uuid), public.withdraw_erasure(uuid),
  public.erase_account(uuid, uuid)
to service_role;
