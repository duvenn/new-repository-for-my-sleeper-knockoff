-- Allow managers to choose a simulated Game Pick after weekly box scores exist,
-- make Lock-In selections replaceable (one per player), and validate active-roster ownership.

create or replace function public.set_lock_in(
 p_league_id uuid,
 p_player_id text,
 p_game_stat_id uuid
) returns uuid
language plpgsql security definer set search_path=public
as $$
declare
 v_week integer;
 v_season integer;
 v_mode text;
 v_custom uuid;
 v_lock uuid;
begin
 select week,season,scoring_mode into v_week,v_season,v_mode
 from public.leagues where id=p_league_id for update;
 if not found then raise exception 'League not found.'; end if;
 if not public.is_league_member(p_league_id) then raise exception 'Not a league member.'; end if;
 if v_mode<>'lock_in' then raise exception 'Lock-In is not enabled for this league.'; end if;

 if exists(
  select 1 from public.roster_entries
  where league_id=p_league_id and user_id=auth.uid()
   and player_id=p_player_id and slot not in ('BN','IR')
 ) then
  if not exists(
   select 1 from public.player_game_stats
   where id=p_game_stat_id and league_id=p_league_id and season=v_season and week=v_week
    and player_id=p_player_id and user_id=auth.uid() and played
  ) then raise exception 'Choose a completed simulated game for this active player.'; end if;
  insert into public.lock_ins(league_id,season,week,user_id,player_id,game_stat_id)
  values(p_league_id,v_season,v_week,auth.uid(),p_player_id,p_game_stat_id)
  on conflict(league_id,season,week,player_id) where player_id is not null
  do update set game_stat_id=excluded.game_stat_id,locked_at=now()
  returning id into v_lock;
 else
  select custom_player_id into v_custom
  from public.roster_entries
  where league_id=p_league_id and user_id=auth.uid()
   and custom_player_id::text=p_player_id and slot not in ('BN','IR');
  if v_custom is null then raise exception 'Player is not in your active lineup.'; end if;
  if not exists(
   select 1 from public.player_game_stats
   where id=p_game_stat_id and league_id=p_league_id and season=v_season and week=v_week
    and custom_player_id=v_custom and user_id=auth.uid() and played
  ) then raise exception 'Choose a completed simulated game for this active player.'; end if;
  insert into public.lock_ins(league_id,season,week,user_id,custom_player_id,game_stat_id)
  values(p_league_id,v_season,v_week,auth.uid(),v_custom,p_game_stat_id)
  on conflict(league_id,season,week,custom_player_id) where custom_player_id is not null
  do update set game_stat_id=excluded.game_stat_id,locked_at=now()
  returning id into v_lock;
 end if;
 return v_lock;
end;
$$;
grant execute on function public.set_lock_in(uuid,text,uuid) to authenticated;

create or replace function public.set_game_pick(
 p_league_id uuid,
 p_player_id text,
 p_game_number integer
) returns uuid
language plpgsql security definer set search_path=public
as $$
declare
 v_week integer;
 v_season integer;
 v_mode text;
 v_custom uuid;
 v_pick uuid;
 v_sim_status text;
begin
 select week,season,scoring_mode into v_week,v_season,v_mode
 from public.leagues where id=p_league_id for update;
 if not found then raise exception 'League not found.'; end if;
 if not public.is_league_member(p_league_id) then raise exception 'Not a league member.'; end if;
 if v_mode<>'game_pick' then raise exception 'Game Pick is not enabled for this league.'; end if;
 if p_game_number<1 or p_game_number>10 then raise exception 'Invalid game number.'; end if;

 select status into v_sim_status from public.week_simulations
 where league_id=p_league_id and season=v_season and week=v_week
  and status<>'cancelled' limit 1;
 if v_sim_status='finalized' then raise exception 'This week has already been finalized.'; end if;

 if exists(
  select 1 from public.roster_entries
  where league_id=p_league_id and user_id=auth.uid()
   and player_id=p_player_id and slot not in ('BN','IR')
 ) then
  if v_sim_status is not null and not exists(
   select 1 from public.player_game_stats
   where league_id=p_league_id and season=v_season and week=v_week
    and user_id=auth.uid() and player_id=p_player_id
    and game_number=p_game_number and played
  ) then raise exception 'That simulated player game is unavailable.'; end if;
  insert into public.game_picks(league_id,season,week,user_id,player_id,game_number)
  values(p_league_id,v_season,v_week,auth.uid(),p_player_id,p_game_number)
  on conflict(league_id,season,week,player_id) where player_id is not null
  do update set game_number=excluded.game_number
  returning id into v_pick;
 else
  select custom_player_id into v_custom
  from public.roster_entries
  where league_id=p_league_id and user_id=auth.uid()
   and custom_player_id::text=p_player_id and slot not in ('BN','IR');
  if v_custom is null then raise exception 'Player is not in your active lineup.'; end if;
  if v_sim_status is not null and not exists(
   select 1 from public.player_game_stats
   where league_id=p_league_id and season=v_season and week=v_week
    and user_id=auth.uid() and custom_player_id=v_custom
    and game_number=p_game_number and played
  ) then raise exception 'That simulated player game is unavailable.'; end if;
  insert into public.game_picks(league_id,season,week,user_id,custom_player_id,game_number)
  values(p_league_id,v_season,v_week,auth.uid(),v_custom,p_game_number)
  on conflict(league_id,season,week,custom_player_id) where custom_player_id is not null
  do update set game_number=excluded.game_number
  returning id into v_pick;
 end if;
 return v_pick;
end;
$$;
grant execute on function public.set_game_pick(uuid,text,integer) to authenticated;
