import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { simulateWeek } from '../_shared/simulation.ts';

const cors={ 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS' };
Deno.serve(async (req)=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 try{
  const url=Deno.env.get('SUPABASE_URL');
  const anon=Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRole=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if(!url||!anon||!serviceRole)throw new Error('Supabase server environment is not configured.');
  const auth=req.headers.get('Authorization');
  if(!auth)throw new Error('Authorization is required.');
  const client=createClient(url,anon,{global:{headers:{Authorization:auth}}});
  const {data:{user},error:authError}=await client.auth.getUser();
  if(authError||!user)throw new Error('Invalid session.');
  const {league_id}=await req.json();
  if(!league_id)throw new Error('league_id is required.');
  const {data:league,error:leagueError}=await client.from('leagues').select('*').eq('id',league_id).single();
  if(leagueError)throw leagueError;
  const {data:member,error:memberError}=await client.from('league_members').select('user_id').eq('league_id',league_id).eq('user_id',user.id).single();
  if(memberError||!member)throw new Error('You are not a member of this league.');
  const {data:roster,error:rosterError}=await client.from('roster_entries').select('user_id,player_id,custom_player_id,slot,players(id,full_name,position,nba_team,stats,injury_profile,injury_status),myplayers(id,name,position,stat_profile,ratings)').eq('league_id',league_id);
  if(rosterError)throw rosterError;
  const rosterRows=(roster||[]) as any[];
  const {data:members,error:membersError}=await client.from('league_members').select('user_id,is_bot').eq('league_id',league_id);
  if(membersError)throw membersError;
  const botUserIds=(members||[]).filter((member:any)=>member.is_bot).map((member:any)=>member.user_id);
  const botUserSet=new Set(botUserIds);
  const scoring=league.settings?.scoring||{pts:1,reb:1.2,ast:1.5,stl:3,blk:3,tov:-1,three:0};
  const entries=rosterRows.filter(r=>!['BN','IR'].includes(r.slot)).map(r=>{
    const p=r.players?{id:r.player_id,name:r.players.full_name,position:r.players.position,team:r.players.nba_team,stats:r.players.stats||{},injuryProfile:r.players.injury_profile||{},injuryStatus:r.players.injury_status||'Healthy',isMyPlayer:false}:
      {id:r.custom_player_id,name:r.myplayers?.name||'MyPlayer',position:r.myplayers?.position||'SG',team:'MY',stats:r.myplayers?.stat_profile||{},ratings:r.myplayers?.ratings||{},isMyPlayer:true};
    return {ownerId:r.user_id,slot:r.slot,playerId:r.player_id,customPlayerId:r.custom_player_id,player:p};
  });
  const {data:dbGamePicks,error:picksError}=await client.from('game_picks').select('id,player_id,custom_player_id,game_number').eq('league_id',league_id).eq('season',league.season).eq('week',league.week);
  if(picksError)throw picksError;
  const gamePickMap:Record<string,number>={};
  const gamePickRows=new Map<string,any>();
  (dbGamePicks||[]).forEach(p=>{const id=p.player_id||p.custom_player_id;if(id){gamePickMap[id]=p.game_number;gamePickRows.set(id,p);}});
  const picksToUpdate:any[]=[];
  const picksToInsert:any[]=[];
  const sim=simulateWeek(entries,scoring,league.scoring_mode,gamePickMap);
  if(league.scoring_mode==='game_pick'){
    for(const row of rosterRows){
      if(['BN','IR'].includes(row.slot))continue;
      const id=row.player_id||row.custom_player_id;
      if(!id)continue;
      const candidates=(sim.logs||[]).filter((log:any)=>log.ownerId===row.user_id&&(log.playerId||log.customPlayerId)===id&&log.played);
      if(!candidates.length)continue;
      const current=gamePickMap[id];
      if(current&&candidates.some((log:any)=>Number(log.gameNumber)===Number(current)))continue;
      const best=botUserSet.has(row.user_id)
        ?candidates.slice().sort((a:any,b:any)=>Number(b.fantasyPoints)-Number(a.fantasyPoints))[0]
        :candidates.slice().sort((a:any,b:any)=>Number(a.gameNumber)-Number(b.gameNumber))[0];
      gamePickMap[id]=best.gameNumber;
      const replacement={game_number:best.gameNumber};
      const existing=gamePickRows.get(id);
      if(existing?.id)picksToUpdate.push({id:existing.id,...replacement});
      else picksToInsert.push({league_id,season:league.season,week:league.week,user_id:row.user_id,player_id:row.player_id||null,custom_player_id:row.custom_player_id||null,...replacement});
    }
    sim.gamePicks={...gamePickMap};
  }
  const customIds=new Set(entries.filter(e=>e.player.isMyPlayer).map(e=>e.player.id));
  const payload={logs:sim.logs.map((g:any)=>{const id=g.playerId||g.customPlayerId||null;const isCustom=customIds.has(id)||Boolean(g.customPlayerId);return {ownerId:g.ownerId,playerId:isCustom?null:id,customPlayerId:isCustom?(g.customPlayerId||id):null,gameNumber:g.gameNumber,played:g.played,minutes:g.minutes,stats:{pts:g.pts,reb:g.reb,oreb:g.oreb,dreb:g.dreb,ast:g.ast,stl:g.stl,blk:g.blk,tov:g.tov,threes:g.threes,threeAtt:g.threeAtt,threeMiss:g.threeMiss,fgm:g.fgm,fga:g.fga,fgmiss:g.fgmiss,ftm:g.ftm,fta:g.fta,ftmiss:g.ftmiss,pf:g.pf,tech:g.tech,flagrant:g.flagrant},fantasyPoints:g.fantasyPoints,injury:g.injury||null};}),injuries:sim.injuries.map((i:any)=>{const id=i.playerId||i.customPlayerId||null;const isCustom=customIds.has(id)||Boolean(i.customPlayerId);return {ownerId:i.ownerId,playerId:isCustom?null:id,customPlayerId:isCustom?(i.customPlayerId||id):null,status:i.status,estimatedGames:i.estimatedGames,probability:i.probability};})};
  const admin=createClient(url,serviceRole,{auth:{autoRefreshToken:false,persistSession:false}});
  const {data:simulationId,error:saveError}=await admin.rpc('save_week_simulation',{p_league_id:league_id,p_week:league.week,p_season:league.season,p_results:payload,p_actor:user.id});
  if(saveError)throw saveError;
  let autoLocked=0,autoPicked=0;
  if(league.scoring_mode==='lock_in'&&botUserIds.length){
    const {data:botStats,error:botStatsError}=await admin.from('player_game_stats')
      .select('id,user_id,player_id,custom_player_id,game_number,played,fantasy_points')
      .eq('simulation_id',simulationId).in('user_id',botUserIds).eq('played',true);
    if(botStatsError)throw botStatsError;
    const bestByPlayer=new Map<string,any>();
    for(const stat of botStats||[]){
      const key=stat.user_id+':'+(stat.player_id||stat.custom_player_id);
      const prior=bestByPlayer.get(key);
      if(!prior||Number(stat.fantasy_points)>Number(prior.fantasy_points))bestByPlayer.set(key,stat);
    }
    const lockRows=Array.from(bestByPlayer.values()).map((stat:any)=>({
      league_id,season:league.season,week:league.week,user_id:stat.user_id,
      player_id:stat.player_id||null,custom_player_id:stat.custom_player_id||null,game_stat_id:stat.id
    }));
    if(lockRows.length){
      const {error:lockError}=await admin.from('lock_ins').insert(lockRows);
      if(lockError)throw lockError;
      autoLocked=lockRows.length;
    }
  }
  if(league.scoring_mode==='game_pick'){
    for(const row of picksToUpdate){
      const {id,...values}=row;
      const {error:pickUpdateError}=await admin.from('game_picks').update(values).eq('id',id);
      if(pickUpdateError)throw pickUpdateError;
      autoPicked++;
    }
    if(picksToInsert.length){
      const {error:pickInsertError}=await admin.from('game_picks').insert(picksToInsert);
      if(pickInsertError)throw pickInsertError;
      autoPicked+=picksToInsert.length;
    }
  }
  return new Response(JSON.stringify({simulation_id:simulationId,week:league.week,status:league.scoring_mode==='lock_in'?'awaiting_locks':'ready',logs:payload.logs.length,injuries:payload.injuries.length,botLocks:autoLocked,botGamePicks:autoPicked}),{headers:{...cors,'Content-Type':'application/json'}});
 }catch(error){
  const message=error instanceof Error?error.message:'Simulation failed';
  return new Response(JSON.stringify({error:message}),{status:400,headers:{...cors,'Content-Type':'application/json'}});
 }
});
