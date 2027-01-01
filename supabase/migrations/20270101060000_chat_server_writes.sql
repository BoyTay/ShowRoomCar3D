-- Chat is written by the server only, so that its limits on how often and how
-- much hold for everyone (FR-63). Reading stays with RLS, Realtime included.
revoke insert, update on public.conversations, public.messages from authenticated;
revoke update (staff_id, status) on public.conversations from authenticated;
revoke update (read_at) on public.messages from authenticated;

drop policy "conversations: customer opens own" on public.conversations;
drop policy "conversations: staff update" on public.conversations;
drop policy "messages: customer writes in own conversation" on public.messages;
drop policy "messages: staff replies" on public.messages;
drop policy "messages: mark read" on public.messages;

-- A customer has one conversation with the showroom, for good.
create unique index conversations_one_with_staff_idx
  on public.conversations (customer_id) where kind = 'staff';
