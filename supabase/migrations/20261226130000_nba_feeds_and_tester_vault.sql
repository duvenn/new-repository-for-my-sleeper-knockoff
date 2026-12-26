-- 0.14.0. Adds tables and widens who may use HardwoodVault. No save, player or league row is removed.

-- ---- Real NBA feeds ---------------------------------------------------------------------------
create table if not exists public.nba_feeds (
  feed text primary key check (feed in ('rosters','stats','injuries','scores')),
  started_at timestamptz,
  running boolean not null default false,
  ok_at timestamptz,
  rows integer not null default 0,
  error text
);
insert into public.nba_feeds (feed) values ('rosters'),('stats'),('injuries'),('scores') on conflict do nothing;
create table if not exists public.nba_games (
  id text primary key,
  starts_at timestamptz not null,
  season integer,
  season_type integer,
  state text not null check (state in ('pre','in','post')),
  detail text not null default '',
  home text not null,
  away text not null,
  home_score integer,
  away_score integer,
  home_record text,
  away_record text,
  updated_at timestamptz not null default now()
);
create index if not exists nba_games_starts_idx on public.nba_games (starts_at);
alter table public.nba_feeds enable row level security;
alter table public.nba_games enable row level security;
revoke all on table public.nba_feeds, public.nba_games from public, anon, authenticated;
grant select on table public.nba_feeds, public.nba_games to authenticated;
grant select, insert, update, delete on table public.nba_feeds, public.nba_games to service_role;
drop policy if exists "Signed-in people can read feed times" on public.nba_feeds;
create policy "Signed-in people can read feed times" on public.nba_feeds for select to authenticated using (true);
drop policy if exists "Signed-in people can read NBA games" on public.nba_games;
create policy "Signed-in people can read NBA games" on public.nba_games for select to authenticated using (true);

-- True for exactly one caller when a feed is due. Rosters, stats and injuries all write player rows, so
-- only one of them runs at a time. A run that failed or died can be tried again after three minutes.
create or replace function public.claim_nba_feed(p_feed text, p_max_age integer)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_feed text;
begin
  perform 1 from public.nba_feeds order by feed for update;
  if p_feed <> 'scores' and exists (select 1 from public.nba_feeds where feed <> 'scores' and running and started_at > now() - interval '3 minutes') then return false; end if;
  update public.nba_feeds set started_at = now(), running = true
    where feed = p_feed
      and (p_max_age <= 0 or ok_at is null or ok_at < now() - make_interval(secs => p_max_age))
      and (started_at is null or started_at < now() - interval '3 minutes' or (p_max_age <= 0 and not running and started_at < now() - interval '30 seconds'))
    returning feed into v_feed;
  return v_feed is not null;
end $$;
create or replace function public.finish_nba_feed(p_feed text, p_rows integer, p_error text)
returns void language sql security definer set search_path = '' as $$
  update public.nba_feeds set
    running = false,
    ok_at = case when p_error is null then now() else ok_at end,
    rows = case when p_error is null then p_rows else rows end,
    error = left(p_error, 300)
  where feed = p_feed;
$$;
revoke all on function public.claim_nba_feed(text,integer), public.finish_nba_feed(text,integer,text) from public, anon, authenticated;
grant execute on function public.claim_nba_feed(text,integer), public.finish_nba_feed(text,integer,text) to service_role;

-- ---- HardwoodVault for testers -----------------------------------------------------------------
create or replace function public.has_courtside_early_access()
returns boolean language sql stable security definer set search_path = '' as $$
  select public.is_courtside_developer() or exists (
    select 1 from auth.users u where u.id = auth.uid() and u.raw_app_meta_data->>'role' = 'tester'
  );
$$;
revoke all on function public.has_courtside_early_access() from public, anon;
grant execute on function public.has_courtside_early_access() to authenticated, service_role;

do $$ declare v_policy record; begin
  for v_policy in select policyname from pg_policies where schemaname = 'public' and tablename = 'myteam_saves' loop
    execute format('drop policy %I on public.myteam_saves', v_policy.policyname);
  end loop;
end $$;
create policy "Early access can read own vault" on public.myteam_saves for select to authenticated
  using ((select auth.uid()) = user_id and (select public.has_courtside_early_access()));
create policy "Early access can create own vault" on public.myteam_saves for insert to authenticated
  with check ((select auth.uid()) = user_id and (select public.has_courtside_early_access()));
create policy "Early access can update own vault" on public.myteam_saves for update to authenticated
  using ((select auth.uid()) = user_id and (select public.has_courtside_early_access()))
  with check ((select auth.uid()) = user_id and (select public.has_courtside_early_access()));
create policy "Early access can delete own vault" on public.myteam_saves for delete to authenticated
  using ((select auth.uid()) = user_id and (select public.has_courtside_early_access()));

drop policy if exists "Developers can see online games" on public.vault_matches;
drop policy if exists "Early access can see online games" on public.vault_matches;
create policy "Early access can see online games" on public.vault_matches for select to authenticated
  using ((select public.has_courtside_early_access()));
drop policy if exists "Live events reach the people they are for" on public.live_events;
create policy "Live events reach the people they are for" on public.live_events for select to authenticated
  using ((kind = 'message' and starts_at > now() - interval '2 days') or (select public.has_courtside_early_access()));

-- Same functions as before with one line changed in each: who may call them.
-- Starting and stopping live events stays with developers.
do $$ declare v_name text; v_source text; begin
  foreach v_name in array array['public.vault_create()','public.vault_join(text)','public.claim_live_event(uuid)'] loop
    v_source := pg_get_functiondef(v_name::regprocedure);
    if position('has_courtside_early_access' in v_source) > 0 then continue; end if;
    if position('if not public.is_courtside_developer() then' in v_source) = 0 then raise exception 'Unexpected definition of %', v_name; end if;
    execute replace(v_source, 'if not public.is_courtside_developer() then', 'if not public.has_courtside_early_access() then');
  end loop;
end $$;

-- ---- Road to the Ring careers (developers only) ----------------------------------------------------
create table if not exists public.road_saves (
  user_id uuid primary key references auth.users(id) on delete cascade,
  save_state jsonb not null check (jsonb_typeof(save_state) = 'object' and pg_column_size(save_state) < 200000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.road_saves enable row level security;
revoke all on table public.road_saves from public, anon, authenticated;
grant select, insert, update, delete on table public.road_saves to authenticated;
grant select on table public.road_saves to service_role;
drop policy if exists "Developers manage their own career" on public.road_saves;
create policy "Developers manage their own career" on public.road_saves for all to authenticated
  using ((select auth.uid()) = user_id and (select public.is_courtside_developer()))
  with check ((select auth.uid()) = user_id and (select public.is_courtside_developer()));
