-- The hall's sounds. They live in Storage, not in this public repository: their
-- licence lets the site play them but not hand the files on by themselves.
-- Public read through the bucket's public URL. No policy: only the project's
-- owner, through the dashboard or the service role, can add or change a file.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('site-sound', 'site-sound', true, 5242880, array['audio/mpeg'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;
