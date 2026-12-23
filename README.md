# Courtside Fantasy Basketball

A dark-mode, simulation-first fantasy basketball web app. The current deployment is a playable browser build with local persistence. It intentionally does not claim to provide real multi-user synchronization until Supabase credentials and the SQL schema below are configured.

## Run
This is a static app: open `index.html` or deploy the repository to Vercel with Framework Preset **Other** and no build command. Every user can try the game immediately.

## Included
- Real-Life NBA seed player pool and Fictional / MyCareer league creation
- Exactly one custom MyPlayer on the commissioner’s team at fictional league creation
- Team identity and manager customization
- Weekly statistical simulation, configurable points scoring, box scores, standings and injury events
- Player free agency, roster management, multi-player trade proposals, trade block
- Snake draft room with manual picks and autopick
- League chat, activity feed, season reset, import/export save

## Simulation model
For a player, each game stat is sampled around their baseline per-game profile with bounded random variation. Fantasy points are:
`PTS × points + REB × rebounds + AST × assists + (STL + BLK) × stocks + TO × turnover`.
Injury risk is a per-game Bernoulli event. Seed values are conservative illustrative priors, not verified medical predictions. A production model should estimate risk from player availability history, age, workload, days rest, prior injury type and current official status, then calibrate probabilities against held-out seasons. Never infer medical details from an unverified report.

## Production multi-user architecture
Recommended production stack:
- Next.js / React client on Vercel
- Supabase Auth for accounts and invite acceptance
- Supabase Postgres for league, roster, schedule, draft, trades and player data
- Supabase Realtime for draft picks, chat, trade state and matchup updates
- Server-side Node simulation worker / Edge Function for deterministic simulation runs
- Scheduled provider ingestion for NBA player profiles, team rosters, game logs and injury designations

The Sleeper public API is useful for read-only player metadata and injury status, but it is not an authentication, league-write, draft, or chat backend. For NBA stats and historical injury records, use an appropriately licensed provider or NBA endpoints subject to their terms. Normalize provider payloads into the schema below and keep source timestamps and provenance.

## Supabase schema starter
Run in Supabase SQL editor. Add RLS policies before exposing any tables to clients; the examples below establish the relational structure, not a complete security policy.

```sql
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  avatar_url text,
  created_at timestamptz default now()
);
create table leagues (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  commissioner_id uuid not null references profiles(id),
  mode text not null check (mode in ('real','fictional')),
  format text not null check (format in ('Redraft','Keeper','Dynasty')),
  scoring_mode text not null check (scoring_mode in ('Points','Lock-In','Game Pick')),
  settings jsonb not null default '{}',
  season integer not null default 1,
  week integer not null default 1,
  invite_code text unique not null,
  created_at timestamptz default now()
);
create table league_members (
  league_id uuid references leagues(id) on delete cascade,
  user_id uuid references profiles(id) on delete cascade,
  team_name text not null,
  team_logo text,
  role text not null default 'manager',
  faab integer not null default 100,
  primary key (league_id,user_id)
);
create table players (
  id text primary key,
  provider text,
  provider_id text,
  full_name text not null,
  position text not null,
  nba_team text,
  profile jsonb not null default '{}',
  injury_profile jsonb not null default '{}',
  source_updated_at timestamptz
);
create table myplayers (
  id uuid primary key default gen_random_uuid(),
  league_id uuid not null references leagues(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  position text not null,
  height text,
  archetype text not null,
  ratings jsonb not null,
  unique(league_id,user_id)
);
create table rosters (
  league_id uuid references leagues(id) on delete cascade,
  player_id text references players(id),
  myplayer_id uuid references myplayers(id),
  user_id uuid not null references profiles(id),
  slot text not null default 'BN',
  acquired_at timestamptz default now(),
  check ((player_id is not null)::int + (myplayer_id is not null)::int = 1)
);
create table draft_picks (
  id uuid primary key default gen_random_uuid(),
  league_id uuid references leagues(id) on delete cascade,
  round integer not null,
  pick_number integer not null,
  original_user_id uuid references profiles(id),
  current_user_id uuid references profiles(id),
  player_id text references players(id),
  picked_at timestamptz,
  unique(league_id,pick_number)
);
create table matchups (
  id uuid primary key default gen_random_uuid(),
  league_id uuid references leagues(id) on delete cascade,
  week integer not null,
  home_user_id uuid references profiles(id),
  away_user_id uuid references profiles(id),
  home_score numeric default 0,
  away_score numeric default 0,
  status text default 'scheduled'
);
create table box_scores (
  id uuid primary key default gen_random_uuid(),
  matchup_id uuid references matchups(id) on delete cascade,
  player_id text references players(id),
  user_id uuid references profiles(id),
  stats jsonb not null,
  fantasy_points numeric not null
);
create table trades (
  id uuid primary key default gen_random_uuid(),
  league_id uuid references leagues(id) on delete cascade,
  proposer_id uuid references profiles(id),
  recipient_id uuid references profiles(id),
  payload jsonb not null,
  status text not null default 'pending',
  veto_deadline timestamptz,
  created_at timestamptz default now()
);
create table league_chat (
  id bigint generated always as identity primary key,
  league_id uuid references leagues(id) on delete cascade,
  user_id uuid references profiles(id),
  body text not null,
  created_at timestamptz default now()
);
```

## Important next production step
Before calling this a true online multiplayer league, connect Supabase Auth and implement server-authorized mutations plus RLS membership checks. Draft turns and simulation should be transactional server operations to prevent duplicate picks and conflicting results. Lock-In must store the selected game score and lock timestamp; Game Pick must store the selected game before its scheduled tipoff. Multi-team trades should be one atomic trade payload with commissioner veto configuration.
