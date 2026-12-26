import React,{memo,useEffect,useRef,useState} from 'react';
import {Crown,PartyPopper,Snowflake,Sparkles,Target} from 'lucide-react';
import {cardArt} from '../lib/cardArt.js';
import {athleteArt,cardAthlete,paintedArt,requestArt} from '../lib/athleteArt.js';
import {PACK_TYPES,RARITY_EDITIONS,SERIES,cardRating} from '../lib/myteamRules.js';

const initials=name=>String(name||'NBA').split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase();
export function CardPhoto({url,name}){
 const [failed,setFailed]=useState(null);
 return <span className="tc-photo">{url&&failed!==url?<img src={url} alt="" loading="lazy" decoding="async" onError={()=>setFailed(url)}/>:<i>{initials(name)}</i>}</span>;
}
function BodyArt({url,className}){
 const [src,setSrc]=useState(()=>paintedArt(url));
 useEffect(()=>requestArt(url,setSrc),[url]);
 return src?<img className={className} src={src} alt="" decoding="async"/>:null;
}
// A full-body figure in the team's colors, with the player's own headshot beside it.
// If a real cutout has been added for a player, it takes over the whole card.
export const PlayerCard=memo(function PlayerCard({card,photo,onClick,onPick,compact=false,as='button',missing=false}){
 const art=cardArt(card.player.name),p=card.player,Tag=as,rarity=card.rarity,series=SERIES[card.series],[first,...rest]=String(p.name).split(' '),ovr=cardRating(card),face=photo||p.headshotUrl;
 return <Tag {...(as==='button'?{type:'button',onClick:onPick?()=>onPick(card):onClick,'aria-label':p.name+', '+ovr+' overall, '+rarity.toLowerCase()+(series?', '+series.name.toLowerCase():'')+(missing?', not owned':'')}:{})} className={'tc tier-'+rarity.toLowerCase()+(compact?' compact':'')+(art?' has-art':'')+(ovr>=99?' is-99':'')+(series?' series-'+series.id:'')+(missing?' missing':'')}>
  <span className="tc-rating"><b>{ovr}</b><small>{p.position}</small></span>
  <span className="tc-team">{p.team}</span>
  {art?<CardPhoto url={art} name={p.name}/>:<>{compact?<BodyArt className="tc-body" url={cardAthlete(card)}/>:<img className="tc-body" src={cardAthlete(card)} alt=""/>}{face&&<CardPhoto url={face} name={p.name}/>}</>}
  <span className="tc-plate"><small>{rest.length?first:'\u00a0'}</small><b style={{fontSize:Math.min(12.6,140/Math.max(1,(rest.join(' ')||first).length))+'cqw'}}>{rest.length?rest.join(' '):first}</b></span>
  <span className="tc-edition">{series?series.name:rarity}<i>{series?rarity:RARITY_EDITIONS[rarity]}</i></span>
 </Tag>;
});
// Draws a page of cards, then another as you get near the end, so a huge collection opens instantly.
export function CardGrid({cards,photoFor,onPick,isMissing}){
 const PAGE=30,[count,setCount]=useState(PAGE),end=useRef(null);
 useEffect(()=>setCount(PAGE),[cards]);
 useEffect(()=>{
  if(count>=cards.length||!end.current)return;
  const watch=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))setCount(value=>value+PAGE);},{rootMargin:'1400px'});
  watch.observe(end.current);return()=>watch.disconnect();
 },[count,cards]);
 return <><div className="mt-grid">{cards.slice(0,count).map(card=><PlayerCard key={card.id} card={card} photo={photoFor(card)} compact onPick={onPick} missing={isMissing?.(card)||false}/>)}</div>{count<cards.length&&<div ref={end} className="mt-more">Showing {count} of {cards.length}</div>}</>;
}
const PACK_LOOK={frostbite:['dunk','#2c7fb8','#e9f8ff'],christmascheer:['layup','#b81f32','#f3ece4'],newyearspecial:['fade','#1d2260','#ffd97a'],christmas:['jumper','#14694a','#ffd66b'],newyears:['cross','#8a4a86','#ffe5b5'],legends:['fade','#17130b','#f2c75c'],legendchance:['stand','#3b2a10','#f2c75c'],sharpshooter:['jumper','#c2410c','#ffe1c7'],rimrattlers:['dunk','#1f2937','#ff4b62'],scouting:['stand','#2f6b48','#c6f5d4'],pro:['dribble','#7a2fa8','#e6c0ff'],backcourt:['cross','#a81f33','#ffc9d0'],frontcourt:['post','#2c458f','#ccd8ff'],startingfive:['layup','#1d5f8a','#cfeeff'],elite:['dunk','#8f6512','#ffe7a6'],primetime:['block','#4a3a12','#fff3cf'],galaxy:['dunk','#4a1f93','#ff8ad8'],perfect99:['dunk','#140c26','#ffe98a']};
export function PackArt({type,small=false}){
 const pack=PACK_TYPES[type]||PACK_TYPES.pro,[lead,...rest]=pack.name.replace(' PACK','').split(' '),[pose,primary,secondary]=PACK_LOOK[pack.id]||PACK_LOOK.pro;
 const Icon=pack.theme==='newyears'?PartyPopper:pack.theme?Snowflake:pack.pool||pack.legendChance?Crown:pack.series?Target:['galaxy','perfect99'].includes(type)?Sparkles:null;
 return <span className={'pk pk-'+pack.id+(small?' small':'')} aria-hidden="true">
  <span className="pk-foil"/>
  <span className="pk-count">{pack.count}</span>
  <img className="pk-body" src={athleteArt({pose,primary,secondary,rim:secondary})} alt="" decoding="async"/>
  <span className="pk-top">{Icon?<Icon size={18}/>:'CS'}</span>
  <span className="pk-title"><b>{lead}</b>{rest.length>0&&<b>{rest.join(' ')}</b>}<small>{pack.count===1?'1 card':pack.count+' cards'}</small></span>
 </span>;
}
