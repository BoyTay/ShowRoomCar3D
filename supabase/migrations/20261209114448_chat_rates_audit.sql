-- Chat (conversations, messages), exchange rates, audit logs. Chat UI arrives in Phase 5.

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid not null references public.profiles (id) on delete cascade,
  staff_id uuid references public.profiles (id) on delete set null,
  kind public.conversation_kind not null,
  status public.conversation_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index conversations_customer_id_idx on public.conversations (customer_id);
create index conversations_staff_id_idx on public.conversations (staff_id);
create trigger conversations_set_updated_at
  before update on public.conversations
  for each row execute function private.set_updated_at();

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  sender_type public.sender_type not null,
  sender_id uuid references public.profiles (id) on delete set null, -- null for the bot
  content text not null check (char_length(content) between 1 and 4000),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index messages_conversation_id_idx on public.messages (conversation_id, created_at);
create index messages_sender_id_idx on public.messages (sender_id);

create table public.exchange_rates (
  id uuid primary key default gen_random_uuid(),
  currency char(3) not null check (currency ~ '^[A-Z]{3}$'),
  rate_per_vnd numeric(20, 10) not null check (rate_per_vnd > 0),
  fetched_at timestamptz not null,
  source text not null,
  created_at timestamptz not null default now()
);
create index exchange_rates_currency_fetched_idx on public.exchange_rates (currency, fetched_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);
create index audit_logs_created_at_idx on public.audit_logs (created_at desc);

-- Realtime (Phase 5): RLS applies to what each subscriber receives.
alter publication supabase_realtime add table public.messages, public.notifications;

-- Privileges --------------------------------------------------------------------
alter table public.conversations enable row level security;
alter table public.messages enable row level security;
alter table public.exchange_rates enable row level security;
alter table public.audit_logs enable row level security;

grant select, insert on public.conversations to authenticated;
grant update (staff_id, status) on public.conversations to authenticated;
grant select, insert on public.messages to authenticated;
grant update (read_at) on public.messages to authenticated;
grant select on public.exchange_rates to anon, authenticated;
grant select on public.audit_logs to authenticated;

-- conversations
create policy "conversations: read own or staff" on public.conversations for select to authenticated
  using (customer_id = (select auth.uid()) or (select private.is_staff()));
create policy "conversations: customer opens own" on public.conversations for insert to authenticated
  with check (customer_id = (select auth.uid()) and staff_id is null and status = 'open');
create policy "conversations: staff update" on public.conversations for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

-- messages
create policy "messages: read own conversation or staff" on public.messages for select to authenticated
  using ((select private.is_staff()) or exists (
    select 1 from public.conversations c
    where c.id = conversation_id and c.customer_id = (select auth.uid())));
create policy "messages: customer writes in own conversation" on public.messages for insert to authenticated
  with check (
    sender_type = 'customer' and sender_id = (select auth.uid())
    and exists (select 1 from public.conversations c
                where c.id = conversation_id and c.customer_id = (select auth.uid())));
create policy "messages: staff replies" on public.messages for insert to authenticated
  with check (sender_type = 'staff' and sender_id = (select auth.uid()) and (select private.is_staff()));
create policy "messages: mark read" on public.messages for update to authenticated
  using ((select private.is_staff()) or exists (
    select 1 from public.conversations c
    where c.id = conversation_id and c.customer_id = (select auth.uid())))
  with check ((select private.is_staff()) or exists (
    select 1 from public.conversations c
    where c.id = conversation_id and c.customer_id = (select auth.uid())));

-- exchange rates: public read, written by the daily cron (service role)
create policy "exchange_rates: public read" on public.exchange_rates for select to anon, authenticated
  using (true);

-- audit logs: admins read, server writes
create policy "audit_logs: admin read" on public.audit_logs for select to authenticated
  using ((select private.is_admin()));
