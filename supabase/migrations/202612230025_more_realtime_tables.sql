-- Keep the remaining client-visible league data in the live change stream.
ALTER PUBLICATION supabase_realtime
  ADD TABLE public.league_members,
             public.trade_block,
             public.players;
