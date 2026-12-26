// Remembers where you were in this tab. Phones throw background tabs away to save memory, and a refresh
// for an update reloads the page, so coming back should put you on the same screen and not the main menu.
const KEY='courtside-where',KEEP=60*60000;
const store=()=>globalThis.sessionStorage;
function read(now=Date.now()){try{const place=JSON.parse(store()?.getItem(KEY)||'null');return place?.page&&place.page!=='menu'&&now-place.at<KEEP&&place.at<=now+1000?place:null;}catch{return null;}}
let start=read(),intros=new Set(start?['boot',start.page]:[]);
export const startedAt=()=>start;
// True once for the opening of the app and of the mode you were in: you already saw those.
export function skipIntro(name){return intros.delete(name);}
// Something else about where you were, handed out once so a later visit starts fresh.
export function resumeOnce(key){const value=start?.[key];if(start)delete start[key];return value;}
let here={page:'menu'};
export function rememberPlace(place){here={...here,...place};try{if(here.page==='menu')store()?.removeItem(KEY);else store()?.setItem(KEY,JSON.stringify({...here,at:Date.now()}));}catch{/* private mode: you start at the menu */}}
export function forgetPlace(){start=null;intros=new Set();here={page:'menu'};try{store()?.removeItem(KEY);}catch{/* nothing stored */}}
export const readPlace=read;
