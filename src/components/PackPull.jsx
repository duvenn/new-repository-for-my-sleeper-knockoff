import React,{useEffect,useRef,useState} from 'react';
import {PackArt} from './MyTeamCards.jsx';
import {isCalm,runCanvas} from '../lib/motion.js';
import {createScene,SCENES} from '../lib/packScenes.js';
import {sfx} from '../lib/sound.js';

const HEAT=['#ffffff','#cf9468','#c5cedb','#f2c75c','#3fdc8d','#5a97ff','#ff4d6a','#b48cff','#62dfe8','#ff77d6','#fff0b0'];
const TEETH=26,zig=(from,to,base,size)=>Array.from({length:TEETH+1},(_,i)=>`${(from+(to-from)*i/TEETH).toFixed(2)}% ${(base+(i%2?size:-size)).toFixed(2)}%`);
const LOWER=`polygon(${zig(0,100,13,.55).join(',')},100% 100%,0 100%)`;
// You open it: drag across the top and it tears where your finger is. The pack, the tear and the light coming out of it
// are one object, so they always move together. The light warms up through the tiers and stops at your best card.
export function SealedPack({type,best,onOpen,go}){
 const box=useRef(null),torn=useRef(0),grip=useRef(null),auto=useRef(false),lean=useRef({x:0,y:0,tx:0,ty:0}),opened=useRef(onOpen),[out,setOut]=useState(false),state=useRef(false);opened.current=onOpen;
 const finish=()=>{if(state.current)return;state.current=true;setOut(true);sfx('whoosh');window.setTimeout(()=>opened.current(),isCalm()?60:780);};
 useEffect(()=>{if(go)auto.current=true;},[go]);
 useEffect(()=>{
  let frame=0,last=performance.now(),ripped=0;const el=box.current,lid=el.querySelector('.pp-lid'),rest=el.querySelector('.pp-rest'),calm=isCalm();
  const loop=now=>{
   frame=requestAnimationFrame(loop);const dt=Math.min(.05,(now-last)/1000);last=now;const l=lean.current;
   if(auto.current&&!state.current)torn.current=Math.min(1,torn.current+dt*(calm?9:1.7));
   const k=torn.current,idle=calm||grip.current?0:1;l.x+=((l.tx+Math.sin(now/900)*3.2*idle)-l.x)*Math.min(1,dt*9);l.y+=((l.ty+Math.sin(now/1250)*6*idle)-l.y)*Math.min(1,dt*9);
   el.style.setProperty('--rx',l.x.toFixed(2)+'deg');el.style.setProperty('--ry',l.y.toFixed(2)+'deg');el.style.setProperty('--sheen',(50+l.y*3.2).toFixed(1)+'%');el.style.setProperty('--tear',k.toFixed(4));
   el.style.setProperty('--heat',HEAT[Math.min(best+1,Math.floor(k*11.4))]);
   const at=k*100;lid.style.clipPath=`polygon(0 0,${at}% 0,${zig(0,at,13,.55).reverse().join(',')})`;lid.style.transformOrigin=`${at}% 13%`;rest.style.clipPath=`polygon(${at}% 0,100% 0,${zig(at,100,13,.55).reverse().join(',')})`;
   if(k-ripped>.14){if(!ripped)sfx('rip');ripped=k;}
   if(k>=1)finish();
  };
  frame=requestAnimationFrame(loop);return()=>cancelAnimationFrame(frame);
 },[]);
 const tilt=event=>{const r=box.current.getBoundingClientRect(),x=(event.clientX-r.left)/r.width-.5,y=(event.clientY-r.top)/r.height-.5;lean.current.ty=Math.max(-.7,Math.min(.7,x))*30;lean.current.tx=-Math.max(-.7,Math.min(.7,y))*20;return r;};
 const down=event=>{grip.current={x:event.clientX,from:torn.current,moved:0};try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* already gone */}tilt(event);};
 const move=event=>{const r=tilt(event),g=grip.current;if(!g)return;const dx=Math.abs(event.clientX-g.x);g.moved=Math.max(g.moved,dx);torn.current=Math.max(torn.current,Math.min(1,g.from+Math.max(0,dx-8)/(r.width*.86)));};
 const up=()=>{const g=grip.current;grip.current=null;lean.current.tx=lean.current.ty=0;if(g&&(g.moved<9||torn.current>.45))auto.current=true;};
 return <button type="button" className={'pp'+(out?' out':'')} data-sfx="none" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onPointerLeave={()=>{if(!grip.current)lean.current.tx=lean.current.ty=0;}} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();auto.current=true;}}} aria-label="Tear the pack open"><span className="pp-spot" aria-hidden="true"/>
  <span className="pp-pack" ref={box}><span className="pp-body"><span className="pp-beam" aria-hidden="true"/><span className="pp-low" style={{clipPath:LOWER}}><PackArt type={type}/><i/></span><span className="pp-leak" aria-hidden="true"/></span><span className="pp-rest"><PackArt type={type}/><i/></span><span className="pp-lid"><PackArt type={type}/><i/></span></span>
  <strong>{out?'\u00a0':'Swipe across the top to tear it'}</strong></button>;
}
// Plays one scene, tells you when to show the card, and keeps drawing a moment longer for whatever is still flying.
export function PullScene({id,info,onEnd,done}){
 const ref=useRef(null),ended=useRef(onEnd);ended.current=onEnd;
 useEffect(()=>{
  const scene=createScene(id,info),cues=[...SCENES[id].sounds];let t=0,over=false;
  return runCanvas(ref.current,(c,w,h,now,dt)=>{t+=dt;while(cues.length&&cues[0][0]<=t)sfx(cues.shift()[1]);c.globalAlpha=1;c.globalCompositeOperation='source-over';scene.draw(c,w,h,t);if(!over&&t>=scene.end){over=true;ended.current();}});
 },[]);
 return <canvas ref={ref} className={'po-scene'+(done?' done':'')} aria-hidden="true"/>;
}
