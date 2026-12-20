-- Staff can no longer replace stored catalog files.
--
-- attachUpload checks the bytes of an upload once (GLB conventions, magic bytes, panorama ratio).
-- With an UPDATE policy, any staff session could afterwards overwrite that object straight
-- through Storage (upsert or update) with bytes that were never checked, and the public URL in
-- the database would serve them. The app never needs UPDATE: signed uploads only insert, and
-- deletes go through the admin client. A different file is a new upload with a new path.
drop policy "car-models: staff replaces" on storage.objects;
drop policy "car-media: staff replaces" on storage.objects;
