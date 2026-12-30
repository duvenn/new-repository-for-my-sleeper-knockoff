import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {openShow} from '../lib/show3d.js';
import {whoIsAt} from '../lib/sets.js';
import {isCalm,runJob} from '../lib/motion.js';

// The arena, live, inside a page. `cast` is who stands in it, `set` says where they stand and where the camera goes
// (see sets.js). Changing either one takes the lights down for a blink, so nobody ever slides across the floor.
// Drag sideways to look around. Tags are real buttons that follow the players' heads.
const wait=isCalm;
export default function Stage3D({cast,set,look,tone,mark='COURTSIDE',onTap,onSwipe,tag,label,paused=false,fallback=null,className='',children}){
 const canvas=useRef(null),tags=useRef([]),live=useRef({t:0,enter:0,dark:1,drag:0,pull:0,want:null,seen:true,gap:0}),[flat,setFlat]=useState(false),[built,setBuilt]=useState(false),latest=useRef(null);
 latest.current={set,onTap,paused};const key=(look||'')+'|'+cast.map(p=>p?(p.card.v||p.card.id||p.card.player.name):'-').join(',');
 useEffect(()=>{
  const node=canvas.current;let gone=false,leave=()=>{};
  const first={tone,mark,cast,set,key},begin=show=>{const s=live.current;
  s.show=show;s.key=first.key;s.now={set,cast};s.want=null;s.cam=null;
  const draw=(now,dt)=>{
   const {paused:held}=latest.current;if(held||!s.seen||document.hidden)return;
   // Menus don't need sixty pictures a second. Half of that is just as smooth here and easy on the battery.
   s.gap+=dt;if(s.gap<.03&&!s.finger&&!s.want&&s.enter>=1)return;const step=Math.min(.05,s.gap);s.gap=0;s.t+=step;
   if(s.want){s.dark=Math.min(1,s.dark+step*7);if(s.dark>=1){const next=s.want;s.want=null;if(next.tone!==s.tone||next.mark!==s.mark){show.retone(next.tone,next.mark);s.tone=next.tone;s.mark=next.mark;}next.cast.forEach((p,i)=>{const old=s.now.cast[i];if(old?.card!==p?.card||old?.kit!==p?.kit)show.redress(i,p?.card,p?.kit);});s.now=next;s.enter=wait()?1:0;}}
   else if(s.dark>0)s.dark=Math.max(0,s.dark-step*2.6);
   s.enter=Math.min(1,s.enter+step/.95);if(!s.finger)s.drag+=(0-s.drag)*Math.min(1,step*2.2);const ease=1-(1-s.enter)**3;
   const frame=s.now.set(wait()?0:s.t,{aspect:show.w/Math.max(1,show.h),drag:s.drag,enter:ease,dt:step,count:s.now.cast.length}),cam=show.frame(step,{...frame,shade:Math.max(frame.shade||0,s.dark),show:Math.max(frame.show||0,s.dark),flash:Math.max(frame.flash||0,(1-s.dark)*(s.enter<.5?.25-s.enter*.5:0))});
   if(!cam){if(show.arena.lost)setFlat(true);return;}s.cam=cam;s.people=frame.people;
   frame.people.forEach((p,i)=>{const el=tags.current[i];if(!el)return;const head=cam.to(p.x,p.y,show.looks[i]?6.95*show.looks[i].size:3.4);el.style.transform=`translate(${head.x.toFixed(1)}px,${head.y.toFixed(1)}px) translate(-50%,-100%)`;el.style.zIndex=Math.round(200-head.far);if(el.style.opacity!=='1'&&s.dark<.4)el.style.opacity='1';else if(s.dark>=.4)el.style.opacity='0';});
  };
  s.tone=tone;s.mark=mark;const stop=runJob({draw,resize:()=>show.size()}),fit=new ResizeObserver(()=>show.size()),eye=new IntersectionObserver(([row])=>{s.seen=row.isIntersecting;});fit.observe(node);eye.observe(node);
  return()=>{stop();fit.disconnect();eye.disconnect();s.show=null;show.close();};};
  // Whatever it was asked for first is what gets built. If that changed while it was going up, the change comes right after.
  openShow(node,{tone,mark,cast,slowAt:.052},{alive:()=>!gone}).then(show=>{if(gone){show?.close();return;}if(!show){setFlat(true);return;}leave=begin(show);setBuilt(true);});
  return()=>{gone=true;leave();};
 },[]);
 useLayoutEffect(()=>{const s=live.current;if(s.show&&(s.key!==key||s.tone!==tone)){s.key=key;s.want={cast,set,tone,mark};}else if(s.show&&s.now&&!s.want){cast.forEach((p,i)=>{const old=s.now.cast[i];if(p&&old&&(old.card!==p.card||old.kit!==p.kit))s.show.redress(i,p.card,p.kit);});s.now={...s.now,set,cast};}},[key,tone,mark,set,cast,built]);
 const down=event=>{const s=live.current;s.finger={x:event.clientX,y:event.clientY,from:s.drag,moved:0,at:performance.now()};};
 const move=event=>{const s=live.current;if(!s.finger)return;const gone=event.clientX-s.finger.x;s.finger.moved=Math.max(s.finger.moved,Math.abs(gone));if(s.finger.moved>6){try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* already gone */}s.drag=Math.max(-1,Math.min(1,s.finger.from-gone/220));}};
 const up=event=>{const s=live.current,f=s.finger;s.finger=null;const gone=f?event.clientX-f.x:0;if(f&&onSwipe&&event.type==='pointerup'&&Math.abs(gone)>48&&performance.now()-f.at<480&&Math.abs(event.clientY-f.y)<Math.abs(gone)){onSwipe(gone<0?1:-1);return;}if(!f||f.moved>8||event.type!=='pointerup'||!s.cam||!onTap)return;const r=canvas.current.getBoundingClientRect(),who=whoIsAt(s.cam,s.people,event.clientX-r.left,event.clientY-r.top);if(who>=0)onTap(who);};
 if(flat)return fallback;
 return <div className={'s3 '+className+(built?' up':'')} role="group" aria-label={label}>
  <canvas ref={canvas} aria-hidden="true" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}/>
  {tag&&cast.map((who,i)=><span key={i} className="s3-tag" ref={el=>{tags.current[i]=el;}}>{tag(who,i)}</span>)}{children}
 </div>;
}
