import {createClient} from '@supabase/supabase-js';
import {seedPlayers} from '../src/data/players.js';

const url=process.env.SUPABASE_URL;
const key=process.env.SUPABASE_SERVICE_ROLE_KEY;
if(!url||!key){console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in the shell environment.');process.exit(1);}
const db=createClient(url,key,{auth:{persistSession:false}});
const rows=seedPlayers.map(p=>({
 id:String(p.id),provider:'seed',provider_id:String(p.providerId||p.id),
 full_name:p.name,position:p.position||p.pos||'UTIL',nba_team:p.team||null,
 stats:p.stats||{ppg:p.ppg||10,rpg:p.rpg||4,apg:p.apg||2,fppg:p.fppg||25,overall:p.overall||70},
 overall:Number(p.stats?.overall||p.overall||70),injury_status:p.injuryStatus||'Healthy',
 injury_profile:p.injuryProfile||{baseInjuryRisk:p.stats?.baseInjuryRisk||.025},
 source:'illustrative-seed',source_updated_at:new Date().toISOString()
}));
for(let i=0;i<rows.length;i+=250){
 const {error}=await db.from('players').upsert(rows.slice(i,i+250),{onConflict:'id'});
 if(error)throw error;
}
console.log('Seeded '+rows.length+' illustrative player profiles.');
