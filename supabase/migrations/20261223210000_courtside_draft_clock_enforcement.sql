CREATE OR REPLACE FUNCTION public.make_draft_pick(
  p_league_id uuid,
  p_player_id text,
  p_auction_bid integer DEFAULT 0
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE d public.drafts%rowtype; v_n integer; v_round integer; v_index integer; v_order_index integer; v_on_clock uuid; v_pick uuid;
BEGIN
  IF NOT public.is_league_member(p_league_id) THEN RAISE EXCEPTION 'Not a league member.'; END IF;
  SELECT * INTO d FROM public.drafts WHERE league_id=p_league_id FOR UPDATE;
  IF NOT FOUND OR d.status<>'live' THEN RAISE EXCEPTION 'Draft is not live.'; END IF;
  IF d.draft_type='auction' THEN RAISE EXCEPTION 'Use nomination and auction bids for auction drafts.'; END IF;
  IF d.auto_pick_enabled AND d.deadline IS NOT NULL AND d.deadline<=now() THEN
    RAISE EXCEPTION 'Pick timer expired. CPU autopick is taking this selection.';
  END IF;
  IF EXISTS(SELECT 1 FROM public.roster_entries WHERE league_id=p_league_id AND player_id=p_player_id) THEN RAISE EXCEPTION 'Player already drafted.'; END IF;
  SELECT count(*) INTO v_n FROM public.league_members WHERE league_id=p_league_id;
  IF v_n<2 OR d.current_pick>=d.rounds*v_n THEN RAISE EXCEPTION 'The draft is already complete.'; END IF;
  v_round:=(d.current_pick/v_n)+1; v_index:=d.current_pick%v_n;
  IF d.draft_type='snake' AND mod(v_round,2)=0 THEN v_order_index:=v_n-v_index; ELSE v_order_index:=v_index+1; END IF;
  IF COALESCE(cardinality(d.draft_order),0)=v_n THEN v_on_clock:=d.draft_order[v_order_index];
  ELSE SELECT user_id INTO v_on_clock FROM public.league_members WHERE league_id=p_league_id ORDER BY created_at,user_id OFFSET(v_order_index-1) LIMIT 1; END IF;
  IF v_on_clock IS DISTINCT FROM auth.uid() THEN RAISE EXCEPTION 'It is not your turn.'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.players WHERE id=p_player_id) THEN RAISE EXCEPTION 'Player not found.'; END IF;
  INSERT INTO public.roster_entries(league_id,user_id,player_id,slot) VALUES(p_league_id,auth.uid(),p_player_id,'BN');
  DELETE FROM public.draft_queue WHERE league_id=p_league_id AND player_id=p_player_id;
  INSERT INTO public.draft_picks(draft_id,league_id,pick_number,round,user_id,player_id)
  VALUES(d.id,p_league_id,d.current_pick+1,v_round,auth.uid(),p_player_id) RETURNING id INTO v_pick;
  UPDATE public.drafts SET current_pick=current_pick+1,
    deadline=CASE WHEN current_pick+1>=rounds*v_n THEN null ELSE now()+make_interval(secs=>pick_timer_seconds) END,
    status=CASE WHEN current_pick+1>=rounds*v_n THEN 'complete' ELSE 'live' END,updated_at=now()
  WHERE id=d.id;
  IF d.current_pick+1>=d.rounds*v_n THEN UPDATE public.leagues SET status='in_season' WHERE id=p_league_id; END IF;
  INSERT INTO public.league_activity(league_id,actor_id,event_type,payload)
  VALUES(p_league_id,auth.uid(),'draft_pick',jsonb_build_object('pick_id',v_pick,'pick_number',d.current_pick+1,'round',v_round,'player_id',p_player_id));
  RETURN v_pick;
END;
$function$;
