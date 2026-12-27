-- Private bucket for client inspiration photos.
-- Photos are resized to JPEG in the browser before upload; the bucket still enforces size and type.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('inspiration', 'inspiration', false, 5242880, array['image/jpeg', 'image/png', 'image/webp']);

-- Each tech works only inside her own folder: inspiration/<her user id>/<file>.
create policy "inspiration: read own"
  on storage.objects for select to authenticated
  using (bucket_id = 'inspiration' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "inspiration: upload own"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'inspiration' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "inspiration: delete own"
  on storage.objects for delete to authenticated
  using (bucket_id = 'inspiration' and (storage.foldername(name))[1] = (select auth.uid())::text);
