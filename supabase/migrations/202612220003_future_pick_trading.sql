-- Future draft-pick trading and league roster transaction hardening.
-- Apply after 202612220002_security_and_scoring_hardening.sql.

create table if not exists public.future_draft_picks (
 id uuid primary key default gen_random_uuid(),
 league_id uuid not null references public.leagues(id) on delete cascade,
 season integer not null check(season>0),
 round integer not null check(round>0),
 pick_number integer not null check(pick_number>0),
 original_owner_id uuid not null,
 current_owner_id uuid not null,
 created_at timestamptz not null default now(),
 unique(league_id,season,round,pick_number),
 foreign key(league_id,original_owner_id) references public.league_members(league_id,user_id) on delete cascade,
 foreign key(league_id,current_owner_id) references public.league_members(league_id,user_id) on delete cascade
);
create index if not exists future_picks_current_owner on public.future_draft_picks(league_id,current_owner_id,season,round,pick_number);
alter table public.future_draft_picks enable row level security;
create policy future_picks_select_members on public.future_draft_picks for select to authenticated using(public.is_league_member(league_id));
revoke insert,update,delete on public.future_draft_picks from authenticated;

alter table public.trade_assets add column if not exists future_pick_id uuid references public.future_draft_picks(id);
alter table public.trade_assets drop constraint if exists trade_asset_xor;
alter table public.trade_assets add constraint trade_asset_xor
 check(num_nonnulls(player_id,custom_player_id,draft_pick_id,future_pick_id)=1);

-- Seed future pick slots whenever a manager joins, and fill all teams in an existing league.
create or replace function public.seed_future_picks(p_league_id uuid,p_seasons integer default 3,p_rounds integer default 13)
returns integer language plpgsql security definer set search_path=public
as $$
declare v_count integer:=0;v_season integer;v_round integer;v_pick integer;v_owner uuid;v_teams uuid[];
begin
 if not public.is_league_commissioner(p_league_id) then raise exception 'Commissioner access required.';end if;
 select array_agg(user_id order by created_at,user_id) into v_teams from public.league_members where league_id=p_league_id;
 for v_season in 1..greatest(1,least(p_seasons,10)) loop
  for v_round in 1..greatest(1,least(p_rounds,30)) loop
   for v_pick in 1..coalesce(array_length(v_teams,1),0) loop
    v_owner:=v_teams[v_pick];
    insert into public.future_draft_picks(league_id,season,round,pick_number,original_owner_id,current_owner_id)
    values(p_league_id,v_season,v_round,v_pick,v_owner,v_owner) on conflict do nothing;
    if found then v_count:=v_count+1;end if;
   end loop;
  end loop;
 end loop;
 return v_count;
end;
$$;

-- Each manager receives future slots for their own pick position. New slots are appended
-- to the current order; commissioners can later use an order-setting screen.
create or replace function public.add_future_picks_for_manager(p_league_id uuid,p_user_id uuid,p_seasons integer default 3,p_rounds integer default 13)
returns integer language plpgsql security definer set search_path=public
as $$
declare v_count integer:=0;v_season integer;v_round integer;v_pick integer;
begin
 if auth.uid()<>p_user_id and not public.is_league_commissioner(p_league_id) then raise exception 'Not authorized.';end if;
 if not exists(select 1 from public.league_members where league_id=p_league_id and user_id=p_user_id) then raise exception 'Manager is not in this league.';end if;
 select count(*) into v_pick from public.future_draft_picks where league_id=p_league_id and season=1 and round=1;
 v_pick:=v_pick+1;
 for v_season in 1..greatest(1,least(p_seasons,10)) loop
  for v_round in 1..greatest(1,least(p_rounds,30)) loop
   insert into public.future_draft_picks(league_id,season,round,pick_number,original_owner_id,current_owner_id)
   values(p_league_id,v_season,v_round,v_pick,p_user_id,p_user_id) on conflict do nothing;
   if found then v_count:=v_count+1;end if;
  end loop;
 end loop;
 return v_count;
end;
$$;

-- The manager creation/join transaction owns the one-MyPlayer rule and also creates
-- a unique future pick in each round/season.
create or replace function public.join_league(p_invite_code text,p_team_name text,p_team_logo text,p_myplayer jsonb default null)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_league public.leagues%rowtype;v_user uuid:=auth.uid();v_max integer;v_count integer;v_my uuid;v_slot integer;v_season integer;v_round integer;
begin
 if v_user is null then raise exception 'Sign in first.';end if;
 select * into v_league from public.leagues where invite_code=upper(trim(p_invite_code)) for update;
 if not found then raise exception 'Invite code not found.';end if;
 if exists(select 1 from public.league_members where league_id=v_league.id and user_id=v_user) then return v_league.id;end if;
 v_max:=coalesce((v_league.settings->>'teamCount')::integer,8);
 select count(*) into v_count from public.league_members where league_id=v_league.id;
 if v_count>=v_max then raise exception 'This league is full.';end if;
 if v_league.mode='fictional' and p_myplayer is null then raise exception 'Create your MyPlayer to join this Fictional league.';end if;
 if v_league.mode='real' and p_myplayer is not null then raise exception 'MyPlayer is only allowed in Fictional leagues.';end if;
 v_slot:=v_count+1;
 insert into public.league_members(league_id,user_id,team_name,team_logo,role,faab_remaining)
 values(v_league.id,v_user,trim(p_team_name),p_team_logo,'manager',coalesce((v_league.settings->>'faabBudget')::integer,100));
 if v_league.mode='fictional' then
  insert into public.myplayers(league_id,user_id,name,position,height,weight,archetype,ratings,stat_profile)
  values(v_league.id,v_user,p_myplayer->>'name',p_myplayer->>'position',coalesce(p_myplayer->>'height','6 ft 5 in'),nullif(p_myplayer->>'weight','')::integer,coalesce(p_myplayer->>'archetype','Two-Way Shot Creator'),coalesce(p_myplayer->'ratings','{}'::jsonb),coalesce(p_myplayer->'stats','{}'::jsonb))
  returning id into v_my;
  insert into public.roster_entries(league_id,user_id,custom_player_id,slot) values(v_league.id,v_user,v_my,'BN');
 end if;
 for v_season in 1..3 loop
  for v_round in 1..13 loop
   insert into public.future_draft_picks(league_id,season,round,pick_number,original_owner_id,current_owner_id)
   values(v_league.id,v_season,v_round,v_slot,v_user,v_user) on conflict do nothing;
  end loop;
 end loop;
 insert into public.league_activity(league_id,actor_id,event_type,payload) values(v_league.id,v_user,'manager_joined',jsonb_build_object('team_name',p_team_name));
 return v_league.id;
end;
$$;

create or replace function public.propose_trade(p_league_id uuid,p_participants jsonb,p_assets jsonb,p_notes text default '')
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_trade uuid;v_participant jsonb;v_asset jsonb;v_from uuid;v_to uuid;v_pid text;v_custom uuid;v_pick uuid;v_future uuid;
begin
 if not public.is_league_member(p_league_id) then raise exception 'Not a league member.';end if;
 if jsonb_typeof(p_participants)<>'array' or jsonb_array_length(p_participants)<2 then raise exception 'A trade requires at least two managers.';end if;
 if jsonb_typeof(p_assets)<>'array' or jsonb_array_length(p_assets)<2 then raise exception 'A trade must include assets.';end if;
 insert into public.trades(league_id,proposer_id,notes) values(p_league_id,auth.uid(),coalesce(p_notes,'')) returning id into v_trade;
 for v_participant in select * from jsonb_array_elements(p_participants) loop
  if not exists(select 1 from public.league_members where league_id=p_league_id and user_id=(v_participant#>>'{}')::uuid) then raise exception 'Trade participant is not in this league.';end if;
  insert into public.trade_participants(trade_id,user_id,status) values(v_trade,(v_participant#>>'{}')::uuid,case when (v_participant#>>'{}')::uuid=auth.uid() then 'accepted' else 'pending' end);
 end loop;
 for v_asset in select * from jsonb_array_elements(p_assets) loop
  v_from:=(v_asset->>'fromUserId')::uuid;v_to:=(v_asset->>'toUserId')::uuid;
  v_pid:=nullif(v_asset->>'playerId','');v_custom:=nullif(v_asset->>'customPlayerId','')::uuid;
  v_pick:=nullif(v_asset->>'draftPickId','')::uuid;v_future:=nullif(v_asset->>'futurePickId','')::uuid;
  if not exists(select 1 from public.trade_participants where trade_id=v_trade and user_id=v_from) or not exists(select 1 from public.trade_participants where trade_id=v_trade and user_id=v_to) then raise exception 'Every sender and receiver must be a trade participant.';end if;
  if v_pid is not null and not exists(select 1 from public.roster_entries where league_id=p_league_id and user_id=v_from and player_id=v_pid) then raise exception 'Sender does not own this player.';end if;
  if v_custom is not null and not exists(select 1 from public.roster_entries where league_id=p_league_id and user_id=v_from and custom_player_id=v_custom) then raise exception 'Sender does not own this MyPlayer.';end if;
  if v_pick is not null and not exists(select 1 from public.draft_picks where id=v_pick and league_id=p_league_id and user_id=v_from) then raise exception 'Sender does not own this completed pick asset.';end if;
  if v_future is not null and not exists(select 1 from public.future_draft_picks where id=v_future and league_id=p_league_id and current_owner_id=v_from) then raise exception 'Sender does not own this future draft pick.';end if;
  insert into public.trade_assets(trade_id,from_user_id,to_user_id,player_id,custom_player_id,draft_pick_id,future_pick_id,asset_name)
  values(v_trade,v_from,v_to,v_pid,v_custom,v_pick,v_future,v_asset->>'assetName');
 end loop;
 insert into public.league_activity(league_id,actor_id,event_type,payload) values(p_league_id,auth.uid(),'trade_proposed',jsonb_build_object('trade_id',v_trade));
 return v_trade;
end;
$$;

create or replace function public.apply_trade_assets(p_trade_id uuid)
returns void language plpgsql security definer set search_path=public
as $$
declare v_trade public.trades%rowtype;
begin
 select * into v_trade from public.trades where id=p_trade_id for update;
 update public.roster_entries r set user_id=a.to_user_id from public.trade_assets a
 where a.trade_id=p_trade_id and r.league_id=v_trade.league_id and r.user_id=a.from_user_id
 and ((a.player_id is not null and r.player_id=a.player_id) or (a.custom_player_id is not null and r.custom_player_id=a.custom_player_id));
 update public.draft_picks p set user_id=a.to_user_id from public.trade_assets a
 where a.trade_id=p_trade_id and a.draft_pick_id=p.id;
 update public.future_draft_picks p set current_owner_id=a.to_user_id from public.trade_assets a
 where a.trade_id=p_trade_id and a.future_pick_id=p.id;
end;
$$;

create or replace function public.respond_to_trade(p_trade_id uuid,p_accept boolean)
returns text language plpgsql security definer set search_path=public
as $$
declare v_trade public.trades%rowtype;v_league public.leagues%rowtype;v_user uuid:=auth.uid();v_all boolean;
begin
 select * into v_trade from public.trades where id=p_trade_id for update;
 if not found then raise exception 'Trade not found.';end if;
 if not exists(select 1 from public.trade_participants where trade_id=p_trade_id and user_id=v_user and status='pending') then raise exception 'No pending response for your account.';end if;
 update public.trade_participants set status=case when p_accept then 'accepted' else 'rejected' end,responded_at=now() where trade_id=p_trade_id and user_id=v_user;
 if not p_accept then update public.trades set status='rejected' where id=p_trade_id;return 'rejected';end if;
 select bool_and(status='accepted') into v_all from public.trade_participants where trade_id=p_trade_id;
 if v_all then
  select * into v_league from public.leagues where id=v_trade.league_id;
  if coalesce((v_league.settings->>'tradeVeto')::boolean,true) then update public.trades set status='review',veto_deadline=now()+interval '24 hours' where id=p_trade_id;return 'review';end if;
  perform public.apply_trade_assets(p_trade_id);
  update public.trades set status='completed',completed_at=now() where id=p_trade_id;return 'completed';
 end if;
 return 'accepted';
end;
$$;

create or replace function public.review_trade(p_trade_id uuid,p_approve boolean)
returns text language plpgsql security definer set search_path=public
as $$
declare v_trade public.trades%rowtype;
begin
 select * into v_trade from public.trades where id=p_trade_id for update;
 if not found or not public.is_league_commissioner(v_trade.league_id) then raise exception 'Commissioner access required.';end if;
 if v_trade.status<>'review' then raise exception 'Trade is not in review.';end if;
 if not p_approve then update public.trades set status='vetoed' where id=p_trade_id;return 'vetoed';end if;
 perform public.apply_trade_assets(p_trade_id);
 update public.trades set status='completed',completed_at=now() where id=p_trade_id;return 'completed';
end;
$$;

grant execute on function public.seed_future_picks(uuid,integer,integer) to authenticated;
grant execute on function public.add_future_picks_for_manager(uuid,uuid,integer,integer) to authenticated;
grant execute on function public.propose_trade(uuid,jsonb,jsonb,text) to authenticated;
grant execute on function public.respond_to_trade(uuid,boolean) to authenticated;
grant execute on function public.review_trade(uuid,boolean) to authenticated;
