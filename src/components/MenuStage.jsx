import React,{useEffect,useRef,useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {CardPhoto} from './MyTeamCards.jsx';
import {Lights,Treeline,useWinter} from './WinterLayer.jsx';

// The players' menu. The five best players in the league stand together, and whoever fronts the
// chosen mode steps forward.
export default function MenuStage({items,faces=[],label,start}){
 const [active,setActive]=useState(start||items[0].id),rail=useRef(null),winter=useWinter(),swipe=useRef(null);
 const index=Math.max(0,items.findIndex(item=>item.id===active)),item=items[index],lead=faces.length?item.face%faces.length:0;
 const choose=next=>setActive(items[(next+items.length)%items.length].id);
 useEffect(()=>{const el=rail.current?.children[index];if(el&&rail.current.scrollWidth>rail.current.clientWidth)rail.current.scrollTo({left:el.offsetLeft-(rail.current.clientWidth-el.offsetWidth)/2,behavior:'smooth'});},[index]);
 const onKey=event=>{const way={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[event.key];if(!way)return;event.preventDefault();choose(index+way);rail.current?.children[(index+way+items.length)%items.length]?.focus();};
 const order=faces.map((_,i)=>i).sort((a,b)=>((a-lead+faces.length)%faces.length)-((b-lead+faces.length)%faces.length)),place=['mid','l1','r1','l2','r2'];
 return <section className={'mm tone-'+item.tone} aria-label={label}>
  <nav className="mm-list" ref={rail} onKeyDown={onKey}>{items.map((entry,i)=><button type="button" key={entry.id} data-mode={entry.id} className={'mm-item tone-'+entry.tone+(i===index?' active':'')} aria-current={i===index||undefined} onClick={()=>i===index?entry.onOpen():setActive(entry.id)}><span>{entry.title[0]}{entry.joined?'':' '}<em>{entry.title[1]}</em></span></button>)}</nav>
  <div className="mm-stage" onTouchStart={event=>{swipe.current=event.touches[0].clientX;}} onTouchEnd={event=>{const moved=event.changedTouches[0].clientX-(swipe.current??0);if(swipe.current!==null&&Math.abs(moved)>60)choose(index+(moved<0?1:-1));swipe.current=null;}}>
   <span className="mm-beam" aria-hidden="true"/>
   <div className="mm-five" aria-hidden="true">{order.map((who,spot)=><span key={faces[who].id} className={place[spot]}><CardPhoto url={faces[who].headshotUrl} name={faces[who].name} width={spot?350:600}/></span>)}</div>
   {winter&&<><Lights/><Treeline/></>}
   <div className="mm-copy" key={item.id}><h2>{item.title[0]} <em>{item.title[1]}</em></h2><p>{item.blurb}</p>{!!item.facts?.length&&<ul>{item.facts.filter(Boolean).map(fact=><li key={fact}>{fact}</li>)}</ul>}
    <button type="button" className="mm-play" onClick={item.onOpen}>{item.cta||'Play'} <ArrowRight size={22}/></button></div>
  </div>
 </section>;
}
