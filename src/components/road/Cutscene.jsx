import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ChevronRight} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import {createShow} from '../../lib/show3d.js';
import {floorOf} from '../../lib/courtView.js';
import {toneOf} from '../../lib/openings.js';
import {buildScene,lineTime} from '../../lib/scenes.js';
import {effectText} from '../../lib/roadLife.js';
import {isCalm,runJob} from '../../lib/motion.js';
import {sfx} from '../../lib/sound.js';

const PLACE='#0b0910';
// One scene, start to finish: the shots, a line under each, and a question at the end if it has one. Tap to move on.
export default function Cutscene({id,ctx,onDone}){
 const scene=useMemo(()=>buildScene(id,ctx),[]),canvas=useRef(null),paper=useRef(null),live=useRef({beat:0,at:0,t:0,dark:1,bits:[]}),[beat,setBeat]=useState(0),[picked,setPicked]=useState(null),[asking,setAsking]=useState(false),[flat,setFlat]=useState(false),ended=useRef(false),team=ctx.team||ctx.save.team;
 const end=()=>{if(ended.current)return;ended.current=true;onDone(picked?.does||null);},lines=scene.beats,line=lines[beat],latest=useRef(null);
 const next=()=>{if(picked){end();return;}if(asking)return;if(beat+1<lines.length){live.current.beat=beat+1;live.current.at=0;setBeat(beat+1);}else if(scene.ask)setAsking(true);else end();};latest.current={next,beat,hold:asking||Boolean(picked)};
 const answer=row=>{sfx('go');setPicked(row);setAsking(false);};
 useEffect(()=>{if(line?.sound)sfx(line.sound,0,1.2);},[beat]);
 // Lines move on by themselves once there was time to read them. The question waits for you.
 useEffect(()=>{if(asking||picked)return;const calm=isCalm();const timer=window.setTimeout(()=>latest.current.next(),(lineTime(line)+(beat+1===lines.length&&scene.ask?-.8:.4))*1000*(calm?1.4:1));return()=>window.clearTimeout(timer);},[beat,asking,picked]);
 useEffect(()=>{
  const node=canvas.current,s=live.current,base=toneOf('mycareer'),show=createShow(node,{tone:team?floorOf(team,base):base,mark:team||'PROSPECT',cast:scene.cast,venue:scene.venue,origin:scene.origin,time:scene.time,slowAt:.045});if(!show){setFlat(true);return;}
  for(const [name,list] of Object.entries(scene.props||{}))show.arena.prop(name,list);const calm=isCalm(),c=scene.confetti&&!calm?paper.current.getContext('2d'):null;
  const draw=(now,dt)=>{
   if(document.hidden)return;const step=Math.min(.05,Math.max(0,dt));s.t+=step;s.at+=step;s.dark=Math.max(0,s.dark-step*1.7);const time=calm?1.2:s.t,at=calm?1.2:s.at,b=s.beat,f=scene.view(time,b,at),shot=lines[b].cam(at,at),aspect=show.w/Math.max(1,show.h)||1;
   // A phone held upright gets a wider lens, and the people sit above the words.
   const d=Math.hypot(...shot.eye.map((v,i)=>v-shot.look[i])),half=Math.min(1.02,Math.max(Math.tan((shot.tall||.62)/2),shot.need/(d*aspect))),drop=d*half*(aspect<.9?.3:.16),props=[...(f.props||[])];
   if(f.trophy!==undefined&&f.trophy!==null){const h=show.actors[f.trophy]?.hands,who=show.actors[f.trophy];if(h){const [L,R]=h;props.push({name:'trophy',x:(L[0]+R[0])/2,y:(L[1]+R[1])/2,z:(L[2]+R[2])/2-.28,turn:Math.atan2(who.fy,who.fx)-Math.PI/2});}}
   const cam=show.frame(step,{...f,eye:shot.eye,look:[shot.look[0],shot.look[1],shot.look[2]-drop],fov:Math.atan(half)*2,props,shade:Math.max(f.shade||0,s.dark),show:Math.max(f.show||0,s.dark),flash:calm?0:f.flash||0});if(!cam&&show.arena.lost){setFlat(true);return;}
   if(c){const p=paper.current,k=Math.min(1.5,window.devicePixelRatio||1);if(p.width!==Math.round(show.w*k)){p.width=Math.round(show.w*k);p.height=Math.round(show.h*k);}c.setTransform(k,0,0,k,0,0);c.clearRect(0,0,show.w,show.h);while(s.bits.length<90)s.bits.push({x:Math.random()*show.w,y:-Math.random()*show.h,v:70+Math.random()*90,a:Math.random()*6,s:3+Math.random()*5,c:scene.confetti[s.bits.length%scene.confetti.length]});for(const q of s.bits){q.y+=q.v*step;q.a+=step*4;if(q.y>show.h+10){q.y=-10;q.x=Math.random()*show.w;}c.save();c.translate(q.x+Math.sin(q.a)*9,q.y);c.rotate(q.a);c.scale(1,Math.cos(q.a*1.7));c.fillStyle=q.c;c.fillRect(-q.s/2,-q.s,q.s,q.s*1.7);c.restore();}}
  };
  const stop=runJob({draw,resize:()=>show.size()}),fit=new ResizeObserver(()=>show.size());fit.observe(node);return()=>{stop();fit.disconnect();show.close();};
 },[]);
 return <Overlay className="cut ui-lime" onClose={end} label={'Cutscene'}><div className={'cut-stage'+(flat?' flat':'')} style={{'--team':team?floorOf(team).paint||PLACE:'#2c4712'}} onClick={next}><canvas ref={canvas} aria-hidden="true"/>{scene.confetti&&<canvas ref={paper} className="cut-paper" aria-hidden="true"/>}<i aria-hidden="true"/><i aria-hidden="true"/></div>
  <button type="button" className="cut-skip" onClick={end}>Skip</button>
  <div className="cut-words" aria-live="polite">{picked?<div className="cut-line" key="after"><p>{picked.after}</p>{effectText(picked.does)&&<small>{effectText(picked.does)}</small>}<button type="button" className="ui-btn" onClick={end}>Continue</button></div>
   :asking?<div className="cut-ask" key="ask">{line.who&&<b>{line.who}</b>}<p>{line.text}</p>{scene.ask.map(row=><button type="button" key={row.say} onClick={()=>answer(row)}><span>{row.say}</span><small>{effectText(row.does)}</small></button>)}</div>
   :<button type="button" className="cut-line" key={beat} onClick={next}>{line.who&&<b>{line.who}</b>}<p>{line.text}</p><ChevronRight size={20} aria-hidden="true"/></button>}</div></Overlay>;
}
