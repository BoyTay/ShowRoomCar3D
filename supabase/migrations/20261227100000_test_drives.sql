-- Test drives (FR-50 to FR-52): one-hour slots from 8:00 to 17:00, Monday to
-- Saturday, Vietnamese time, at most 14 days ahead. For the server only, like
-- the steps of an order. Lock order: car, booking.

-- Until now a signed-in customer could write any time straight into the table.
revoke insert, update on public.test_drive_bookings from authenticated;
drop policy "bookings: create own pending" on public.test_drive_bookings;
drop policy "bookings: customer cancels own" on public.test_drive_bookings;
drop policy "bookings: staff update" on public.test_drive_bookings;

-- The number to call about this visit; the profile's may be empty or change.
alter table public.test_drive_bookings
  add column phone text check (phone ~ '^\+?[0-9]{9,15}$');
comment on column public.test_drive_bookings.staff_note is
  'Why staff refused. The customer reads it.';
create index test_drive_bookings_scheduled_at_idx
  on public.test_drive_bookings (scheduled_at);

-- Two hours' notice at least, so that someone can still confirm it.
create function private.is_test_drive_slot(p_start timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select extract(isodow from l.at) <= 6
    and extract(hour from l.at) between 8 and 16
    and l.at = date_trunc('hour', l.at)
    and p_start >= now() + interval '2 hours'
    and l.at::date <= (now() at time zone 'Asia/Ho_Chi_Minh')::date + 14
  from (select p_start at time zone 'Asia/Ho_Chi_Minh' as at) l;
$$;

-- `result`: unavailable, bad_time, already (this car, one visit at a time),
-- busy (another car at that hour), too_many (three visits ahead), taken, booked.
create function public.book_test_drive(
  p_user uuid, p_car uuid, p_start timestamptz, p_phone text, p_note text default null)
returns table (result text, booking_id uuid)
language plpgsql set search_path = '' as $$
declare
  v_id uuid;
begin
  -- One booking at a time per customer: the limits below are counted.
  perform 1 from public.profiles where id = p_user for no key update;
  perform 1 from public.cars
  where id = p_car and is_published and status <> 'sold' for update;
  if not found then
    return query select 'unavailable'::text, null::uuid;
    return;
  end if;
  if private.is_test_drive_slot(p_start) is not true then
    return query select 'bad_time'::text, null::uuid;
    return;
  end if;

  select b.id into v_id from public.test_drive_bookings b
  where b.user_id = p_user and b.car_id = p_car
    and b.status in ('pending', 'confirmed') and b.ends_at > now()
  limit 1;
  if found then
    return query select 'already'::text, v_id;
    return;
  end if;
  if exists (select 1 from public.test_drive_bookings b
             where b.user_id = p_user and b.scheduled_at = p_start
               and b.status in ('pending', 'confirmed')) then
    return query select 'busy'::text, null::uuid;
    return;
  end if;
  if (select count(*) from public.test_drive_bookings b
      where b.user_id = p_user and b.status in ('pending', 'confirmed')
        and b.ends_at > now()) >= 3 then
    return query select 'too_many'::text, null::uuid;
    return;
  end if;

  begin
    insert into public.test_drive_bookings
      (user_id, car_id, scheduled_at, ends_at, phone, customer_note)
    values (p_user, p_car, p_start, p_start + interval '1 hour', p_phone,
      nullif(btrim(p_note), ''))
    returning id into v_id;
  exception when exclusion_violation then
    return query select 'taken'::text, null::uuid;
    return;
  end;
  return query select 'booked'::text, v_id;
end $$;

create function public.cancel_test_drive(p_booking uuid, p_user uuid)
returns boolean
language plpgsql set search_path = '' as $$
begin
  update public.test_drive_bookings set status = 'cancelled'
  where id = p_booking and user_id = p_user
    and status in ('pending', 'confirmed') and scheduled_at > now();
  if not found then return false; end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id)
  values (p_user, 'booking.cancelled', 'test_drive_bookings', p_booking::text);
  return true;
end $$;

-- What staff decide. Confirmed: a request still ahead. Rejected: also one
-- already confirmed, with the reason. Completed: once it has begun.
create function public.decide_test_drive(
  p_booking uuid, p_actor uuid, p_to public.booking_status, p_note text default null)
returns boolean
language plpgsql set search_path = '' as $$
declare
  v_user uuid;
begin
  if p_to not in ('confirmed', 'rejected', 'completed') then
    raise exception 'decide_test_drive: cannot set %', p_to;
  end if;
  update public.test_drive_bookings b
  set status = p_to,
    staff_note = case when p_to = 'rejected' then nullif(btrim(p_note), '') end
  where b.id = p_booking and case p_to
    when 'confirmed' then b.status = 'pending' and b.scheduled_at > now()
    when 'rejected' then b.status in ('pending', 'confirmed')
    else b.status = 'confirmed' and b.scheduled_at <= now() end
  returning b.user_id into v_user;
  if not found then return false; end if;
  if p_to <> 'completed' then
    insert into public.notifications (user_id, type, payload)
    values (v_user, 'booking_' || p_to, jsonb_build_object('booking_id', p_booking));
  end if;
  insert into public.audit_logs (actor_id, action, entity, entity_id)
  values (p_actor, 'booking.' || p_to, 'test_drive_bookings', p_booking::text);
  return true;
end $$;

-- Another hour, agreed with the customer: the visit is confirmed by that.
-- `result`: closed, bad_time, taken, moved.
create function public.move_test_drive(p_booking uuid, p_actor uuid, p_start timestamptz)
returns text
language plpgsql set search_path = '' as $$
declare
  v_old public.test_drive_bookings;
begin
  select * into v_old from public.test_drive_bookings
  where id = p_booking and status in ('pending', 'confirmed') for update;
  if not found then return 'closed'; end if;
  if private.is_test_drive_slot(p_start) is not true then return 'bad_time'; end if;
  begin
    update public.test_drive_bookings
    set scheduled_at = p_start, ends_at = p_start + interval '1 hour', status = 'confirmed'
    where id = p_booking;
  exception when exclusion_violation then
    return 'taken';
  end;
  insert into public.notifications (user_id, type, payload)
  values (v_old.user_id, 'booking_moved', jsonb_build_object('booking_id', p_booking));
  insert into public.audit_logs (actor_id, action, entity, entity_id, details)
  values (p_actor, 'booking.moved', 'test_drive_bookings', p_booking::text,
    jsonb_build_object('from', v_old.scheduled_at, 'to', p_start));
  return 'moved';
end $$;

-- A sold car takes no visits: the ones ahead are called off.
create function private.close_test_drives() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  with closed as (
    update public.test_drive_bookings set status = 'rejected'
    where car_id = new.id and status in ('pending', 'confirmed') and scheduled_at > now()
    returning id, user_id
  )
  insert into public.notifications (user_id, type, payload)
  select user_id, 'booking_rejected', jsonb_build_object('booking_id', id) from closed;
  return new;
end $$;
create trigger cars_sold_closes_test_drives
  after update of status on public.cars
  for each row when (new.status = 'sold' and old.status <> 'sold')
  execute function private.close_test_drives();

-- Privileges -------------------------------------------------------------------------------
revoke execute on function
  private.is_test_drive_slot(timestamptz), private.close_test_drives()
from public, anon, authenticated;
grant usage on schema private to service_role;
grant execute on function private.is_test_drive_slot(timestamptz) to service_role;
revoke execute on function
  public.book_test_drive(uuid, uuid, timestamptz, text, text),
  public.cancel_test_drive(uuid, uuid),
  public.decide_test_drive(uuid, uuid, public.booking_status, text),
  public.move_test_drive(uuid, uuid, timestamptz)
from public, anon, authenticated;
grant execute on function
  public.book_test_drive(uuid, uuid, timestamptz, text, text),
  public.cancel_test_drive(uuid, uuid),
  public.decide_test_drive(uuid, uuid, public.booking_status, text),
  public.move_test_drive(uuid, uuid, timestamptz)
to service_role;
