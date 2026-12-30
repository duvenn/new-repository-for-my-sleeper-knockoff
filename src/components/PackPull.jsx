import React,{useEffect,useRef,useState} from 'react';
import {PackArt} from './MyTeamCards.jsx';
import {isCalm,runCanvas} from '../lib/motion.js';
import {createScene,SCENES} from '../lib/packScenes.js';
import {crowdBed,sfx} from '../lib/sound.js';
import {RARITIES,RARITY_ORDER} from '../lib/rarity.js';
import {WALKOUTS,createShow} from '../lib/show3d.js';
import {kitsFor} from '../lib/looks.js';
import {TEAM_COLORS} from '../lib/teamColors.js';

const HEAT=['#ffffff',...RARITY_ORDER.map(name=>RARITIES[name].color)];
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
   el.style.setProperty('--heat',HEAT[Math.min(best+1,Math.floor(k*(HEAT.length+.4)))]);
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
export function PullScene(props){return SCENES[props.id].show?<Walkout {...props}/>:<DrawnScene {...props}/>;}
const inkOn=(c,text,x,y,size,color)=>{c.font='italic 800 '+size+'px "Barlow Condensed","Arial Narrow",sans-serif';c.textAlign='center';c.textBaseline='middle';c.lineJoin='round';c.strokeStyle='#050407c4';c.lineWidth=size*.13;c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y);};
// The three rarest cards walk out in 3D. Without WebGL they get the lights-out scene instead.
function Walkout({id,info,card,onEnd,done}){
 const gl=useRef(null),top=useRef(null),ended=useRef(onEnd),[flat,setFlat]=useState(false);ended.current=onEnd;
 useEffect(()=>{
  const colors=TEAM_COLORS[card.player.team]||['#2a2a38','#ffffff'],[kit]=kitsFor({colors,word:info.nick},{colors:['#ffffff','#111111']}),show=createShow(gl.current,{tone:{paint:'#17141f',you:info.tier,cpu:'#ffffff',glow:info.tier,ink:'#0b0910'},mark:'HARDWOOD',cast:[{card,kit,as:'mystery'}]});
  if(!show){setFlat(true);return;}
  // Until the lights come on he is nobody: no face, no name, no number and nobody's colors.
  show.prepare(card,kit);show.unmask=()=>{show.unmask=null;show.change(0,card,kit);};
  const scene=SCENES[id],play=WALKOUTS[id](show),cues=[...scene.sounds],words=[String(info.ovr),info.nick.toUpperCase(),info.position],quiet=crowdBed();let t=0,over=false;
  const resize=()=>show.size();window.addEventListener('resize',resize);
  const stop=runCanvas(top.current,(c,w,h,now,dt)=>{
   t+=dt;while(cues.length&&cues[0][0]<=t)sfx(cues.shift()[1]);show.frame(dt,play(t,dt));c.clearRect(0,0,w,h);
   // One clue at a time, big, then all three stay up small.
   scene.beats.forEach((b,i)=>{const q=t-b,next=(scene.beats[i+1]??scene.end-.55)-b;if(q<0)return;const come=Math.min(1,q/.16),leave=Math.max(0,Math.min(1,(q-next+.18)/.18)),big=Math.min(w*(i===1?.21:.42),h*.24);if(leave<1){c.globalAlpha=come*(1-leave);const text=words[i];c.font='italic 800 '+big+'px "Barlow Condensed","Arial Narrow",sans-serif';const wide=c.measureText(text).width,size=wide>w*.9?big*w*.9/wide:big;inkOn(c,text,w/2+(1-come)*w*.3-leave*w*.35,h*.17,size,i===1?'#ffffff':info.tier);}});
   c.globalAlpha=1;if(!over&&t>=scene.end){over=true;ended.current();}
  });
  return()=>{stop();quiet();window.removeEventListener('resize',resize);show.close();};
 },[]);
 return flat?<DrawnScene id="lights" info={info} onEnd={onEnd} done={done}/>:<><canvas ref={gl} className={'po-scene po-3d'+(done?' done':'')} aria-hidden="true"/><canvas ref={top} className={'po-scene'+(done?' done':'')} aria-hidden="true"/></>;
}
function DrawnScene({id,info,onEnd,done}){
 const ref=useRef(null),ended=useRef(onEnd);ended.current=onEnd;
 useEffect(()=>{
  const scene=createScene(id,info),cues=[...SCENES[id].sounds];let t=0,over=false;
  return runCanvas(ref.current,(c,w,h,now,dt)=>{t+=dt;while(cues.length&&cues[0][0]<=t)sfx(cues.shift()[1]);c.globalAlpha=1;c.globalCompositeOperation='source-over';scene.draw(c,w,h,t);if(!over&&t>=scene.end){over=true;ended.current();}});
 },[]);
 return <canvas ref={ref} className={'po-scene'+(done?' done':'')} aria-hidden="true"/>;
}
