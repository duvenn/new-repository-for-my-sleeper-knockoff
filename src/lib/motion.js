// Keeps animation smooth instead of removing it. Every canvas effect runs through one
// loop that times real frames. When a device falls behind, effects draw fewer pixels and
// fewer particles; when it catches up they come back. Nothing runs in a hidden tab.
const KEY='courtside-fx',PREFS='courtside-app-preferences';
export const LEVELS=['light','medium','full'];
const read=(key,fallback)=>{try{return JSON.parse(localStorage.getItem(key)||'null')??fallback;}catch{return fallback;}};
export const effectsSetting=()=>{const value=read(PREFS,{})?.effects;return LEVELS.includes(value)?value:'auto';};
export const isCalm=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.reducedMotion==='true';

function startLevel(){
 const chosen=effectsSetting();if(chosen!=='auto')return LEVELS.indexOf(chosen);
 const learned=read(KEY,null);if(learned&&Date.now()-learned.at<7*864e5&&learned.level>=0&&learned.level<3)return learned.level;
 const cores=navigator.hardwareConcurrency||4,memory=navigator.deviceMemory||4;
 return cores<=2||memory<=2?0:cores<=4||memory<=3?1:2;
}
let level=2;
const apply=()=>{document.documentElement.dataset.fx=LEVELS[level];};
export function initMotion(){level=startLevel();apply();}
export const fxLevel=()=>level;

// Pure, so it can be tested: given recent frame times, should the level move?
export function judge(frames,current){
 if(frames.length<24)return 0;
 const sorted=[...frames].sort((a,b)=>a-b),median=sorted[Math.floor(sorted.length/2)],slow=frames.filter(ms=>ms>30).length/frames.length;
 if(current>0&&(median>22||slow>.25))return -1;
 return 0;
}
const jobs=new Set();let frame=0,last=0,recent=[],cooldown=0;
function tick(now){
 frame=requestAnimationFrame(tick);
 const gap=now-last;last=now;
 if(gap<250&&!document.hidden){
  recent.push(gap);
  if(now>cooldown&&recent.length>=24){
   const move=effectsSetting()==='auto'?judge(recent,level):0;recent=[];
   if(move){level+=move;cooldown=now+500;apply();jobs.forEach(job=>job.resize?.());try{localStorage.setItem(KEY,JSON.stringify({level,at:Date.now()}));}catch{}}
  }
 }
 const dt=Math.min(.05,gap/1000);
 for(const job of [...jobs])job.draw(now,dt,level);
}
export function runJob(job){
 jobs.add(job);
 if(jobs.size===1){last=performance.now();recent=[];cooldown=last+250;frame=requestAnimationFrame(tick);}
 return()=>{jobs.delete(job);if(!jobs.size)cancelAnimationFrame(frame);};
}
// A canvas that always covers its box, at a resolution the device can afford.
const DENSITY=[.6,1,1.5];
export function runCanvas(canvas,paint){
 const c=canvas.getContext('2d');let w=0,h=0;
 const resize=()=>{const d=Math.min(DENSITY[level],window.devicePixelRatio||1);w=canvas.clientWidth||window.innerWidth;h=canvas.clientHeight||window.innerHeight;canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);c.setTransform(d,0,0,d,0,0);};
 resize();window.addEventListener('resize',resize);
 const stop=runJob({resize,draw:(now,dt,q)=>paint(c,w,h,now,dt,q)});
 return()=>{stop();window.removeEventListener('resize',resize);};
}
// Soft glows are drawn once and reused. Blurring or building gradients every frame is what made effects lag.
const sprites=new Map();
export function glow(color){
 let s=sprites.get(color);
 if(!s){s=document.createElement('canvas');s.width=s.height=96;const c=s.getContext('2d'),g=c.createRadialGradient(48,48,0,48,48,48);g.addColorStop(0,color);g.addColorStop(.35,color+'88');g.addColorStop(1,color+'00');c.fillStyle=g;c.fillRect(0,0,96,96);sprites.set(color,s);}
 return s;
}
export const drawGlow=(c,color,x,y,r,o=1)=>{c.globalAlpha=o;c.drawImage(glow(color),x-r,y-r,r*2,r*2);};
