-- Inquiries now come in through the server, which limits how many one visitor
-- may send. Straight into the table there would be no limit.
drop policy "inquiries: anon sends" on public.inquiries;
drop policy "inquiries: user sends" on public.inquiries;
revoke insert on public.inquiries from anon, authenticated;
