// Franchise saves: a copy on this device, and one in the cloud when you're signed in.
import {VERSION,refresh} from './season.js';
import {roundOf} from './league.js';
import {FRANCHISE_LOCAL as LOCAL_KEY,FRANCHISE_SLOT as SLOT,OLD_LOCAL} from '../slots.js';

export {LOCAL_KEY,SLOT};
const store=()=>globalThis.localStorage,parse=text=>{try{const value=JSON.parse(text||'null');return value&&typeof value==='object'?value:null;}catch{return null;}};
const good=state=>state?.version===VERSION&&state.people&&state.franchise?state:null;
export function readLocal(userId){const saved=good(parse(store()?.getItem(LOCAL_KEY)));return saved&&(saved.owner||null)===(userId||null)?saved:null;}
export function writeLocal(state,userId,cloudIsSafe=false){
 const text=JSON.stringify({...state,owner:userId||null});try{store().setItem(LOCAL_KEY,text);return true;}
 catch{if(!cloudIsSafe)return false;// Copies of finished seasons can fill this device by themselves. They are safe in the cloud, so the ones here can go.
  try{for(const key of OLD_LOCAL)store().removeItem(key);store().setItem(LOCAL_KEY,text);return true;}catch{return false;}}
}
const toRow=(userId,state)=>({user_id:userId,save_slot:SLOT,franchise:String(state.franchise),season:Math.max(1900,Number(state.season)||2026),day:state.phase==='regular'?Math.max(1,Math.min(82,roundOf(state.day))):83,wins:state.wins||{},losses:state.losses||{},games_simulated:Math.max(0,Number(state.gamesSimulated)||0),save_state:state,updated_at:new Date().toISOString()});
async function readSlot(supabase,userId,slot){const {data,error}=await supabase.from('mynba_saves').select('save_state').eq('user_id',userId).eq('save_slot',slot).maybeSingle();if(error)throw error;return data?.save_state||null;}
export async function persist(supabase,userId,state){if(!good(state))throw new Error('That is not a franchise save.');const {error}=await supabase.from('mynba_saves').upsert(toRow(userId,state),{onConflict:'user_id,save_slot'});if(error)throw error;}
// Finds your franchise: the newer of the cloud's copy and this device's, or nothing yet.
export async function loadFranchise(supabase,userId,pool){
 const local=readLocal(userId),cloud=supabase&&userId?good(await readSlot(supabase,userId,SLOT)):null;if(!cloud&&!local)return {state:null,source:'new'};
 const newer=!cloud||(local&&String(local.updatedAt||'')>String(cloud.updatedAt||''));return {state:refresh(newer?local:cloud,pool),source:newer?'local':'cloud'};
}
// The little summary the main menu shows.
export function franchiseSummary(){
 const saved=good(parse(store()?.getItem(LOCAL_KEY)));if(!saved?.franchise||!saved.introSeen)return null;const wins=saved.wins?.[saved.franchise]||0,losses=saved.losses?.[saved.franchise]||0;
 return {team:saved.franchise,record:wins+'-'+losses,phase:saved.phase,season:saved.season,played:Math.min(82,wins+losses),news:(Array.isArray(saved.news)?saved.news:[]).map(n=>n?.text).filter(Boolean).slice(0,6)};
}
