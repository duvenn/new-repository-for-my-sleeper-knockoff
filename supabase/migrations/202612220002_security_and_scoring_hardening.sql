-- Security and correctness hardening for Courtside
-- Run after 202612220001_initial_schema.sql.

-- Managers may only edit their team identity, not grant themselves roles or alter budgets/records.
revoke update on public.league_members from authenticated;
grant update(team_name,team_logo) on public.league_members to authenticated;
-- Roster mutations are made through narrow RPCs; clients can only move their own slot or drop their own entry.
revoke insert,update on public.roster_entries from authenticated;
grant update(slot) on public.roster_entries to authenticated;
grant delete on public.roster_entries to authenticated;

create or replace function public.add_free_agent(p_league_id uuid,p_player_id text)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_user uuid:=auth.uid();v_status text;v_max integer;v_count integer;v_id uuid;
begin
 if not public.is_league_member(p_league_id) then raise exception 'Not a league member.';end if;
 select status,coalesce((settings->>'rosterSize')::integer,16) into v_status,v_max from public.leagues where id=p_league_id for update;
 if v_status not in ('in_season','playoffs') then raise exception 'Free agency opens after the draft.';end if;
 if not exists(select 1 from public.players where id=p_player_id) then raise exception 'Player not found.';end if;
 if exists(select 1 from public.roster_entries where league_id=p_league_id and player_id=p_player_id) then raise exception 'Player is already rostered.';end if;
 select count(*) into v_count from public.roster_entries where league_id=p_league_id and user_id=v_user;
 if v_count>=v_max then raise exception 'Your roster is full. Drop a player first.';end if;
 insert into public.roster_entries(league_id,user_id,player_id,slot) values(p_league_id,v_user,p_player_id,'BN') returning id into v_id;
 return v_id;
end;
$$;

create or replace function public.set_lock_in(p_league_id uuid,p_player_id text,p_game_stat_id uuid)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_week integer;v_season integer;v_mode text;v_lock uuid;v_custom uuid;
begin
 select week,season,scoring_mode into v_week,v_season,v_mode from public.leagues where id=p_league_id for update;
 if not public.is_league_member(p_league_id) then raise exception 'Not a league member.';end if;
 if v_mode<>'lock_in' then raise exception 'Lock-In is not enabled for this league.';end if;
 if exists(select 1 from public.roster_entries where league_id=p_league_id and user_id=auth.uid() and player_id=p_player_id) then
  if not exists(select 1 from public.player_game_stats where id=p_game_stat_id and league_id=p_league_id and week=v_week and player_id=p_player_id and user_id=auth.uid()) then raise exception 'Game result is unavailable.';end if;
  insert into public.lock_ins(league_id,season,week,user_id,player_id,game_stat_id) values(p_league_id,v_season,v_week,auth.uid(),p_player_id,p_game_stat_id) returning id into v_lock;
 else
  select custom_player_id into v_custom from public.roster_entries where league_id=p_league_id and user_id=auth.uid() and custom_player_id::text=p_player_id;
  if v_custom is null then raise exception 'Player is not on your roster.';end if;
  if not exists(select 1 from public.player_game_stats where id=p_game_stat_id and league_id=p_league_id and week=v_week and custom_player_id=v_custom and user_id=auth.uid()) then raise exception 'Game result is unavailable.';end if;
  insert into public.lock_ins(league_id,season,week,user_id,custom_player_id,game_stat_id) values(p_league_id,v_season,v_week,auth.uid(),v_custom,p_game_stat_id) returning id into v_lock;
 end if;
 return v_lock;
end;
$$;

create or replace function public.set_game_pick(p_league_id uuid,p_player_id text,p_game_number integer)
returns uuid language plpgsql security definer set search_path=public
as $$
declare v_week integer;v_season integer;v_mode text;v_pick uuid;v_custom uuid;
begin
 select week,season,scoring_mode into v_week,v_season,v_mode from public.leagues where id=p_league_id;
 if not public.is_league_member(p_league_id) then raise exception 'Not a league member.';end if;
 if v_mode<>'game_pick' then raise exception 'Game Pick is not enabled for this league.';end if;
 if exists(select 1 from public.week_simulations where league_id=p_league_id and season=v_season and week=v_week and status<>'cancelled') then raise exception 'Game picks close when simulation starts.';end if;
 if p_game_number<1 or p_game_number>10 then raise exception 'Invalid game number.';end if;
 if exists(select 1 from public.roster_entries where league_id=p_league_id and user_id=auth.uid() and player_id=p_player_id) then
  insert into public.game_picks(league_id,season,week,user_id,player_id,game_number) values(p_league_id,v_season,v_week,auth.uid(),p_player_id,p_game_number)
  on conflict(league_id,season,week,player_id) where player_id is not null do update set game_number=excluded.game_number returning id into v_pick;
 else
  select custom_player_id into v_custom from public.roster_entries where league_id=p_league_id and user_id=auth.uid() and custom_player_id::text=p_player_id;
  if v_custom is null then raise exception 'Player is not on your roster.';end if;
  insert into public.game_picks(league_id,season,week,user_id,custom_player_id,game_number) values(p_league_id,v_season,v_week,auth.uid(),v_custom,p_game_number)
  on conflict(league_id,season,week,custom_player_id) where custom_player_id is not null do update set game_number=excluded.game_number returning id into v_pick;
 end if;
 return v_pick;
end;
$$;

create or replace function public.finalize_week(p_league_id uuid)
returns uuid language plpgsql security definer set search_path=public
as $$
declare
 v_league public.leagues%rowtype;v_sim public.week_simulations%rowtype;
 v_member record;v_score numeric;v_members uuid[];v_rotated uuid[];v_n integer;v_i integer;v_idx integer;
 v_home uuid;v_away uuid;v_home_score numeric;v_away_score numeric;v_scores jsonb:='{}'::jsonb;
begin
 if not public.is_league_commissioner(p_league_id) then raise exception 'Commissioner access required to finalize a week.';end if;
 select * into v_league from public.leagues where id=p_league_id for update;
 select * into v_sim from public.week_simulations where league_id=p_league_id and season=v_league.season and week=v_league.week for update;
 if not found then raise exception 'No simulation exists for this week.';end if;
 if v_sim.status='finalized' then raise exception 'Week is already finalized.';end if;
 if v_sim.scoring_mode='lock_in' and exists(
  select 1 from public.roster_entries r where r.league_id=p_league_id and r.slot not in ('BN','IR')
  and not exists(select 1 from public.lock_ins l where l.league_id=p_league_id and l.season=v_league.season and l.week=v_league.week and l.user_id=r.user_id and ((r.player_id is not null and l.player_id=r.player_id) or (r.custom_player_id is not null and l.custom_player_id=r.custom_player_id)))
 ) then raise exception 'Every active lineup player needs a locked score.';end if;
 if v_sim.scoring_mode='game_pick' and exists(
  select 1 from public.roster_entries r where r.league_id=p_league_id and r.slot not in ('BN','IR')
  and not exists(select 1 from public.game_picks p where p.league_id=p_league_id and p.season=v_league.season and p.week=v_league.week and p.user_id=r.user_id and ((r.player_id is not null and p.player_id=r.player_id) or (r.custom_player_id is not null and p.custom_player_id=r.custom_player_id)))
 ) then raise exception 'Every active lineup player needs a Game Pick.';end if;
 for v_member in select user_id from public.league_members where league_id=p_league_id loop
  if v_sim.scoring_mode='lock_in' then
   select coalesce(sum(g.fantasy_points),0) into v_score from public.lock_ins l join public.player_game_stats g on g.id=l.game_stat_id where l.league_id=p_league_id and l.season=v_league.season and l.week=v_league.week and l.user_id=v_member.user_id;
  elsif v_sim.scoring_mode='game_pick' then
   select coalesce(sum(g.fantasy_points),0) into v_score
   from public.game_picks p join public.player_game_stats g on g.league_id=p.league_id and g.season=p.season and g.week=p.week and g.user_id=p.user_id and g.game_number=p.game_number
    and ((p.player_id is not null and g.player_id=p.player_id) or (p.custom_player_id is not null and g.custom_player_id=p.custom_player_id))
   where p.league_id=p_league_id and p.season=v_league.season and p.week=v_league.week and p.user_id=v_member.user_id and g.played;
  else
   select coalesce(sum(fantasy_points),0) into v_score from public.player_game_stats where league_id=p_league_id and season=v_league.season and week=v_league.week and user_id=v_member.user_id and played;
  end if;
  v_scores:=v_scores||jsonb_build_object(v_member.user_id::text,coalesce(v_score,0));
  update public.league_members set points_for=points_for+coalesce(v_score,0) where league_id=p_league_id and user_id=v_member.user_id;
 end loop;
 select array_agg(user_id order by case when role='commissioner' then 0 else 1 end,created_at,user_id) into v_members from public.league_members where league_id=p_league_id;
 v_n:=coalesce(array_length(v_members,1),0);
 if v_n>=2 and mod(v_n,2)=0 then
  v_rotated:=array_fill(null::uuid,array[v_n]);v_rotated[1]:=v_members[1];
  for v_i in 2..v_n loop v_idx:=(((v_i-2+(v_league.week-1))%(v_n-1))+2);v_rotated[v_i]:=v_members[v_idx];end loop;
  for v_i in 1..(v_n/2) loop
   v_home:=v_rotated[v_i];v_away:=v_rotated[v_n-v_i+1];
   v_home_score:=coalesce((v_scores->>v_home::text)::numeric,0);v_away_score:=coalesce((v_scores->>v_away::text)::numeric,0);
   insert into public.matchups(league_id,season,week,home_user_id,away_user_id,home_score,away_score,status)
   values(p_league_id,v_league.season,v_league.week,v_home,v_away,v_home_score,v_away_score,'final')
   on conflict(league_id,season,week,home_user_id) do nothing;
   update public.league_members set points_against=points_against+v_away_score,wins=wins+case when v_home_score>v_away_score then 1 else 0 end,losses=losses+case when v_home_score<v_away_score then 1 else 0 end where league_id=p_league_id and user_id=v_home;
   update public.league_members set points_against=points_against+v_home_score,wins=wins+case when v_away_score>v_home_score then 1 else 0 end,losses=losses+case when v_away_score<v_home_score then 1 else 0 end where league_id=p_league_id and user_id=v_away;
  end loop;
 end if;
 update public.week_simulations set status='finalized',finalized_at=now() where id=v_sim.id;
 update public.leagues set week=week+1,status='in_season' where id=p_league_id;
 insert into public.league_activity(league_id,actor_id,event_type,payload) values(p_league_id,auth.uid(),'week_finalized',jsonb_build_object('week',v_league.week));
 return v_sim.id;
end;
$$;

grant execute on function public.add_free_agent(uuid,text) to authenticated;
grant execute on function public.set_lock_in(uuid,text,uuid) to authenticated;
grant execute on function public.set_game_pick(uuid,text,integer) to authenticated;
grant execute on function public.finalize_week(uuid) to authenticated;
