import React,{useEffect,useRef,useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {athleteArt} from '../lib/athleteArt.js';
import {Lights,Treeline,useWinter} from './WinterLayer.jsx';

// The Courtside menu: names down one side, the selected mode live on the floor beside them.
// `items`: { id, title:[a,b], blurb, facts, pose, colors, rim, tone, cta, photo, onOpen }
export default function MenuStage({items,label,start}){
 const [active,setActive]=useState(start||items[0].id),rail=useRef(null),winter=useWinter(),swipe=useRef(null);
 const index=Math.max(0,items.findIndex(item=>item.id===active)),item=items[index];
 const choose=next=>{const target=items[(next+items.length)%items.length];setActive(target.id);};
 useEffect(()=>{const el=rail.current?.children[index];if(el&&rail.current.scrollWidth>rail.current.clientWidth)rail.current.scrollTo({left:el.offsetLeft-(rail.current.clientWidth-el.offsetWidth)/2,behavior:'smooth'});},[index]);
 const onKey=event=>{const way={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[event.key];if(!way)return;event.preventDefault();choose(index+way);rail.current?.children[(index+way+items.length)%items.length]?.focus();};
 const art=athleteArt({pose:item.pose,primary:item.colors[0],secondary:item.colors[1],rim:item.rim||'#ffffff'});
 return <section className={'mm tone-'+item.tone} aria-label={label}>
  <nav className="mm-list" ref={rail} onKeyDown={onKey}>{items.map((entry,i)=><button type="button" key={entry.id} data-mode={entry.id} className={'mm-item tone-'+entry.tone+(i===index?' active':'')} aria-current={i===index||undefined} onClick={()=>i===index?entry.onOpen():setActive(entry.id)}><span>{entry.title[0]}{entry.joined?'':' '}<em>{entry.title[1]}</em></span></button>)}</nav>
  <div className="mm-stage" onTouchStart={event=>{swipe.current=event.touches[0].clientX;}} onTouchEnd={event=>{const moved=event.changedTouches[0].clientX-(swipe.current??0);if(swipe.current!==null&&Math.abs(moved)>60)choose(index+(moved<0?1:-1));swipe.current=null;}}>
   <svg className="mm-floor" viewBox="0 0 800 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="M-200 300 220 40H580L1000 300M400 40V300M290 40 210 300M510 40 590 300M130 96H670M20 164H780"/><ellipse cx="400" cy="230" rx="190" ry="44"/></svg>
   <b className="mm-ghost" key={'g'+item.id} aria-hidden="true">{item.title[1]}</b>
   {item.photo&&<img className="mm-photo" key={'p'+item.id} src={item.photo} alt="" onError={event=>{event.currentTarget.style.display='none';}}/>}
   <img className="mm-athlete" key={'a'+item.id} src={art} alt=""/>
   {winter&&<><Lights/><Treeline/></>}
   <div className="mm-copy" key={item.id}><h2>{item.title[0]} <em>{item.title[1]}</em></h2><p>{item.blurb}</p>{!!item.facts?.length&&<ul>{item.facts.filter(Boolean).map(fact=><li key={fact}>{fact}</li>)}</ul>}
    <button type="button" className="mm-play" onClick={item.onOpen}>{item.cta||'Play'} <ArrowRight size={22}/></button></div>
  </div>
 </section>;
}
