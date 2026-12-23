create table if not exists public.nba_injury_reports (
  id text primary key,
  game_id text,
  game_date date not null,
  game_time text,
  matchup text,
  away_team_abbr text,
  home_team_abbr text,
  team_abbr text,
  team_id text,
  player_name text,
  player_id text,
  current_status text,
  reason text,
  previous_status text,
  match_method text,
  report_datetime text not null,
  updated_at timestamptz not null default now()
);

create index if not exists nba_injury_reports_game_date_idx
  on public.nba_injury_reports (game_date, game_time);
create index if not exists nba_injury_reports_player_id_idx
  on public.nba_injury_reports (player_id);
create index if not exists nba_injury_reports_status_idx
  on public.nba_injury_reports (current_status);

alter table public.nba_injury_reports enable row level security;

drop policy if exists "Authenticated users can read NBA injury reports"
  on public.nba_injury_reports;
create policy "Authenticated users can read NBA injury reports"
  on public.nba_injury_reports
  for select to authenticated
  using (true);

revoke insert, update, delete on public.nba_injury_reports from anon, authenticated;
grant select on public.nba_injury_reports to authenticated;
grant all on public.nba_injury_reports to service_role;
