-- A DNP player has no performance to lock or pick. Require choices only
-- for active players who actually received at least one played simulated game.
-- Also generate a round-robin matchup for odd-sized leagues (one bye each week).

create or replace function public.finalize_week(p_league_id uuid)
returns uuid
language plpgsql security definer set search_path=public
as $$
declare
 v_league public.leagues%rowtype;
 v_sim public.week_simulations%rowtype;
 v_member record;
 v_score numeric;
 v_scores jsonb:='{}'::jsonb;
 v_members uuid[];
 v_rotation uuid[];
 v_n integer;
 v_total integer;
 v_round integer;
 v_i integer;
 v_idx integer;
 v_home uuid;
 v_away uuid;
 v_home_score numeric;
 v_away_score numeric;
begin
 if not public.is_league_commissioner(p_league_id) then
  raise exception 'Commissioner access required to finalize a week.';
 end if;
 select * into v_league from public.leagues where id=p_league_id for update;
 if not found then raise exception 'League not found.'; end if;
 select * into v_sim from public.week_simulations
  where league_id=p_league_id and season=v_league.season and week=v_league.week for update;
 if not found then raise exception 'No simulation exists for this week.'; end if;
 if v_sim.status='finalized' then raise exception 'Week is already finalized.'; end if;

 if v_sim.scoring_mode='lock_in' and exists(
  select 1 from public.roster_entries r
  where r.league_id=p_league_id and r.slot not in ('BN','IR')
   and exists(
    select 1 from public.player_game_stats g
    where g.simulation_id=v_sim.id and g.user_id=r.user_id and g.played
     and ((r.player_id is not null and g.player_id=r.player_id)
       or (r.custom_player_id is not null and g.custom_player_id=r.custom_player_id))
   )
   and not exists(
    select 1 from public.lock_ins l
    where l.league_id=p_league_id and l.season=v_league.season and l.week=v_league.week
      and l.user_id=r.user_id
      and ((r.player_id is not null and l.player_id=r.player_id)
        or (r.custom_player_id is not null and l.custom_player_id=r.custom_player_id))
   )
 ) then raise exception 'Every active player with a played game needs a locked score.'; end if;

 if v_sim.scoring_mode='game_pick' and exists(
  select 1 from public.roster_entries r
  where r.league_id=p_league_id and r.slot not in ('BN','IR')
   and exists(
    select 1 from public.player_game_stats g
    where g.simulation_id=v_sim.id and g.user_id=r.user_id and g.played
     and ((r.player_id is not null and g.player_id=r.player_id)
       or (r.custom_player_id is not null and g.custom_player_id=r.custom_player_id))
   )
   and not exists(
    select 1 from public.game_picks p
    where p.league_id=p_league_id and p.season=v_league.season and p.week=v_league.week
      and p.user_id=r.user_id
      and ((r.player_id is not null and p.player_id=r.player_id)
        or (r.custom_player_id is not null and p.custom_player_id=r.custom_player_id))
   )
 ) then raise exception 'Every active player with a played game needs a Game Pick.'; end if;

 for v_member in select user_id from public.league_members where league_id=p_league_id loop
  if v_sim.scoring_mode='lock_in' then
   select coalesce(sum(g.fantasy_points),0) into v_score
   from public.lock_ins l join public.player_game_stats g on g.id=l.game_stat_id
   where l.league_id=p_league_id and l.season=v_league.season and l.week=v_league.week
     and l.user_id=v_member.user_id;
  elsif v_sim.scoring_mode='game_pick' then
   select coalesce(sum(g.fantasy_points),0) into v_score
   from public.game_picks p
   join public.player_game_stats g
    on g.league_id=p.league_id and g.season=p.season and g.week=p.week
     and g.user_id=p.user_id and g.game_number=p.game_number
     and ((p.player_id is not null and g.player_id=p.player_id)
       or (p.custom_player_id is not null and g.custom_player_id=p.custom_player_id))
   where p.league_id=p_league_id and p.season=v_league.season and p.week=v_league.week
     and p.user_id=v_member.user_id and g.played;
  else
   select coalesce(sum(fantasy_points),0) into v_score
   from public.player_game_stats
   where simulation_id=v_sim.id and user_id=v_member.user_id and played;
  end if;
  v_scores:=v_scores||jsonb_build_object(v_member.user_id::text,coalesce(v_score,0));
  update public.league_members set points_for=points_for+coalesce(v_score,0)
   where league_id=p_league_id and user_id=v_member.user_id;
 end loop;

 select array_agg(user_id order by created_at,user_id) into v_members
 from public.league_members where league_id=p_league_id;
 v_n:=coalesce(array_length(v_members,1),0);
 if v_n>=2 then
  v_total:=case when mod(v_n,2)=0 then v_n else v_n+1 end;
  v_round:=(v_league.week-1)%(v_total-1);
  v_rotation:=array_fill(null::uuid,array[v_total]);
  v_rotation[1]:=v_members[1];
  for v_i in 2..v_total loop
   v_idx:=2+((v_i-2+v_round)%(v_total-1));
   if v_idx<=v_n then v_rotation[v_i]:=v_members[v_idx]; else v_rotation[v_i]:=null; end if;
  end loop;
  for v_i in 1..(v_total/2) loop
   v_home:=v_rotation[v_i];
   v_away:=v_rotation[v_total-v_i+1];
   if mod(v_league.week,2)=0 then
    v_home:=v_rotation[v_total-v_i+1];
    v_away:=v_rotation[v_i];
   end if;
   if v_home is not null and v_away is not null then
    v_home_score:=coalesce((v_scores->>v_home::text)::numeric,0);
    v_away_score:=coalesce((v_scores->>v_away::text)::numeric,0);
    insert into public.matchups(league_id,season,week,home_user_id,away_user_id,home_score,away_score,status)
    values(p_league_id,v_league.season,v_league.week,v_home,v_away,v_home_score,v_away_score,'final')
    on conflict(league_id,season,week,home_user_id) do nothing;
    update public.league_members
     set points_against=points_against+v_away_score,
         wins=wins+case when v_home_score>v_away_score then 1 else 0 end,
         losses=losses+case when v_home_score<v_away_score then 1 else 0 end
     where league_id=p_league_id and user_id=v_home;
    update public.league_members
     set points_against=points_against+v_home_score,
         wins=wins+case when v_away_score>v_home_score then 1 else 0 end,
         losses=losses+case when v_away_score<v_home_score then 1 else 0 end
     where league_id=p_league_id and user_id=v_away;
   end if;
  end loop;
 end if;

 update public.week_simulations set status='finalized',finalized_at=now() where id=v_sim.id;
 update public.leagues set week=week+1,status='in_season' where id=p_league_id;
 insert into public.league_activity(league_id,actor_id,event_type,payload)
 values(p_league_id,auth.uid(),'week_finalized',jsonb_build_object('week',v_league.week,'weekly_scores',v_scores));
 return v_sim.id;
end;
$$;
grant execute on function public.finalize_week(uuid) to authenticated;
