import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Gift,X} from 'lucide-react';
import {NY_CHANGED,NY_SHOW,newYearNow,nyWait} from '../lib/newYear.js';
import {createSparks} from '../lib/fireworks.js';
import {sfx} from '../lib/sound.js';
import {isCalm} from '../lib/motion.js';

const SEEN='courtside-ny-seen',seenOn=()=>{try{return localStorage.getItem(SEEN);}catch{return null;}},clockOf=ms=>{const s=Math.max(0,Math.ceil(ms/1000)),m=Math.floor(s/60);return Math.floor(m/60)?Math.floor(m/60)+':'+String(m%60).padStart(2,'0')+':'+String(s%60).padStart(2,'0'):m+':'+String(s%60).padStart(2,'0');};
// The event as it happens. Once a day it says hello, in the last hour of the year a clock counts down, and at midnight
// everything stops for ten seconds of numbers and a sky full of fireworks. Games keep running underneath.
export default function NewYear({onVault,ready=true}){
 const [ny,setNy]=useState(newYearNow),[left,setLeft]=useState(Infinity),[card,setCard]=useState(false),[show,setShow]=useState(null),timer=useRef(0),demo=useRef(0);
 useEffect(()=>{let gone=false;const look=()=>{if(gone)return;setNy(newYearNow());window.clearTimeout(timer.current);timer.current=window.setTimeout(look,Math.max(1000,Math.min(nyWait()+400,6*36e5)));};look();const wake=()=>{if(!document.hidden)look();};window.addEventListener(NY_CHANGED,look);document.addEventListener('visibilitychange',wake);return()=>{gone=true;window.clearTimeout(timer.current);window.removeEventListener(NY_CHANGED,look);document.removeEventListener('visibilitychange',wake);};},[]);
 useEffect(()=>{if(!ny||!ready)return;const id=ny.key+'-'+ny.day;if(seenOn()===id)return;const t=window.setTimeout(()=>{if(document.querySelector('.in,.cg,.up-layer'))return;try{localStorage.setItem(SEEN,id);}catch{/* private mode */}setCard(true);},900);return()=>window.clearTimeout(t);},[ny?.key,ny?.day,ready]);
 // The last hour. Ticks ten times a second near the end so the numbers land on the beat.
 useEffect(()=>{if(!ny?.eve)return;let id=0;const tick=()=>{const ms=ny.midnight-Date.now();setLeft(ms);if(ms<=10400&&ms>-3000)setShow(old=>old||{at:ny.midnight.getTime(),year:ny.year});id=window.setTimeout(tick,ms>36e5?Math.min(3e4,ms-36e5+50):ms>11000?1000-(ms%1000||0)+5:100);};tick();return()=>window.clearTimeout(id);},[ny?.key,ny?.eve]);
 useEffect(()=>{const play=()=>{demo.current=1;setShow({at:Date.now()+10200,year:newYearNow()?.year||new Date().getFullYear()+1});};window.addEventListener(NY_SHOW,play);return()=>window.removeEventListener(NY_SHOW,play);},[]);
 return createPortal(<>{ny?.eve&&left<36e5&&left>10400&&!show&&<div className="ny-clock" role="timer"><small>{ny.year} in</small><b>{clockOf(left)}</b></div>}
  {card&&ny&&<Hello ny={ny} onClose={()=>setCard(false)} onVault={onVault?()=>{setCard(false);onVault();}:null}/>}{show&&<Midnight key={show.at} {...show} onDone={()=>setShow(null)}/>}</>,document.body);
}
const boom=(kind,k)=>{if(kind==='burst')sfx('tom',0,.35+k*.35);};
function Sky({rate=1,big=1,loud=true}){const ref=useRef(null);useEffect(()=>{const s=createSparks(ref.current,{rate,big,sound:loud?boom:null});let raf=0,past=performance.now();const loop=now=>{raf=requestAnimationFrame(loop);s.step(Math.max(0,Math.min(.05,(now-past)/1000)));past=now;};raf=requestAnimationFrame(loop);window.addEventListener('resize',s.size);return()=>{cancelAnimationFrame(raf);window.removeEventListener('resize',s.size);s.close();};},[rate]);return <canvas className="ny-sky" ref={ref} aria-hidden="true"/>;}
function Hello({ny,onClose,onVault}){
 useEffect(()=>{sfx('match');const key=event=>{if(event.key==='Escape'){event.stopPropagation();onClose();}};window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);},[]);
 return <div className="ny-hello" role="dialog" aria-modal="true" aria-label="New Year’s event">{!isCalm()&&<Sky rate={1.15}/>}<button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><section>
  <h2>{ny.eve?<>New Year’s<br/>Eve</>:<>Happy<br/>New Year</>}</h2><strong aria-hidden="true">{String(ny.year).split('').map((n,i)=><i key={i} style={{'--i':i}}>{n}</i>)}</strong>
  <ul><li><b>2x credits and season XP</b><span>in HardwoodVault until January 2 is over</span></li><li><b>A free pack every day</b><span>New Year’s Eve, New Year’s Day and the day after</span></li><li><b>{ny.eve?'Midnight':'Your first win of '+ny.year}</b><span>{ny.eve?'Be here for the countdown':'gets you a Franchise Player pack'}</span></li></ul>
  {onVault?<button type="button" className="ui-btn" data-sfx="coin" onClick={onVault}><Gift size={19}/> Get today’s pack</button>:<button type="button" className="ui-btn" onClick={onClose}>Let’s go</button>}{onVault&&<button type="button" className="ui-btn ghost" onClick={onClose}>Not now</button>}</section></div>;
}
// Ten, nine, eight… and then the sky.
function Midnight({at,year,onDone}){
 const [n,setN]=useState(()=>Math.ceil((at-Date.now())/1000)),last=useRef(null);
 useEffect(()=>{const id=window.setInterval(()=>setN(Math.ceil((at-Date.now())/1000)),50);return()=>window.clearInterval(id);},[at]);
 useEffect(()=>{if(last.current===n)return;last.current=n;if(n>0&&n<=10)sfx(n>3?'tom':'kick',0,.8+(10-n)*.05);if(n===0){sfx('boom');sfx('cheer',.1,1.4);sfx('crash',.02);}if(n<=-14)onDone();},[n]);
 if(n>10)return null;return <div className={'ny-mid'+(n<=0?' on':'')} role="alert">{n<=0&&!isCalm()&&<Sky rate={3.2} big={1.25}/>}{n>0?<b className="ny-n" key={n}>{n}</b>:<div className="ny-title"><span>Happy New Year</span><strong>{String(year).split('').map((d,i)=><i key={i} style={{'--i':i}}>{d}</i>)}</strong></div>}{n<=0&&<button type="button" className="ny-skip" onClick={onDone}>Close</button>}</div>;
}
