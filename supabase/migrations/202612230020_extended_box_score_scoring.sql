-- Persist the expanded NBA box score needed for Sleeper-style 22-category fantasy scoring.
alter table public.player_game_stats
 add column if not exists oreb integer not null default 0,
 add column if not exists dreb integer not null default 0,
 add column if not exists fgm integer not null default 0,
 add column if not exists fga integer not null default 0,
 add column if not exists fgmiss integer not null default 0,
 add column if not exists ftm integer not null default 0,
 add column if not exists fta integer not null default 0,
 add column if not exists ftmiss integer not null default 0,
 add column if not exists three_att integer not null default 0,
 add column if not exists three_missed integer not null default 0,
 add column if not exists personal_fouls integer not null default 0,
 add column if not exists technical_fouls integer not null default 0,
 add column if not exists flagrant_fouls integer not null default 0;

-- Secure simulation persistence: only the trusted Edge Functions may write
-- generated box scores. A signed-in user cannot call this RPC with fabricated JSON.
drop function if exists public.save_week_simulation(uuid,integer,integer,jsonb);

create or replace function public.save_week_simulation(
 p_league_id uuid,
 p_week integer,
 p_season integer,
 p_results jsonb,
 p_actor uuid
) returns uuid language plpgsql security definer set search_path=public
as $$
declare
 v_mode text;
 v_status text;
 v_id uuid;
 v_log jsonb;
 v_injury jsonb;
 v_stats jsonb;
 v_owner uuid;
 v_player text;
 v_custom uuid;
 v_game integer;
 v_rows integer;
begin
 if p_actor is null or not exists(
  select 1 from public.league_members where league_id=p_league_id and user_id=p_actor
 ) then
  raise exception 'Simulation actor must belong to this league.';
 end if;
 if jsonb_typeof(p_results)<>'object'
   or jsonb_typeof(coalesce(p_results->'logs','[]'::jsonb))<>'array'
   or jsonb_typeof(coalesce(p_results->'injuries','[]'::jsonb))<>'array' then
  raise exception 'Simulation results must contain log and injury arrays.';
 end if;
 select scoring_mode into v_mode from public.leagues where id=p_league_id for update;
 if not found then raise exception 'League not found.'; end if;
 if not exists(
  select 1 from public.leagues where id=p_league_id and week=p_week and season=p_season
 ) then
  raise exception 'Week or season has changed.';
 end if;
 if exists(
  select 1 from public.week_simulations
  where league_id=p_league_id and week=p_week and season=p_season and status<>'cancelled'
 ) then
  raise exception 'This week has already been simulated.';
 end if;
 select count(*) into v_rows from jsonb_array_elements(coalesce(p_results->'logs','[]'::jsonb));
 if v_rows=0 or v_rows>1000 then raise exception 'Simulation log count is invalid.'; end if;

 for v_log in select * from jsonb_array_elements(coalesce(p_results->'logs','[]'::jsonb)) loop
  v_owner:=nullif(v_log->>'ownerId','')::uuid;
  v_player:=nullif(v_log->>'playerId','');
  v_custom:=nullif(v_log->>'customPlayerId','')::uuid;
  v_game:=coalesce((v_log->>'gameNumber')::integer,0);
  if num_nonnulls(v_player,v_custom)<>1 then raise exception 'Each game log must identify exactly one player.'; end if;
  if v_game<1 or v_game>10 then raise exception 'Invalid player game number.'; end if;
  if v_player is not null and not exists(
   select 1 from public.roster_entries r
   where r.league_id=p_league_id and r.user_id=v_owner and r.player_id=v_player and r.slot not in ('BN','IR')
  ) then raise exception 'A game log references a player outside the active roster.';
  end if;
  if v_custom is not null and not exists(
   select 1 from public.roster_entries r
   where r.league_id=p_league_id and r.user_id=v_owner and r.custom_player_id=v_custom and r.slot not in ('BN','IR')
  ) then raise exception 'A game log references a MyPlayer outside the active roster.';
  end if;
 end loop;

 v_status:=case when v_mode='lock_in' then 'awaiting_locks' else 'ready' end;
 insert into public.week_simulations(league_id,week,season,status,scoring_mode,results,created_by)
 values(p_league_id,p_week,p_season,v_status,v_mode,p_results,p_actor)
 returning id into v_id;

 for v_log in select * from jsonb_array_elements(coalesce(p_results->'logs','[]'::jsonb)) loop
  v_stats:=coalesce(v_log->'stats','{}'::jsonb);
  insert into public.player_game_stats(
   simulation_id,league_id,season,week,user_id,player_id,custom_player_id,
   game_number,played,minutes,pts,reb,ast,stl,blk,tov,threes,
   oreb,dreb,fgm,fga,fgmiss,ftm,fta,ftmiss,three_att,three_missed,
   personal_fouls,technical_fouls,flagrant_fouls,
   fantasy_points,injury_status,injury_games
  ) values(
   v_id,p_league_id,p_season,p_week,(v_log->>'ownerId')::uuid,
   nullif(v_log->>'playerId',''),nullif(v_log->>'customPlayerId','')::uuid,
   coalesce((v_log->>'gameNumber')::integer,1),
   coalesce((v_log->>'played')::boolean,true),
   coalesce((v_log->>'minutes')::numeric,0),
   coalesce((v_stats->>'pts')::integer,0),
   coalesce((v_stats->>'reb')::integer,0),
   coalesce((v_stats->>'ast')::integer,0),
   coalesce((v_stats->>'stl')::integer,0),
   coalesce((v_stats->>'blk')::integer,0),
   coalesce((v_stats->>'tov')::integer,0),
   coalesce((v_stats->>'threes')::integer,0),
   coalesce((v_stats->>'oreb')::integer,0),
   coalesce((v_stats->>'dreb')::integer,0),
   coalesce((v_stats->>'fgm')::integer,0),
   coalesce((v_stats->>'fga')::integer,0),
   coalesce((v_stats->>'fgmiss')::integer,0),
   coalesce((v_stats->>'ftm')::integer,0),
   coalesce((v_stats->>'fta')::integer,0),
   coalesce((v_stats->>'ftmiss')::integer,0),
   coalesce((v_stats->>'threeAtt')::integer,0),
   coalesce((v_stats->>'threeMiss')::integer,0),
   coalesce((v_stats->>'pf')::integer,0),
   coalesce((v_stats->>'tech')::integer,0),
   coalesce((v_stats->>'flagrant')::integer,0),
   coalesce((v_log->>'fantasyPoints')::numeric,0),
   v_log#>>'{injury,status}',
   nullif(v_log#>>'{injury,estimatedGames}','')::integer
  );
 end loop;

 for v_injury in select * from jsonb_array_elements(coalesce(p_results->'injuries','[]'::jsonb)) loop
  v_owner:=nullif(v_injury->>'ownerId','')::uuid;
  v_player:=nullif(v_injury->>'playerId','');
  v_custom:=nullif(v_injury->>'customPlayerId','')::uuid;
  if num_nonnulls(v_player,v_custom)<>1 then raise exception 'Each injury event must identify exactly one player.'; end if;
  if v_player is not null and not exists(
   select 1 from public.roster_entries r
   where r.league_id=p_league_id and r.user_id=v_owner and r.player_id=v_player and r.slot not in ('BN','IR')
  ) then raise exception 'Injury event references a player outside the active roster.';
  end if;
  if v_custom is not null and not exists(
   select 1 from public.roster_entries r
   where r.league_id=p_league_id and r.user_id=v_owner and r.custom_player_id=v_custom and r.slot not in ('BN','IR')
  ) then raise exception 'Injury event references a MyPlayer outside the active roster.';
  end if;
  insert into public.injury_events(
   simulation_id,league_id,user_id,player_id,custom_player_id,status,estimated_games,probability
  ) values(
   v_id,p_league_id,v_owner,v_player,v_custom,v_injury->>'status',
   coalesce((v_injury->>'estimatedGames')::integer,1),
   nullif(v_injury->>'probability','')::numeric
  );
 end loop;
 return v_id;
end;
$$;

revoke all on function public.save_week_simulation(uuid,integer,integer,jsonb,uuid) from public,anon,authenticated;
grant execute on function public.save_week_simulation(uuid,integer,integer,jsonb,uuid) to service_role;

