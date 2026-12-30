import React,{memo,startTransition,useEffect,useRef,useState} from 'react';
import {cardArt} from '../lib/cardArt.js';
import {faceUrl} from '../lib/faces.js';
import {photoFrame,teamPhoto} from '../lib/teamPhotos.js';
import {TEAM_COLORS} from '../lib/teamColors.js';
import {PACK_TYPES,RARITIES,SERIES,cardRating,packStar} from '../lib/myteamRules.js';
import {TYPES,seasonLabel,teamName} from '../lib/cardLibrary.js';
import {useLibrary} from '../lib/useLibrary.js';
import {EMBLEMS} from '../data/emblems.js';
import {teamLogo} from '../lib/mynba.js';

const initials=name=>String(name||'NBA').split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase();
// Small first, the full-size original if the small one is missing, then initials.
export function CardPhoto({url,name,width=200,onGone}){
 const small=faceUrl(url,width),[failed,setFailed]=useState([]),src=[small,url].find(item=>item&&!failed.includes(item));
 return <span className="tc-photo">{src?<img src={src} alt="" loading="lazy" decoding="async" onError={()=>{setFailed(list=>[...list,src]);if(src===url)onGone?.(url);}}/>:<i>{initials(name)}</i>}</span>;
}
// How big a word can be and still fit: the display font's letter widths, close enough to never cut a name off.
const WIDE={W:.67,M:.56,N:.515,I:.235,' ':.2,"'":.2,'’':.2,'-':.35,'.':.23,1:.3},fit=(word,room,most)=>Math.min(most,room/[...String(word).toUpperCase()].reduce((sum,letter)=>sum+(WIDE[letter]||.468),0)).toFixed(1)+'cqw';
// The rarity's own mark. It's on the card, and next to the rarity's name everywhere else.
export const Emblem=({rarity,size,className='em'})=>{const [mode,d]=EMBLEMS[rarity]||EMBLEMS.BLACKTOP;return <svg className={className} viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">{mode==='line'?<path d={d} fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>:<path d={d} fill="currentColor" fillRule={mode==='fill'?'evenodd':'nonzero'}/>}</svg>;};
// A card is die-cut: every group of rarities has its own shape, and every rarity its own metal, surface and emblem (cards.css).
export const PlayerCard=memo(function PlayerCard({card,photo,onClick,onPick,compact=false,as='button',missing=false,light=false}){
 const p=card.player,art=cardArt(p.name),shot=art?null:teamPhoto(p),Tag=as,rarity=card.rarity,tier=RARITIES[rarity]?.name||rarity,series=SERIES[card.series],[first,...rest]=String(p.name).split(' '),ovr=cardRating(card),face=art||shot||photo||p.headshotUrl,[main,trim]=TEAM_COLORS[p.team]||['#3a3a48','#fff'],last=rest.join(' ')||first,season=Number(p.season)||0,kind=TYPES[card.type]?.[0],club=teamName(p.team),right=card.night?card.night.date.split(', ')[1]:series?tier:kind&&kind!=='SEASON'?kind:club;
 return <Tag {...(as==='button'?{type:'button',onClick:onPick?()=>onPick(card):onClick,'aria-label':p.name+(season?', '+seasonLabel(season):'')+' '+club+', '+ovr+' overall, '+tier+(series?', '+series.name.toLowerCase():'')+(missing?', not owned':'')}:{})} style={{'--club':main,'--trim':trim,...(shot?photoFrame(p):null)}} className={'tc tier-'+rarity.toLowerCase()+(compact?' compact':'')+(series?' foil series-'+series.id:'')+(missing?' missing':'')+(art?' has-art':shot?' has-shot':p.otherJersey?' other-jersey':'')+(ovr>99?' three':'')}>
  {!(missing&&compact)&&<span className="tc-fx" aria-hidden="true"/>}{!shot&&<span className="tc-word" aria-hidden="true" style={{fontSize:fit(club,104,58)}}>{club}</span>}
  <CardPhoto url={face} name={p.name} width={light?260:480}/>{series&&!missing&&<span className="tc-film" aria-hidden="true"/>}
  <span className="tc-plate"><small>{rest.length?first:'\u00a0'}</small><b style={{fontSize:fit(last,83,17.5)}}>{last}</b></span>{card.night&&<span className="tc-night">{card.night.title}</span>}
  <span className="tc-rating"><b>{ovr}</b><small>{p.position}</small></span><span className="tc-team"><b>{p.team}</b>{season>0&&<small>{seasonLabel(season).slice(2)}</small>}</span>
  <span className="tc-base"><b style={{fontSize:fit(series?series.name:tier,27,8)}}>{series?series.name:tier}</b><i style={{fontSize:fit(right,27,7.6)}}>{right}</i></span><span className="tc-gem"><Emblem rarity={rarity}/></span>
  {!compact&&!missing&&<span className="tc-light" aria-hidden="true"/>}{missing&&<span className="tc-shade" aria-hidden="true"/>}
 </Tag>;
});
// One block of the grid. Blocks already on the page are left alone when the next one is added.
const CardBlock=memo(function CardBlock({cards,from,to,photoFor,onPick,isMissing}){
 return cards.slice(from,to).map(card=><PlayerCard key={card.id} card={card} photo={photoFor(card)} compact onPick={onPick} missing={isMissing?.(card)||false} light={from>=48||isMissing?.(card)||false}/>);
});
// Draws a page of cards, then a few more at a time as you get near the end, so a huge collection opens instantly and scrolls smoothly.
export function CardGrid({cards,photoFor,onPick,isMissing,listKey=''}){
 const PAGE=24,MORE=12,[{key,count},setShown]=useState({key:listKey,count:PAGE}),end=useRef(null);
 // A new search or filter starts from the top. Selling a card does not.
 if(key!==listKey)setShown({key:listKey,count:PAGE});
 useEffect(()=>{
  if(count>=cards.length||!end.current)return;
  const watch=new IntersectionObserver(entries=>{if(entries.some(entry=>entry.isIntersecting))startTransition(()=>setShown(was=>({...was,count:was.count+MORE})));},{rootMargin:'1800px'});
  watch.observe(end.current);return()=>watch.disconnect();
 },[count,cards]);
 return <><div className="mt-grid">{Array.from({length:Math.ceil(Math.min(count,cards.length)/MORE)},(_,i)=><CardBlock key={i} cards={cards} from={i*MORE} to={(i+1)*MORE} photoFor={photoFor} onPick={onPick} isMissing={isMissing}/>)}</div>{count<cards.length&&<div ref={end} className="mt-more">Showing {count} of {cards.length}</div>}</>;
}
// The front of a pack: its own colors and pattern, and the best player who can really come out of it.
export function PackArt({type,small=false}){
 const {library}=useLibrary(),pack=PACK_TYPES[type]||PACK_TYPES.tipoff,star=packStar(library,pack.id),words=pack.name.split(' '),lines=words.length>2?[words.slice(0,-1).join(' '),words.at(-1)]:words,room=Math.max(...lines.map(line=>line.length)),[a,b]=TEAM_COLORS[pack.franchise]||[];
 return <span className={'pk lk-'+pack.look+(small?' small':'')} style={a?{'--a':a,'--c':b}:undefined} aria-hidden="true">
  <span className="pk-crimp"/><span className="pk-bg"/>{pack.franchise&&<img className="pk-logo" src={teamLogo(pack.franchise)} alt="" decoding="async"/>}
  {star&&<CardPhoto url={star.player.headshotUrl} name={star.player.name} width={350}/>}
  <span className="pk-shine"/><span className="pk-title">{lines.map(line=><b key={line} style={{fontSize:Math.min(23,150/Math.max(4,room))+'cqw'}}>{line}</b>)}</span><span className="pk-count">{pack.count===1?'1 card':pack.count+' cards'}</span><span className="pk-crimp low"/>
 </span>;
}
