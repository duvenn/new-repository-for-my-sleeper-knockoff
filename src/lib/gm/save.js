// Franchise saves. The new engine uses its own slot, on this device and in the cloud, so every save
// made with the old engine stays exactly where it was.
import {migrate} from './migrate.js';
import {VERSION,refresh} from './season.js';
import {roundOf} from './league.js';

export const LOCAL_KEY='courtside-franchise',OLD_KEY='courtside-mynba-v2',SLOT='franchise',OLD_SLOT='main';
const store=()=>globalThis.localStorage,parse=text=>{try{const value=JSON.parse(text||'null');return value&&typeof value==='object'?value:null;}catch{return null;}};
const good=state=>state?.version===VERSION&&state.people&&state.franchise?state:null;
export function readLocal(userId){const saved=good(parse(store()?.getItem(LOCAL_KEY)));return saved&&(saved.owner||null)===(userId||null)?saved:null;}
export function writeLocal(state,userId,cloudIsSafe=false){
 const text=JSON.stringify({...state,owner:userId||null});try{store().setItem(LOCAL_KEY,text);return true;}
 catch{if(!cloudIsSafe)return false;// The old save can fill this device by itself. It is safe in the cloud, so its copy here can go.
  try{store().removeItem(OLD_KEY);store().setItem(LOCAL_KEY,text);return true;}catch{return false;}}
}
const toRow=(userId,state)=>({user_id:userId,save_slot:SLOT,franchise:String(state.franchise),season:Math.max(1900,Number(state.season)||2026),day:state.phase==='regular'?Math.max(1,Math.min(82,roundOf(state.day))):83,wins:state.wins||{},losses:state.losses||{},games_simulated:Math.max(0,Number(state.gamesSimulated)||0),save_state:state,updated_at:new Date().toISOString()});
async function readSlot(supabase,userId,slot){const {data,error}=await supabase.from('mynba_saves').select('save_state').eq('user_id',userId).eq('save_slot',slot).maybeSingle();if(error)throw error;return data?.save_state||null;}
export async function persist(supabase,userId,state){if(!good(state))throw new Error('That is not a franchise save.');const {error}=await supabase.from('mynba_saves').upsert(toRow(userId,state),{onConflict:'user_id,save_slot'});if(error)throw error;}
// Finds your franchise: newest of cloud and this device, otherwise the old engine's save, otherwise nothing yet.
export async function loadFranchise(supabase,userId,pool){
 const local=readLocal(userId);
 if(!supabase||!userId)return local?{state:refresh(local,pool),source:'local'}:{state:migrate(parse(store()?.getItem(OLD_KEY)),pool),source:'moved'};
 const cloud=good(await readSlot(supabase,userId,SLOT));
 if(cloud||local){const newer=!cloud||(local&&String(local.updatedAt||'')>String(cloud.updatedAt||''));return {state:refresh(newer?local:cloud,pool),source:newer?'local':'cloud'};}
 const old=await readSlot(supabase,userId,OLD_SLOT)||parse(store()?.getItem(OLD_KEY));
 return {state:migrate(old,pool),source:old?'moved':'new',old:Boolean(old)};
}
// The little summary the main menu shows.
export function franchiseSummary(){
 const saved=good(parse(store()?.getItem(LOCAL_KEY)))||parse(store()?.getItem(OLD_KEY));if(!saved?.franchise||!saved.introSeen)return null;const wins=saved.wins?.[saved.franchise]||0,losses=saved.losses?.[saved.franchise]||0;
 return {team:saved.franchise,record:wins+'-'+losses,phase:saved.phase,season:saved.season,played:Math.min(82,wins+losses),news:(Array.isArray(saved.news)?saved.news:[]).map(n=>n?.text).filter(Boolean).slice(0,6)};
}
