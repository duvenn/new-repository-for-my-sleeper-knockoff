import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Check,ChevronRight,GraduationCap,SkipForward} from 'lucide-react';
import Overlay from './Overlay.jsx';
import CourtStage from './CourtStage.jsx';
import {PauseMenu} from './VaultGame.jsx';
import {PadButton} from './Controls.jsx';
import {createCourt,fromHoop,giveBall,holder} from '../lib/court.js';
import {keyFor} from '../lib/controls.js';
import {useInput} from '../lib/gamepad.js';
import {sfx} from '../lib/sound.js';

// A practice on the real court, with the real controls. Each step waits until you've actually done it.
const LESSON=[
 {id:'move',side:'you',drill:'open',title:'Get to the ring',touch:<>Put your thumb anywhere on the <b>left side</b> and drag.</>,pad:b=><>Move with {b('lstick')}.</>,keys:k=><>Move with {k('up')}{k('left')}{k('down')}{k('right')}.</>,start:s=>{s.spot={x:18.5,y:22};},check:(s,m,me)=>near(me,s.spot)},
 {id:'sprint',side:'you',drill:'open',title:'Now sprint to the next one',touch:<>Drag <b>past the ring</b> around your thumb to sprint. It uses energy.</>,pad:b=><>Hold {b('rt')} to sprint. It uses energy.</>,keys:k=><>Hold {k('sprint')} to sprint. It uses energy.</>,start:s=>{s.spot={x:32,y:15};},check:(s,m,me)=>{if(me.sprint)m.ran=true;return near(me,s.spot)&&m.ran;}},
 {id:'shoot',side:'you',drill:'open',title:'Hit a jump shot',touch:<>Hold <b>Shoot</b> and let go when the bar is in the <b>green</b>.</>,pad:b=><>Hold {b('west')} and let go when the bar is in the <b>green</b>.</>,keys:k=><>Hold {k('shoot')} and let go when the bar is in the <b>green</b>.</>,on:(e,s,m)=>{if(e.kind==='shot'&&e.shot!=='layup'&&e.shot!=='dunk'){m.tip=e.timing==='perfect'?'Perfect.':e.timing==='good'?'Good release.':'A little '+(e.early?'early':'late')+'. Watch for the green.';if(['perfect','good'].includes(e.timing))m.done=true;}}},
 {id:'rim',side:'you',drill:'open',title:'Finish at the rim',touch:<>Sprint at the basket and tap <b>Shoot</b> when you’re close.</>,pad:b=><>Hold {b('rt')}, run at the basket and press {b('west')} when you’re close.</>,keys:k=><>Hold {k('sprint')}, run at the basket and press {k('shoot')} when you’re close.</>,on:(e,s,m)=>{if(e.kind==='make'&&['layup','dunk','euro','floater'].includes(e.shot))m.done=true;}},
 {id:'pass',side:'you',drill:'open',title:'Pass it twice',need:2,touch:<>Tap <b>Pass</b>. It goes to the teammate with the ring, so aim with your thumb.</>,pad:b=><>Press {b('south')}. It goes to the teammate with the ring, so aim with {b('lstick')}.</>,keys:k=><>Press {k('pass')}. It goes to the teammate with the ring, so aim with the arrows.</>,on:(e,s,m)=>{if(e.kind==='catch')m.n=(m.n||0)+1;}},
 {id:'moves',side:'you',drill:'soft',title:'Shake your man twice',need:2,touch:<>Flick <b>Move</b> left or right to cross him over. Flick it back to step back.</>,pad:b=><>Flick {b('rstick')} left or right to cross him over, or down to step back.</>,keys:k=><>{k('crossLeft')} crosses left, {k('crossRight')} crosses right, {k('stepBack')} steps back.</>,on:(e,s,m)=>{if(e.kind==='move'&&s.P[e.p].side==='you')m.n=(m.n||0)+1;}},
 {id:'screen',side:'you',drill:'soft',title:'Use a screen',touch:<>Tap <b>Screen</b>, wait for the big man, then run right past his shoulder.</>,pad:b=><>Press {b('lb')}, wait for the big man, then run right past his shoulder.</>,keys:k=><>Press {k('screen')}, wait for the big man, then run right past his shoulder.</>,on:(e,s,m)=>{if(e.kind==='set')m.tip='He’s set. Go.';if(e.kind==='screened')m.done=true;}},
 {id:'heat',side:'you',drill:'soft',title:'Heat up',touch:<>Good plays fill the orange bar. Yours is full, so tap <b>Heat up</b>.</>,pad:b=><>Good plays fill the orange bar. Yours is full, so press {b('rs')}.</>,keys:k=><>Good plays fill the orange bar. Yours is full, so press {k('heat')}.</>,start:s=>{for(const p of s.P)if(p.side==='you')p.heat=100;},tick:s=>{const me=s.P[s.ctrl];if(me.fire<=0&&me.side==='you')me.heat=100;},on:(e,s,m)=>{if(e.kind==='fire')m.done=true;}},
 {id:'guard',side:'cpu',drill:'soft',title:'Stay in front of him',touch:<>Hold <b>Guard</b> and slide with your thumb. Stay between him and the basket.</>,pad:b=><>Hold {b('lt')} and slide with {b('lstick')}. Stay between him and the basket.</>,keys:k=><>Hold {k('guard')} and slide. Stay between him and the basket.</>,tick:(s,m,dt)=>{const h=holder(s),me=s.P[s.ctrl];if(h&&h.side==='cpu'&&me.sliding&&Math.hypot(h.x-me.x,h.y-me.y)<7)m.held=(m.held||0)+dt;},share:m=>Math.min(1,(m.held||0)/2.2),check:(s,m)=>(m.held||0)>=2.2},
 {id:'block',side:'cpu',drill:'soft',title:'Get a hand up',touch:<>When he goes up to shoot, tap <b>Block</b>. Jump too early and it’s a foul.</>,pad:b=><>When he goes up to shoot, press {b('north')}. Jump too early and it’s a foul.</>,keys:k=><>When he goes up to shoot, press {k('block')}. Jump too early and it’s a foul.</>,on:(e,s,m)=>{const h=holder(s);if(e.kind==='block')m.done=true;if(e.kind==='jump'&&s.P[e.p].side==='you'&&h?.shot)m.up=true;if(e.kind==='miss'&&m.up)m.done=true;if(e.kind==='make'||e.kind==='miss'){m.tries=(m.tries||0)+1;if(m.up||m.tries>=3)m.done=true;m.up=false;}}},
];
const near=(p,spot)=>spot&&Math.hypot(p.x-spot.x,p.y-spot.y)<2.8;
export default function CourtSchool({you,cpu,tone='purple',mark='PRACTICE',onDone,onClose}){
 const game=useRef(null);if(!game.current){game.current=createCourt({you,cpu,target:9999,sharp:.12,mateSharp:.5,full:true,first:'you'});game.current.human={you:true};}
 const s=game.current,input=useInput(),[at,setAt]=useState(0),[good,setGood]=useState(false),[tip,setTip]=useState(''),[share,setShare]=useState(0),[paused,setPaused]=useState(false),[over,setOver]=useState(false),memory=useRef({}),moving=useRef(false),step=LESSON[at];
 useEffect(()=>{memory.current={};setTip('');setShare(0);setGood(false);moving.current=false;s.spot=null;for(const p of s.P)p.heat=p.fire=0;giveBall(s,step.side,step.drill);step.start?.(s);},[at]);
 const next=()=>{if(at+1<LESSON.length)setAt(at+1);else{setOver(true);sfx('win');onDone?.();}};
 const pass=()=>{if(moving.current)return;moving.current=true;s.spot=null;setShare(1);setGood(true);sfx('perfect');window.setTimeout(next,1150);};
 const settled=()=>{const m=memory.current;return m.done||step.need&&(m.n||0)>=step.need;};
 const hear=event=>{if(moving.current)return;step.on?.(event,s,memory.current);if(memory.current.tip)setTip(memory.current.tip);if(step.need)setShare((memory.current.n||0)/step.need);if(settled())pass();
  // Whenever the ball ends up with the wrong team, this drill starts over.
  else if(['inbound','check','rebound','steal','turnover'].includes(event.kind)&&s.side!==step.side||event.kind==='inbound')window.setTimeout(()=>{if(!moving.current){giveBall(s,step.side,step.drill);step.start?.(s);}},350);};
 useEffect(()=>{if(over||paused)return;let last=performance.now();const timer=window.setInterval(()=>{const now=performance.now(),dt=Math.min(.2,(now-last)/1000);last=now;if(moving.current||s.phase!=='live')return;const m=memory.current,me=s.P[s.ctrl];step.tick?.(s,m,dt);if(step.share)setShare(step.share(m));if(step.check?.(s,m,me))pass();},80);return()=>window.clearInterval(timer);},[at,over,paused]);
 const keyed=action=><kbd key={action}>{keyFor(input.layout,LESSON[at].side==='you'?'attack':'defense',action)}</kbd>,button=name=><PadButton key={name} name={name} icons={input.icons}/>;
 const text=input.device==='touch'?step.touch:input.device==='pad'?step.pad(button):step.keys(keyed);
 return <Overlay className={'cg cs ui-'+tone} onClose={()=>over?onClose():setPaused(on=>!on)} label="Practice">
  {!over?<><header className={'cs-card'+(good?' good':'')}><div className="cs-steps" aria-hidden="true">{LESSON.map((item,i)=><i key={item.id} className={i<at?'done':i===at?'now':''}/>)}</div><div className="cs-say" key={step.id} role="status">{good?<><h2><Check size={24}/> Nice</h2><p>{at+1<LESSON.length?'Next one.':'That’s everything.'}</p></>:<><h2>{step.title}</h2><p>{tip||text}</p></>}</div><button type="button" className="cs-skip" onClick={next} aria-label="Skip this step"><SkipForward size={19}/></button><span className="ui-bar"><i style={{width:Math.round(share*100)+'%'}}/></span></header>
   <CourtStage game={s} tone={tone} mark={mark} paused={paused} teams={{you:{colors:['#7a2fa8','#ffffff'],word:'YOU'},cpu:{colors:['#3b3b46','#ffffff'],word:'PRACTICE'}}} onEvent={hear} onOver={()=>{}}/>
   {paused&&<PauseMenu onResume={()=>setPaused(false)}><button type="button" className="ui-btn ghost" onClick={onClose}>Leave practice</button></PauseMenu>}</>
  :<div className="mg-final cs-end"><div className="won"><GraduationCap size={40}/><h2>You’re ready</h2><p>You can do this again any time from Play.</p></div><button type="button" className="ui-btn" onClick={onClose}>Let’s go <ChevronRight size={19}/></button></div>}
 </Overlay>;
}
