import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS'};
const num=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;
const perGame=(v,g)=>num(v,0)/Math.max(1,num(g,1));
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 try{
  const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const key=Deno.env.get('SPORTSDATAIO_NBA_KEY'),season=Deno.env.get('SPORTSDATAIO_NBA_SEASON')||'2027REG';
  if(!url||!anon||!service)throw new Error('Supabase server environment is incomplete.');
  if(!key)throw new Error('SPORTSDATAIO_NBA_KEY is not configured. Seed player profiles remain available without it.');
  const auth=req.headers.get('Authorization');if(!auth)throw new Error('Authorization is required.');
  const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}}});
  const {data:{user},error:userError}=await userClient.auth.getUser();if(userError||!user)throw new Error('Invalid user session.');
  const {league_id}=await req.json();if(!league_id)throw new Error('league_id is required.');
  const {data:league,error:leagueError}=await userClient.from('leagues').select('id,commissioner_id').eq('id',league_id).single();if(leagueError)throw leagueError;
  if(league.commissioner_id!==user.id)throw new Error('Only the commissioner may refresh this league player feed.');
  const base='https://api.sportsdata.io/v3/nba/scores/json/';
  const headers={'Ocp-Apim-Subscription-Key':key};
  const [playersRes,statsRes,injuryRes]=await Promise.all([
   fetch(base+'Players',{headers}),
   fetch(base+'PlayerSeasonStats/'+encodeURIComponent(season),{headers}),
   fetch(base+'Injuries',{headers})
  ]);
  for(const [name,res] of [['Players',playersRes],['PlayerSeasonStats',statsRes],['Injuries',injuryRes]])if(!res.ok&&name!=='Injuries')throw new Error(name+' feed returned HTTP '+res.status);
  const players=await playersRes.json(),seasonStats=await statsRes.json(),injuries=injuryRes.ok?await injuryRes.json():[];
  const statsById=new Map((Array.isArray(seasonStats)?seasonStats:[]).map(s=>[String(s.PlayerID),s]));
  const injuryById=new Map((Array.isArray(injuries)?injuries:[]).map(i=>[String(i.PlayerID),i]));
  const rows=(Array.isArray(players)?players:[]).filter(p=>p.PlayerID!=null&&p.FirstName&&p.LastName).map(p=>{
   const id=String(p.PlayerID),raw=statsById.get(id)||{},injury=injuryById.get(id)||null;
   const games=num(raw.Games,0),points=perGame(raw.Points,games),rebounds=perGame(raw.Rebounds,games),assists=perGame(raw.Assists,games);
   const steals=perGame(raw.Steals,games),blocks=perGame(raw.BlockedShots,games),turnovers=perGame(raw.Turnovers,games);
   const minutes=perGame(raw.Minutes,games),threes=perGame(raw.ThreePointersMade,games);
   const attempts=num(raw.FieldGoalsAttempted,0)+.44*num(raw.FreeThrowsAttempted,0);
   const trueShooting=attempts>0?num(raw.Points,0)/(2*attempts):.55;
   const usage=num(raw.UsageRate,.21);
   const baseInjuryRisk=injury?.Status&&String(injury.Status).toLowerCase()!=='healthy'?.04:.022;
   const overall=Math.max(45,Math.min(99,Math.round(54+points*.55+rebounds*.65+assists*.55+steals*.7+blocks*.7-thereabouts(turnovers))));
   return {
    id:'sportsdataio:'+id,provider:'sportsdataio',provider_id:id,
    full_name:(p.FirstName+' '+p.LastName).trim(),position:p.Position||'UTIL',nba_team:p.Team||null,
    stats:{ppg:Number(points.toFixed(2)),rpg:Number(rebounds.toFixed(2)),apg:Number(assists.toFixed(2)),spg:Number(steals.toFixed(2)),bpg:Number(blocks.toFixed(2)),topg:Number(turnovers.toFixed(2)),threes:Number(threes.toFixed(2)),minutes:Number(minutes.toFixed(2)),usage,trueShooting:Number(Math.min(.8,Math.max(.3,trueShooting)).toFixed(4)),baseInjuryRisk},
    overall,injury_status:injury?.Status||p.Status||'Healthy',
    injury_profile:{status:injury?.Status||null,body_part:injury?.BodyPart||null,description:injury?.Description||null,updated:injury?.Updated||null,baseInjuryRisk},
    source:'SportsDataIO '+season,source_updated_at:new Date().toISOString()
   };
  }).filter(p=>p.nba_team);
  if(!rows.length)throw new Error('The provider returned no usable NBA player rows.');
  const admin=createClient(url,service);
  for(let i=0;i<rows.length;i+=400){const {error}=await admin.from('players').upsert(rows.slice(i,i+400),{onConflict:'id'});if(error)throw error;}
  // Keep seed records for existing rosters and historical box scores. The
  // online client filters stale seed rows when a live provider feed is present.
  return new Response(JSON.stringify({provider:'SportsDataIO',season,players_upserted:rows.length,injury_reports:injuries.length||0,updated_at:new Date().toISOString()}),{headers:{...cors,'Content-Type':'application/json'}});
 }catch(error){return new Response(JSON.stringify({error:error.message||'Provider sync failed'}),{status:400,headers:{...cors,'Content-Type':'application/json'}});}
});
function thereabouts(turnovers){return num(turnovers,0)*.7;}
