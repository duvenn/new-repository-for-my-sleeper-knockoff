-- The soundtrack: MP3s developers add in the dev menu. Everyone can hear them, and only developers can add, rename or remove them.
create table if not exists public.soundtrack_songs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 140),
  artist text not null default '' check (char_length(artist) <= 140),
  path text not null unique check (path ~ '^[0-9a-f-]{36}\.mp3$'),
  size bigint not null default 0 check (size between 0 and 20971520),
  created_at timestamptz not null default now()
);
alter table public.soundtrack_songs enable row level security;
revoke all on public.soundtrack_songs from anon, authenticated;
grant select on public.soundtrack_songs to anon, authenticated;
grant insert, delete on public.soundtrack_songs to authenticated;
grant update (title, artist) on public.soundtrack_songs to authenticated;
drop policy if exists "Everyone can see the soundtrack" on public.soundtrack_songs;
create policy "Everyone can see the soundtrack" on public.soundtrack_songs for select to anon, authenticated using (true);
drop policy if exists "Developers can add songs" on public.soundtrack_songs;
create policy "Developers can add songs" on public.soundtrack_songs for insert to authenticated with check ((select public.is_courtside_developer()));
drop policy if exists "Developers can rename songs" on public.soundtrack_songs;
create policy "Developers can rename songs" on public.soundtrack_songs for update to authenticated using ((select public.is_courtside_developer())) with check ((select public.is_courtside_developer()));
drop policy if exists "Developers can remove songs" on public.soundtrack_songs;
create policy "Developers can remove songs" on public.soundtrack_songs for delete to authenticated using ((select public.is_courtside_developer()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('soundtrack', 'soundtrack', true, 20971520, array['audio/mpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
drop policy if exists "Developers can see soundtrack files" on storage.objects;
create policy "Developers can see soundtrack files" on storage.objects for select to authenticated using (bucket_id = 'soundtrack' and (select public.is_courtside_developer()));
drop policy if exists "Developers can add soundtrack files" on storage.objects;
create policy "Developers can add soundtrack files" on storage.objects for insert to authenticated with check (bucket_id = 'soundtrack' and name ~ '^[0-9a-f-]{36}\.mp3$' and (select public.is_courtside_developer()));
drop policy if exists "Developers can remove soundtrack files" on storage.objects;
create policy "Developers can remove soundtrack files" on storage.objects for delete to authenticated using (bucket_id = 'soundtrack' and (select public.is_courtside_developer()));
