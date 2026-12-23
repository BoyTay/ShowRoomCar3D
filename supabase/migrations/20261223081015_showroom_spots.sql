-- The two-storey hall has 12 fixed places for cars. Staff pick a place for a car
-- instead of typing coordinates; where each place is belongs to the building and
-- lives with it (src/lib/lobby/spots.ts). T = ground floor, L = upper floor.
--
-- Additive: pos_x..scale stay until the site that reads them is gone, so this can
-- be applied before the new site is deployed.

alter table public.showroom_slots
  add column spot text
    constraint showroom_slots_spot_known check (spot in (
      'T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'L1', 'L2', 'L3', 'L4', 'L5'));

alter table public.showroom_slots
  alter column pos_x set default 0,
  alter column pos_y set default 0,
  alter column pos_z set default 0;

comment on column public.showroom_slots.spot is
  'Place in the hall, at most one car each. Null: not in the hall.';

-- Cars already in the hall keep the places visitors see them in today: the middle
-- car (by pos_x) on the turntable, its neighbours outwards. Published cars first.
with ranked as (
  select s.id, c.is_published,
         row_number() over (partition by c.is_published order by s.pos_x, s.id) - 1 as at,
         count(*) over (partition by c.is_published) / 2 as middle
    from public.showroom_slots s
    join public.cars c on c.id = s.car_id
), placed as (
  select id,
         row_number() over (order by is_published desc, abs(at - middle), at) as place
    from ranked
)
update public.showroom_slots s
   set spot = (array['T1', 'T4', 'T5', 'L4', 'L5', 'T2', 'T3', 'T6', 'T7', 'L2', 'L3', 'L1'])[p.place]
  from placed p
 where p.id = s.id;

-- Deferrable, so that two cars can trade places in one statement.
alter table public.showroom_slots
  add constraint showroom_slots_spot_key unique (spot) deferrable initially immediate;

-- Puts a car on a place. Taken by another car: the two trade places, or, when this
-- car has none to give, the call fails (23505). p_spot null: out of the hall.
-- SECURITY INVOKER: staff RLS on showroom_slots applies.
create function public.place_car(p_car_id uuid, p_spot text default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_old text;
  v_other uuid;
begin
  if p_spot is null then
    delete from public.showroom_slots where car_id = p_car_id;
    return;
  end if;

  select spot into v_old from public.showroom_slots where car_id = p_car_id;
  select car_id into v_other from public.showroom_slots
   where spot = p_spot and car_id <> p_car_id;

  if v_other is null then
    update public.showroom_slots set spot = p_spot where car_id = p_car_id;
    if not found then
      insert into public.showroom_slots (car_id, spot) values (p_car_id, p_spot);
    end if;
  elsif v_old is null then
    raise exception 'spot % is taken', p_spot using errcode = '23505';
  else
    update public.showroom_slots
       set spot = case when car_id = p_car_id then p_spot else v_old end
     where car_id in (p_car_id, v_other);
  end if;
end $$;

revoke all on function public.place_car(uuid, text) from public, anon;
grant execute on function public.place_car(uuid, text) to authenticated;
