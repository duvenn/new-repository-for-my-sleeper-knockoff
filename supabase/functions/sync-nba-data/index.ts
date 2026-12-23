import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors={ 'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'authorization, x-client-info, apikey, content-type','Access-Control-Allow-Methods':'POST, OPTIONS' };
Deno.serve(async req=>{
 if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
 try{
  const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY'),service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const key=Deno.env.get('SPORTSDATAIO_NBA_KEY');
  if(!url||!anon||!service)throw new Error('Supabase server environment is incomplete.');
  if(!key)throw new Error('SPORTSDATAIO_NBA_KEY is not configured. Seed data remains available without it.');
  const auth=req.headers.get('Authorization');if(!auth)throw new Error('Authorization is required.');
  const userClient=createClient(url,anon,{global:{headers:{Authorization:auth}}});
  const {data:{user},error:userError}=await userClient.auth.getUser();if(userError||!user)throw new Error('Invalid user session.');
  const body=await req.json(),leagueId=body.league_id;
  if(!leagueId)throw new Error('league_id is required.');
  const {data:league,error:leagueError}=await userClient.from('leagues').select('id,commissioner_id').eq('id',leagueId).single();
  if(leagueError)throw leagueError;
  if(league.commissioner_id!==user.id)throw new Error('Only the league commissioner may refresh the player data.');
  const base='https://api.sportsdata.io/v3/nba/scores/json/';
  const headers={'Ocp-Apim-Subscription-Key':key};
  const [playersResponse,injuriesResponse]=await Promise.all([
   fetch(base+'Players',{headers}),
   fetch(base+'Injuries',{headers}).catch(()=>null)
  ]);
  if(!playersResponse.ok)throw new Error('SportsDataIO player feed returned HTTP '+playersResponse.status);
  const raw=await playersResponse.json();
  const injuries=injuriesResponse?.ok?await injuriesResponse.json():[];
  const injuryById=new Map((Array.isArray(injuries)?injuries:[]).map(i=>[String(i.PlayerID),i]));
  const rows=(Array.isArray(raw)?raw:[]).filter(p=>p.PlayerID!=null&&p.FirstName&&p.LastName).map(p=>{
   const injury=injuryById.get(String(p.PlayerID));
   const stats=p.Stats||p.stats||{};
   const baseInjuryRisk=Number(p.BaseInjuryRisk??stats.BaseInjuryRisk??0.025);
   return {
    id:'sportsdataio:'+p.PlayerID,provider:'sportsdataio',provider_id:String(p.PlayerID),
    full_name:(p.FirstName+' '+p.LastName).trim(),position:p.Position||'UTIL',nba_team:p.Team||null,
    stats:{ppg:Number(stats.Points||stats.PPG||0),rpg:Number(stats.Rebounds||stats.RPG||0),apg:Number(stats.Assists||stats.APG||0),spg:Number(stats.Steals||stats.SPG||0),bpg:Number(stats.BlockedShots||stats.BPG||0),topg:Number(stats.Turnovers||stats.TOV||0),minutes:Number(stats.Minutes||stats.MPG||0),usage:Number(stats.UsageRate||0),trueShooting:Number(stats.TrueShootingPercentage||0),baseInjuryRisk},
    overall:Math.max(40,Math.min(99,Math.round(Number(p.OverallRating||p.FantasyPoints||70)))),
    injury_status:injury?.Status||'Healthy',
    injury_profile:{status:injury?.Status||'Healthy',body_part:injury?.BodyPart||null,description:injury?.Description||null,updated:injury?.Updated||null},
    source:'SportsDataIO',source_updated_at:new Date().toISOString()
   };
  });
  if(!rows.length)throw new Error('The provider returned no usable player records.');
  const admin=createClient(url,service);
  const batch=500;for(let i=0;i<rows.length;i+=batch){const {error}=await admin.from('players').upsert(rows.slice(i,i+batch),{onConflict:'id'});if(error)throw error;}
  return new Response(JSON.stringify({provider:'SportsDataIO',players_upserted:rows.length,injury_records:injuries.length||0,updated_at:new Date().toISOString()}),{headers:{...cors,'Content-Type':'application/json'}});
 }catch(error){return new Response(JSON.stringify({error:error.message||'Provider sync failed'}),{status:400,headers:{...cors,'Content-Type':'application/json'}});}
});
