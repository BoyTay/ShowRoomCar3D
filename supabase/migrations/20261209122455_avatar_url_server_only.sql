-- avatar_url is shown to other users (reviews, chat), so a user must not be able to
-- point it at any URL (tracking pixels, hot-linked images). Only the server's
-- updateAvatar action writes it, with the admin client, from the uid's Storage path.
revoke update (avatar_url) on public.profiles from authenticated;
