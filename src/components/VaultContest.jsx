import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Pause,Play,Trophy,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {PauseMenu} from './VaultGame.jsx';
import {cardRating} from '../lib/myteamRules.js';
import {FINALISTS,GREEN,PERFECT_ROUND,RACK_IDS,ROUND_TIME,STATIONS,contestPay,createRound,fieldFor,greenOf,letGo,press,simRound,skillFor,stepRound,worthOf} from '../lib/threes.js';
import {TIMINGS,timingOf} from '../lib/court.js';
import {createShow} from '../lib/show3d.js';
import {perform} from '../lib/actors.js';
import {shapes} from '../lib/shapes.js';
import {kitFor} from '../lib/vaultKit.js';
import {crowdBed,crowdLift,sfx} from '../lib/sound.js';
import {holdMusic} from '../lib/introSong.js';
import {claimPad,padNow} from '../lib/gamepad.js';
import {isCalm} from '../lib/motion.js';
import {casterFor} from '../lib/commentary.js';
import {courtOf} from '../lib/places.js';

const OUT=courtOf('park','cocoa'),TONE={paint:'#3d1c5e',you:'#c57bff',cpu:'#ffb37a',glow:'#a04be8',ink:'#120a1b',fans:'#7a2fa8',fans2:'#ffffff'},last=name=>String(name).split(' ').slice(1).join(' ')||name;
const FACING=STATIONS.map(s=>Math.atan2(5.3-s.y,25-s.x)),SKIN={money:{skin:[.93,.9,.84],seam:[.48,.18,.75]},deep:{skin:[.42,.95,.5],seam:[.05,.2,.08]},plain:{}};
// The racks: a frame on wheels beside each spot. The balls on them are drawn one by one, so they run out.
const rackAt=i=>{const s=STATIONS[i],a=FACING[i],side=s.x<25?-1:1,back=s.deep?0:2.1;return s.deep?{x:s.x-Math.cos(a)*.4+side*1.9,y:s.y+.8,turn:0,deep:true}:{x:s.x+Math.sin(a)*back*(s.x===25||Math.abs(s.x-25)<1?1:side),y:s.y-Math.cos(a)*back*(s.x===25||Math.abs(s.x-25)<1?1:side),turn:a};};
const rackBall=(i,b)=>{const r=rackAt(i),off=(b-2)*.86;return r.deep?[r.x,r.y,3.35]:[r.x+Math.cos(r.turn)*off,r.y+Math.sin(r.turn)*off,3.28];};
function rackMesh(){const s=shapes(),steel=[.62,.63,.68,1],dark=[.12,.11,.15,1];for(const x of [-2.2,2.2])s.box(x-.09,x+.09,-.5,.5,0,2.86,dark);for(const y of [-.32,.32])s.box(-2.3,2.3,y-.05,y+.05,2.82,2.94,steel);s.box(-2.3,2.3,-.42,.42,1.2,1.3,steel);s.box(-2.3,2.3,.44,.47,1.45,2.6,[.5,.25,.78,1]);return s.list;}
function standMesh(){const s=shapes();s.post([0,0,0],[0,0,2.86],.16,.12,[.15,.15,.18,1],8).post([0,0,0],[0,0,.16],.9,.8,[.15,.15,.18,1],10).post([0,0,2.8],[0,0,2.98],.3,.36,[.36,.95,.45,1],10);return s.list;}

// Road to the Ring borrows it for All-Star weekend, with its own shooters, uniform, colors and prize.
export default function VaultContest({card,library,photoFor,kit='OWN',onFinish,onClose,credit=1,outside=false,rivals=null,wearing=null,prize=null,tone=TONE,mark='3-POINT',theme='ui-purple',title='Three-point contest'}){
 const field=useMemo(()=>(rivals||fieldFor(library,card)).map(row=>({card:row,name:row.player.name,photo:row.player.headshotUrl,skill:skillFor(row),rounds:[]})),[]),me=useMemo(()=>({card,name:card.player.name,photo:photoFor(card),skill:skillFor(card),you:true,rounds:[]}),[]);
 const [stage,setStage]=useState('pick'),[money,setMoney]=useState('top'),[final,setFinal]=useState(false),[ui,setUi]=useState({score:0,left:ROUND_TIME,station:0,ball:0,phase:'ready',streak:0}),[word,setWord]=useState(null),[paused,setPaused]=useState(false),[result,setResult]=useState(null),[board,setBoard]=useState([]),[flat,setFlat]=useState(false);
 const gl=useRef(null),bar=useRef(null),round=useRef(null),held=useRef(false),pausedRef=useRef(false),stageRef=useRef(stage),paid=useRef(false),caster=useRef(null);pausedRef.current=paused;stageRef.current=stage;
 useEffect(()=>holdMusic(),[]);
 useEffect(()=>{caster.current=casterFor({mode:'contest'});return()=>caster.current?.close();},[]);
 const down=()=>{const r=round.current;if(!r||pausedRef.current||held.current)return;held.current=true;press(r);},up=()=>{const r=round.current;if(!held.current)return;held.current=false;if(r)land(letGo(r));};
 const land=shot=>{if(!shot)return;sfx('pass',0,.7);setWord({id:shot.id,when:timingOf(shot.off,shot.win),worth:shot.worth,made:null});const r=round.current;r.air=(r.air||[]).concat({...shot,t:0,dur:.74+(shot.deep?.12:0)});};
 useEffect(()=>{
  if(stage!=='live')return;const r=round.current,quiet=crowdBed(),people=[{card,kit:wearing||kitFor(kit,card)}],show=createShow(gl.current,{tone,mark,cast:people,slowAt:.03,...(outside?{venue:'park',origin:[OUT.x,OUT.y],court:OUT.id}:{})});let raf=0,past=performance.now(),t=0,cam=null,nets={far:{flick:0,pull:0,lit:0,x:0,y:0}},shotStyle=null,was={},ended=0,cheer=.25,ui2='';
  if(show){show.arena.prop('rack',rackMesh());show.arena.prop('stand',standMesh());}else setFlat(true);
  const free=claimPad(()=>!pausedRef.current),fit=new ResizeObserver(()=>show?.size());fit.observe(gl.current);
  const loop=now=>{
   raf=requestAnimationFrame(loop);const dt=Math.max(0,Math.min(.05,(now-past)/1000));past=now;if(document.hidden||pausedRef.current)return;t+=dt;const pad=padNow();if(pad){const d=pad.down;if((d.west||d.south)&&!(was.west||was.south))down();if(!(d.west||d.south)&&(was.west||was.south))up();was={...d};}
   const before=r.log.length;if(held.current&&r.phase==='set')press(r);stepRound(r,dt);if(r.log.length>before){held.current=false;land(r.log.at(-1));}
   if(r.phase!=='ready'&&r.left<10&&Math.ceil(r.left+dt)!==Math.ceil(r.left)&&!r.over)sfx('tab');
   for(const b of r.air||[]){b.t+=dt;if(!b.done&&b.t>=b.dur){b.done=true;if(b.made){sfx('swish');nets.far.flick=1;crowdLift(b.worth>1?.9:.5);cheer=b.worth>1?1:.7;if(b.timing==='perfect')sfx('perfect',.05,.6);}else{sfx('rim');nets.far.x=(Math.random()-.5)*.4;}setWord(w=>w&&w.id===b.id?{...w,made:b.made}:w);caster.current?.contest(b,r);}}r.air=(r.air||[]).filter(b=>b.t<b.dur+.7);
   nets.far.flick=Math.max(0,nets.far.flick-dt*3);nets.far.x*=Math.exp(-dt*6);cheer=Math.max(.22,cheer-dt*.5);
   const s=STATIONS[r.at],shooting=r.phase==='shoot',a=Math.atan2(5.3-r.y,25-r.x),vx=r.phase==='go'&&r.moving?(s.x-r.x)/(Math.hypot(s.x-r.x,s.y-r.y)||1)*15:0,vy=r.phase==='go'&&r.moving?(s.y-r.y)/(Math.hypot(s.x-r.x,s.y-r.y)||1)*15:0;
   if(show){
    if(r.phase==='grab'&&r.was!=='grab')perform(show.actors[0],'grabrack',.3,{side:r.x<25?1:-1});if(r.was==='shoot'&&!shooting&&r.log.length)perform(show.actors[0],'follow',.5);r.was=r.phase;shotStyle=shooting?{kind:'jump',t:r.meter*.7,dur:.7}:null;
    const wide=show.w/show.h<.8,back=wide?15.5:13,side=r.x<25?1:-1,near=Math.abs(r.x-25)<8?0:1,want={eye:[r.x-Math.cos(a)*back+Math.sin(a)*side*-3.6*(near||.35),r.y-Math.sin(a)*back+Math.cos(a)*side*3.6*(near||.35),wide?8.4:6.6],look:[r.x+(25-r.x)*.46,r.y+(5.3-r.y)*.46,wide?4.6:6]};
    want.eye[0]=Math.max(-11,Math.min(61,want.eye[0]));const k=cam?1-Math.exp(-dt*3.4):1;cam=cam?{eye:cam.eye.map((v,i)=>v+(want.eye[i]-v)*k),look:cam.look.map((v,i)=>v+(want.look[i]-v)*k)}:want;
    const balls=[];STATIONS.forEach((q,i)=>{if(Math.abs(i-r.at)>2&&wide)return;for(let b=0;b<q.balls;b++){if(i<r.at||i===r.at&&(b<r.ball||b===r.ball&&(r.phase==='set'||shooting)))continue;const [x,y,z]=rackBall(i,b),n=worthOf(q,b,r.money);balls.push({x,y,z,r:.38,...SKIN[n===3?'deep':n===2?'money':'plain']});}});
    for(const b of r.air){const from=[b.x+(25-b.x)*.04,b.y+(5.3-b.y)*.04,8.7],u=Math.min(1,b.t/b.dur),off=b.made?0:(b.off<0?-.62:.62),tx=25+off*Math.cos(FACING[b.station]),ty=5.3+off*Math.sin(FACING[b.station]);let x=from[0]+(tx-from[0])*u,y=from[1]+(ty-from[1])*u,z=from[2]+(10.2-from[2])*u+Math.sin(u*Math.PI)*(b.deep?11.5:9.6);if(b.t>b.dur){const q=b.t-b.dur;if(b.made)z=9.8-q*9;else{x+=off*q*9;y+=q*7;z=10.6+q*6-q*q*22;}}balls.push({x,y,z,r:.4,...SKIN[b.worth===3?'deep':b.money?'money':'plain']});}
    show.frame(dt,{eye:cam.eye,look:cam.look,fov:wide?.86:.72,cheer,nets,balls,people:[{x:r.x,y:r.y,vx,vy,ball:r.phase==='set'||shooting,inbound:false,look:{x:25,y:5.3},shot:shotStyle,mood:r.over?'dead':null,...(r.phase==='set'&&!shooting?{pose:'hold',lean:0}:{}),ballLook:SKIN[s.deep?'deep':worthOf(s,r.ball,r.money)===2?'money':'plain']}],props:STATIONS.map((q,i)=>{const p=rackAt(i);return {name:q.deep?'stand':'rack',x:p.x,y:p.y,turn:p.turn};}),marks:[{x:s.x,y:s.y,r:1.9,kind:1,color:s.deep?'#5dff7c':'#c57bff'}],flash:0});
   }
   if(bar.current){bar.current.style.setProperty('--fill',Math.min(1.2,r.meter)/1.2);bar.current.classList.toggle('on',shooting);}
   const key=[r.score,Math.ceil(r.left),r.at,r.ball,r.phase==='ready',r.streak].join();if(key!==ui2){ui2=key;setUi({score:r.score,left:r.left,station:r.at,ball:r.ball,phase:r.phase,streak:r.streak});}
   if(r.over&&(ended+=dt)>1.5&&!r.told){r.told=true;finishRound(r);}
  };
  raf=requestAnimationFrame(loop);const key=event=>{if(event.repeat)return;if(event.code==='Space'||event.code==='KeyE'||event.key==='Enter'){event.preventDefault();event.type==='keydown'?down():up();}};window.addEventListener('keydown',key);window.addEventListener('keyup',key);const lift=()=>up();window.addEventListener('pointerup',lift);window.addEventListener('pointercancel',lift);
  return()=>{cancelAnimationFrame(raf);free();fit.disconnect();show?.close();quiet();window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('pointerup',lift);window.removeEventListener('pointercancel',lift);};
 },[stage]);
 const start=last1=>{held.current=false;round.current=createRound({skill:me.skill,money});setFinal(last1);setWord(null);setUi({score:0,left:ROUND_TIME,station:0,ball:0,phase:'ready',streak:0});setStage('live');};
 const finishRound=r=>{sfx('buzzer');me.rounds.push(r.score);const list=final?field.filter(row=>row.in):field;for(const row of list)row.rounds.push(simRound(row.skill,Math.random,RACK_IDS[Math.floor(Math.random()*5)]).score);const n=me.rounds.length-1,rows=[me,...list].map(row=>({name:row.name,photo:row.photo,you:Boolean(row.you),score:row.rounds[n]??0,row})).sort((a,b)=>b.score-a.score||(a.you?-1:1));setBoard(rows);
  const place=rows.findIndex(row=>row.you)+1;if(!final&&place<=FINALISTS){rows.slice(0,FINALISTS).forEach(q=>{q.row.in=true;});setStage('through');sfx('win');}else settle(final?place:place,Math.max(...me.rounds));};
 const settle=(place,best)=>{if(paid.current)return;paid.current=true;const credits=contestPay(best,final?place:Math.max(4,place))*credit;setResult({place,credits,best,final});setStage('over');sfx(final&&place===1?'win':'lose');onFinish({score:best,place:final?place:Math.max(4,place),credits});};
 const s=STATIONS[ui.station],win=greenOf(me.skill);
 return <Overlay className={'tp3 cg '+theme} onClose={()=>stage==='live'?setPaused(on=>!on):onClose()} label="Three-point contest">
  {stage==='pick'&&<div className="cg-ready tp3-ready"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>{title}</h2><p>{ROUND_TIME} seconds a round. Eight shooters, the top three play a final.</p>
   <div className="tp3-field">{[me,...field].map(row=><span key={row.name} className={row.you?'you':''}><CardPhoto url={row.photo} name={row.name}/><b>{last(row.name)}</b></span>)}</div>
   <h3>Where do you want your money rack?</h3><div className="ui-seg tp3-money" role="group" aria-label="Money rack">{RACK_IDS.map(id=>{const q=STATIONS.find(row=>row.id===id);return <button type="button" key={id} className={money===id?'active':''} aria-pressed={money===id} onClick={()=>setMoney(id)}>{q.name}</button>;})}</div><p className="tp3-rules"><i className="plain"/>1 point <i className="money"/>2 points <i className="deep"/>3 points</p>
   <button type="button" className="ui-btn" data-sfx="whistle" onClick={()=>start(false)}>Start round one</button></div>}
  {stage==='live'&&<><canvas className="tp3-gl" ref={gl} aria-hidden="true"/>{flat&&<div className="tp3-flat"><CardPhoto url={me.photo} name={me.name}/><b>{s.name}</b></div>}<header className="tp3-top"><span><small>{final?'Final':'Round one'}</small><b key={ui.score}>{ui.score}</b></span><strong className={ui.left<=10?'last':''}>{Math.ceil(ui.left)}</strong><button type="button" onClick={()=>setPaused(true)} aria-label="Pause"><Pause size={19}/></button></header>
   <ol className="tp3-racks" aria-hidden="true">{STATIONS.map((q,i)=><li key={q.id} className={(i===ui.station?'now':i<ui.station?'gone':'')+(q.deep?' deep':'')}>{Array.from({length:q.balls},(_,b)=>{const shot=round.current?.log.find(row=>row.station===i&&row.ball===b),n=worthOf(q,b,round.current?.money);return <i key={b} className={(n===3?'deep ':n===2?'money ':'')+(shot?shot.made?'hit':'miss':'')}/>;})}</li>)}</ol>
   {word&&<div className={'tp3-word '+(word.made===null?'':word.made?'made':'missed')} key={word.id}><small>{TIMINGS[word.when]}</small>{word.made!==null&&<b>{word.made?'+'+word.worth:'No good'}</b>}</div>}
   {ui.streak>=4&&<p className="tp3-hot">{ui.streak} in a row</p>}
   <button type="button" className="tp3-shoot" data-sfx="none" onPointerDown={event=>{event.preventDefault();try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* gone */}down();}} onContextMenu={event=>event.preventDefault()}><span className="tp3-meter" ref={bar} style={{'--at':GREEN/1.2,'--win':win/1.2}}><i/><u/></span><b>{ui.phase==='ready'?'Tap to start':s.deep?'Deep ball, 3 points':worthOf(s,ui.ball,money)===2?'Money ball':'Hold, let go on green'}</b></button>
   {paused&&<PauseMenu onResume={()=>setPaused(false)}><button type="button" className="ui-btn ghost" onClick={onClose}>Leave the contest</button></PauseMenu>}</>}
  {(stage==='through'||stage==='over')&&<div className="mg-final tp3-end"><div className={stage==='through'||result?.final&&result.place===1?'won':'lost'}><Trophy size={34}/><h2>{stage==='through'?'You’re in the final':result.final?result.place===1?'You win it':result.place===2?'Second place':'Third place':'Out in round one'}</h2><strong>{board.find(row=>row.you)?.score} <small>of {PERFECT_ROUND}</small></strong>{stage==='over'&&<p>{prize?prize(result):'+'+result.credits.toLocaleString()+' credits'}</p>}</div>
   <ol className="vc-board">{board.map((row,i)=><li key={row.name+i} className={(row.you?'you':'')+(stage==='through'&&i<FINALISTS?' next':'')}><CardPhoto url={row.photo} name={row.name}/><b>{row.name}</b><strong>{row.score}</strong></li>)}</ol>
   {stage==='through'?<button type="button" className="ui-btn" data-sfx="whistle" onClick={()=>start(true)}><Play size={18}/> Play the final</button>:<button type="button" className="ui-btn" onClick={onClose}>Done</button>}</div>}
 </Overlay>;
}
export function ContestPicker({cards,photoFor,onPick,onClose}){
 return <Overlay className="ui-sheet-layer ui-purple" onClose={onClose} closeOnBackdrop label="Choose a shooter"><section className="ui-sheet"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>Choose your shooter</h2><p>A better three-point rating means a wider green.</p><div className="mt-picker">{[...cards].sort((a,b)=>skillFor(b)-skillFor(a)).map(card=><button type="button" key={card.id} className={'tier-'+card.rarity.toLowerCase()} onClick={()=>onPick(card)}><CardPhoto url={photoFor(card)} name={card.player.name}/><span><b>{card.player.name}</b><small>{Math.round(skillFor(card))} from three</small></span><strong>{cardRating(card)}</strong></button>)}</div></section></Overlay>;
}
