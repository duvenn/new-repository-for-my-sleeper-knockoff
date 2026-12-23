-- Respect Sleeper-style soft timers: only bots or commissioner-enabled CPU picks run automatically.
create or replace function public.autopick_draft(p_league_id uuid)
returns uuid language plpgsql security definer set search_path=public
as $$
declare
 v_draft public.drafts%rowtype;
 v_team_count integer;
 v_round integer;
 v_index integer;
 v_order integer;
 v_on_clock uuid;
 v_player public.players%rowtype;
 v_pick uuid;
 v_budget integer;
 v_bid integer:=0;
 v_is_bot boolean:=false;
 v_strategy text:='balanced';
 v_slot text:='BN';
 v_started integer;
begin
 if not public.is_league_member(p_league_id) then raise exception 'League membership required.';end if;
 select * into v_draft from public.drafts where league_id=p_league_id for update;
 if not found or v_draft.status<>'live' then raise exception 'Draft is not live.';end if;
 if v_draft.deadline is null or v_draft.deadline>now() then raise exception 'The pick timer has not expired.';end if;
 select count(*) into v_team_count from public.league_members where league_id=p_league_id;
 if v_team_count<2 then raise exception 'Not enough teams to draft.';end if;
 v_round:=(v_draft.current_pick/v_team_count)+1;
 v_index:=v_draft.current_pick%v_team_count;
 if v_draft.draft_type='snake' and mod(v_round,2)=0 then v_order:=v_team_count-v_index;else v_order:=v_index+1;end if;
 select user_id into v_on_clock from public.league_members
 where league_id=p_league_id order by created_at,user_id offset(v_order-1) limit 1;
 select coalesce(is_bot,false),coalesce(bot_strategy,'balanced')
 into v_is_bot,v_strategy
 from public.league_members where league_id=p_league_id and user_id=v_on_clock;

 if not v_is_bot and not v_draft.auto_pick_enabled then
  raise exception 'The soft draft timer expired. The commissioner has not enabled CPU autopick.';
 end if;

 -- The manager's personal queue always outranks the general player pool.
 select p.* into v_player
 from public.draft_queue q
 join public.players p on p.id=q.player_id
 where q.league_id=p_league_id and q.user_id=v_on_clock
   and not exists(select 1 from public.roster_entries r where r.league_id=p_league_id and r.player_id=p.id)
 order by q.queue_order asc
 limit 1;
 if not found then
 select p.* into v_player
 from public.players p
 where not exists(select 1 from public.roster_entries r where r.league_id=p_league_id and r.player_id=p.id)
 order by
  case when v_is_bot and v_strategy='upside'
    then case when coalesce(p.stats->>'usage','') ~ '^[0-9]+(\\.[0-9]+)?$' then (p.stats->>'usage')::numeric*18 else 0 end
    else 0 end desc,
  case when v_is_bot and v_strategy='balanced' and p.position in ('PG','SG','SF','PF','C')
    then case when not exists(select 1 from public.roster_entries r where r.league_id=p_league_id and r.user_id=v_on_clock and r.slot=p.position) then 12 else 0 end
    else 0 end desc,
  p.overall desc,p.full_name asc limit 1;
 end if;
 if not found then raise exception 'No draftable players remain.';end if;

 if v_draft.draft_type='auction' then
  v_bid:=1;
  select auction_budget into v_budget from public.league_members where league_id=p_league_id and user_id=v_on_clock for update;
  if v_budget<v_bid then raise exception 'Current manager has no auction budget remaining.';end if;
  update public.league_members set auction_budget=auction_budget-v_bid where league_id=p_league_id and user_id=v_on_clock;
 end if;

 -- AI managers fill an eligible starting slot first; bench only after starters are full.
 if v_is_bot then
  if v_player.position in ('PG','SG','SF','PF','C') and not exists(
    select 1 from public.roster_entries r
    where r.league_id=p_league_id and r.user_id=v_on_clock and r.slot=v_player.position
  ) then v_slot:=v_player.position;
  elsif v_player.position in ('PG','SG') and not exists(
    select 1 from public.roster_entries r where r.league_id=p_league_id and r.user_id=v_on_clock and r.slot='G'
  ) then v_slot:='G';
  elsif v_player.position in ('SF','PF') and not exists(
    select 1 from public.roster_entries r where r.league_id=p_league_id and r.user_id=v_on_clock and r.slot='F'
  ) then v_slot:='F';
  elsif (select count(*) from public.roster_entries r where r.league_id=p_league_id and r.user_id=v_on_clock and r.slot='UTIL')<2 then v_slot:='UTIL';
  else v_slot:='BN';
  end if;
 end if;

 insert into public.roster_entries(league_id,user_id,player_id,slot)
 values(p_league_id,v_on_clock,v_player.id,v_slot);
 delete from public.draft_queue where league_id=p_league_id and player_id=v_player.id;
 insert into public.draft_picks(draft_id,league_id,pick_number,round,user_id,player_id,bid)
 values(v_draft.id,p_league_id,v_draft.current_pick+1,v_round,v_on_clock,v_player.id,nullif(v_bid,0))
 returning id into v_pick;
 update public.drafts set current_pick=current_pick+1,
  deadline=case when current_pick+1>=rounds*v_team_count then null else now()+make_interval(secs=>pick_timer_seconds) end,
  status=case when current_pick+1>=rounds*v_team_count then 'complete' else 'live' end,
  updated_at=now() where id=v_draft.id;
 if v_draft.current_pick+1>=v_draft.rounds*v_team_count then
  update public.leagues set status='in_season' where id=p_league_id;
 end if;
 insert into public.league_activity(league_id,actor_id,event_type,payload)
 values(p_league_id,auth.uid(),'draft_autopick',jsonb_build_object(
  'pick_id',v_pick,'player_id',v_player.id,'owner_id',v_on_clock,
  'is_bot',v_is_bot,'bot_strategy',v_strategy,'slot',v_slot
 ));
 return v_pick;
end;
$$;
grant execute on function public.autopick_draft(uuid) to authenticated;

