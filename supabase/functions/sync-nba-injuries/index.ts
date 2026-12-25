import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
type Row = Record<string, any>;
const BBS_BASE = 'https://api.bigballsdata.com';
function clean(v:unknown):string{return String(v??'').trim();}
function normalizedName(v:unknown):string{
  return clean(v).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
}
function status(v:unknown):string{
  const s=clean(v).toLowerCase().replace(/[_\s]+/g,'-');
  if(s==='out'||s.includes('injured-reserve')||s==='ir')return 'OUT';
  if(s==='doubtful')return 'DOUBTFUL';
  if(s==='questionable'||s==='gtd')return 'QUESTIONABLE';
  if(s==='probable')return 'PROBABLE';
  if(s.includes('day-to-day'))return 'DAY-TO-DAY';
  if(s.includes('suspend'))return 'SUSPENDED';
  if(s==='active'||s==='available'||s==='healthy')return 'Healthy';
  return s? s.toUpperCase() : 'QUESTIONABLE';
}
async function bbsJson(path:string,key:string):Promise<Row>{
  const response=await fetch(BBS_BASE+path,{
    headers:{Authorization:'Bearer '+key,Accept:'application/json'},
    signal:AbortSignal.timeout(20000)
  });
  const payload=await response.json().catch(()=>({}));
  if(!response.ok){
    const message=payload?.error?.message||payload?.message||'Request rejected.';
    throw new Error('Big Balls injury API returned HTTP '+response.status+': '+message);
  }
  return payload as Row;
}
Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response('ok',{headers:cors});
  if(req.method!=='POST')return new Response(JSON.stringify({error:'Use POST.'}),{
    status:405,headers:{...cors,'Content-Type':'application/json'}
  });
  try{
    const url=Deno.env.get('SUPABASE_URL'),anon=Deno.env.get('SUPABASE_ANON_KEY');
    const service=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),apiKey=Deno.env.get('BBS_API_KEY');
    if(!url||!anon||!service)throw new Error('Supabase server environment is incomplete.');
    if(!apiKey)throw new Error('BBS_API_KEY is not configured in Supabase Edge Function secrets.');
    const authorization=req.headers.get('Authorization');
    if(!authorization)throw new Error('Authorization is required.');
    const userClient=createClient(url,anon,{global:{headers:{Authorization:authorization}}});
    const {data:{user},error:userError}=await userClient.auth.getUser();
    if(userError||!user)throw new Error('Invalid user session.');
    const admin=createClient(url,service,{auth:{autoRefreshToken:false,persistSession:false}});

    await bbsJson('/v1/user/me',apiKey);
    const payload=await bbsJson('/v1/injuries?sport=basketball',apiKey);
    const data=payload?.data;
    const injuries=Array.isArray(data?.injuries)?data.injuries:null;
    const meta=payload?.meta||{};
    if(data?.sport!=='basketball'||!injuries)throw new Error('Big Balls returned an unexpected injury snapshot. Existing statuses were preserved.');
    if(meta?.stale===true){
      return new Response(JSON.stringify({
        provider:'Big Balls Sports Data',stale:true,updated:0,listed_injuries:injuries.length,
        as_of:meta.as_of||null,as_of_oldest:meta.as_of_oldest||null,
        note:meta.message||'The injury snapshot is stale. Existing player statuses were preserved.'
      }),{headers:{...cors,'Content-Type':'application/json'}});
    }
    const {data:players,error:playersError}=await admin.from('players')
      .select('id,provider_id,full_name,nba_team')
      .eq('provider','bigballs');
    if(playersError)throw playersError;
    const rows=(players||[]) as Row[];
    if(!rows.length)throw new Error('The Big Balls player pool is empty. Sync NBA players before syncing injury statuses.');
    const byProviderId=new Map<string,Row>(),byNameTeam=new Map<string,Row>();
    for(const player of rows){
      if(player.provider_id)byProviderId.set(String(player.provider_id),player);
      const key=normalizedName(player.full_name)+':'+clean(player.nba_team).toUpperCase();
      if(key!==':')byNameTeam.set(key,player);
    }
    const latest=new Map<string,Row>();
    let unmatched=0;
    for(const injury of injuries){
      const bbsPlayer=injury?.player||{};
      const playerId=clean(bbsPlayer?.id);
      const playerName=clean(bbsPlayer?.name);
      const abbr=clean(bbsPlayer?.team?.abbreviation||injury?.team?.abbreviation).toUpperCase();
      const player=(playerId?byProviderId.get(playerId):null)
        ||byNameTeam.get(normalizedName(playerName)+':'+abbr)
        ||rows.find(row=>normalizedName(row.full_name)===normalizedName(playerName));
      if(!player){unmatched++;continue;}
      const previous=latest.get(player.id);
      const updatedAt=clean(injury?.updated_at);
      if(!previous||updatedAt>=clean(previous.updated_at))latest.set(player.id,{...injury,updated_at:updatedAt});
    }

    // Only a non-stale, correctly shaped league-wide snapshot is allowed to clear old statuses.
    const {error:resetError}=await admin.from('players').update({
      injury_status:'Healthy',
      injury_profile:{status:null,baseInjuryRisk:0.022,source:'Big Balls league-wide NBA injury feed',asOf:meta.as_of||null}
    }).eq('provider','bigballs');
    if(resetError)throw resetError;
    const updates=Array.from(latest.entries());
    const workers=Array.from({length:Math.min(8,updates.length)},async(_,workerIndex)=>{
      for(let i=workerIndex;i<updates.length;i+=8){
        const [playerId,injury]=updates[i];
        const injuryStatus=status(injury.status);
        const profile={
          status:injuryStatus,
          rawStatus:clean(injury.status)||'Unknown',
          reason:clean(injury.comment)||clean(injury.injury_type)||null,
          type:clean(injury.injury_type)||null,
          returnDate:clean(injury.return_date)||null,
          reportDate:clean(injury.updated_at)||null,
          source:'Big Balls league-wide NBA injury feed',
          asOf:meta.as_of||null,
          baseInjuryRisk:0.022
        };
        const {error}=await admin.from('players').update({
          injury_status:injuryStatus,injury_profile:profile
        }).eq('id',playerId);
        if(error)throw error;
      }
    });
    await Promise.all(workers);
    return new Response(JSON.stringify({
      provider:'Big Balls Sports Data NBA injury feed',
      stale:false,as_of:meta.as_of||null,as_of_oldest:meta.as_of_oldest||null,
      listed_injuries:injuries.length,player_statuses_updated:updates.length,
      unmatched_injuries:unmatched,players_in_pool:rows.length,
      note:'Only rows returned by the current injury snapshot are marked as injured.'
    }),{headers:{...cors,'Content-Type':'application/json'}});
  }catch(error){
    const message=error instanceof Error?error.message:'NBA injury sync failed.';
    console.error('[sync-nba-injuries]',message);
    return new Response(JSON.stringify({error:message}),{
      status:400,headers:{...cors,'Content-Type':'application/json'}
    });
  }
});
