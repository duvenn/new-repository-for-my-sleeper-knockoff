alter table public.players
  add column if not exists espn_id text;

create index if not exists players_espn_id_idx
  on public.players(espn_id) where espn_id is not null;

alter table public.league_members
  add column if not exists is_bot boolean not null default false,
  add column if not exists bot_strategy text not null default 'balanced'
    check (bot_strategy in ('balanced','best_available','upside'));

create index if not exists league_members_bot_idx
  on public.league_members(league_id,is_bot);
