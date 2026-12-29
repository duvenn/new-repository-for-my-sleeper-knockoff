// Every sound effect in the app. They are real recordings, cut from free libraries (see public/sounds/CREDITS.md), kept
// small and loaded after the first tap. The rule for all of it: quiet, short, and never the same thing over and over.
const KEY='courtside-sound',BASE={on:true,volume:.6,intro:true,ui:true},HOME='/sounds/',VERSION='2';
let prefs=null,ctx=null,out=null,crowd=null;
// name: [files, loudness, how much the pitch may wander, the least time between two of them in ms]
const FILES={
 tap:['tap',.9,.05,45],tab:['tab',.6,.05,60],go:['go',.36,.03,120],back:['back',.8,.04,60],on:['on',.8,0,60],off:['off',.8,0,60],no:['no',.9,0,200],coin:['coin',.3,.02,140],
 bounce:[['bounce1','bounce2','bounce3'],.36,.09,150],squeak:[['squeak1','squeak2','squeak3'],.09,.14,900],pass:['pass',.2,.1,140],catch:['catch',.42,.1,140],swish:['swish',.5,.06,220],rim:['rim',.36,.1,220],dunk:['dunk',.9,.03,400],block:['block',.55,.06,250],steal:['steal',.4,.06,250],
 perfect:['perfect',.32,.02,260],cheer:['cheer',.46,.07,1100],groan:['groan',.46,.07,1100],buzzer:['buzzer',.48,0,900],whistle:['whistle',.26,.03,1300],win:['win',.8,0,1500],lose:['lose',.7,0,1500],
 rip:['rip',.45,.05,200],flip:['flip',.34,.08,55],rare:['rare',.55,0,300],galaxy:['galaxy',.9,0,600],whoosh:['whoosh',.5,.08,150],boom:['boom',.85,0,300],match:['match',.6,0,900],
 kick:['kick',.75,.03,40],tom:['tom',.72,.04,40],snare:['snare',.4,.04,40],crash:['crash',.3,.03,300],roll:['roll',.42,0,500],crowd:['crowd',1],
};
const BUTTONS=new Set(['tap','tab','go','back','on','off']),last=new Map();
const EARLY=['tap','tab','go','back','on','off','no','coin','boom','kick','tom','roll','cheer','whoosh','dunk','bounce','crowd','swish','flip'],loaded=new Map(),asked=new Map();
const filesOf=name=>[].concat(FILES[name]?.[0]||[]);
function fetchSound(file){
 if(asked.has(file))return asked.get(file);
 const job=fetch(HOME+file+'.mp3?v='+VERSION).then(answer=>{if(!answer.ok)throw new Error(String(answer.status));return answer.arrayBuffer();}).then(data=>new Promise((done,fail)=>{const p=ctx.decodeAudioData(data,done,fail);p?.catch?.(()=>{});})).then(buffer=>{loaded.set(file,buffer);return buffer;}).catch(()=>{window.setTimeout(()=>asked.delete(file),20000);return null;});
 asked.set(file,job);return job;
}
export const loadSounds=(names=Object.keys(FILES))=>ctx?Promise.all(names.flatMap(filesOf).map(fetchSound)):Promise.resolve([]);
// Plays a recording. Returns false when it is not here yet.
function play(name,at,gain=1,rate=1,where=out){
 const entry=FILES[name];if(!entry)return false;const ready=filesOf(name).filter(file=>loaded.has(file));if(!ready.length){filesOf(name).forEach(fetchSound);return false;}
 const b=ctx.createBufferSource(),g=ctx.createGain(),wander=entry[2]||0;b.buffer=loaded.get(ready[Math.floor(Math.random()*ready.length)]);b.playbackRate.value=rate*(1+(Math.random()*2-1)*wander);g.gain.value=entry[1]*gain;b.connect(g).connect(where);b.start(at);return true;
}
export function soundPrefs(){if(prefs)return prefs;try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');prefs={on:saved.on!==false,volume:Number.isFinite(saved.volume)?Math.max(0,Math.min(1,saved.volume)):BASE.volume,intro:saved.intro!==false,ui:saved.ui!==false};}catch{prefs={...BASE};}return prefs;}
export function setSoundPrefs(change){prefs={...soundPrefs(),...change};prefs.volume=Math.max(0,Math.min(1,Number(prefs.volume)||0));try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}if(out)out.gain.setTargetAtTime(prefs.on?prefs.volume:0,ctx.currentTime,.02);return prefs;}
function audio(){
 if(ctx)return ctx;const Kind=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Kind)return null;
 try{ctx=new Kind();out=ctx.createGain();out.gain.value=soundPrefs().on?soundPrefs().volume:0;const limit=ctx.createDynamicsCompressor();limit.threshold.value=-16;limit.ratio.value=8;out.connect(limit).connect(ctx.destination);}catch{ctx=null;}
 return ctx;
}
// Browsers stay silent until the first tap. This wakes the sound up from inside one.
let warmed=false;
export function unlockSound(){const c=audio();if(c&&c.state!=='running')c.resume?.().catch(()=>{});if(c&&!warmed&&soundPrefs().on){warmed=true;loadSounds(EARLY).then(()=>loadSounds());}return c;}
export const soundReady=()=>Boolean(audio()&&ctx.state==='running');
export const waitingForTap=()=>soundPrefs().on&&Boolean(audio())&&ctx.state!=='running'&&!globalThis.navigator?.userActivation?.hasBeenActive;

export const SOUND_NAMES=Object.keys(FILES).filter(name=>name!=='crowd');
// gain makes one play quieter or louder than usual. A sound that just played waits its turn, so nothing piles up.
export function sfx(name,delay=0,gain=1){
 const entry=FILES[name];if(!entry||!soundPrefs().on||BUTTONS.has(name)&&!soundPrefs().ui||!unlockSound()||ctx.state==='suspended'&&!globalThis.navigator?.userActivation?.isActive)return;
 try{const now=performance.now()+delay*1000,gap=entry[3]||0;if(now-(last.get(name)??-1e9)<gap)return;last.set(name,now);play(name,ctx.currentTime+.005+delay,gain);}catch{/* a sound is never worth an error */}
}
// The arena behind a game: a real crowd that never stops. Returns a function that fades it out, and `lift` makes the
// building louder for a moment.
export function crowdBed(){
 if(!soundPrefs().on||!unlockSound())return()=>{};stopCrowd();const g=ctx.createGain();let b=null,gone=false;g.gain.value=0;g.connect(out);loadSounds(['bounce','squeak','swish','rim','pass','catch','dunk','block','steal','cheer','groan','buzzer','whistle','perfect']);
 fetchSound('crowd').then(buffer=>{if(!buffer||gone)return;b=ctx.createBufferSource();b.buffer=buffer;b.loop=true;b.loopStart=.3;b.loopEnd=6.3;b.connect(g);b.start(0,.3);g.gain.linearRampToValueAtTime(.09,ctx.currentTime+1.6);});
 const mine=crowd={lift(level=1){if(!b)return;const now=ctx.currentTime;g.gain.cancelScheduledValues(now);g.gain.setTargetAtTime(.09+.17*level,now,.18);g.gain.setTargetAtTime(.09,now+1.1,1);},duck(seconds){if(!b)return;const now=ctx.currentTime;g.gain.setTargetAtTime(.05,now,.12);g.gain.setTargetAtTime(.09,now+seconds,.4);},stop(){gone=true;const now=ctx.currentTime;g.gain.cancelScheduledValues(now);g.gain.setTargetAtTime(0,now,.25);try{b?.stop(now+1.6);}catch{}}};
 return()=>{if(crowd===mine)stopCrowd();else mine.stop();};
}
// What a place sounds like when nobody's shouting: wind over snow, waves, or a big empty gym. Returns how to stop it.
export function ambience(kind){
 if(!soundPrefs().on||!unlockSound())return()=>{};const a=ctx,n=a.sampleRate*4,buffer=a.createBuffer(1,n,a.sampleRate),d=buffer.getChannelData(0);let low=0;for(let i=0;i<n;i++){low=low*.985+(Math.random()*2-1)*.015;d[i]=low*9;}for(let i=0;i<4000;i++){const k=i/4000;d[n-4000+i]=d[n-4000+i]*(1-k)+d[i]*k;}
 const b=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain(),sway=a.createOscillator(),deep=a.createGain();b.buffer=buffer;b.loop=true;b.loopStart=4000/a.sampleRate;const [type,freq,q,level,rate,much]={sea:['lowpass',620,.4,.16,.11,.10],snow:['bandpass',420,.7,.13,.07,.07],gym:['lowpass',160,.5,.07,.05,.01]}[kind]||['lowpass',300,.5,.08,.06,.03];
 f.type=type;f.frequency.value=freq;f.Q.value=q;g.gain.value=0;g.gain.linearRampToValueAtTime(level,a.currentTime+2.4);sway.frequency.value=rate;deep.gain.value=much;sway.connect(deep).connect(g.gain);b.connect(f).connect(g).connect(out);b.start();sway.start();
 return()=>{const t=a.currentTime;try{deep.gain.setTargetAtTime(0,t,.2);g.gain.cancelScheduledValues(t);g.gain.setTargetAtTime(0,t,.3);b.stop(t+1.8);sway.stop(t+1.8);}catch{/* already quiet */}};
}
// A handful of sleigh bells, shaken once. How loud says how close they are.
export function bells(level=1){
 if(!soundPrefs().on||!ctx||ctx.state!=='running'||level<.02)return;const t=ctx.currentTime+.01,g=ctx.createGain();g.gain.setValueAtTime(.03*level,t);g.gain.exponentialRampToValueAtTime(.0001,t+.34);g.connect(out);for(const f of [4180,5230,6120,7040]){const o=ctx.createOscillator();o.type='triangle';o.frequency.value=f*(1+(Math.random()-.5)*.02);o.connect(g);o.start(t);o.stop(t+.36);}
}
export const crowdLift=level=>{try{crowd?.lift(level);}catch{}};
function stopCrowd(){try{crowd?.stop();}catch{}crowd=null;}

// ---- voices ----
// Commentary clips play one after another on their own channel, and the crowd steps back while somebody talks.
let voice=null,talking=[];const spokenClips=new Map();
export const clipReady=url=>Boolean(spokenClips.get(url)?.buffer);
function fetchClip(url){let row=spokenClips.get(url);if(row)return row;row={buffer:null};spokenClips.set(url,row);if(spokenClips.size>260)spokenClips.delete(spokenClips.keys().next().value);fetch(url).then(answer=>answer.ok?answer.arrayBuffer():Promise.reject(new Error(String(answer.status)))).then(data=>new Promise((done,fail)=>{const p=ctx.decodeAudioData(data,done,fail);p?.catch?.(()=>{});})).then(buffer=>{row.buffer=buffer;}).catch(()=>{window.setTimeout(()=>spokenClips.delete(url),15000);});return row;}
// Returns how long it will take in seconds. With only:'load' it just gets them ready for next time.
export function playClips(urls,{gain=1,only=null}={}){
 if(!soundPrefs().on||!unlockSound())return 0;const rows=urls.map(fetchClip);if(only==='load'||rows.some(row=>!row.buffer))return 0;
 try{stopClips();if(!voice){voice=ctx.createGain();voice.connect(out);}voice.gain.cancelScheduledValues(ctx.currentTime);voice.gain.value=1.25*gain;let at=ctx.currentTime+.03;const from=at;for(const {buffer} of rows){const b=ctx.createBufferSource();b.buffer=buffer;b.connect(voice);b.start(at);talking.push(b);at+=Math.max(.1,buffer.duration-.09);}return at-from+.09;}catch{return 0;}
}
export function stopClips(){for(const b of talking.splice(0))try{b.stop();}catch{/* already done */}}
export function crowdDuck(seconds){try{crowd?.duck?.(seconds);}catch{/* no crowd */}}

// The openings. `slam` is when the title lands and `beats` are the hits on the way there, both straight from the film
// (see openings.js), so the picture and the sound can't drift apart.
const BEATS={boot:['bounce','bounce','bounce','whoosh'],dev:['bounce','bounce','bounce','whoosh'],mynba:['tom'],myteam:['kick'],mycareer:['tom'],fantasy:['bounce','swish','whoosh'],wager:['bounce','swish','whoosh']};
export function introSound(theme,slam,{music=false,beats=[]}={}){
 if(!soundPrefs().on||!unlockSound())return()=>{};
 const bus=ctx.createGain(),room=ctx.createGain();bus.gain.value=1;room.gain.value=0;room.connect(bus);bus.connect(out);let fans=null,gone=false;
 try{
  const t=ctx.currentTime+.03,hit=t+slam,put=(name,at,gain=1,rate=1)=>play(name,at,gain,rate,bus),list=BEATS[theme]||BEATS.boot;
  beats.forEach((at,i)=>{const name=list[Math.min(i,list.length-1)];put(name,t+at,name==='bounce'?2.6:name==='swish'?1.1:name==='whoosh'?.9:.75+i*.05,1+(name==='tom'||name==='kick'?i*.03:0));});
  if(slam>.9)put('roll',hit-1.2,.75);
  put('boom',hit,.9);if(['boot','dev','fantasy','wager'].includes(theme))put('dunk',hit,.8);put('cheer',hit+.06,music?.7:1.1);
  // The building fills up under all of it.
  fetchSound('crowd').then(buffer=>{if(!buffer||gone)return;fans=ctx.createBufferSource();fans.buffer=buffer;fans.loop=true;fans.loopStart=.3;fans.loopEnd=6.3;fans.connect(room);fans.start(0,.3);const now=ctx.currentTime;room.gain.setValueAtTime(.02,now);room.gain.linearRampToValueAtTime(.16,Math.max(now+.1,hit));room.gain.setTargetAtTime(.24,hit,.2);room.gain.setTargetAtTime(.09,hit+1.4,.9);});
 }catch{/* no sound, the film still plays */}
 return()=>{gone=true;try{bus.gain.setTargetAtTime(0,ctx.currentTime,.14);window.setTimeout(()=>{try{fans?.stop();}catch{/* never started */}bus.disconnect();},1000);}catch{/* already closed */}};
}

// One listener gives every button in the app its sound. data-sfx picks another, or "none".
const pick=el=>{
 const own=el.closest('[data-sfx]')?.dataset.sfx;if(own)return own;const c=el.className?.baseVal??String(el.className||'');
 if(el.matches('input[type=checkbox]'))return el.checked?'on':'off';
 if(/close|back|skip|ghost|later/.test(c)||/^(close|back|cancel|menu)/i.test(el.getAttribute('aria-label')||''))return 'back';
 if(/ui-btn|-play\b|primary/.test(c))return 'go';
 if(el.closest('.ui-tabs,.ui-seg,nav,[role=tablist]'))return 'tab';
 return 'tap';
};
export function initSound(){
 const wake=()=>unlockSound();for(const type of ['pointerdown','touchend','keydown'])window.addEventListener(type,wake,{passive:true,capture:true});
 document.addEventListener('click',event=>{const el=event.target.closest?.('button,a[href],summary,input[type=checkbox],[role=button]');if(!el||el.disabled)return;const name=pick(el);if(name!=='none')sfx(name);},true);
 document.addEventListener('change',event=>{if(event.target.matches?.('select'))sfx('tab');},true);
}
