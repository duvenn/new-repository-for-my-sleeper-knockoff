import { createUniverse } from './mynba.js';

const SAVE_KEY='courtside-mynba-v2';

const normalizeState=(saved)=>{
  const base=createUniverse();
  const source=saved&&typeof saved==='object'?saved:{};
  return {
    ...base,
    ...source,
    wins:source.wins&&typeof source.wins==='object'?source.wins:{},
    losses:source.losses&&typeof source.losses==='object'?source.losses:{},
    pointsFor:source.pointsFor&&typeof source.pointsFor==='object'?source.pointsFor:{},
    pointsAgainst:source.pointsAgainst&&typeof source.pointsAgainst==='object'?source.pointsAgainst:{},
    games:Array.isArray(source.games)?source.games:[],
    seasonHistory:Array.isArray(source.seasonHistory)?source.seasonHistory:[],
    playerSeasonStats:source.playerSeasonStats&&typeof source.playerSeasonStats==='object'?source.playerSeasonStats:{},
    playerDevelopment:source.playerDevelopment&&typeof source.playerDevelopment==='object'?source.playerDevelopment:{},
    playerTransactions:source.playerTransactions&&typeof source.playerTransactions==='object'?source.playerTransactions:{},
    transactions:Array.isArray(source.transactions)?source.transactions:[],
    playoffs:source.playoffs&&typeof source.playoffs==='object'?source.playoffs:null,
    morale:source.morale&&typeof source.morale==='object'?source.morale:{},
    news:Array.isArray(source.news)?source.news:base.news,
    phase:['regular','playoffs','offseason'].includes(source.phase)?source.phase:base.phase,
  };
};
const toRow=(userId,saveState)=>({
  user_id:userId,save_slot:'main',franchise:String(saveState.franchise||'CHA'),
  season:Math.max(1900,Number(saveState.season)||2026),
  day:Math.max(1,Math.min(83,Number(saveState.day)||1)),
  wins:saveState.wins||{},losses:saveState.losses||{},
  games_simulated:Math.max(0,Number(saveState.gamesSimulated)||0),
  save_state:saveState,updated_at:new Date().toISOString()
});
export async function loadOrMigrateMyNBASave(supabase,userId,localFallback){
  const {data,error}=await supabase.from('mynba_saves').select('save_state').eq('user_id',userId).eq('save_slot','main').maybeSingle();
  if(error)throw error;
  if(data?.save_state&&typeof data.save_state==='object')return {saveState:normalizeState(data.save_state),source:'cloud'};
  const saveState=normalizeState(localFallback);
  const {error:writeError}=await supabase.from('mynba_saves').upsert(toRow(userId,saveState),{onConflict:'user_id,save_slot'});
  if(writeError)throw writeError;
  return {saveState,source:'migrated'};
}
export async function persistMyNBASave(supabase,userId,saveState){
  const {error}=await supabase.from('mynba_saves').upsert(toRow(userId,normalizeState(saveState)),{onConflict:'user_id,save_slot'});
  if(error)throw error;
}
export async function migrateExistingLocalMyNBASave(supabase,userId){
  if(typeof window==='undefined'||!userId)return false;
  let local=null;
  try{local=JSON.parse(window.localStorage.getItem(SAVE_KEY)||'null');}catch{return false;}
  if(!local||typeof local!=='object')return false;
  const {source}=await loadOrMigrateMyNBASave(supabase,userId,local);
  return source==='migrated';
}
