import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight} from 'lucide-react';
import {CardPhoto} from './MyTeamCards.jsx';
import Stage3D from './Stage3D.jsx';
import {Lights,useWinter} from './WinterLayer.jsx';
import {groupShot,soloShot} from '../lib/sets.js';
import {toneOf} from '../lib/openings.js';
import {inOwn} from '../lib/cast.js';

// The main menu is the arena itself. The five best players in the league stand in it, and picking another mode kills the
// lights, repaints the floor and brings somebody else to the front.
const SCENES={
 mynba:{mark:'FRANCHISE',shot:{form:'wedge',poses:'calm',low:2.1,aim:4.25}},
 myteam:{mark:'HARDWOOD',shot:{form:'line',poses:'cards',low:2.7,aim:4.2}},
 mycareer:{mark:'THE RING',solo:true},
 fantasy:{mark:'FANTASY',shot:{form:'apart',poses:'draft',low:3.5,aim:4.1}},
 wager:{mark:'WAGER',shot:{form:'line',poses:'bright',low:2.4,aim:4.2}},
};
export default function MenuStage({items,faces=[],label,start,children}){
 const [active,setActive]=useState(()=>{try{const last=sessionStorage.getItem('courtside-menu-mode');if(items.some(item=>item.id===last))return last;}catch{/* private mode */}return start||items[0].id;}),winter=useWinter(),swipe=useRef(null),rail=useRef(null);
 const index=Math.max(0,items.findIndex(item=>item.id===active)),item=items[index],scene=SCENES[item.id]||SCENES.mynba,tone=toneOf(item.id),lead=faces.length?item.face%faces.length:0;
 const choose=next=>{const id=items[(next+items.length)%items.length].id;setActive(id);try{sessionStorage.setItem('courtside-menu-mode',id);}catch{/* private mode */}};
 const dressed=useMemo(()=>inOwn(faces),[faces]),cast=useMemo(()=>{const order=Array.from({length:5},(_,i)=>dressed[(i+lead)%Math.max(1,dressed.length)]||null);return dressed.length?scene.solo?[order[0],null,null,null,null]:order:[null,null,null,null,null];},[dressed,lead,scene]);
 const set=useMemo(()=>scene.solo?soloShot({glow:tone.you}):groupShot({...scene.shot,glow:tone.you,rings:true,room:.35,cover:.30,side:.23,near:17.6}),[scene,tone]);
 useEffect(()=>{const el=rail.current?.children[index];if(el&&rail.current.scrollWidth>rail.current.clientWidth)rail.current.scrollTo({left:el.offsetLeft-(rail.current.clientWidth-el.offsetWidth)/2,behavior:'smooth'});},[index]);
 const onKey=event=>{const way={ArrowDown:1,ArrowRight:1,ArrowUp:-1,ArrowLeft:-1}[event.key];if(!way)return;event.preventDefault();choose(index+way);rail.current?.children[(index+way+items.length)%items.length]?.focus();};
 const place=['mid','l1','r1','l2','r2'],flat=<div className="mm-flat" onTouchStart={event=>{swipe.current=event.touches[0].clientX;}} onTouchEnd={event=>{const moved=event.changedTouches[0].clientX-(swipe.current??0);if(swipe.current!==null&&Math.abs(moved)>60)choose(index+(moved<0?1:-1));swipe.current=null;}}><span className="mm-beam" aria-hidden="true"/><div className="mm-five" aria-hidden="true">{place.map((spot,i)=>{const face=faces[(i+lead)%Math.max(1,faces.length)];return face&&<span key={face.id} className={spot}><CardPhoto url={face.headshotUrl} name={face.name} width={i?350:600}/></span>;})}</div></div>;
 return <section className="mm" style={{'--t':tone.you,'--d':tone.paint}} aria-label={label}>
  <Stage3D className="mm-stage" cast={cast} set={set} look={item.id} tone={tone} mark={scene.mark} onSwipe={way=>choose(index+way)} label="The arena" fallback={flat}/>
  {winter&&<Lights/>}<span className="mm-fade" aria-hidden="true"/>
  <div className="mm-front"><div className="mm-copy" key={item.id}><h1>{item.title[0]}{item.joined?'':' '}<em>{item.title[1]}</em></h1>{item.facts?.filter(Boolean).length?<ul>{item.facts.filter(Boolean).map(fact=><li key={fact}>{fact}</li>)}</ul>:<p>{item.blurb}</p>}</div>
   <button type="button" className="mm-play" onClick={item.onOpen}><span>{item.cta||'Play'}</span><ArrowRight size={26}/></button>
   <nav className="mm-list" ref={rail} aria-label="Modes" onKeyDown={onKey}>{items.map((entry,i)=><button type="button" key={entry.id} data-mode={entry.id} style={{'--t':toneOf(entry.id).you}} className={'mm-item'+(i===index?' active':'')} aria-current={i===index||undefined} aria-label={entry.title.join(entry.joined?'':' ')} onClick={()=>i===index?entry.onOpen():choose(i)}>{entry.tab}</button>)}</nav></div>
  {children}
 </section>;
}
