// Every sound effect in the app. They are real recordings, cut from free libraries (see public/sounds/CREDITS.md), kept
// small and loaded after the first tap. If a file has not arrived yet, a simple stand-in is made on the spot, so nothing
// ever waits on a download.
const KEY='courtside-sound',BASE={on:true,volume:.6,intro:true},HOME='/sounds/',VERSION='1';
let prefs=null,ctx=null,out=null,hiss=null,crowd=null;
// name: [files, loudness, how much the pitch may wander]
const FILES={
 tap:['tap',.34],tab:['tab',.32],go:['go',.5],back:['back',.34],on:['on',.4],off:['off',.4],no:['no',.55],coin:['coin',.4],
 bounce:[['bounce1','bounce2','bounce3'],.5,.05],squeak:[['squeak1','squeak2','squeak3'],.13,.12],pass:['pass',.24,.08],catch:['catch',.36,.08],swish:['swish',.8,.05],rim:['rim',.62,.07],dunk:['dunk',1],block:['block',.8,.05],steal:['steal',.6,.05],
 perfect:['perfect',.42],cheer:['cheer',.62,.05],groan:['groan',.6,.05],buzzer:['buzzer',.5],whistle:['whistle',.4],win:['win',.9],lose:['lose',.8],
 rip:['rip',.6],flip:['flip',.5,.06],rare:['rare',.6],galaxy:['galaxy',1],whoosh:['whoosh',.6,.06],boom:['boom',1],match:['match',.8],
 kick:['kick',.9],tom:['tom',.8],snare:['snare',.55],crash:['crash',.5],roll:['roll',.55],crowd:['crowd',1],
};
const EARLY=['tap','tab','go','back','on','off','no','coin','boom','kick','snare','tom','crash','roll','cheer','whoosh'],loaded=new Map(),asked=new Map();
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
export function soundPrefs(){if(prefs)return prefs;try{const saved=JSON.parse(localStorage.getItem(KEY)||'{}');prefs={on:saved.on!==false,volume:Number.isFinite(saved.volume)?Math.max(0,Math.min(1,saved.volume)):BASE.volume,intro:saved.intro!==false};}catch{prefs={...BASE};}return prefs;}
export function setSoundPrefs(change){prefs={...soundPrefs(),...change};prefs.volume=Math.max(0,Math.min(1,Number(prefs.volume)||0));try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}if(out)out.gain.setTargetAtTime(prefs.on?prefs.volume:0,ctx.currentTime,.02);return prefs;}
function audio(){
 if(ctx)return ctx;const Kind=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Kind)return null;
 try{ctx=new Kind();out=ctx.createGain();out.gain.value=soundPrefs().on?soundPrefs().volume:0;const limit=ctx.createDynamicsCompressor();limit.threshold.value=-14;limit.ratio.value=8;out.connect(limit).connect(ctx.destination);
  hiss=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);const data=hiss.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;}catch{ctx=null;}
 return ctx;
}
// Browsers stay silent until the first tap. This wakes the sound up from inside one.
let warmed=false;
export function unlockSound(){const c=audio();if(c&&c.state!=='running')c.resume?.().catch(()=>{});if(c&&!warmed&&soundPrefs().on){warmed=true;loadSounds(EARLY).then(()=>loadSounds());}return c;}
export const soundReady=()=>Boolean(audio()&&ctx.state==='running');
export const waitingForTap=()=>soundPrefs().on&&Boolean(audio())&&ctx.state!=='running'&&!globalThis.navigator?.userActivation?.hasBeenActive;

function env(at,peak,attack,length){const g=ctx.createGain();g.gain.setValueAtTime(.0001,at);g.gain.linearRampToValueAtTime(peak,at+attack);g.gain.exponentialRampToValueAtTime(.0001,at+length);return g;}
function tone(at,from,to,length,peak,type='sine',attack=.004){const o=ctx.createOscillator(),g=env(at,peak,attack,length);o.type=type;o.frequency.setValueAtTime(from,at);o.frequency.exponentialRampToValueAtTime(Math.max(20,to),at+length);o.connect(g).connect(out);o.start(at);o.stop(at+length+.03);}
function noise(at,length,peak,filter,from,to=from,q=1,attack=.004){const b=ctx.createBufferSource(),f=ctx.createBiquadFilter(),g=env(at,peak,attack,length);b.buffer=hiss;b.loop=true;f.type=filter;f.Q.value=q;f.frequency.setValueAtTime(from,at);f.frequency.exponentialRampToValueAtTime(Math.max(40,to),at+length);b.connect(f).connect(g).connect(out);b.start(at,Math.random());b.stop(at+length+.03);}
const thump=(t,v=1)=>{tone(t,170,58,.13,.5*v);noise(t,.03,.16*v,'lowpass',900,300);};
const boom=(t,v=1)=>{tone(t,120,30,.9,.8*v,'sine',.002);noise(t,.5,.4*v,'lowpass',1400,120);};
const cheer=(t,length=1.6,v=1)=>{noise(t,length,.2*v,'bandpass',900,1500,.7,length*.22);noise(t+.05,length*.9,.1*v,'bandpass',2100,2700,1.1,length*.3);};
const horn=(t,notes,length,v=1)=>notes.forEach(f=>{tone(t,f,f*.995,length,.085*v,'sawtooth',.02);tone(t,f*1.005,f,length,.06*v,'square',.03);});
const clap=(t,v=1)=>{noise(t,.05,.3*v,'bandpass',1700,1500,1.6);noise(t+.018,.13,.26*v,'bandpass',1900,1300,1.2);};
// The stand-ins, only heard before the recordings have loaded.
const PLAY={
 tap:t=>{tone(t,560,390,.045,.16,'triangle');noise(t,.014,.1,'highpass',3200);},
 tab:t=>{tone(t,470,690,.06,.15,'triangle');noise(t,.012,.06,'highpass',4000);},
 go:t=>{thump(t,.8);tone(t+.05,392,588,.12,.15,'triangle');},
 back:t=>tone(t,430,250,.075,.17,'triangle'),
 on:t=>{tone(t,520,540,.05,.14,'triangle');tone(t+.055,780,800,.08,.14,'triangle');},
 off:t=>{tone(t,640,620,.05,.13,'triangle');tone(t+.055,420,400,.08,.13,'triangle');},
 no:t=>{tone(t,170,150,.11,.2,'square');tone(t+.12,140,120,.15,.2,'square');},
 coin:t=>{tone(t,990,990,.06,.12,'square');tone(t+.06,1320,1320,.2,.12,'square');},
 bounce:t=>thump(t,.42),squeak:t=>{const f=2100+Math.random()*900;tone(t,f,f*1.35,.07,.045,'sine',.012);},
 pass:t=>{noise(t,.09,.12,'bandpass',900,2200,1.2);},catch:t=>noise(t,.035,.14,'lowpass',1500,500),
 swish:t=>{noise(t,.2,.36,'highpass',2600,5200,.8,.02);noise(t+.05,.16,.14,'bandpass',1300,2600,1,.03);},
 rim:t=>{for(const [f,v] of [[523,.16],[1247,.1],[2093,.06]])tone(t,f,f*.985,.26,v,'triangle',.001);thump(t,.25);},
 dunk:t=>{boom(t,.7);for(const f of [392,911,1630])tone(t+.01,f,f*.97,.4,.13,'triangle',.001);cheer(t+.08,1.5,1);},
 block:t=>{noise(t,.07,.5,'bandpass',700,350,.9);thump(t,.8);},steal:t=>{noise(t,.05,.3,'bandpass',1500,900,1.4);tone(t+.04,660,990,.12,.14,'triangle');},
 perfect:t=>{tone(t,880,880,.09,.13,'triangle');tone(t+.07,1319,1319,.2,.13,'triangle');},
 cheer:t=>cheer(t,1.7),groan:t=>{noise(t,.9,.13,'bandpass',620,330,1.2,.12);},
 buzzer:t=>{for(const f of [233,235,349])tone(t,f,f,.95,.12,'sawtooth',.01);},whistle:t=>{for(let i=0;i<7;i++)tone(t+i*.03,2350+(i%2)*160,2380,.035,.09);},
 win:t=>{horn(t,[392,494,587],.2);horn(t+.2,[392,494,587],.16);horn(t+.38,[523,659,784],.9,1.1);cheer(t+.3,2.6,1.2);},
 lose:t=>{horn(t,[311,370],.3,.7);horn(t+.32,[262,311],.8,.7);},
 rip:t=>{for(let i=0;i<9;i++)noise(t+i*.03,.045,.18+.02*i,'bandpass',1500+i*260,2600+i*200,1.2);},
 flip:t=>{noise(t,.1,.18,'bandpass',800,3200,1);},rare:t=>{[659,784,988,1319].forEach((f,i)=>tone(t+i*.075,f,f,.4,.12,'triangle'));noise(t+.2,.8,.06,'highpass',6000);},
 galaxy:t=>{boom(t,.8);[523,659,784,1047,1319].forEach((f,i)=>tone(t+.08+i*.07,f,f,.9,.11,'triangle'));cheer(t+.3,2.2,1);},
 whoosh:t=>noise(t,.42,.26,'bandpass',300,2600,.9,.2),boom:t=>boom(t),
 match:t=>{horn(t,[440],.12);horn(t+.16,[440],.12);horn(t+.32,[587,740],.6,1.2);},
};
export const SOUND_NAMES=Object.keys(PLAY);
export function sfx(name,delay=0){if(!soundPrefs().on||!PLAY[name]||!unlockSound()||ctx.state==='suspended'&&!globalThis.navigator?.userActivation?.isActive)return;try{const at=ctx.currentTime+.005+delay;if(!play(name,at))PLAY[name](at);}catch{}}
// The arena behind a game: a real crowd that never stops. Returns a function that fades it out, and `lift` makes the
// building louder for a moment.
export function crowdBed(){
 if(!soundPrefs().on||!unlockSound())return()=>{};stopCrowd();const g=ctx.createGain();let b=null,gone=false;g.gain.value=0;g.connect(out);loadSounds(['bounce','squeak','swish','rim','pass','catch','dunk','block','steal','cheer','groan','buzzer','whistle','perfect']);
 fetchSound('crowd').then(buffer=>{if(!buffer||gone)return;b=ctx.createBufferSource();b.buffer=buffer;b.loop=true;b.loopStart=.3;b.loopEnd=6.3;b.connect(g);b.start(0,.3);g.gain.linearRampToValueAtTime(.12,ctx.currentTime+1.4);});
 const mine=crowd={lift(level=1){if(!b)return;const now=ctx.currentTime;g.gain.cancelScheduledValues(now);g.gain.setTargetAtTime(.12+.2*level,now,.12);g.gain.setTargetAtTime(.12,now+1.1,.9);},stop(){gone=true;const now=ctx.currentTime;g.gain.cancelScheduledValues(now);g.gain.setTargetAtTime(0,now,.25);try{b?.stop(now+1.6);}catch{}}};
 return()=>{if(crowd===mine)stopCrowd();else mine.stop();};
}
export const crowdLift=level=>{try{crowd?.lift(level);}catch{}};
function stopCrowd(){try{crowd?.stop();}catch{}crowd=null;}

// The openings. SLAM is when the title lands, the same moment as in Intro.jsx.
export function introSound(theme,slam,{music=false}={}){
 if(!soundPrefs().on||!unlockSound())return()=>{};
 const bus=ctx.createGain(),main=out;bus.gain.value=1;bus.connect(main);out=bus;
 try{
  const t=ctx.currentTime+.03,hit=t+slam,real=(name,at,gain,rate,stand)=>{if(!play(name,at,gain,rate,bus))stand?.(at);};
  if(theme==='boot'){[.55,1.1,1.5].forEach((at,i)=>real('tom',t+at,1.1-i*.2,1-i*.08,x=>thump(x,1.4-i*.3)));}
  else if(theme==='dev'){for(let i=0;i<13;i++)real('tap',t+i*.13,.9,1+i*.05,x=>tone(x,900+i*70,900+i*70,.03,.06,'square'));}
  else if(theme==='mynba')for(let i=0;i<10;i++)real('pass',t+i*.17,.9+i*.08,.8+i*.06,x=>noise(x,.24,.1,'bandpass',500+i*110,1700+i*180,1.4,.12));
  else if(theme==='myteam')for(let i=0;i<11;i++)real('flip',t+.12+i*.17,1,.9+i*.04,x=>noise(x,.12,.15,'bandpass',900,3600,1.1));
  else if(theme==='mycareer')for(let i=0;i<5;i++){real('bounce',t+i*.42,1.4,1,x=>thump(x,.8));real('bounce',t+i*.42+.2,.8,1,x=>thump(x,.5));}
  else for(let i=0;i<9;i++)real('kick',t+i*.18,.5+i*.05,1,x=>thump(x,.7));
  real('roll',hit-1.28,.9,1,x=>noise(x,1.25,.24,'bandpass',260,4200,.8,1.15));real('whoosh',hit-.5,.8,.9);
  real('boom',hit,1,1,x=>boom(x,1.15));real('crash',hit,.9,1);real('cheer',hit+.1,1,1,x=>cheer(x,2.6,1.1));
  // A short drumline carries the title when none of the listener's own songs are playing.
  if(!music){const beat=.4;for(let i=0;i<6;i++){const at=hit+.5+i*beat;real(i%2?'snare':'kick',at,1,1,x=>(i%2?clap:thump)(x,.95));if(i%2===0)real('tom',at+beat*.62,.6,1.1,x=>thump(x,.6));}real('tom',hit+.5+beat*5.5,.8,.9);real('crash',hit+.5+beat*6,.7,1.05);real('kick',hit+.5+beat*6,1,1);}
 }catch{}finally{out=main;}
 return()=>{try{bus.gain.setTargetAtTime(0,ctx.currentTime,.12);window.setTimeout(()=>bus.disconnect(),900);}catch{}};
}

// One listener gives every button in the app its sound. data-sfx picks another, or "none".
const pick=el=>{
 const own=el.closest('[data-sfx]')?.dataset.sfx;if(own)return own;const c=el.className?.baseVal??String(el.className||'');
 if(el.matches('input[type=checkbox]'))return el.checked?'on':'off';
 if(/close|back|skip|ghost|later/.test(c)||/^(close|back|cancel|menu)/i.test(el.getAttribute('aria-label')||''))return 'back';
 if(/ui-btn|mm-play|primary/.test(c))return 'go';
 if(el.closest('.ui-tabs,.ui-seg,nav,[role=tablist]'))return 'tab';
 return 'tap';
};
export function initSound(){
 const wake=()=>unlockSound();for(const type of ['pointerdown','touchend','keydown'])window.addEventListener(type,wake,{passive:true,capture:true});
 document.addEventListener('click',event=>{const el=event.target.closest?.('button,a[href],summary,input[type=checkbox],[role=button]');if(!el||el.disabled)return;const name=pick(el);if(name!=='none')sfx(name);},true);
 document.addEventListener('change',event=>{if(event.target.matches?.('select'))sfx('tab');},true);
}
