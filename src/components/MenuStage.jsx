import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {CardPhoto} from './MyTeamCards.jsx';
import {Lights,useWinter} from './WinterLayer.jsx';
import {toneOf} from '../lib/openings.js';

// The main menu: the five best players in the league, as pictures. Picking another mode brings somebody else to the front
// and the other four step back around him. It's all pictures and transforms, so it opens right away on any phone.
const MARKS={mynba:'Franchise',myteam:'Hardwood',mycareer:'The Ring',fantasy:'Fantasy',wager:'Wager'},SPOTS=['mid','l1','r1','l2','r2'];
export default function MenuStage({items,faces=[],label,start,children}){
 const [active,setActive]=useState(()=>{try{const last=sessionStorage.getItem('courtside-menu-mode');if(items.some(item=>item.id===last))return last;}catch{/* private mode */}return start||items[0].id;}),winter=useWinter(),swipe=useRef(null),rail=useRef(null);
 const index=Math.max(0,items.findIndex(item=>item.id===active)),item=items[index],tone=toneOf(item.id),five=useMemo(()=>faces.slice(0,5),[faces]),lead=five.length?item.face%five.length:0;
 const choose=next=>{const id=items[(next+items.length)%items.length].id;setActive(id);try{sessionStorage.setItem('courtside-menu-mode',id);}catch{/* private mode */}};
 useEffect(()=>{const el=rail.current?.children[index];if(el&&rail.current.scrollWidth>rail.current.clientWidth)rail.current.scrollTo({left:el.offsetLeft-(rail.current.clientWidth-el.offsetWidth)/2,behavior:'smooth'});},[index]);
 const onKey=event=>{const way={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[event.key];if(!way)return;event.preventDefault();choose(index+way);rail.current?.children[(index+way+items.length)%items.length]?.focus();};
 // Everybody keeps his own picture and only changes places, so the pictures slide instead of blinking.
 const drag={onPointerDown:event=>{swipe.current=event.clientX;},onPointerUp:event=>{const moved=swipe.current===null?0:event.clientX-swipe.current;swipe.current=null;if(Math.abs(moved)>48)choose(index+(moved<0?1:-1));},onPointerCancel:()=>{swipe.current=null;}};
 return <section className="mm" style={{'--t':tone.you,'--d':tone.paint}} aria-label={label}>
  <div className="mm-flat" {...drag}><b className="mm-mark" key={item.id} aria-hidden="true">{MARKS[item.id]||item.title[1]}</b><span className="mm-beam" aria-hidden="true"/><div className="mm-five" aria-hidden="true">{five.map((face,i)=><span key={face.id} className={SPOTS[(i-lead+five.length)%five.length]}><CardPhoto url={face.headshotUrl} name={face.name} width={600}/></span>)}</div></div>
  {winter&&<Lights/>}<span className="mm-fade" aria-hidden="true"/>
  <div className="mm-front"><div className="mm-copy" key={item.id}><h1>{item.title[0]}{item.joined?'':' '}<em>{item.title[1]}</em></h1>{item.facts?.filter(Boolean).length?<ul>{item.facts.filter(Boolean).map(fact=><li key={fact}>{fact}</li>)}</ul>:<p>{item.blurb}</p>}</div>
   <button type="button" className="mm-play" onClick={item.onOpen}><span>{item.cta||'Play'}</span><ArrowRight size={26}/></button>
   <nav className="mm-list" ref={rail} aria-label="Modes" onKeyDown={onKey}>{items.map((entry,i)=><button type="button" key={entry.id} data-mode={entry.id} style={{'--t':toneOf(entry.id).you}} className={'mm-item'+(i===index?' active':'')} aria-current={i===index||undefined} aria-label={entry.title.join(entry.joined?'':' ')} onClick={()=>i===index?entry.onOpen():choose(i)}>{entry.tab}</button>)}</nav></div>
  {children}
 </section>;
}
