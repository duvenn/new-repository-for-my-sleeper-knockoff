-- Road to the Ring opens for testers (0.3). Everybody still only ever sees his own career, and nothing saved changes.
drop policy if exists "Developers manage their own career" on public.road_saves;
drop policy if exists "Early access manages its own career" on public.road_saves;
create policy "Early access manages its own career" on public.road_saves for all to authenticated
  using ((select auth.uid()) = user_id and (select public.has_courtside_early_access()))
  with check ((select auth.uid()) = user_id and (select public.has_courtside_early_access()));

-- What each player's 3D face is built from: colors, hair, beard and a short list of shapes. No photo is stored. Everybody's
-- app reads it. Only developers write it, from the Faces tool in the dev panel.
create table if not exists public.player_faces (
  key text primary key check (key ~ '^[a-z]{2,40}(:[0-9]{4})?$'),
  name text not null check (char_length(name) between 1 and 80),
  recipe jsonb not null check (jsonb_typeof(recipe) = 'object' and pg_column_size(recipe) < 6000),
  source text not null default 'scan' check (source in ('scan', 'hand')),
  updated_at timestamptz not null default now()
);
create index if not exists player_faces_updated_at_idx on public.player_faces (updated_at, key);
-- The points a scan measured, kept apart so new 3D models can be given the same faces. Developers only.
create table if not exists public.player_face_scans (
  key text primary key references public.player_faces(key) on delete cascade,
  points text not null check (char_length(points) between 100 and 4000),
  updated_at timestamptz not null default now()
);
alter table public.player_faces enable row level security;
alter table public.player_face_scans enable row level security;
revoke all on public.player_faces, public.player_face_scans from public, anon, authenticated;
grant select, insert, update, delete on public.player_faces, public.player_face_scans to authenticated;
grant all on public.player_faces, public.player_face_scans to service_role;
drop policy if exists "Everybody sees the faces" on public.player_faces;
create policy "Everybody sees the faces" on public.player_faces for select to authenticated using (true);
drop policy if exists "Developers add faces" on public.player_faces;
create policy "Developers add faces" on public.player_faces for insert to authenticated with check ((select public.is_courtside_developer()));
drop policy if exists "Developers change faces" on public.player_faces;
create policy "Developers change faces" on public.player_faces for update to authenticated
  using ((select public.is_courtside_developer())) with check ((select public.is_courtside_developer()));
drop policy if exists "Developers remove faces" on public.player_faces;
create policy "Developers remove faces" on public.player_faces for delete to authenticated using ((select public.is_courtside_developer()));
drop policy if exists "Developers keep the scans" on public.player_face_scans;
create policy "Developers keep the scans" on public.player_face_scans for all to authenticated
  using ((select public.is_courtside_developer())) with check ((select public.is_courtside_developer()));
