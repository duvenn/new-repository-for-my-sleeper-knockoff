-- Commentary: which clips exist and which voice makes them. Everyone can hear the clips. Only the commentary function,
-- which checks for a developer and holds the key, can add or change them.
create table if not exists public.commentary_clips (
  voice text not null check (voice in ('play', 'color')),
  clip text not null check (clip ~ '^[a-z0-9-]{4,24}$'),
  words text not null check (char_length(words) between 1 and 200),
  path text not null unique check (path ~ '^(play|color)/[a-z0-9-]{4,40}\.mp3$'),
  reference_id text not null,
  updated_at timestamptz not null default now(),
  primary key (voice, clip)
);
create table if not exists public.commentary_voices (
  role text primary key check (role in ('play', 'color')),
  reference_id text not null check (reference_id ~* '^[a-f0-9]{16,40}$'),
  name text not null check (char_length(name) between 1 and 80),
  updated_at timestamptz not null default now()
);
alter table public.commentary_clips enable row level security;
alter table public.commentary_voices enable row level security;
revoke all on public.commentary_clips, public.commentary_voices from anon, authenticated;
grant select on public.commentary_clips to anon, authenticated;
grant all on public.commentary_clips, public.commentary_voices to service_role;
drop policy if exists "Everyone can hear the commentary" on public.commentary_clips;
create policy "Everyone can hear the commentary" on public.commentary_clips for select to anon, authenticated using (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('commentary', 'commentary', true, 1048576, array['audio/mpeg'])
on conflict (id) do update set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- The park: people who are in it at the same time see each other walking around. One private room, open to testers and
-- developers, and nothing said in it is stored.
create or replace function public.park_room(p_topic text)
returns boolean language sql stable security definer set search_path = '' as $$
  select auth.uid() is not null and p_topic ~ '^park:[a-z0-9]{1,12}$' and public.has_courtside_early_access();
$$;
revoke all on function public.park_room(text) from public, anon;
grant execute on function public.park_room(text) to authenticated;
drop policy if exists "Early access can see the park" on realtime.messages;
create policy "Early access can see the park" on realtime.messages for select to authenticated
  using (realtime.messages.extension in ('broadcast', 'presence') and (select public.park_room((select realtime.topic()))));
drop policy if exists "Early access can walk in the park" on realtime.messages;
create policy "Early access can walk in the park" on realtime.messages for insert to authenticated
  with check (realtime.messages.extension in ('broadcast', 'presence') and (select public.park_room((select realtime.topic()))));
