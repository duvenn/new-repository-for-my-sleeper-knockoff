// Turns a game into something two people would say about it. Clips are recorded once in the dev menu (Fish Audio makes
// them, the key stays on the server) and played here. Until a line has a clip it shows as a caption, and in Settings you
// can have your own device read them. Nothing here ever holds a game up.
import {CALLS,clipId,nameClip,partsOf} from '../data/calls.js';
import {clipReady,crowdDuck,playClips,soundPrefs,stopClips} from './sound.js';
import {supabase} from './supabase.js';
import {groupFor} from './callPick.js';
const KEY='courtside-commentary',{abs,max}=Math;
export const COMMENTARY=[['voice','Voices'],['device','My device'],['text','Captions'],['off','Off']];
export function commentaryPref(){try{const v=localStorage.getItem(KEY);return COMMENTARY.some(([id])=>id===v)?v:'voice';}catch{return 'voice';}}
export const setCommentary=v=>{try{localStorage.setItem(KEY,v);}catch{/* private mode */}if(v==='off')hush();};
let clips=null,asked=null;
// Which clips exist. Asked once, the first time somebody plays.
export function loadClips(force=false){if(asked&&!force)return asked;asked=(async()=>{const map=new Map();if(!supabase)return clips=map;try{for(let from=0;;from+=1000){const {data,error}=await supabase.from('commentary_clips').select('voice,clip,path').range(from,from+999);if(error)throw error;for(const row of data)map.set(row.voice+':'+row.clip,supabase.storage.from('commentary').getPublicUrl(row.path).data.publicUrl);if(data.length<1000)break;}}catch{/* not set up yet: captions */}return clips=map;})();return asked;}
export const clipCount=()=>clips?.size||0;
const hush=()=>{stopClips();try{globalThis.speechSynthesis?.cancel();}catch{/* none */}};
const surname=name=>{const parts=String(name||'').replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i,'').split(' ');return parts.length>1?parts.slice(1).join(' '):parts[0]||'';};
export const spoken=name=>surname(name);
// ---- one game's two voices ----
export function casterFor({mode='game',game=null,onCaption=null,random=Math.random}={}){
 loadClips();const mem={passes:0,roll:random,score:{you:0,cpu:0}},heard=[];let busyUntil=0,level=0,closed=false,queue=null,said=0,clutch=false,late=0;
 const now=()=>performance.now()/1000,pick=(group,test)=>{const lines=CALLS[group]?.[2];if(!lines)return null;const fresh=lines.filter(line=>!heard.includes(line)),ready=ok=>{const list=ok?(fresh.length?fresh:lines).filter(ok):[];return list.length?list:fresh.length?fresh:lines;},from=ready(test),line=from[Math.floor(random()*from.length)];heard.push(line);if(heard.length>70)heard.shift();return line;};
 // The clips a line is made of, in order, or null when one is missing. A name nobody recorded is left out if the rest still makes sense.
 const urlsOf=(voice,line,name)=>{const get=id=>clips?.get(voice+':'+id);if(!line.includes('@')){const url=get(clipId(line));return url?[url]:null;}const [a,b]=partsOf(line),named=name&&get(nameClip(name).id);if(!named&&a)return null;const list=[a&&get(clipId(a)),named,b&&get(clipId(b))];if(a&&!list[0]||b&&!list[2]||!list.some(Boolean))return null;return list.filter(Boolean);};
 // Before the tip: this game's names and a few lines of every kind, a handful at a time, so the first big play has a voice.
 const warm=()=>{if(closed||commentaryPref()!=='voice'||!clips?.size||!soundPrefs().on)return;const want=new Set(),add=(voice,line,name)=>urlsOf(voice,line,name)?.forEach(url=>want.add(url));for(const p of game?.P||[]){const url=clips.get('play:'+nameClip(surname(p.card?.player?.name||'')).id);if(url)want.add(url);}const some=surname(game?.P?.[0]?.card?.player?.name||'');for(const [group,[voice,,lines]] of Object.entries(CALLS)){if(group.startsWith('k_')!==(mode==='contest'))continue;for(const line of [...lines].sort(()=>random()-.5).slice(0,3))add(voice,line,some);}const list=[...want];const next=()=>{if(closed||!list.length)return;list.splice(0,6).forEach(url=>playClips([url],{only:'load'}));window.setTimeout(next,220);};next();};loadClips().then(warm);
 // Says one line. Returns how long it takes, or 0 when it didn't.
 const speak=(group,who)=>{
  const pref=commentaryPref();if(closed||pref==='off')return 0;const [voice,weight]=CALLS[group]||[],t=now();if(!voice)return 0;if(t<busyUntil&&weight<=level)return 0;
  const name=who?surname(who.card?.player?.name||who):'',voiced=pref==='voice'&&soundPrefs().on&&clips?.size,line=pick(group,voiced?row=>urlsOf(voice,row,name)?.every(clipReady):null);if(!line)return 0;const needs=line.includes('@');if(needs&&!name)return 0;const text=line.replace('@',name).replace(/^./,c=>c.toUpperCase());let long=0;
  if(voiced){
   const list=urlsOf(voice,line,name),gain=voice==='color'?.92:1;if(list?.every(clipReady))long=playClips(list,{gain});
   else if(weight>=3){
    // Not here yet. Give it a moment to load, and put the words up if it doesn't make it.
    const mine=++late;list?.forEach(url=>playClips([url],{only:'load'}));let tries=list?6:0;const wait=()=>{if(closed||mine!==late)return;if(list?.every(clipReady)){const time=playClips(list,{gain});if(time){busyUntil=now()+time;level=weight;crowdDuck(time);}}else if(tries-->0)window.setTimeout(wait,120);else onCaption?.(text);};wait();return .8;
   }else{list?.forEach(url=>playClips([url],{only:'load'}));return 0;}
  }else if(pref==='device'&&soundPrefs().on&&globalThis.speechSynthesis){try{const u=new SpeechSynthesisUtterance(text);u.rate=1.12;u.pitch=voice==='color'?.82:1;u.volume=Math.min(1,soundPrefs().volume*1.3);if(weight>=4)speechSynthesis.cancel();speechSynthesis.speak(u);long=.4+text.length*.055;}catch{/* no voices */}}
  else{if(weight<2&&said++%3)return 0;onCaption?.(text);long=.9+text.length*.03;}
  if(long){late++;busyUntil=t+long;level=weight;if(pref!=='text')crowdDuck(long);}return long;
 };
 const say=(group,who,then)=>{const long=speak(group,who);if(then&&(long||now()>=busyUntil)){window.clearTimeout(queue);queue=window.setTimeout(()=>speak(then,who),long*1000+160);}return long;};
 const api={
  start(){const day=new Date();say(day.getMonth()===0&&day.getDate()===1?'newyear':mode==='park'?'park':mode==='gym'?'rec':mode==='threes'?'threes':mode==='contest'?'k_start':'tip');},
  hear(e,s=game){
   if(closed||!s||commentaryPref()==='off')return;if(e.kind==='shot'){mem.far=e.read?.far||0;return;}
   const groups=groupFor(e,s,mem);if(e.kind==='make'||e.kind==='free')mem.score={...s.score};if(s.run?.pts<4)mem.run=false;
   if(!clutch&&s.time&&s.time.q>=s.time.of&&s.time.left<60&&abs(s.score.you-s.score.cpu)<=6&&e.kind!=='make'){clutch=true;say('clutch',null,'c_close');return;}
   if(!groups)return;const who=e.kind==='block'||e.kind==='steal'?s.P[e.by]:e.kind==='foul'?s.P[e.by]:e.p!==undefined?s.P[e.p]:null,rare={size:.3,missed:.55,board:.45,line:.5,ftmade:.4,post:.7,tipwon:.6,swing:.6,foul:.7,giveaway:.7}[groups[0]];
   if(rare!==undefined&&random()>rare)return;const second=groups[1]&&(groups[1].startsWith('c_')?random()<(CALLS[groups[0]][1]>=4?.62:.34):true)?groups[1]:groups[2]&&random()<.3?groups[2]:null;say(groups[0],who,second);
  },
  contest(shot,r){if(shot.made&&r.streak>=5&&r.streak%5===0)say('k_streak');else if(shot.made)say(shot.worth===3?'k_deep':shot.worth===2?'k_money':random()<.5?'k_make':'');else if(random()<.35)say('k_miss');if(r.left<11&&!mem.ten){mem.ten=true;say('k_ten');}},
  say,close(){closed=true;window.clearTimeout(queue);hush();},
 };
 return api;
}
