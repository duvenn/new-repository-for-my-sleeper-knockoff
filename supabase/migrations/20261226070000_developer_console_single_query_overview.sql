create or replace function public.developer_console_overview()
returns jsonb
language sql
stable
security invoker
set search_path = public, pg_temp
as $$
  select jsonb_build_object(
    'generatedAt', now(),
    'counts', jsonb_build_object(
      'profiles', (select count(*) from public.profiles),
      'leagues', (select count(*) from public.leagues),
      'league_members', (select count(*) from public.league_members),
      'courtside_events', (select count(*) from public.courtside_events),
      'players', (select count(*) from public.players),
      'myplayers', (select count(*) from public.myplayers),
      'roster_entries', (select count(*) from public.roster_entries),
      'drafts', (select count(*) from public.drafts),
      'draft_picks', (select count(*) from public.draft_picks),
      'week_simulations', (select count(*) from public.week_simulations),
      'player_game_stats', (select count(*) from public.player_game_stats),
      'injury_events', (select count(*) from public.injury_events),
      'lock_ins', (select count(*) from public.lock_ins),
      'game_picks', (select count(*) from public.game_picks),
      'matchups', (select count(*) from public.matchups),
      'trades', (select count(*) from public.trades),
      'trade_participants', (select count(*) from public.trade_participants),
      'trade_assets', (select count(*) from public.trade_assets),
      'trade_block', (select count(*) from public.trade_block),
      'waiver_claims', (select count(*) from public.waiver_claims),
      'league_messages', (select count(*) from public.league_messages),
      'league_activity', (select count(*) from public.league_activity),
      'future_draft_picks', (select count(*) from public.future_draft_picks),
      'auction_bids', (select count(*) from public.auction_bids),
      'nba_injury_reports', (select count(*) from public.nba_injury_reports),
      'draft_queue', (select count(*) from public.draft_queue),
      'mynba_saves', (select count(*) from public.mynba_saves),
      'myteam_saves', (select count(*) from public.myteam_saves)
    ),
    'mynbaSaves', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.updated_at desc)
      from (
        select id, user_id, franchise, season, day, games_simulated, updated_at
        from public.mynba_saves
        order by updated_at desc
        limit 25
      ) s
    ), '[]'::jsonb),
    'myteamSaves', coalesce((
      select jsonb_agg(to_jsonb(s) order by s.updated_at desc)
      from (
        select id, user_id, updated_at
        from public.myteam_saves
        order by updated_at desc
        limit 25
      ) s
    ), '[]'::jsonb),
    'tableErrors', '[]'::jsonb
  );
$$;

revoke all on function public.developer_console_overview() from public, anon, authenticated;
grant execute on function public.developer_console_overview() to service_role;
