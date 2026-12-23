-- Allow the UI to send the optional MyPlayer draft payload for every invite.
-- The payload is ignored in Real-Life mode; it never creates a custom player there.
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
