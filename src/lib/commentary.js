// Turns a game into something two people would say about it. Clips are recorded once in the dev menu (Fish Audio makes
// them, the key stays on the server) and played here. Until a line has a clip it shows as a caption, and in Settings you
// can have your own device read them. Nothing here ever holds a game up.
import {CALLS,clipId,nameClip,partsOf} from '../data/calls.js';
import {clipReady,crowdDuck,playClips,soundPrefs,stopClips} from './sound.js';
import {supabase} from './supabase.js';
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
// ---- which line fits ----
// Every event the court reports, as a group of lines. `s` is the game.
export function groupFor(e,s,mem){
 const k=e.kind,p=e.p!==undefined?s.P[e.p]:null,gap=abs(s.score.you-s.score.cpu),late=s.time?s.time.q>=s.time.of&&s.time.left/s.time.rate<60:max(s.score.you,s.score.cpu)>=s.target-3;
 if(k==='tip')return ['tip'];if(k==='tipwon')return ['tipwon'];
 if(k==='make'){
  const before=mem.score||{you:0,cpu:0},was=before.you-before.cpu,now=s.score.you-s.score.cpu,far=mem.far||0;let main=e.poster?'poster':e.oop?'oop':e.and1?'and1':e.shot==='dunk'?'dunk':e.shot==='hook'?'hook':e.shot==='step'?'step':e.shot==='euro'?'euro':e.shot==='floater'?'floater':e.zone==='three'?far>=28?'deepthree':'three':e.shot==='fade'||e.shot==='turn'?'fade':e.zone==='mid'||e.shot==='jump'?'mid':'layup';
  if(s.phase==='over'&&s.over?.winner)main=s.time||gap<=3?'winner':'winner';const next=[main];if(s.phase!=='over'){if(now===0)next.push('tie');else if(was*now<0)next.push('lead');else if(s.run?.pts>=8&&!mem.run){mem.run=true;next.push('run');}else if(p?.hot>=3&&p.hot!==mem.hot){mem.hot=p.hot;next.push('streak');}else if(!s.time&&max(s.score.you,s.score.cpu)>=s.target-(s.target>15?3:2)&&!mem.point){mem.point=true;next.push('gamepoint');}}
  const color={three:'c_three',deepthree:'c_three',dunk:'c_dunk',poster:'c_dunk',oop:'c_dunk',layup:'c_drive',euro:'c_drive',floater:'c_drive',mid:'c_mid',fade:'c_mid',hook:'c_post',step:'c_post'}[main];if(color)next.push(late&&gap<=5?'c_close':color);return next;
 }
 if(k==='miss')return e.contest<.1&&e.timing!=='perfect'?['wideopen','c_bad']:e.timing==='bad'&&e.zone==='three'&&mem.roll()<.3?['airball','c_bad']:['missed',e.contest>.7?'c_bad':null];
 if(k==='block')return ['block','c_stop'];if(k==='steal')return ['steal','c_stop'];if(k==='ankles')return ['ankles','c_ankle'];if(k==='rebound')return [e.offense?'oboard':'board'];
 if(k==='fire')return ['fire','c_heat'];if(k==='foul')return ['foul'];if(k==='line')return ['line'];if(k==='free')return [e.made?'ftmade':'ftmiss'];if(k==='turnover')return ['clock'];if(k==='timeout')return ['timeout','c_run'];
 if(k==='post')return ['post'];if(k==='size')return ['size'];if(k==='move'&&e.way==='drop')return ['drop'];if(k==='cleared'||k==='inbound')return null;
 if(k==='pass'&&mem.passes++>3){mem.passes=0;return ['swing'];}
 if(k==='quarter')return e.last?gap>=15?['blowout','c_win']:['winner','c_win']:s.time&&e.q===s.time.of/2?['half']:s.time&&e.q>=s.time.of?['overtime']:['quarter'];
 return null;
}
// ---- one game's two voices ----
export function casterFor({mode='game',game=null,onCaption=null,random=Math.random}={}){
 loadClips();const mem={passes:0,roll:random,score:{you:0,cpu:0}},heard=[];let busyUntil=0,level=0,closed=false,queue=null,said=0,clutch=false;
 const now=()=>performance.now()/1000,pick=group=>{const lines=CALLS[group]?.[2];if(!lines)return null;const fresh=lines.filter(line=>!heard.includes(line)),line=(fresh.length?fresh:lines)[Math.floor(random()*(fresh.length||lines.length))];heard.push(line);if(heard.length>70)heard.shift();return line;};
 // Says one line. Returns how long it takes, or 0 when it didn't.
 const speak=(group,who)=>{
  const pref=commentaryPref();if(closed||pref==='off')return 0;const [voice,weight]=CALLS[group]||[],t=now();if(!voice)return 0;if(t<busyUntil&&weight<=level)return 0;
  const line=pick(group);if(!line)return 0;const name=who?surname(who.card?.player?.name||who):'',needs=line.includes('@');if(needs&&!name)return 0;const text=line.replace('@',name).replace(/^./,c=>c.toUpperCase());let long=0;
  if(pref==='voice'&&soundPrefs().on&&clips?.size){
   const [a,b]=needs?partsOf(line):[line],list=[],put=clip=>{const url=clips.get(voice+':'+clip);if(!url)return false;list.push(url);return true;};let ok=true;if(needs){if(a)ok=put(clipId(a));const named=nameClip(name).id;if(ok&&!put(named)&&!b&&!a)ok=false;else if(!clips.get(voice+':'+named))ok=!a&&Boolean(b);if(ok&&b)ok=put(clipId(b));}else ok=put(clipId(line));
   if(ok&&list.length&&list.every(clipReady))long=playClips(list,{gain:voice==='color'?.92:1});else{if(ok)list.forEach(url=>playClips([url],{only:'load'}));if(weight>=3)onCaption?.(text);return weight>=3?1.2:0;}
  }else if(pref==='device'&&soundPrefs().on&&globalThis.speechSynthesis){try{const u=new SpeechSynthesisUtterance(text);u.rate=1.12;u.pitch=voice==='color'?.82:1;u.volume=Math.min(1,soundPrefs().volume*1.3);if(weight>=4)speechSynthesis.cancel();speechSynthesis.speak(u);long=.4+text.length*.055;}catch{/* no voices */}}
  else{if(weight<2&&said++%3)return 0;onCaption?.(text);long=.9+text.length*.03;}
  if(long){busyUntil=t+long;level=weight;if(pref!=='text')crowdDuck(long);}return long;
 };
 const say=(group,who,then)=>{const long=speak(group,who);if(then&&(long||now()>=busyUntil)){window.clearTimeout(queue);queue=window.setTimeout(()=>speak(then,who),long*1000+160);}return long;};
 const api={
  start(){const day=new Date();say(day.getMonth()===0&&day.getDate()===1?'newyear':mode==='park'?'park':mode==='threes'?'threes':mode==='contest'?'k_start':'tip');},
  hear(e,s=game){
   if(closed||!s||commentaryPref()==='off')return;if(e.kind==='shot'){mem.far=e.read?.far||0;return;}
   const groups=groupFor(e,s,mem);if(e.kind==='make'||e.kind==='free')mem.score={...s.score};if(s.run?.pts<4)mem.run=false;
   if(!clutch&&s.time&&s.time.q>=s.time.of&&s.time.left<60&&abs(s.score.you-s.score.cpu)<=6&&e.kind!=='make'){clutch=true;say('clutch',null,'c_close');return;}
   if(!groups)return;const who=e.kind==='block'||e.kind==='steal'?s.P[e.by]:e.kind==='foul'?s.P[e.by]:e.p!==undefined?s.P[e.p]:null,rare={size:.3,missed:.55,board:.45,line:.5,ftmade:.4,post:.7,tipwon:.6,swing:.6,foul:.7}[groups[0]];
   if(rare!==undefined&&random()>rare)return;const second=groups[1]&&(groups[1].startsWith('c_')?random()<(CALLS[groups[0]][1]>=4?.62:.34):true)?groups[1]:groups[2]&&random()<.3?groups[2]:null;say(groups[0],who,second);
  },
  contest(shot,r){if(shot.made&&r.streak>=5&&r.streak%5===0)say('k_streak');else if(shot.made)say(shot.worth===3?'k_deep':shot.worth===2?'k_money':random()<.5?'k_make':'');else if(random()<.35)say('k_miss');if(r.left<11&&!mem.ten){mem.ten=true;say('k_ten');}},
  say,close(){closed=true;window.clearTimeout(queue);hush();},
 };
 return api;
}
