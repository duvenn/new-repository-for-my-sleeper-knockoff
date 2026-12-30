import React,{useEffect,useRef} from 'react';
const inside=v=>Math.max(0,Math.min(1,v));
// A big card turns toward your finger or the mouse, and light slides across it. It's only ever one card, and all that
// moves is a transform. Up and down still scrolls the page on a phone.
export default function Tilt({children,className=''}){
 const box=useRef(null);
 useEffect(()=>{const el=box.current;if(window.matchMedia('(prefers-reduced-motion:reduce)').matches)return undefined;let frame=0,at=null;
  const draw=()=>{frame=0;const s=el.style;s.setProperty('--rx',((.5-at.y)*24).toFixed(1)+'deg');s.setProperty('--ry',((at.x-.5)*30).toFixed(1)+'deg');s.setProperty('--lx',((at.x-.5)*62).toFixed(1)+'%');s.setProperty('--ly',((at.y-.5)*62).toFixed(1)+'%');},move=event=>{const r=el.getBoundingClientRect();at={x:inside((event.clientX-r.left)/r.width),y:inside((event.clientY-r.top)/r.height)};el.classList.add('live');frame||=requestAnimationFrame(draw);},rest=()=>{cancelAnimationFrame(frame);frame=0;el.classList.remove('live');for(const key of ['--rx','--ry'])el.style.removeProperty(key);},up=event=>{if(event.pointerType!=='mouse')rest();};
  el.addEventListener('pointermove',move);el.addEventListener('pointerleave',rest);el.addEventListener('pointercancel',rest);el.addEventListener('pointerup',up);return()=>{rest();el.removeEventListener('pointermove',move);el.removeEventListener('pointerleave',rest);el.removeEventListener('pointercancel',rest);el.removeEventListener('pointerup',up);};},[]);
 return <div ref={box} className={'tilt '+className}><div>{children}</div></div>;
}
