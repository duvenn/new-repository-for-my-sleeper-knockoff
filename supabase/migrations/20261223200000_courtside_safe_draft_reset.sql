CREATE OR REPLACE FUNCTION public.reset_draft(p_league_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  d public.drafts%rowtype;
BEGIN
  IF NOT public.is_league_commissioner(p_league_id) THEN
    RAISE EXCEPTION 'Only the commissioner can reset the draft.';
  END IF;

  SELECT * INTO d FROM public.drafts WHERE league_id=p_league_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Draft not found.'; END IF;

  UPDATE public.league_members m
  SET auction_budget=COALESCE(m.auction_budget,0)+paid.amount
  FROM (
    SELECT user_id,SUM(COALESCE(bid,0))::integer AS amount
    FROM public.draft_picks
    WHERE draft_id=d.id AND COALESCE(bid,0)>0
    GROUP BY user_id
  ) paid
  WHERE m.league_id=p_league_id AND m.user_id=paid.user_id;

  DELETE FROM public.roster_entries r USING public.draft_picks p
  WHERE p.draft_id=d.id AND r.league_id=p_league_id AND r.user_id=p.user_id
    AND ((p.player_id IS NOT NULL AND r.player_id=p.player_id)
      OR (p.custom_player_id IS NOT NULL AND r.custom_player_id=p.custom_player_id));

  DELETE FROM public.auction_bids WHERE draft_id=d.id;
  DELETE FROM public.draft_picks WHERE draft_id=d.id;

  UPDATE public.drafts
  SET status='not_started',current_pick=0,deadline=NULL,draft_order='{}'::uuid[],
      auto_pick_enabled=false,nominated_player_id=NULL,nomination_bid=NULL,
      nominated_by=NULL,updated_at=now()
  WHERE id=d.id;

  UPDATE public.league_members SET draft_ready=false WHERE league_id=p_league_id;
  UPDATE public.leagues SET status='setup' WHERE id=p_league_id;

  INSERT INTO public.league_activity(league_id,actor_id,event_type,payload)
  VALUES(p_league_id,auth.uid(),'draft_reset',
    jsonb_build_object('previous_status',d.status,'removed_picks',d.current_pick));
END;
$function$;

REVOKE ALL ON FUNCTION public.reset_draft(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.reset_draft(uuid) TO authenticated;
