ALTER TABLE public.drafts
  ADD COLUMN IF NOT EXISTS draft_order uuid[] NOT NULL DEFAULT '{}';

ALTER TABLE public.league_members
  ADD COLUMN IF NOT EXISTS draft_ready boolean NOT NULL DEFAULT false;

CREATE OR REPLACE FUNCTION public.draft_stat_number(p_stats jsonb, p_key text, p_fallback numeric DEFAULT 0)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $function$
  SELECT CASE WHEN COALESCE(p_stats->>p_key, '') ~ '^-?[0-9]+([.][0-9]+)?$'
    THEN (p_stats->>p_key)::numeric ELSE COALESCE(p_fallback, 0) END;
$function$;

CREATE OR REPLACE FUNCTION public.draft_player_projection(p_stats jsonb, p_overall integer, p_scoring jsonb DEFAULT '{}'::jsonb)
RETURNS numeric LANGUAGE sql IMMUTABLE SET search_path TO 'public'
AS $function$
  SELECT GREATEST(0,
    public.draft_stat_number(p_stats,'ppg',0) * public.draft_stat_number(p_scoring,'pts',1) +
    public.draft_stat_number(p_stats,'rpg',0) * public.draft_stat_number(p_scoring,'reb',1.2) +
    public.draft_stat_number(p_stats,'oreb',0) * public.draft_stat_number(p_scoring,'oreb',0) +
    public.draft_stat_number(p_stats,'dreb',0) * public.draft_stat_number(p_scoring,'dreb',0) +
    public.draft_stat_number(p_stats,'apg',0) * public.draft_stat_number(p_scoring,'ast',1.5) +
    public.draft_stat_number(p_stats,'spg',0) * public.draft_stat_number(p_scoring,'stl',3) +
    public.draft_stat_number(p_stats,'bpg',0) * public.draft_stat_number(p_scoring,'blk',3) +
    public.draft_stat_number(p_stats,'topg',0) * public.draft_stat_number(p_scoring,'tov',-1) +
    public.draft_stat_number(p_stats,'threes',0) * public.draft_stat_number(p_scoring,'three',0) +
    public.draft_stat_number(p_stats,'threeAtt',0) * public.draft_stat_number(p_scoring,'threeAtt',0) +
    public.draft_stat_number(p_stats,'threeMiss',0) * public.draft_stat_number(p_scoring,'threeMiss',0) +
    public.draft_stat_number(p_stats,'fgm',0) * public.draft_stat_number(p_scoring,'fgm',0) +
    public.draft_stat_number(p_stats,'fga',0) * public.draft_stat_number(p_scoring,'fga',0) +
    public.draft_stat_number(p_stats,'fgmiss',0) * public.draft_stat_number(p_scoring,'fgmiss',0) +
    public.draft_stat_number(p_stats,'ftm',0) * public.draft_stat_number(p_scoring,'ftm',0) +
    public.draft_stat_number(p_stats,'fta',0) * public.draft_stat_number(p_scoring,'fta',0) +
    public.draft_stat_number(p_stats,'ftmiss',0) * public.draft_stat_number(p_scoring,'ftmiss',0) +
    public.draft_stat_number(p_stats,'pf',0) * public.draft_stat_number(p_scoring,'pf',0) +
    public.draft_stat_number(p_stats,'tech',0) * public.draft_stat_number(p_scoring,'tech',-1) +
    public.draft_stat_number(p_stats,'flagrant',0) * public.draft_stat_number(p_scoring,'flagrant',0)
  );
$function$;

CREATE OR REPLACE FUNCTION public.start_draft(p_league_id uuid,p_draft_type text,p_rounds integer,p_pick_timer_seconds integer)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_id uuid; v_order uuid[]; v_existing public.drafts%rowtype;
BEGIN
  IF NOT public.is_league_commissioner(p_league_id) THEN RAISE EXCEPTION 'Only the commissioner can start the draft.'; END IF;
  IF p_draft_type NOT IN ('snake','linear','auction') THEN RAISE EXCEPTION 'Invalid draft type.'; END IF;
  IF p_rounds IS NULL OR p_rounds<1 OR p_rounds>20 THEN RAISE EXCEPTION 'Draft rounds must be between 1 and 20.'; END IF;
  IF p_pick_timer_seconds IS NULL OR p_pick_timer_seconds<15 OR p_pick_timer_seconds>300 THEN RAISE EXCEPTION 'Pick timer must be between 15 and 300 seconds.'; END IF;
  SELECT * INTO v_existing FROM public.drafts WHERE league_id=p_league_id FOR UPDATE;
  IF FOUND AND v_existing.status IN ('live','paused') THEN RAISE EXCEPTION 'A draft is already in progress.'; END IF;
  IF FOUND AND EXISTS(SELECT 1 FROM public.draft_picks WHERE draft_id=v_existing.id) THEN
    RAISE EXCEPTION 'This league already has a draft history. A new draft reset must be performed before starting again.';
  END IF;
  SELECT array_agg(shuffled.user_id) INTO v_order
  FROM (SELECT user_id FROM public.league_members WHERE league_id=p_league_id ORDER BY random(),user_id) shuffled;
  IF COALESCE(cardinality(v_order),0)<2 THEN RAISE EXCEPTION 'At least two managers are required to draft.'; END IF;
  INSERT INTO public.drafts(league_id,status,draft_type,rounds,pick_timer_seconds,current_pick,deadline,draft_order,auto_pick_enabled,nominated_player_id,nomination_bid,nominated_by)
  VALUES(p_league_id,'live',p_draft_type,p_rounds,p_pick_timer_seconds,0,now()+make_interval(secs=>p_pick_timer_seconds),v_order,false,null,null,null)
  ON CONFLICT(league_id) DO UPDATE SET status='live',draft_type=EXCLUDED.draft_type,rounds=EXCLUDED.rounds,
    pick_timer_seconds=EXCLUDED.pick_timer_seconds,current_pick=0,deadline=EXCLUDED.deadline,draft_order=EXCLUDED.draft_order,
    auto_pick_enabled=false,nominated_player_id=null,nomination_bid=null,nominated_by=null,updated_at=now()
  RETURNING id INTO v_id;
  UPDATE public.league_members SET draft_ready=false WHERE league_id=p_league_id;
  UPDATE public.leagues SET status='drafting' WHERE id=p_league_id;
  INSERT INTO public.league_activity(league_id,actor_id,event_type,payload)
  VALUES(p_league_id,auth.uid(),'draft_started',jsonb_build_object('draft_type',p_draft_type,'rounds',p_rounds,'draft_order',to_jsonb(v_order)));
  RETURN v_id;
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_draft_ready(p_league_id uuid,p_ready boolean)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE v_ready boolean;
BEGIN
  IF NOT public.is_league_member(p_league_id) THEN RAISE EXCEPTION 'League membership required.'; END IF;
  IF EXISTS(SELECT 1 FROM public.drafts WHERE league_id=p_league_id AND status IN ('live','paused','complete')) THEN
    RAISE EXCEPTION 'Draft readiness is locked after the draft starts.';
  END IF;
  UPDATE public.league_members SET draft_ready=COALESCE(p_ready,false)
  WHERE league_id=p_league_id AND user_id=auth.uid() RETURNING draft_ready INTO v_ready;
  IF NOT FOUND THEN RAISE EXCEPTION 'League membership required.'; END IF;
  RETURN v_ready;
END;
$function$;

CREATE OR REPLACE FUNCTION public.make_draft_pick(p_league_id uuid,p_player_id text,p_auction_bid integer DEFAULT 0)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE d public.drafts%rowtype; v_n integer; v_round integer; v_index integer; v_order_index integer; v_on_clock uuid; v_pick uuid;
BEGIN
  IF NOT public.is_league_member(p_league_id) THEN RAISE EXCEPTION 'Not a league member.'; END IF;
  SELECT * INTO d FROM public.drafts WHERE league_id=p_league_id FOR UPDATE;
  IF NOT FOUND OR d.status<>'live' THEN RAISE EXCEPTION 'Draft is not live.'; END IF;
  IF d.draft_type='auction' THEN RAISE EXCEPTION 'Use nomination and auction bids for auction drafts.'; END IF;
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
    status=CASE WHEN current_pick+1>=rounds*v_n THEN 'complete' ELSE 'live' END,updated_at=now() WHERE id=d.id;
  IF d.current_pick+1>=d.rounds*v_n THEN UPDATE public.leagues SET status='in_season' WHERE id=p_league_id; END IF;
  INSERT INTO public.league_activity(league_id,actor_id,event_type,payload)
  VALUES(p_league_id,auth.uid(),'draft_pick',jsonb_build_object('pick_id',v_pick,'pick_number',d.current_pick+1,'round',v_round,'player_id',p_player_id));
  RETURN v_pick;
END;
$function$;

CREATE OR REPLACE FUNCTION public.autopick_draft(p_league_id uuid)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE
  v_draft public.drafts%rowtype; v_team_count integer; v_round integer; v_index integer; v_order_index integer;
  v_on_clock uuid; v_winner uuid; v_player public.players%rowtype; v_pick uuid; v_budget integer; v_bid integer:=0;
  v_is_bot boolean:=false; v_strategy text:='balanced'; v_slot text:='BN'; v_settings jsonb:='{}'::jsonb; v_is_auction_award boolean:=false;
BEGIN
  IF NOT public.is_league_member(p_league_id) THEN RAISE EXCEPTION 'League membership required.'; END IF;
  SELECT * INTO v_draft FROM public.drafts WHERE league_id=p_league_id FOR UPDATE;
  IF NOT FOUND OR v_draft.status<>'live' THEN RAISE EXCEPTION 'Draft is not live.'; END IF;
  IF v_draft.deadline IS NULL OR v_draft.deadline>now() THEN RAISE EXCEPTION 'The pick timer has not expired.'; END IF;
  SELECT count(*) INTO v_team_count FROM public.league_members WHERE league_id=p_league_id;
  IF v_team_count<2 OR v_draft.current_pick>=v_draft.rounds*v_team_count THEN RAISE EXCEPTION 'The draft is already complete.'; END IF;
  SELECT COALESCE(settings,'{}'::jsonb) INTO v_settings FROM public.leagues WHERE id=p_league_id;
  v_round:=(v_draft.current_pick/v_team_count)+1; v_index:=v_draft.current_pick%v_team_count;
  IF v_draft.draft_type='snake' AND mod(v_round,2)=0 THEN v_order_index:=v_team_count-v_index; ELSE v_order_index:=v_index+1; END IF;
  IF COALESCE(cardinality(v_draft.draft_order),0)=v_team_count THEN v_on_clock:=v_draft.draft_order[v_order_index];
  ELSE SELECT user_id INTO v_on_clock FROM public.league_members WHERE league_id=p_league_id ORDER BY created_at,user_id OFFSET(v_order_index-1) LIMIT 1; END IF;
  SELECT COALESCE(is_bot,false),COALESCE(bot_strategy,'balanced') INTO v_is_bot,v_strategy
  FROM public.league_members WHERE league_id=p_league_id AND user_id=v_on_clock;

  IF v_draft.draft_type='auction' AND v_draft.nominated_player_id IS NOT NULL THEN
    SELECT user_id,amount INTO v_winner,v_bid FROM public.auction_bids
    WHERE draft_id=v_draft.id AND player_id=v_draft.nominated_player_id ORDER BY amount DESC,created_at ASC LIMIT 1;
    IF v_winner IS NULL THEN RAISE EXCEPTION 'The auction has no valid bids to award.'; END IF;
    SELECT * INTO v_player FROM public.players WHERE id=v_draft.nominated_player_id;
    IF NOT FOUND THEN RAISE EXCEPTION 'The nominated player is no longer available.'; END IF;
    v_on_clock:=v_winner; v_is_auction_award:=true;
  ELSE
    IF NOT v_is_bot AND NOT v_draft.auto_pick_enabled THEN RAISE EXCEPTION 'The soft draft timer expired. The commissioner has not enabled CPU autopick.'; END IF;
    SELECT p.* INTO v_player FROM public.draft_queue q JOIN public.players p ON p.id=q.player_id
    WHERE q.league_id=p_league_id AND q.user_id=v_on_clock
      AND NOT EXISTS(SELECT 1 FROM public.roster_entries r WHERE r.league_id=p_league_id AND r.player_id=p.id)
    ORDER BY q.queue_order ASC LIMIT 1;
    IF NOT FOUND THEN
      SELECT p.* INTO v_player FROM public.players p
      WHERE NOT EXISTS(SELECT 1 FROM public.roster_entries r WHERE r.league_id=p_league_id AND r.player_id=p.id)
      ORDER BY
        public.draft_player_projection(p.stats,p.overall,COALESCE(v_settings->'scoring','{}'::jsonb)) +
        CASE WHEN v_is_bot AND v_strategy='balanced' AND p.position IN ('PG','SG','SF','PF','C')
          AND NOT EXISTS(SELECT 1 FROM public.roster_entries r WHERE r.league_id=p_league_id AND r.user_id=v_on_clock AND r.slot=p.position) THEN 3 ELSE 0 END +
        CASE WHEN v_is_bot AND v_strategy='upside' THEN public.draft_stat_number(p.stats,'usage',0)*8 ELSE 0 END DESC,
        p.overall DESC,p.full_name ASC LIMIT 1;
    END IF;
    IF NOT FOUND THEN RAISE EXCEPTION 'No draftable players remain.'; END IF;
    v_winner:=v_on_clock;
    IF v_draft.draft_type='auction' THEN
      v_bid:=1;
      SELECT auction_budget INTO v_budget FROM public.league_members WHERE league_id=p_league_id AND user_id=v_winner FOR UPDATE;
      IF COALESCE(v_budget,0)<v_bid THEN RAISE EXCEPTION 'Current manager has no auction budget remaining.'; END IF;
      UPDATE public.league_members SET auction_budget=auction_budget-v_bid WHERE league_id=p_league_id AND user_id=v_winner;
    END IF;
  END IF;

  IF v_is_auction_award THEN
    SELECT auction_budget INTO v_budget FROM public.league_members WHERE league_id=p_league_id AND user_id=v_winner FOR UPDATE;
    IF COALESCE(v_budget,0)<v_bid THEN RAISE EXCEPTION 'Winning manager no longer has enough budget.'; END IF;
    UPDATE public.league_members SET auction_budget=auction_budget-v_bid WHERE league_id=p_league_id AND user_id=v_winner;
  ELSIF v_is_bot THEN
    IF v_player.position IN ('PG','SG','SF','PF','C') AND NOT EXISTS(SELECT 1 FROM public.roster_entries r WHERE r.league_id=p_league_id AND r.user_id=v_winner AND r.slot=v_player.position) THEN v_slot:=v_player.position;
    ELSIF v_player.position IN ('PG','SG') AND NOT EXISTS(SELECT 1 FROM public.roster_entries r WHERE r.league_id=p_league_id AND r.user_id=v_winner AND r.slot='G') THEN v_slot:='G';
    ELSIF v_player.position IN ('SF','PF') AND NOT EXISTS(SELECT 1 FROM public.roster_entries r WHERE r.league_id=p_league_id AND r.user_id=v_winner AND r.slot='F') THEN v_slot:='F';
    ELSIF (SELECT count(*) FROM public.roster_entries r WHERE r.league_id=p_league_id AND r.user_id=v_winner AND r.slot='UTIL')<2 THEN v_slot:='UTIL';
    END IF;
  END IF;

  INSERT INTO public.roster_entries(league_id,user_id,player_id,slot) VALUES(p_league_id,v_winner,v_player.id,v_slot);
  DELETE FROM public.draft_queue WHERE league_id=p_league_id AND player_id=v_player.id;
  INSERT INTO public.draft_picks(draft_id,league_id,pick_number,round,user_id,player_id,bid)
  VALUES(v_draft.id,p_league_id,v_draft.current_pick+1,v_round,v_winner,v_player.id,NULLIF(v_bid,0)) RETURNING id INTO v_pick;
  UPDATE public.drafts SET current_pick=current_pick+1,
    deadline=CASE WHEN current_pick+1>=rounds*v_team_count THEN null ELSE now()+make_interval(secs=>pick_timer_seconds) END,
    status=CASE WHEN current_pick+1>=rounds*v_team_count THEN 'complete' ELSE 'live' END,
    nominated_player_id=null,nomination_bid=null,nominated_by=null,updated_at=now() WHERE id=v_draft.id;
  IF v_draft.current_pick+1>=v_draft.rounds*v_team_count THEN UPDATE public.leagues SET status='in_season' WHERE id=p_league_id; END IF;
  INSERT INTO public.league_activity(league_id,actor_id,event_type,payload)
  VALUES(p_league_id,auth.uid(),'draft_autopick',jsonb_build_object('pick_id',v_pick,'player_id',v_player.id,'owner_id',v_winner,'is_bot',v_is_bot,'bot_strategy',v_strategy,'slot',v_slot,'bid',v_bid,'auction_award',v_is_auction_award));
  RETURN v_pick;
END;
$function$;

CREATE OR REPLACE FUNCTION public.nominate_auction_player(p_league_id uuid,p_player_id text,p_opening_bid integer DEFAULT 1)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public'
AS $function$
DECLARE d public.drafts%rowtype; v_n integer; v_index integer; v_order_index integer; v_nominator uuid; v_budget integer; v_id uuid;
BEGIN
  IF NOT public.is_league_member(p_league_id) THEN RAISE EXCEPTION 'League membership required.'; END IF;
  SELECT * INTO d FROM public.drafts WHERE league_id=p_league_id FOR UPDATE;
  IF NOT FOUND OR d.status<>'live' OR d.draft_type<>'auction' THEN RAISE EXCEPTION 'Auction draft is not live.'; END IF;
  IF d.nominated_player_id IS NOT NULL THEN RAISE EXCEPTION 'An auction is already open.'; END IF;
  IF d.deadline IS NULL OR d.deadline<=now() THEN RAISE EXCEPTION 'Nomination timer expired; autopick will nominate.'; END IF;
  SELECT count(*) INTO v_n FROM public.league_members WHERE league_id=p_league_id;
  IF v_n<2 THEN RAISE EXCEPTION 'Not enough teams to draft.'; END IF;
  v_index:=d.current_pick%v_n; v_order_index:=v_index+1;
  IF cardinality(d.draft_order)=v_n THEN v_nominator:=d.draft_order[v_order_index];
  ELSE SELECT user_id INTO v_nominator FROM public.league_members WHERE league_id=p_league_id ORDER BY created_at,user_id OFFSET(v_order_index-1) LIMIT 1; END IF;
  IF auth.uid() IS DISTINCT FROM v_nominator THEN RAISE EXCEPTION 'It is not your nomination turn.'; END IF;
  IF EXISTS(SELECT 1 FROM public.roster_entries WHERE league_id=p_league_id AND player_id=p_player_id) THEN RAISE EXCEPTION 'Player is already rostered.'; END IF;
  IF NOT EXISTS(SELECT 1 FROM public.players WHERE id=p_player_id) THEN RAISE EXCEPTION 'Player not found.'; END IF;
  SELECT auction_budget INTO v_budget FROM public.league_members WHERE league_id=p_league_id AND user_id=auth.uid();
  IF p_opening_bid<1 OR p_opening_bid>COALESCE(v_budget,0) THEN RAISE EXCEPTION 'Opening bid exceeds your budget.'; END IF;
  INSERT INTO public.auction_bids(draft_id,league_id,player_id,user_id,amount) VALUES(d.id,p_league_id,p_player_id,auth.uid(),p_opening_bid) RETURNING id INTO v_id;
  UPDATE public.drafts SET nominated_player_id=p_player_id,nomination_bid=p_opening_bid,nominated_by=auth.uid(),
    deadline=now()+make_interval(secs=>pick_timer_seconds),updated_at=now() WHERE id=d.id;
  RETURN v_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.draft_stat_number(jsonb,text,numeric) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.draft_player_projection(jsonb,integer,jsonb) FROM PUBLIC,anon,authenticated;
REVOKE ALL ON FUNCTION public.set_draft_ready(uuid,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.set_draft_ready(uuid,boolean) TO authenticated;
