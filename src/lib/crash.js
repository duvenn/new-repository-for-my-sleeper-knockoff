// When something breaks on somebody's screen, the developers hear about it: what broke, on which screen, in which
// version and on what kind of device. Nothing typed, no save, no name beyond the account that was signed in.
const list=[],seen=new Set();let send=null,where='menu',on=false;
export const CRASHED='courtside:crash';
export const deviceName=(agent=globalThis.navigator?.userAgent||'')=>{const os=/iPhone/.test(agent)?'iPhone':/iPad/.test(agent)?'iPad':/Android/.test(agent)?'Android':/Windows/.test(agent)?'Windows':/Mac OS X/.test(agent)?'Mac':/Linux/.test(agent)?'Linux':'Unknown',app=/Edg\//.test(agent)?'Edge':/CriOS|Chrome\//.test(agent)?'Chrome':/FxiOS|Firefox\//.test(agent)?'Firefox':/Safari\//.test(agent)?'Safari':'browser';return os+', '+app;};
// The first line of the stack says which file, without the long address in front of it.
export const placeOf=stack=>{const line=String(stack||'').split('\n').find(row=>/\.(m?js|jsx)/.test(row));return line?line.replace(/https?:\/\/[^/\s)]+/g,'').replace(/^\s*(at\s+)?/,'').trim().slice(0,160):'';};
// Browser extensions, a lost connection and pages that were replaced by a new version aren't bugs in the app.
const NOISE=/ResizeObserver|Script error|extension:\/\/|NetworkError|Failed to fetch|Load failed|dynamically imported module|Importing a module script failed|AbortError|play\(\) request|NotAllowedError|user gesture/i;
export function noteCrash(error,screen=where){
 const message=String(error?.message||error||'').slice(0,300);if(!message||NOISE.test(message))return null;const place=placeOf(error?.stack),key=message+'|'+place;
 const old=list.find(row=>row.key===key);if(old){old.count++;return old;}
 const row={key,message,place,screen,count:1,at:new Date().toISOString()};list.unshift(row);list.length=Math.min(list.length,30);globalThis.dispatchEvent?.(new Event(CRASHED));
 // Once per problem, and never more than ten from one visit.
 if(send&&!seen.has(key)&&seen.size<10){seen.add(key);Promise.resolve(send({p_message:message,p_place:[screen,place].filter(Boolean).join(' · ').slice(0,200),p_device:deviceName()})).catch(()=>{});}
 return row;
}
export const crashes=()=>[...list];
export const crashScreen=screen=>{where=screen||'menu';};
export const connectCrash=fn=>{send=fn;return()=>{if(send===fn)send=null;};};
export function watchCrashes(target=globalThis){if(on||!target.addEventListener)return;on=true;target.addEventListener('error',event=>{if(event.error)noteCrash(event.error);});target.addEventListener('unhandledrejection',event=>noteCrash(event.reason));}
export const forgetCrashes=()=>{list.length=0;seen.clear();};
