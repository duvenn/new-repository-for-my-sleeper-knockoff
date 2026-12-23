-- Courtside Fantasy Basketball schema
-- Apply with: supabase db push
-- This migration creates the database contract. Never expose a service_role key in the browser.

create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Manager',
  avatar_url text,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  insert into public.profiles(id,display_name)
  values(new.id,coalesce(new.raw_user_meta_data->>'display_name',split_part(new.email,'@',1),'Manager'))
  on conflict(id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute procedure public.handle_new_user();

create table if not exists public.leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 64),
  commissioner_id uuid not null references public.profiles(id),
  mode text not null check(mode in ('real','fictional')),
  format text not null check(format in ('Redraft','Keeper','Dynasty')),
  scoring_mode text not null default 'points' check(scoring_mode in ('points','lock_in','game_pick')),
  settings jsonb not null default '{}'::jsonb,
  invite_code text not null unique default upper(substr(encode(gen_random_bytes(8),'hex'),1,8)),
  season integer not null default 1 check(season > 0),
  week integer not null default 1 check(week > 0),
  status text not null default 'setup' check(status in ('setup','drafting','in_season','playoffs','complete')),
  created_at timestamptz not null default now()
);

create table if not exists public.league_members (
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  team_name text not null check(length(trim(team_name)) between 2 and 32),
  team_logo text,
  role text not null default 'manager' check(role in ('commissioner','manager')),
  faab_remaining integer not null default 100 check(faab_remaining >= 0),
  auction_budget integer not null default 200 check(auction_budget >= 0),
  wins integer not null default 0,
  losses integer not null default 0,
  points_for numeric(12,2) not null default 0,
  points_against numeric(12,2) not null default 0,
  created_at timestamptz not null default now(),
  primary key(league_id,user_id)
);

create table if not exists public.players (
  id text primary key,
  provider text not null default 'seed',
  provider_id text,
  full_name text not null,
  position text not null,
  nba_team text,
  stats jsonb not null default '{}'::jsonb,
  overall integer not null default 70 check(overall between 0 and 100),
  injury_status text not null default 'Healthy',
  injury_profile jsonb not null default '{}'::jsonb,
  source text not null default 'illustrative-seed',
  source_updated_at timestamptz,
  created_at timestamptz not null default now(),
  unique(provider,provider_id)
);

create table if not exists public.myplayers (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  name text not null check(length(trim(name)) between 2 and 36),
  position text not null check(position in ('PG','SG','SF','PF','C')),
  height text not null,
  weight integer check(weight between 120 and 400),
  archetype text not null,
  ratings jsonb not null default '{}'::jsonb,
  stat_profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  unique(league_id,user_id),
  unique(id,league_id,user_id)
);

create table if not exists public.roster_entries (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid not null,
  player_id text references public.players(id),
  custom_player_id uuid references public.myplayers(id),
  slot text not null default 'BN' check(slot in ('PG','SG','SF','PF','C','G','F','UTIL','BN','IR')),
  acquired_at timestamptz not null default now(),
  constraint roster_player_xor check ((player_id is not null)::int + (custom_player_id is not null)::int = 1),
  foreign key(league_id,user_id) references public.league_members(league_id,user_id) on delete cascade
);
create unique index if not exists roster_unique_nba_player on public.roster_entries(league_id,player_id) where player_id is not null;
create unique index if not exists roster_unique_custom_player on public.roster_entries(league_id,custom_player_id) where custom_player_id is not null;
create index if not exists roster_owner_idx on public.roster_entries(league_id,user_id);

create table if not exists public.drafts (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null unique references public.leagues(id) on delete cascade,
  status text not null default 'not_started' check(status in ('not_started','live','paused','complete')),
  draft_type text not null default 'snake' check(draft_type in ('snake','linear','auction')),
  rounds integer not null default 13 check(rounds between 1 and 30),
  pick_timer_seconds integer not null default 60 check(pick_timer_seconds between 15 and 600),
  current_pick integer not null default 0,
  deadline timestamptz,
  nominated_player_id text references public.players(id),
  nomination_bid integer,
  nominated_by uuid references public.profiles(id),
  updated_at timestamptz not null default now()
);

create table if not exists public.draft_picks (
  id uuid primary key default gen_random_uuid(),
  draft_id uuid not null references public.drafts(id) on delete cascade,
  league_id uuid not null references public.leagues(id) on delete cascade,
  pick_number integer not null,
  round integer not null,
  user_id uuid not null,
  player_id text references public.players(id),
  custom_player_id uuid references public.myplayers(id),
  bid integer,
  picked_at timestamptz not null default now(),
  unique(draft_id,pick_number),
  constraint draft_player_xor check ((player_id is not null)::int + (custom_player_id is not null)::int = 1)
);
create unique index if not exists draft_unique_nba_player on public.draft_picks(league_id,player_id) where player_id is not null;
create unique index if not exists draft_unique_custom_player on public.draft_picks(league_id,custom_player_id) where custom_player_id is not null;

create table if not exists public.week_simulations (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  week integer not null,
  season integer not null,
  status text not null default 'ready' check(status in ('ready','awaiting_locks','finalized','cancelled')),
  scoring_mode text not null,
  results jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  finalized_at timestamptz,
  unique(league_id,season,week)
);

create table if not exists public.player_game_stats (
  id uuid primary key default gen_random_uuid(),
  simulation_id uuid not null references public.week_simulations(id) on delete cascade,
  league_id uuid not null references public.leagues(id) on delete cascade,
  season integer not null,
  week integer not null,
  user_id uuid not null,
  player_id text references public.players(id),
  custom_player_id uuid references public.myplayers(id),
  game_number integer not null,
  played boolean not null default true,
  minutes numeric(5,1) not null default 0,
  pts integer not null default 0,
  reb integer not null default 0,
  ast integer not null default 0,
  stl integer not null default 0,
  blk integer not null default 0,
  tov integer not null default 0,
  threes integer not null default 0,
  fantasy_points numeric(10,2) not null default 0,
  injury_status text,
  injury_games integer,
  created_at timestamptz not null default now(),
  constraint game_stats_player_xor check ((player_id is not null)::int + (custom_player_id is not null)::int = 1),
  unique(simulation_id,player_id,game_number),
  unique(simulation_id,custom_player_id,game_number)
);
create index if not exists game_stats_week_idx on public.player_game_stats(league_id,season,week,user_id);

create table if not exists public.injury_events (
  id uuid primary key default gen_random_uuid(),
  simulation_id uuid not null references public.week_simulations(id) on delete cascade,
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid not null,
  player_id text references public.players(id),
  custom_player_id uuid references public.myplayers(id),
  status text not null,
  estimated_games integer not null default 1,
  probability numeric(7,6),
  created_at timestamptz not null default now()
);

create table if not exists public.lock_ins (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  season integer not null,
  week integer not null,
  user_id uuid not null,
  player_id text references public.players(id),
  custom_player_id uuid references public.myplayers(id),
  game_stat_id uuid not null references public.player_game_stats(id),
  locked_at timestamptz not null default now(),
  constraint lock_in_player_xor check ((player_id is not null)::int + (custom_player_id is not null)::int = 1)
);
create unique index if not exists lock_in_one_per_nba_player on public.lock_ins(league_id,season,week,player_id) where player_id is not null;
create unique index if not exists lock_in_one_per_custom_player on public.lock_ins(league_id,season,week,custom_player_id) where custom_player_id is not null;

create table if not exists public.game_picks (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  season integer not null,
  week integer not null,
  user_id uuid not null,
  player_id text references public.players(id),
  custom_player_id uuid references public.myplayers(id),
  game_number integer not null check(game_number between 1 and 10),
  created_at timestamptz not null default now(),
  constraint game_pick_player_xor check ((player_id is not null)::int + (custom_player_id is not null)::int = 1)
);
create unique index if not exists game_pick_one_per_nba_player on public.game_picks(league_id,season,week,player_id) where player_id is not null;
create unique index if not exists game_pick_one_per_custom_player on public.game_picks(league_id,season,week,custom_player_id) where custom_player_id is not null;

create table if not exists public.matchups (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  season integer not null,
  week integer not null,
  home_user_id uuid not null,
  away_user_id uuid not null,
  home_score numeric(12,2) not null default 0,
  away_score numeric(12,2) not null default 0,
  status text not null default 'scheduled' check(status in ('scheduled','final')),
  created_at timestamptz not null default now(),
  unique(league_id,season,week,home_user_id),
  check(home_user_id<>away_user_id)
);

create table if not exists public.trades (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  proposer_id uuid not null references public.profiles(id),
  status text not null default 'pending' check(status in ('pending','review','completed','rejected','vetoed','cancelled')),
  notes text not null default '',
  veto_deadline timestamptz,
  created_at timestamptz not null default now(),
  completed_at timestamptz
);
create table if not exists public.trade_participants (
  trade_id uuid not null references public.trades(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  status text not null default 'pending' check(status in ('pending','accepted','rejected')),
  responded_at timestamptz,
  primary key(trade_id,user_id)
);
create table if not exists public.trade_assets (
  id uuid primary key default gen_random_uuid(),
  trade_id uuid not null references public.trades(id) on delete cascade,
  from_user_id uuid not null references public.profiles(id),
  to_user_id uuid not null references public.profiles(id),
  player_id text references public.players(id),
  custom_player_id uuid references public.myplayers(id),
  draft_pick_id uuid references public.draft_picks(id),
  asset_name text,
  constraint trade_asset_xor check (num_nonnulls(player_id,custom_player_id,draft_pick_id)=1),
  check(from_user_id<>to_user_id)
);

create table if not exists public.trade_block (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid not null,
  player_id text references public.players(id),
  custom_player_id uuid references public.myplayers(id),
  note text not null default 'Open to offers',
  status text not null default 'active' check(status in ('active','removed')),
  created_at timestamptz not null default now(),
  constraint trade_block_player_xor check ((player_id is not null)::int + (custom_player_id is not null)::int = 1),
  foreign key(league_id,user_id) references public.league_members(league_id,user_id) on delete cascade
);

create table if not exists public.waiver_claims (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid not null,
  player_id text references public.players(id),
  custom_player_id uuid references public.myplayers(id),
  bid integer not null check(bid>=0),
  drop_player_id text references public.players(id),
  drop_custom_player_id uuid references public.myplayers(id),
  status text not null default 'pending' check(status in ('pending','awarded','denied','cancelled')),
  created_at timestamptz not null default now(),
  processed_at timestamptz,
  constraint waiver_player_xor check ((player_id is not null)::int + (custom_player_id is not null)::int = 1),
  foreign key(league_id,user_id) references public.league_members(league_id,user_id) on delete cascade
);

create table if not exists public.league_messages (
  id bigint generated always as identity primary key,
  league_id uuid not null references public.leagues(id) on delete cascade,
  user_id uuid not null references public.profiles(id),
  body text not null check(length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index if not exists league_messages_time_idx on public.league_messages(league_id,created_at desc);

create table if not exists public.league_activity (
  id bigint generated always as identity primary key,
  league_id uuid not null references public.leagues(id) on delete cascade,
  actor_id uuid references public.profiles(id),
  event_type text not null,
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create or replace function public.is_league_member(p_league_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.league_members m where m.league_id=p_league_id and m.user_id=auth.uid()); $$;

create or replace function public.is_league_commissioner(p_league_id uuid)
returns boolean language sql stable security definer set search_path=public
as $$ select exists(select 1 from public.leagues l where l.id=p_league_id and l.commissioner_id=auth.uid()); $$;

-- RLS is enabled for every multi-user table.
alter table public.profiles enable row level security;
alter table public.leagues enable row level security;
alter table public.league_members enable row level security;
alter table public.players enable row level security;
alter table public.myplayers enable row level security;
alter table public.roster_entries enable row level security;
alter table public.drafts enable row level security;
alter table public.draft_picks enable row level security;
alter table public.week_simulations enable row level security;
alter table public.player_game_stats enable row level security;
alter table public.injury_events enable row level security;
alter table public.lock_ins enable row level security;
alter table public.game_picks enable row level security;
alter table public.matchups enable row level security;
alter table public.trades enable row level security;
alter table public.trade_participants enable row level security;
alter table public.trade_assets enable row level security;
alter table public.trade_block enable row level security;
alter table public.waiver_claims enable row level security;
alter table public.league_messages enable row level security;
alter table public.league_activity enable row level security;

create policy profiles_select_league_peers on public.profiles for select to authenticated
using (id=auth.uid() or exists(
 select 1 from public.league_members mine
 join public.league_members peer on peer.league_id=mine.league_id
 where mine.user_id=auth.uid() and peer.user_id=profiles.id
));

create policy leagues_select_members on public.leagues for select to authenticated using(public.is_league_member(id));
create policy leagues_insert_commissioner on public.leagues for insert to authenticated with check(commissioner_id=auth.uid());
create policy leagues_update_commissioner on public.leagues for update to authenticated using(public.is_league_commissioner(id)) with check(public.is_league_commissioner(id));

create policy members_select_league on public.league_members for select to authenticated using(public.is_league_member(league_id));
create policy members_update_own_team on public.league_members for update to authenticated using(user_id=auth.uid() and public.is_league_member(league_id)) with check(user_id=auth.uid() and public.is_league_member(league_id));
create policy players_select_authenticated on public.players for select to authenticated using(true);
create policy myplayers_select_members on public.myplayers for select to authenticated using(public.is_league_member(league_id));
create policy roster_select_members on public.roster_entries for select to authenticated using(public.is_league_member(league_id));
create policy roster_insert_own on public.roster_entries for insert to authenticated with check(user_id=auth.uid() and public.is_league_member(league_id));
create policy roster_update_own on public.roster_entries for update to authenticated using(user_id=auth.uid() and public.is_league_member(league_id)) with check(user_id=auth.uid() and public.is_league_member(league_id));
create policy roster_delete_own on public.roster_entries for delete to authenticated using(user_id=auth.uid() and public.is_league_member(league_id));

create policy drafts_select_members on public.drafts for select to authenticated using(public.is_league_member(league_id));
create policy drafts_update_commissioner on public.drafts for update to authenticated using(public.is_league_commissioner(league_id)) with check(public.is_league_commissioner(league_id));
create policy draft_picks_select_members on public.draft_picks for select to authenticated using(public.is_league_member(league_id));
create policy simulations_select_members on public.week_simulations for select to authenticated using(public.is_league_member(league_id));
create policy game_stats_select_members on public.player_game_stats for select to authenticated using(public.is_league_member(league_id));
create policy injuries_select_members on public.injury_events for select to authenticated using(public.is_league_member(league_id));
create policy lock_ins_select_members on public.lock_ins for select to authenticated using(public.is_league_member(league_id));
create policy game_picks_select_members on public.game_picks for select to authenticated using(public.is_league_member(league_id));
create policy matchups_select_members on public.matchups for select to authenticated using(public.is_league_member(league_id));
create policy trades_select_members on public.trades for select to authenticated using(public.is_league_member(league_id));
create policy trade_participants_select_members on public.trade_participants for select to authenticated using(exists(select 1 from public.trades t where t.id=trade_id and public.is_league_member(t.league_id)));
create policy trade_assets_select_members on public.trade_assets for select to authenticated using(exists(select 1 from public.trades t where t.id=trade_id and public.is_league_member(t.league_id)));
create policy trade_block_select_members on public.trade_block for select to authenticated using(public.is_league_member(league_id));
create policy trade_block_manage_own on public.trade_block for all to authenticated using(user_id=auth.uid() and public.is_league_member(league_id)) with check(user_id=auth.uid() and public.is_league_member(league_id));
create policy waivers_select_members on public.waiver_claims for select to authenticated using(public.is_league_member(league_id));
create policy messages_select_members on public.league_messages for select to authenticated using(public.is_league_member(league_id));
create policy messages_insert_self on public.league_messages for insert to authenticated with check(user_id=auth.uid() and public.is_league_member(league_id));
create policy activity_select_members on public.league_activity for select to authenticated using(public.is_league_member(league_id));

-- League creation and joining are SECURITY DEFINER transactions, so MyPlayer creation
-- and roster placement cannot be skipped by the browser.
create or replace function public.create_league(
 p_name text,p_mode text,p_format text,p_scoring_mode text,p_settings jsonb,
 p_team_name text,p_team_logo text,p_myplayer jsonb default null
) returns uuid language plpgsql security definer set search_path=public
as $$
declare v_league uuid; v_user uuid:=auth.uid(); v_my uuid; v_team_count integer;
begin
 if v_user is null then raise exception 'Sign in first.'; end if;
 if p_mode not in ('real','fictional') then raise exception 'Invalid league mode.'; end if;
 if p_format not in ('Redraft','Keeper','Dynasty') then raise exception 'Invalid league format.'; end if;
 if p_scoring_mode not in ('points','lock_in','game_pick') then raise exception 'Invalid scoring mode.'; end if;
 v_team_count:=coalesce((p_settings->>'teamCount')::integer,8);
 if v_team_count<4 or v_team_count>16 then raise exception 'League size must be between 4 and 16.'; end if;
 if p_mode='fictional' and p_myplayer is null then raise exception 'Fictional leagues require a MyPlayer at creation.'; end if;
 insert into public.leagues(name,commissioner_id,mode,format,scoring_mode,settings,status)
 values(trim(p_name),v_user,p_mode,p_format,p_scoring_mode,coalesce(p_settings,'{}'::jsonb),'setup')
 returning id into v_league;
 insert into public.league_members(league_id,user_id,team_name,team_logo,role,faab_remaining)
 values(v_league,v_user,trim(p_team_name),p_team_logo,'commissioner',coalesce((p_settings->>'faabBudget')::integer,100));
 insert into public.drafts(league_id,draft_type,rounds,pick_timer_seconds)
 values(v_league,coalesce(p_settings->>'draftType','snake'),coalesce((p_settings->>'draftRounds')::integer,13),coalesce((p_settings->>'draftTimer')::integer,60));
 if p_mode='fictional' then
  insert into public.myplayers(league_id,user_id,name,position,height,weight,archetype,ratings,stat_profile)
  values(v_league,v_user,p_myplayer->>'name',p_myplayer->>'position',coalesce(p_myplayer->>'height','6 ft 5 in'),nullif(p_myplayer->>'weight','')::integer,coalesce(p_myplayer->>'archetype','Two-Way Shot Creator'),coalesce(p_myplayer->'ratings','{}'::jsonb),coalesce(p_myplayer->'stats','{}'::jsonb))
  returning id into v_my;
  insert into public.roster_entries(league_id,user_id,custom_player_id,slot) values(v_league,v_user,v_my,'BN');
 end if;
 insert into public.league_activity(league_id,actor_id,event_type,payload) values(v_league,v_user,'league_created',jsonb_build_object('mode',p_mode,'format',p_format));
 return v_league;
end;
$$;

create or replace function public.join_league(p_invite_code text,p_team_name text,p_team_logo text,p_myplayer jsonb default null)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_league public.leagues%rowtype; v_user uuid:=auth.uid(); v_max integer; v_count integer; v_my uuid;
begin
 if v_user is null then raise exception 'Sign in first.'; end if;
 select * into v_league from public.leagues where invite_code=upper(trim(p_invite_code)) for update;
 if not found then raise exception 'Invite code not found.'; end if;
 if exists(select 1 from public.league_members where league_id=v_league.id and user_id=v_user) then return v_league.id; end if;
 v_max:=coalesce((v_league.settings->>'teamCount')::integer,8);
 select count(*) into v_count from public.league_members where league_id=v_league.id;
 if v_count>=v_max then raise exception 'This league is full.'; end if;
 if v_league.mode='fictional' and p_myplayer is null then raise exception 'Create a MyPlayer to join this Fictional league.'; end if;
 if v_league.mode='real' and p_myplayer is not null then raise exception 'MyPlayer is only available in Fictional leagues.'; end if;
 insert into public.league_members(league_id,user_id,team_name,team_logo,role,faab_remaining)
 values(v_league.id,v_user,trim(p_team_name),p_team_logo,'manager',coalesce((v_league.settings->>'faabBudget')::integer,100));
 if v_league.mode='fictional' then
  insert into public.myplayers(league_id,user_id,name,position,height,weight,archetype,ratings,stat_profile)
  values(v_league.id,v_user,p_myplayer->>'name',p_myplayer->>'position',coalesce(p_myplayer->>'height','6 ft 5 in'),nullif(p_myplayer->>'weight','')::integer,coalesce(p_myplayer->>'archetype','Two-Way Shot Creator'),coalesce(p_myplayer->'ratings','{}'::jsonb),coalesce(p_myplayer->'stats','{}'::jsonb))
  returning id into v_my;
  insert into public.roster_entries(league_id,user_id,custom_player_id,slot) values(v_league.id,v_user,v_my,'BN');
 end if;
 insert into public.league_activity(league_id,actor_id,event_type,payload) values(v_league.id,v_user,'manager_joined',jsonb_build_object('team_name',p_team_name));
 return v_league.id;
end;
$$;

create or replace function public.start_draft(p_league_id uuid,p_draft_type text,p_rounds integer,p_pick_timer_seconds integer)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_id uuid;
begin
 if not public.is_league_commissioner(p_league_id) then raise exception 'Only the commissioner can start the draft.'; end if;
 if p_draft_type not in ('snake','linear','auction') then raise exception 'Invalid draft type.'; end if;
 insert into public.drafts(league_id,status,draft_type,rounds,pick_timer_seconds,current_pick,deadline)
 values(p_league_id,'live',p_draft_type,p_rounds,p_pick_timer_seconds,0,now()+make_interval(secs=>p_pick_timer_seconds))
 on conflict(league_id) do update set status='live',draft_type=excluded.draft_type,rounds=excluded.rounds,pick_timer_seconds=excluded.pick_timer_seconds,current_pick=0,deadline=excluded.deadline,updated_at=now()
 returning id into v_id;
 update public.leagues set status='drafting' where id=p_league_id;
 return v_id;
end;
$$;

create or replace function public.make_draft_pick(p_league_id uuid,p_player_id text,p_auction_bid integer default 0)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_draft public.drafts%rowtype; v_user uuid:=auth.uid(); v_count integer; v_idx integer; v_round integer; v_order integer; v_on_clock uuid; v_team_count integer; v_pick uuid; v_player public.players%rowtype; v_budget integer;
begin
 if not public.is_league_member(p_league_id) then raise exception 'Not a member of this league.'; end if;
 select * into v_draft from public.drafts where league_id=p_league_id for update;
 if not found or v_draft.status<>'live' then raise exception 'Draft is not live.'; end if;
 if exists(select 1 from public.draft_picks where league_id=p_league_id and player_id=p_player_id) then raise exception 'Player has already been drafted.'; end if;
 select count(*) into v_team_count from public.league_members where league_id=p_league_id;
 v_round:=(v_draft.current_pick / v_team_count)+1;
 v_idx:=v_draft.current_pick % v_team_count;
 if v_draft.draft_type='snake' and mod(v_round,2)=0 then v_order:=v_team_count-v_idx; else v_order:=v_idx+1; end if;
 select user_id into v_on_clock from public.league_members where league_id=p_league_id order by created_at,user_id offset (v_order-1) limit 1;
 if v_draft.draft_type<>'auction' and v_on_clock<>v_user then raise exception 'It is not your turn.'; end if;
 if v_draft.draft_type='auction' then
  select auction_budget into v_budget from public.league_members where league_id=p_league_id and user_id=v_user for update;
  if p_auction_bid<1 or p_auction_bid>v_budget then raise exception 'Bid exceeds remaining auction budget.'; end if;
  update public.league_members set auction_budget=auction_budget-p_auction_bid where league_id=p_league_id and user_id=v_user;
 end if;
 select * into v_player from public.players where id=p_player_id;
 if not found then raise exception 'Player not found.'; end if;
 insert into public.roster_entries(league_id,user_id,player_id,slot) values(p_league_id,v_user,p_player_id,'BN');
 insert into public.draft_picks(draft_id,league_id,pick_number,round,user_id,player_id,bid)
 values(v_draft.id,p_league_id,v_draft.current_pick+1,v_round,v_user,p_player_id,nullif(p_auction_bid,0)) returning id into v_pick;
 update public.drafts set current_pick=current_pick+1,deadline=now()+make_interval(secs=>pick_timer_seconds),status=case when current_pick+1>=rounds*v_team_count then 'complete' else 'live' end,updated_at=now() where id=v_draft.id;
 if v_draft.current_pick+1>=v_draft.rounds*v_team_count then update public.leagues set status='in_season' where id=p_league_id; end if;
 return v_pick;
end;
$$;

create or replace function public.propose_trade(p_league_id uuid,p_participants jsonb,p_assets jsonb,p_notes text default '')
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_trade uuid; v_participant jsonb; v_asset jsonb; v_from uuid; v_to uuid; v_pid text; v_custom uuid; v_pick uuid;
begin
 if not public.is_league_member(p_league_id) then raise exception 'Not a league member.'; end if;
 if jsonb_typeof(p_participants)<>'array' or jsonb_array_length(p_participants)<2 then raise exception 'A trade requires at least two managers.'; end if;
 if jsonb_typeof(p_assets)<>'array' or jsonb_array_length(p_assets)<2 then raise exception 'A trade must include assets on both sides.'; end if;
 insert into public.trades(league_id,proposer_id,notes) values(p_league_id,auth.uid(),coalesce(p_notes,'')) returning id into v_trade;
 for v_participant in select * from jsonb_array_elements(p_participants) loop
  if not exists(select 1 from public.league_members where league_id=p_league_id and user_id=(v_participant#>>'{}')::uuid) then raise exception 'Trade participant is not in this league.'; end if;
  insert into public.trade_participants(trade_id,user_id,status) values(v_trade,(v_participant#>>'{}')::uuid,case when (v_participant#>>'{}')::uuid=auth.uid() then 'accepted' else 'pending' end);
 end loop;
 for v_asset in select * from jsonb_array_elements(p_assets) loop
  v_from:=(v_asset->>'fromUserId')::uuid;v_to:=(v_asset->>'toUserId')::uuid;
  v_pid:=v_asset->>'playerId';v_custom:=nullif(v_asset->>'customPlayerId','')::uuid;v_pick:=nullif(v_asset->>'draftPickId','')::uuid;
  if not exists(select 1 from public.trade_participants where trade_id=v_trade and user_id=v_from) or not exists(select 1 from public.trade_participants where trade_id=v_trade and user_id=v_to) then raise exception 'Every asset sender and receiver must be a participant.'; end if;
  if v_pid is not null and not exists(select 1 from public.roster_entries where league_id=p_league_id and user_id=v_from and player_id=v_pid) then raise exception 'Sender does not own that player.'; end if;
  if v_custom is not null and not exists(select 1 from public.roster_entries where league_id=p_league_id and user_id=v_from and custom_player_id=v_custom) then raise exception 'Sender does not own that MyPlayer.'; end if;
  if v_pick is not null and not exists(select 1 from public.draft_picks where id=v_pick and league_id=p_league_id and user_id=v_from) then raise exception 'Sender does not own that draft pick.'; end if;
  insert into public.trade_assets(trade_id,from_user_id,to_user_id,player_id,custom_player_id,draft_pick_id,asset_name)
  values(v_trade,v_from,v_to,v_pid,v_custom,v_pick,v_asset->>'assetName');
 end loop;
 insert into public.league_activity(league_id,actor_id,event_type,payload) values(p_league_id,auth.uid(),'trade_proposed',jsonb_build_object('trade_id',v_trade));
 return v_trade;
end;
$$;

create or replace function public.respond_to_trade(p_trade_id uuid,p_accept boolean)
returns text language plpgsql security definer set search_path=public
as $$
declare v_trade public.trades%rowtype; v_league public.leagues%rowtype; v_user uuid:=auth.uid(); v_all boolean;
begin
 select t.* into v_trade from public.trades t where t.id=p_trade_id for update;
 if not found then raise exception 'Trade not found.'; end if;
 if not exists(select 1 from public.trade_participants where trade_id=p_trade_id and user_id=v_user and status='pending') then raise exception 'No pending response for your account.'; end if;
 update public.trade_participants set status=case when p_accept then 'accepted' else 'rejected' end,responded_at=now() where trade_id=p_trade_id and user_id=v_user;
 if not p_accept then update public.trades set status='rejected' where id=p_trade_id;return 'rejected';end if;
 select bool_and(status='accepted') into v_all from public.trade_participants where trade_id=p_trade_id;
 if v_all then
  select * into v_league from public.leagues where id=v_trade.league_id;
  if coalesce((v_league.settings->>'tradeVeto')::boolean,true) then
   update public.trades set status='review',veto_deadline=now()+interval '24 hours' where id=p_trade_id;return 'review';
  end if;
  -- Transfer player assets atomically. Draft-pick ownership is changed on the pick row.
  update public.roster_entries r set user_id=a.to_user_id from public.trade_assets a
   where a.trade_id=p_trade_id and r.league_id=v_trade.league_id and r.user_id=a.from_user_id
    and ((a.player_id is not null and r.player_id=a.player_id) or (a.custom_player_id is not null and r.custom_player_id=a.custom_player_id));
  update public.draft_picks p set user_id=a.to_user_id from public.trade_assets a
   where a.trade_id=p_trade_id and a.draft_pick_id=p.id;
  update public.trades set status='completed',completed_at=now() where id=p_trade_id;
  return 'completed';
 end if;
 return 'accepted';
end;
$$;

create or replace function public.review_trade(p_trade_id uuid,p_approve boolean)
returns text language plpgsql security definer set search_path=public
as $$
declare v_trade public.trades%rowtype;
begin
 select * into v_trade from public.trades where id=p_trade_id for update;
 if not found or not public.is_league_commissioner(v_trade.league_id) then raise exception 'Commissioner access required.'; end if;
 if v_trade.status<>'review' then raise exception 'Trade is not in review.'; end if;
 if not p_approve then update public.trades set status='vetoed' where id=p_trade_id;return 'vetoed';end if;
 update public.roster_entries r set user_id=a.to_user_id from public.trade_assets a
  where a.trade_id=p_trade_id and r.league_id=v_trade.league_id and r.user_id=a.from_user_id
   and ((a.player_id is not null and r.player_id=a.player_id) or (a.custom_player_id is not null and r.custom_player_id=a.custom_player_id));
 update public.draft_picks p set user_id=a.to_user_id from public.trade_assets a where a.trade_id=p_trade_id and a.draft_pick_id=p.id;
 update public.trades set status='completed',completed_at=now() where id=p_trade_id;
 return 'completed';
end;
$$;

create or replace function public.set_lock_in(p_league_id uuid,p_player_id text,p_game_stat_id uuid)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_week integer;v_season integer;v_user uuid:=auth.uid();v_mode text;v_lock uuid;
begin
 select week,season,scoring_mode into v_week,v_season,v_mode from public.leagues where id=p_league_id;
 if not public.is_league_member(p_league_id) then raise exception 'Not a league member.';end if;
 if v_mode<>'lock_in' then raise exception 'Lock-In is not enabled for this league.';end if;
 if not exists(select 1 from public.roster_entries where league_id=p_league_id and user_id=v_user and player_id=p_player_id) then raise exception 'Player is not on your roster.';end if;
 if not exists(select 1 from public.player_game_stats where id=p_game_stat_id and league_id=p_league_id and week=v_week and player_id=p_player_id and user_id=v_user and played) then raise exception 'Game result is unavailable.';end if;
 insert into public.lock_ins(league_id,season,week,user_id,player_id,game_stat_id) values(p_league_id,v_season,v_week,v_user,p_player_id,p_game_stat_id) returning id into v_lock;
 return v_lock;
end;
$$;

create or replace function public.set_game_pick(p_league_id uuid,p_player_id text,p_game_number integer)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_week integer;v_season integer;v_mode text;v_pick uuid;v_user uuid:=auth.uid();
begin
 select week,season,scoring_mode into v_week,v_season,v_mode from public.leagues where id=p_league_id;
 if not public.is_league_member(p_league_id) then raise exception 'Not a league member.';end if;
 if v_mode<>'game_pick' then raise exception 'Game Pick is not enabled for this league.';end if;
 if exists(select 1 from public.week_simulations where league_id=p_league_id and season=v_season and week=v_week and status<>'cancelled') then raise exception 'Game picks close when simulation starts.';end if;
 if not exists(select 1 from public.roster_entries where league_id=p_league_id and user_id=v_user and player_id=p_player_id) then raise exception 'Player is not on your roster.';end if;
 insert into public.game_picks(league_id,season,week,user_id,player_id,game_number)
 values(p_league_id,v_season,v_week,v_user,p_player_id,p_game_number)
 on conflict(league_id,season,week,player_id) where player_id is not null do update set game_number=excluded.game_number
 returning id into v_pick;
 return v_pick;
end;
$$;

create or replace function public.place_waiver_claim(p_league_id uuid,p_player_id text,p_bid integer,p_drop_player_id text default null)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_user uuid:=auth.uid();v_faab integer;v_claim uuid;
begin
 select faab_remaining into v_faab from public.league_members where league_id=p_league_id and user_id=v_user for update;
 if not found then raise exception 'Not a league member.';end if;
 if p_bid<0 or p_bid>v_faab then raise exception 'Bid exceeds available FAAB.';end if;
 if exists(select 1 from public.roster_entries where league_id=p_league_id and player_id=p_player_id) then raise exception 'Player is already rostered.';end if;
 if p_drop_player_id is not null and not exists(select 1 from public.roster_entries where league_id=p_league_id and user_id=v_user and player_id=p_drop_player_id) then raise exception 'Drop player is not on your roster.';end if;
 insert into public.waiver_claims(league_id,user_id,player_id,bid,drop_player_id) values(p_league_id,v_user,p_player_id,p_bid,p_drop_player_id) returning id into v_claim;
 return v_claim;
end;
$$;

create or replace function public.process_waivers(p_league_id uuid)
returns integer language plpgsql security definer set search_path=public
as $$
declare c record;v_awarded integer:=0;v_member public.league_members%rowtype;
begin
 if not public.is_league_commissioner(p_league_id) then raise exception 'Commissioner access required.';end if;
 for c in select * from public.waiver_claims where league_id=p_league_id and status='pending' order by bid desc,created_at asc for update loop
  select * into v_member from public.league_members where league_id=p_league_id and user_id=c.user_id for update;
  if c.bid<=v_member.faab_remaining and not exists(select 1 from public.roster_entries where league_id=p_league_id and player_id=c.player_id) then
   if c.drop_player_id is not null then delete from public.roster_entries where league_id=p_league_id and user_id=c.user_id and player_id=c.drop_player_id;end if;
   insert into public.roster_entries(league_id,user_id,player_id,slot) values(p_league_id,c.user_id,c.player_id,'BN');
   update public.league_members set faab_remaining=faab_remaining-c.bid where league_id=p_league_id and user_id=c.user_id;
   update public.waiver_claims set status='awarded',processed_at=now() where id=c.id;v_awarded:=v_awarded+1;
  else update public.waiver_claims set status='denied',processed_at=now() where id=c.id;
  end if;
 end loop;
 insert into public.league_activity(league_id,actor_id,event_type,payload) values(p_league_id,auth.uid(),'waivers_processed',jsonb_build_object('awarded',v_awarded));
 return v_awarded;
end;
$$;

create or replace function public.save_week_simulation(p_league_id uuid,p_week integer,p_season integer,p_results jsonb)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_user uuid:=auth.uid();v_mode text;v_status text;v_id uuid;v_log jsonb;v_injury jsonb;v_stats jsonb;
begin
 if not public.is_league_member(p_league_id) then raise exception 'Not a league member.';end if;
 select scoring_mode into v_mode from public.leagues where id=p_league_id for update;
 if not exists(select 1 from public.leagues where id=p_league_id and week=p_week and season=p_season) then raise exception 'Week or season has changed.';end if;
 if exists(select 1 from public.week_simulations where league_id=p_league_id and week=p_week and season=p_season and status<>'cancelled') then raise exception 'This week has already been simulated.';end if;
 v_status:=case when v_mode='lock_in' then 'awaiting_locks' else 'ready' end;
 insert into public.week_simulations(league_id,week,season,status,scoring_mode,results,created_by)
 values(p_league_id,p_week,p_season,v_status,v_mode,p_results,v_user) returning id into v_id;
 for v_log in select * from jsonb_array_elements(coalesce(p_results->'logs','[]'::jsonb)) loop
  v_stats:=coalesce(v_log->'stats','{}'::jsonb);
  insert into public.player_game_stats(simulation_id,league_id,season,week,user_id,player_id,custom_player_id,game_number,played,minutes,pts,reb,ast,stl,blk,tov,threes,fantasy_points,injury_status,injury_games)
  values(v_id,p_league_id,p_season,p_week,(v_log->>'ownerId')::uuid,nullif(v_log->>'playerId',''),nullif(v_log->>'customPlayerId','')::uuid,coalesce((v_log->>'gameNumber')::integer,1),coalesce((v_log->>'played')::boolean,true),coalesce((v_log->>'minutes')::numeric,0),coalesce((v_stats->>'pts')::integer,0),coalesce((v_stats->>'reb')::integer,0),coalesce((v_stats->>'ast')::integer,0),coalesce((v_stats->>'stl')::integer,0),coalesce((v_stats->>'blk')::integer,0),coalesce((v_stats->>'tov')::integer,0),coalesce((v_stats->>'threes')::integer,0),coalesce((v_log->>'fantasyPoints')::numeric,0),v_log#>>'{injury,status}',nullif(v_log#>>'{injury,estimatedGames}','')::integer);
 end loop;
 for v_injury in select * from jsonb_array_elements(coalesce(p_results->'injuries','[]'::jsonb)) loop
  insert into public.injury_events(simulation_id,league_id,user_id,player_id,custom_player_id,status,estimated_games,probability)
  values(v_id,p_league_id,(v_injury->>'ownerId')::uuid,nullif(v_injury->>'playerId',''),nullif(v_injury->>'customPlayerId','')::uuid,v_injury->>'status',coalesce((v_injury->>'estimatedGames')::integer,1),nullif(v_injury->>'probability','')::numeric);
 end loop;
 return v_id;
end;
$$;

create or replace function public.finalize_week(p_league_id uuid)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_league public.leagues%rowtype;v_sim public.week_simulations%rowtype;v_member record;v_score numeric;v_members uuid[];v_n integer;v_i integer;v_partner integer;v_home uuid;v_away uuid;v_home_score numeric;v_away_score numeric;
begin
 if not public.is_league_commissioner(p_league_id) then raise exception 'Commissioner access required to finalize a week.';end if;
 select * into v_league from public.leagues where id=p_league_id for update;
 select * into v_sim from public.week_simulations where league_id=p_league_id and season=v_league.season and week=v_league.week for update;
 if not found then raise exception 'No simulation exists for this week.';end if;
 if v_sim.status='finalized' then raise exception 'Week is already finalized.';end if;
 if v_sim.scoring_mode='lock_in' then
  if exists(select 1 from public.roster_entries r where r.league_id=p_league_id and r.slot not in ('BN','IR') and not exists(select 1 from public.lock_ins l where l.league_id=p_league_id and l.season=v_league.season and l.week=v_league.week and l.user_id=r.user_id and (l.player_id=r.player_id or l.custom_player_id=r.custom_player_id))) then raise exception 'Every active roster player must have a locked performance.';end if;
 end if;
 for v_member in select user_id from public.league_members where league_id=p_league_id loop
  if v_sim.scoring_mode='lock_in' then
   select coalesce(sum(g.fantasy_points),0) into v_score from public.lock_ins l join public.player_game_stats g on g.id=l.game_stat_id where l.league_id=p_league_id and l.season=v_league.season and l.week=v_league.week and l.user_id=v_member.user_id;
  elsif v_sim.scoring_mode='game_pick' then
   select coalesce(sum(g.fantasy_points),0) into v_score from public.game_picks p join public.player_game_stats g on g.league_id=p.league_id and g.season=p.season and g.week=p.week and g.user_id=p.user_id and g.player_id=p.player_id and g.game_number=p.game_number where p.league_id=p_league_id and p.season=v_league.season and p.week=v_league.week and p.user_id=v_member.user_id;
  else
   select coalesce(sum(fantasy_points),0) into v_score from public.player_game_stats where league_id=p_league_id and season=v_league.season and week=v_league.week and user_id=v_member.user_id and played;
  end if;
  update public.league_members set points_for=points_for+v_score where league_id=p_league_id and user_id=v_member.user_id;
 end loop;
 select array_agg(user_id order by created_at,user_id) into v_members from public.league_members where league_id=p_league_id;
 v_n:=coalesce(array_length(v_members,1),0);
 if v_n>=2 then
  for v_i in 1..v_n loop
   v_partner:=(((v_i-1+(v_league.week-1))%v_n)+1);
   if v_partner<>v_i and v_i<v_partner then
    v_home:=v_members[v_i];v_away:=v_members[v_partner];
    select points_for into v_home_score from public.league_members where league_id=p_league_id and user_id=v_home;
    select points_for into v_away_score from public.league_members where league_id=p_league_id and user_id=v_away;
    insert into public.matchups(league_id,season,week,home_user_id,away_user_id,home_score,away_score,status)
    values(p_league_id,v_league.season,v_league.week,v_home,v_away,coalesce(v_home_score,0),coalesce(v_away_score,0),'final')
    on conflict(league_id,season,week,home_user_id) do nothing;
    update public.league_members set points_against=points_against+coalesce(v_away_score,0),wins=wins+case when coalesce(v_home_score,0)>coalesce(v_away_score,0) then 1 else 0 end,losses=losses+case when coalesce(v_home_score,0)<=coalesce(v_away_score,0) then 1 else 0 end where league_id=p_league_id and user_id=v_home;
    update public.league_members set points_against=points_against+coalesce(v_home_score,0),wins=wins+case when coalesce(v_away_score,0)>coalesce(v_home_score,0) then 1 else 0 end,losses=losses+case when coalesce(v_away_score,0)<=coalesce(v_home_score,0) then 1 else 0 end where league_id=p_league_id and user_id=v_away;
   end if;
  end loop;
 end if;
 update public.week_simulations set status='finalized',finalized_at=now() where id=v_sim.id;
 update public.leagues set week=week+1,status='in_season' where id=p_league_id;
 insert into public.league_activity(league_id,actor_id,event_type,payload) values(p_league_id,auth.uid(),'week_finalized',jsonb_build_object('week',v_league.week));
 return v_sim.id;
end;
$$;

-- Grant public RPC execution to authenticated clients; each function validates auth/membership.
grant execute on function public.is_league_member(uuid) to authenticated;
grant execute on function public.is_league_commissioner(uuid) to authenticated;
grant execute on function public.create_league(text,text,text,text,jsonb,text,text,jsonb) to authenticated;
grant execute on function public.join_league(text,text,text,jsonb) to authenticated;
grant execute on function public.start_draft(uuid,text,integer,integer) to authenticated;
grant execute on function public.make_draft_pick(uuid,text,integer) to authenticated;
grant execute on function public.propose_trade(uuid,jsonb,jsonb,text) to authenticated;
grant execute on function public.respond_to_trade(uuid,boolean) to authenticated;
grant execute on function public.review_trade(uuid,boolean) to authenticated;
grant execute on function public.set_lock_in(uuid,text,uuid) to authenticated;
grant execute on function public.set_game_pick(uuid,text,integer) to authenticated;
grant execute on function public.place_waiver_claim(uuid,text,integer,text) to authenticated;
grant execute on function public.process_waivers(uuid) to authenticated;
grant execute on function public.save_week_simulation(uuid,integer,integer,jsonb) to authenticated;
grant execute on function public.finalize_week(uuid) to authenticated;

-- Supabase Realtime: enable the tables the UI subscribes to.
alter publication supabase_realtime add table public.league_messages;
alter publication supabase_realtime add table public.roster_entries;
alter publication supabase_realtime add table public.draft_picks;
alter publication supabase_realtime add table public.trades;
alter publication supabase_realtime add table public.matchups;
