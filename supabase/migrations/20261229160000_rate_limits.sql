-- Limits on how often one visitor or one account may write (NFR-05). Counted in
-- the database: the site runs on many short-lived servers that share nothing else.

create table public.rate_limits (
  -- What is limited and a keyed hash of whom: no address or email is kept.
  key text primary key check (char_length(key) between 1 and 200),
  hits integer not null,
  expires_at timestamptz not null
);
create index rate_limits_expires_at_idx on public.rate_limits (expires_at);

alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
grant select, insert, update, delete on public.rate_limits to service_role;

-- Counts one try. False: there were already p_max in this window, which starts
-- at the first try. Refused tries do not make the wait longer.
create function public.take_rate_limit(p_key text, p_max integer, p_seconds integer)
returns boolean
language sql set search_path = '' as $$
  insert into public.rate_limits as r (key, hits, expires_at)
  values (p_key, 1, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set
    hits = case when r.expires_at <= now() then 1
                else least(r.hits, p_max) + 1 end,
    expires_at = case when r.expires_at <= now() then excluded.expires_at
                      else r.expires_at end
  returning hits <= p_max
$$;

revoke execute on function public.take_rate_limit(text, integer, integer)
from public, anon, authenticated;
grant execute on function public.take_rate_limit(text, integer, integer) to service_role;

select cron.schedule('clear-rate-limits', '17 * * * *',
  'delete from public.rate_limits where expires_at < now()');
