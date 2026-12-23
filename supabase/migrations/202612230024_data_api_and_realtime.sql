-- Expose the RLS-protected league tables to signed-in clients.
-- Row access remains controlled by the existing per-league policies.
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;

-- Direct client writes used by the app; RLS limits each write to the owning user
-- or the league commissioner as defined by the existing policies.
GRANT INSERT ON public.league_messages TO authenticated;
GRANT UPDATE ON public.leagues TO authenticated;
GRANT UPDATE ON public.league_members TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.trade_block TO authenticated;
GRANT DELETE ON public.roster_entries TO authenticated;

-- Enable the Postgres Changes tables used by the live league client.
ALTER PUBLICATION supabase_realtime
  ADD TABLE public.league_activity,
             public.lock_ins,
             public.game_picks,
             public.waiver_claims,
             public.injury_events,
             public.week_simulations,
             public.player_game_stats,
             public.draft_queue;
