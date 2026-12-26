import React,{memo,useEffect,useRef,useState} from 'react';
import {Crown,Flame,Gem,Gift,Hexagon,PartyPopper,Rocket,Search,Shield,Snowflake,Sparkles,Star,Target,TreePine,Trophy,Users,Zap} from 'lucide-react';
import Jersey from './Jersey.jsx';
import {cardArt} from '../lib/cardArt.js';
import {faceUrl} from '../lib/faces.js';
import {legendFace} from '../data/legends.js';
import {TEAM_COLORS} from '../lib/teamColors.js';
import {PACK_TYPES,RARITY_EDITIONS,SERIES,cardRating} from '../lib/myteamRules.js';

const initials=name=>String(name||'NBA').split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase();
// Small first, the full-size original if the small one is missing, then initials.
export function CardPhoto({url,name,width=200,onGone}){
 const small=faceUrl(url,width),[failed,setFailed]=useState([]),src=[small,url].find(item=>item&&!failed.includes(item));
 return <span className="tc-photo">{src?<img src={src} alt="" loading="lazy" decoding="async" onError={()=>{setFailed(list=>[...list,src]);if(src===url)onGone?.(url);}}/>:<i>{initials(name)}</i>}</span>;
}
export const PlayerCard=memo(function PlayerCard({card,photo,onClick,onPick,compact=false,as='button',missing=false}){
 const p=card.player,[gone,setGone]=useState(null),art=cardArt(p.name),Tag=as,rarity=card.rarity,series=SERIES[card.series],[first,...rest]=String(p.name).split(' '),ovr=cardRating(card),best=art||photo||p.headshotUrl||legendFace(p),face=best===gone?null:best,[main]=TEAM_COLORS[p.team]||['#3a3a48'],last=rest.join(' ')||first;
 return <Tag {...(as==='button'?{type:'button',onClick:onPick?()=>onPick(card):onClick,'aria-label':p.name+', '+ovr+' overall, '+rarity.toLowerCase()+(series?', '+series.name.toLowerCase():'')+(missing?', not owned':'')}:{})} style={{'--club':main}} className={'tc tier-'+rarity.toLowerCase()+(compact?' compact':'')+(ovr>=99?' is-99':'')+(series?' series-'+series.id:'')+(missing?' missing':'')+(face?'':' no-face')}>
  <span className="tc-back" aria-hidden="true">{ovr}</span>
  {face?<CardPhoto url={face} name={p.name} width={compact?260:480} onGone={p.number!==undefined?setGone:undefined}/>:p.number!==undefined?<Jersey className="tc-jersey" team={p.team} number={p.number} name={p.name}/>:<CardPhoto name={p.name}/>}
  <span className="tc-rating"><b>{ovr}</b><small>{p.position}</small></span><span className="tc-team">{p.team}</span>
  <span className="tc-plate"><small>{rest.length?first:'\u00a0'}</small><b style={{fontSize:Math.min(13.4,142/Math.max(1,last.length))+'cqw'}}>{last}</b></span>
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
const MARK={frostbite:Snowflake,christmascheer:Gift,newyearspecial:Sparkles,christmas:TreePine,newyears:PartyPopper,legends:Crown,legendchance:Crown,sharpshooter:Target,rimrattlers:Flame,scouting:Search,pro:Hexagon,backcourt:Zap,frontcourt:Shield,startingfive:Users,elite:Gem,primetime:Star,galaxy:Rocket,perfect99:Trophy};
export function PackArt({type,small=false}){
 const pack=PACK_TYPES[type]||PACK_TYPES.pro,[lead,...rest]=pack.name.replace(' PACK','').split(' '),Icon=MARK[pack.id]||Hexagon;
 return <span className={'pk pk-'+pack.id+(small?' small':'')} aria-hidden="true">
  <span className="pk-crimp"/><span className="pk-rays"/><span className="pk-mark"><Icon strokeWidth={1.4}/></span><span className="pk-shine"/>
  <span className="pk-title"><b>{lead}</b>{rest.length>0&&<b>{rest.join(' ')}</b>}</span><span className="pk-count">{pack.count===1?'1 card':pack.count+' cards'}</span><span className="pk-crimp low"/>
 </span>;
}
