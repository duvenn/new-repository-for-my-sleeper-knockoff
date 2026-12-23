-- Validate Fictional / MyCareer archetype ratings on the server.
create or replace function public.myplayer_ratings_valid(p jsonb)
returns boolean language sql immutable
as $$
 select coalesce(
  jsonb_typeof(p)='object'
  and jsonb_typeof(p->'physical')='number' and (p->>'physical')::numeric between 60 and 85
  and jsonb_typeof(p->'shooting')='number' and (p->>'shooting')::numeric between 60 and 85
  and jsonb_typeof(p->'playmaking')='number' and (p->>'playmaking')::numeric between 60 and 85
  and jsonb_typeof(p->'defense')='number' and (p->>'defense')::numeric between 60 and 85,
 false);
$$;

alter table public.myplayers drop constraint if exists myplayers_balanced_ratings;
alter table public.myplayers add constraint myplayers_balanced_ratings check(public.myplayer_ratings_valid(ratings));

create or replace function public.create_league(
 p_name text,p_mode text,p_format text,p_scoring_mode text,p_settings jsonb,
 p_team_name text,p_team_logo text,p_myplayer jsonb default null
) returns uuid language plpgsql security definer set search_path=public
as $$
declare v_league uuid;v_user uuid:=auth.uid();v_my uuid;v_team_count integer;
begin
 if v_user is null then raise exception 'Sign in first.';end if;
 if p_mode not in ('real','fictional') then raise exception 'Invalid league mode.';end if;
 if p_format not in ('Redraft','Keeper','Dynasty') then raise exception 'Invalid league format.';end if;
 if p_scoring_mode not in ('points','lock_in','game_pick') then raise exception 'Invalid scoring mode.';end if;
 v_team_count:=coalesce((p_settings->>'teamCount')::integer,8);
 if v_team_count<4 or v_team_count>16 then raise exception 'League size must be between 4 and 16.';end if;
 if p_mode='fictional' and p_myplayer is null then raise exception 'Fictional leagues require a MyPlayer at creation.';end if;
 if p_mode='fictional' and not public.myplayer_ratings_valid(p_myplayer->'ratings') then raise exception 'MyPlayer ratings must each be between 60 and 85.';end if;
 insert into public.leagues(name,commissioner_id,mode,format,scoring_mode,settings,status)
 values(trim(p_name),v_user,p_mode,p_format,p_scoring_mode,coalesce(p_settings,'{}'::jsonb),'setup') returning id into v_league;
 insert into public.league_members(league_id,user_id,team_name,team_logo,role,faab_remaining)
 values(v_league,v_user,trim(p_team_name),p_team_logo,'commissioner',coalesce((p_settings->>'faabBudget')::integer,100));
 insert into public.drafts(league_id,draft_type,rounds,pick_timer_seconds)
 values(v_league,coalesce(p_settings->>'draftType','snake'),coalesce((p_settings->>'draftRounds')::integer,13),coalesce((p_settings->>'draftTimer')::integer,60));
 if p_mode='fictional' then
  insert into public.myplayers(league_id,user_id,name,position,height,weight,archetype,ratings,stat_profile)
  values(v_league,v_user,p_myplayer->>'name',p_myplayer->>'position',coalesce(p_myplayer->>'height','6 ft 5 in'),nullif(p_myplayer->>'weight','')::integer,coalesce(p_myplayer->>'archetype','Two-Way Shot Creator'),p_myplayer->'ratings',coalesce(p_myplayer->'stats','{}'::jsonb)) returning id into v_my;
  insert into public.roster_entries(league_id,user_id,custom_player_id,slot) values(v_league,v_user,v_my,'BN');
 end if;
 insert into public.league_activity(league_id,actor_id,event_type,payload) values(v_league,v_user,'league_created',jsonb_build_object('mode',p_mode,'format',p_format));
 return v_league;
end;
$$;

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
 if v_league.mode='fictional' and not public.myplayer_ratings_valid(p_myplayer->'ratings') then raise exception 'MyPlayer ratings must each be between 60 and 85.';end if;
 v_slot:=v_count+1;
 insert into public.league_members(league_id,user_id,team_name,team_logo,role,faab_remaining)
 values(v_league.id,v_user,trim(p_team_name),p_team_logo,'manager',coalesce((v_league.settings->>'faabBudget')::integer,100));
 if v_league.mode='fictional' then
  insert into public.myplayers(league_id,user_id,name,position,height,weight,archetype,ratings,stat_profile)
  values(v_league.id,v_user,p_myplayer->>'name',p_myplayer->>'position',coalesce(p_myplayer->>'height','6 ft 5 in'),nullif(p_myplayer->>'weight','')::integer,coalesce(p_myplayer->>'archetype','Two-Way Shot Creator'),p_myplayer->'ratings',coalesce(p_myplayer->'stats','{}'::jsonb)) returning id into v_my;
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

grant execute on function public.myplayer_ratings_valid(jsonb) to authenticated;
