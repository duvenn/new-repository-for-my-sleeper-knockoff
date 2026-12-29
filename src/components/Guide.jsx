import React,{useCallback,useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowRight,Check} from 'lucide-react';
import {GUIDES} from '../data/guides.js';
import {sfx} from '../lib/sound.js';

const KEY='courtside-guides',ASK='courtside:guide';let asked=null;
const read=()=>{try{const value=JSON.parse(localStorage.getItem(KEY)||'{}');return value&&typeof value==='object'?value:{};}catch{return {};}};
export const guideSeen=id=>Boolean(read()[id]);
const finish=id=>{try{localStorage.setItem(KEY,JSON.stringify({...read(),[id]:1}));}catch{/* private mode: it may offer again */}};
export const resetGuides=()=>{try{localStorage.removeItem(KEY);}catch{/* nothing stored */}};
// Opens a tour the next time its mode is on screen, or right now if it already is.
export function askForGuide(id){asked=id;window.dispatchEvent(new CustomEvent(ASK,{detail:id}));}
export const takeAsk=id=>{if(asked!==id)return false;asked=null;return true;};
// Lights up one real thing at a time and says what it's for. Shows itself once, the first time you open a mode.
export default function Guide({id,ready=true,go}){
 const steps=GUIDES[id]?.steps||[],[at,setAt]=useState(-1),[box,setBox]=useState(null),layer=useRef(null),goRef=useRef(go);goRef.current=go;
 const step=steps[at],end=useCallback(()=>{finish(id);setAt(-1);setBox(null);},[id]),next=useCallback(()=>{sfx('tab');setAt(n=>{if(n+1<steps.length)return n+1;finish(id);return -1;});},[id,steps.length]);
 useEffect(()=>{
  const start=()=>{asked=null;setAt(0);},hear=event=>{if(event.detail===id)start();};window.addEventListener(ASK,hear);
  // Wait for the opening and any screen on top to be gone, so the tour never fights with them.
  let timer=0;const wait=()=>{if(document.querySelector('.in,.ui-overlay,.le-message')){timer=window.setTimeout(wait,500);return;}start();};
  if(ready&&steps.length&&(asked===id||!guideSeen(id)))timer=window.setTimeout(wait,650);
  return()=>{window.removeEventListener(ASK,hear);window.clearTimeout(timer);};
 },[id,ready]);
 useEffect(()=>{
  if(!step)return;if(step.tab)goRef.current?.(step.tab);let alive=true,tries=0,moved=false,timer=0;setBox(null);
  const look=()=>{if(!alive)return;const el=step.at&&[...document.querySelectorAll(step.at)].find(node=>node.offsetParent!==null||node.getClientRects().length);
   if(el){if(!moved){moved=true;const r=el.getBoundingClientRect();if(r.top<70||r.bottom>window.innerHeight-90)window.scrollTo({top:Math.max(0,window.scrollY+r.top-Math.max(90,(window.innerHeight-r.height)/2.6)),behavior:'instant'});}
    const r=el.getBoundingClientRect(),pad=6;setBox(old=>{const now={x:Math.max(4,r.left-pad),y:Math.max(4,r.top-pad),w:Math.min(window.innerWidth-8,r.width+pad*2),h:Math.min(window.innerHeight-12,r.height+pad*2)};return old&&Math.abs(old.x-now.x)+Math.abs(old.y-now.y)+Math.abs(old.w-now.w)+Math.abs(old.h-now.h)<2?old:now;});}
   else if(++tries>12)setBox(old=>old||'none');timer=window.setTimeout(look,el?160:120);};
  look();return()=>{alive=false;window.clearTimeout(timer);};
 },[at,id]);
 useEffect(()=>{if(!step)return;const key=event=>{if(event.key==='Escape'){event.preventDefault();event.stopPropagation();end();}else if(['Enter',' ','ArrowRight'].includes(event.key)){event.preventDefault();event.stopPropagation();next();}};window.addEventListener('keydown',key,true);layer.current?.querySelector('.gd-next')?.focus({preventScroll:true});return()=>window.removeEventListener('keydown',key,true);},[at,step,end,next]);
 if(!step)return null;
 const lit=box&&box!=='none'?box:null,view=window.innerHeight,below=lit?view-(lit.y+lit.h):0,above=lit?lit.y:0,put=!lit?{top:'50%',transform:'translate(-50%,-50%)'}:below>=214?{top:lit.y+lit.h+14}:above>=230?{bottom:view-lit.y+14}:{bottom:'calc(14px + env(safe-area-inset-bottom))'};
 return createPortal(<div className={'gd'+(lit?'':' plain')} ref={layer} role="dialog" aria-modal="true" aria-label={GUIDES[id].name+' tour'} data-sfx="none" onClick={next}>
  {lit&&<span className="gd-hole" style={{left:lit.x,top:lit.y,width:lit.w,height:lit.h}} aria-hidden="true"/>}
  <div className="gd-card" key={at} style={put} onClick={event=>event.stopPropagation()}><h2>{step.title}</h2><p>{step.text}</p><footer><span aria-label={'Step '+(at+1)+' of '+steps.length}>{steps.map((_,i)=><i key={i} className={i===at?'on':i<at?'done':''}/>)}</span>{at<steps.length-1&&<button type="button" className="gd-skip" onClick={end}>Skip</button>}<button type="button" className="gd-next" onClick={next}>{at<steps.length-1?<>Next <ArrowRight size={18}/></>:<><Check size={18}/> Got it</>}</button></footer></div></div>,document.body);
}
