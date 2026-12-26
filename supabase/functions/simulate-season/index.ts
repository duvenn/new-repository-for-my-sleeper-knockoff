import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { simulateWeek } from '../_shared/simulation.ts';

const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 try{
  const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY');
  if(!url||!anon)throw new Error('Supabase environment is not configured.');
  const auth=req.headers.get('Authorization');if(!auth)throw new Error('Authorization is required.');
  const db=createClient(url,anon,{global:{headers:{Authorization:auth}}});
  const {data:{user},error:authErr}=await db.auth.getUser();if(authErr||!user)throw new Error('Invalid session.');
  const {league_id}=await req.json();if(!league_id)throw new Error('league_id is required.');
  const {data:initial,error:initialErr}=await db.from('leagues').select('*').eq('id',league_id).single();if(initialErr)throw initialErr;
  if(initial.commissioner_id!==user.id)throw new Error('Only the commissioner can simulate the entire season.');
  if(initial.scoring_mode!=='points')throw new Error('Full-season simulation is available in Points mode. Lock-In and Game Pick require weekly manager decisions.');
  const total=Math.max(1,Math.min(28,Number(initial.settings?.regularSeasonWeeks||14)));
  const finish=total-initial.week+1;if(finish<=0)throw new Error('Regular season is already complete.');
  let completed=0,totalInjuries=0;
  while(completed<finish){
   const {data:league,error:leagueErr}=await db.from('leagues').select('*').eq('id',league_id).single();if(leagueErr)throw leagueErr;
   const {data:roster,error:rosterErr}=await db.from('roster_entries').select('user_id,player_id,custom_player_id,slot,players(id,full_name,position,nba_team,stats,injury_profile,injury_status),myplayers(id,name,position,stat_profile,ratings)').eq('league_id',league_id).not('slot','in','("BN","IR")');
   if(rosterErr)throw rosterErr;
   const rosterRows=(roster||[]) as any[];
   const entries=rosterRows.map(r=>{
    const custom=Boolean(r.custom_player_id);
    const p=r.players?{id:r.player_id,name:r.players.full_name,position:r.players.position,team:r.players.nba_team,stats:r.players.stats||{},injuryProfile:r.players.injury_profile||{},injuryStatus:r.players.injury_status||'Healthy',isMyPlayer:false}:{id:r.custom_player_id,name:r.myplayers?.name||'MyPlayer',position:r.myplayers?.position||'SG',team:'MY',stats:r.myplayers?.stat_profile||{},ratings:r.myplayers?.ratings||{},isMyPlayer:true};
    return {ownerId:r.user_id,slot:r.slot,playerId:r.player_id,customPlayerId:r.custom_player_id,player:p};
   });
   const result=simulateWeek(entries,league.settings?.scoring||{pts:1,reb:1.2,ast:1.5,stl:3,blk:3,tov:-1},'points',{});
   const customIds=new Set(entries.filter(e=>e.player.isMyPlayer).map(e=>e.player.id));
   const payload={
    logs:result.logs.map((g:any)=>{const id=g.playerId||g.customPlayerId||null;const custom=customIds.has(id)||Boolean(g.customPlayerId);return {ownerId:g.ownerId,playerId:custom?null:id,customPlayerId:custom?(g.customPlayerId||id):null,gameNumber:g.gameNumber,played:g.played,minutes:g.minutes,stats:{pts:g.pts,reb:g.reb,oreb:g.oreb,dreb:g.dreb,ast:g.ast,stl:g.stl,blk:g.blk,tov:g.tov,threes:g.threes,threeAtt:g.threeAtt,threeMiss:g.threeMiss,fgm:g.fgm,fga:g.fga,fgmiss:g.fgmiss,ftm:g.ftm,fta:g.fta,ftmiss:g.ftmiss,pf:g.pf,tech:g.tech,flagrant:g.flagrant},fantasyPoints:g.fantasyPoints,injury:g.injury||null};}),
    injuries:result.injuries.map((i:any)=>{const id=i.playerId||i.customPlayerId||null;const custom=customIds.has(id)||Boolean(i.customPlayerId);return {ownerId:i.ownerId,playerId:custom?null:id,customPlayerId:custom?(i.customPlayerId||id):null,status:i.status,estimatedGames:i.estimatedGames,probability:i.probability};})
   };
   const serviceRole=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');if(!serviceRole)throw new Error('SUPABASE_SERVICE_ROLE_KEY is not configured.');const admin=createClient(url,serviceRole,{auth:{autoRefreshToken:false,persistSession:false}});const {error:saveErr}=await admin.rpc('save_week_simulation',{p_league_id:league_id,p_week:league.week,p_season:league.season,p_results:payload,p_actor:user.id});if(saveErr)throw saveErr;
   const {error:finalErr}=await db.rpc('finalize_week',{p_league_id:league_id});if(finalErr)throw finalErr;
   completed++;totalInjuries+=payload.injuries.length;
  }
  const {data:updated,error:updateErr}=await db.from('leagues').select('week,season,status').eq('id',league_id).single();if(updateErr)throw updateErr;
  return new Response(JSON.stringify({weeks_simulated:completed,injury_events:totalInjuries,season:updated.season,next_week:updated.week,status:updated.status}),{headers:{...cors,'Content-Type':'application/json'}});
 }catch(error){const message=error instanceof Error?error.message:'Season simulation failed';return new Response(JSON.stringify({error:message}),{status:400,headers:{...cors,'Content-Type':'application/json'}});}
});
