-- Avoid per-row auth.uid() evaluation in frequently used RLS policies.
-- Keep authorization semantics unchanged while allowing PostgreSQL to cache the
-- current request identity for each statement.

ALTER POLICY draft_queue_select_own ON public.draft_queue
  USING ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id));

ALTER POLICY members_update_own_team ON public.league_members
  USING ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id))
  WITH CHECK ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id));

ALTER POLICY messages_insert_self ON public.league_messages
  WITH CHECK ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id));

ALTER POLICY leagues_insert_commissioner ON public.leagues
  WITH CHECK (commissioner_id = (SELECT auth.uid()));

ALTER POLICY profiles_select_league_peers ON public.profiles
  USING (
    id = (SELECT auth.uid())
    OR EXISTS (
      SELECT 1
      FROM public.league_members mine
      JOIN public.league_members peer ON peer.league_id = mine.league_id
      WHERE mine.user_id = (SELECT auth.uid())
        AND peer.user_id = profiles.id
    )
  );

ALTER POLICY roster_delete_own ON public.roster_entries
  USING ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id));

ALTER POLICY roster_insert_own ON public.roster_entries
  WITH CHECK ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id));

ALTER POLICY roster_update_own ON public.roster_entries
  USING ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id))
  WITH CHECK ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id));

-- The member-wide SELECT policy already exposes league trade-block entries.
-- Limit the owner policy to writes so SELECT does not have two permissive paths.
DROP POLICY IF EXISTS trade_block_manage_own ON public.trade_block;

CREATE POLICY trade_block_insert_own ON public.trade_block
  FOR INSERT TO authenticated
  WITH CHECK ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id));

CREATE POLICY trade_block_update_own ON public.trade_block
  FOR UPDATE TO authenticated
  USING ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id))
  WITH CHECK ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id));

CREATE POLICY trade_block_delete_own ON public.trade_block
  FOR DELETE TO authenticated
  USING ((user_id = (SELECT auth.uid())) AND public.is_league_member(league_id));
