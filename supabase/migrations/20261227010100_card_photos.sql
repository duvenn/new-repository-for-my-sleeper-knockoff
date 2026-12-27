-- Pictures developers put on HardwoodVault cards in the Photo lab. Anyone can see them; only developers can add,
-- replace or remove them. Nothing else about storage changes.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('card-photos', 'card-photos', true, 1572864, array['image/jpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Signed-in people can list card photos" on storage.objects;
create policy "Signed-in people can list card photos" on storage.objects for select to authenticated using (bucket_id = 'card-photos');
drop policy if exists "Developers can add card photos" on storage.objects;
create policy "Developers can add card photos" on storage.objects for insert to authenticated
  with check (bucket_id = 'card-photos' and name ~ '^[a-z0-9]{2,50}(-[0-9]{4})?\.jpg$' and (select public.is_courtside_developer()));
drop policy if exists "Developers can replace card photos" on storage.objects;
create policy "Developers can replace card photos" on storage.objects for update to authenticated
  using (bucket_id = 'card-photos' and (select public.is_courtside_developer()))
  with check (bucket_id = 'card-photos' and name ~ '^[a-z0-9]{2,50}(-[0-9]{4})?\.jpg$' and (select public.is_courtside_developer()));
drop policy if exists "Developers can remove card photos" on storage.objects;
create policy "Developers can remove card photos" on storage.objects for delete to authenticated
  using (bucket_id = 'card-photos' and (select public.is_courtside_developer()));
