import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Check,ChevronRight,Coins,Lock,X} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import {PackArt,PlayerCard} from '../MyTeamCards.jsx';
import {PACK_TYPES} from '../../lib/myteamRules.js';
import {LEVELS_IN,headliners,needFor,progress,rewardAt,seasonAt,waitingLevels} from '../../lib/seasons.js';

const nice=name=>name.toLowerCase().replace(/(^|\s)\w/g,c=>c.toUpperCase());
export function SeasonBar({season,onOpen}){
 const now=seasonAt(),{level,part}=progress(season.xp),waiting=waitingLevels(season).length;
 return <button type="button" className={'sn-bar'+(waiting?' hot':'')} data-guide="season" style={{'--main':now.main,'--deep':now.deep}} onClick={onOpen}><strong>S{now.n}</strong><span><small>{now.days===1?'Last day':now.days+' days left'}</small><b>{now.name}</b><i className="ui-bar"><u style={{width:part*100+'%'}}/></i></span><em><small>Level</small>{level}</em>{waiting>0&&<q>{waiting}</q>}<ChevronRight size={20}/></button>;
}
function Reward({level,cards,photoFor}){const r=rewardAt(level);if(r.credits)return <><i className="sn-coins"><Coins size={26}/></i><b>{r.credits.toLocaleString()}</b><small>credits</small></>;if(r.pack)return <><PackArt type={r.pack}/><b>{nice(PACK_TYPES[r.pack].name)}</b><small>pack</small></>;const card=cards[level];return card?<><PlayerCard card={card} photo={photoFor(card)} as="div" compact/></>:null;}
// The whole track: forty levels in a row, the four big ones on top.
export default function SeasonSheet({season,library,photoFor,onClaim,onClose}){
 const now=seasonAt(),{level,have,need,part}=progress(season.xp),waiting=waitingLevels(season),cards=useMemo(()=>headliners(library,season.n),[library,season.n]),row=useRef(null),[pick,setPick]=useState(null);
 useEffect(()=>{const el=row.current?.querySelector('[data-level="'+Math.max(1,waiting[0]||level)+'"]');if(el)row.current.scrollLeft=el.offsetLeft-row.current.clientWidth/2+el.clientWidth/2;},[]);
 return <Overlay className="ui-sheet-layer ui-purple" onClose={onClose} closeOnBackdrop label={'Season '+now.n}><section className="ui-sheet sn" style={{'--main':now.main,'--deep':now.deep}}><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button>
  <header><strong>S{now.n}</strong><div><h2>{now.name}</h2><p>{now.text} {now.days===1?'It ends today.':'It ends in '+now.days+' days, and season '+(now.n+1)+' starts right after.'}</p></div></header>
  <div className="sn-now"><b>Level {level}</b><span className="ui-bar"><i style={{width:part*100+'%'}}/></span><small>{need?(need-have).toLocaleString()+' XP to level '+(level+1):'You finished it.'}</small></div>
  <div className="sn-top">{Object.entries(cards).map(([at,card])=><button type="button" key={at} className={season.got.includes(+at)?'got':''} onClick={()=>setPick(+at)}><PlayerCard card={card} photo={photoFor(card)} as="div" compact/><small>{season.got.includes(+at)?'Yours':'Level '+at}</small></button>)}</div>
  <ol className="sn-row" ref={row}>{Array.from({length:LEVELS_IN},(_,i)=>i+1).map(at=>{const got=season.got.includes(at),ready=waiting.includes(at);return <li key={at} data-level={at} className={(got?'got':ready?'ready':at>level?'far':'')+(at%10===0?' big':'')}><em>{at}</em><button type="button" disabled={!ready} onClick={()=>onClaim([at])}><Reward level={at} cards={cards} photoFor={photoFor}/></button><span>{got?<Check size={17}/>:ready?'Take it':<Lock size={13}/>}</span></li>;})}</ol>
  {waiting.length>0?<button type="button" className="ui-btn" data-sfx="coin" onClick={()=>onClaim(waiting)}>{waiting.length===1?'Take it':'Take all '+waiting.length}</button>:<p className="vp-small">Games, wins, tonight’s jobs, the park, the contest and One Night games all give XP.{level<LEVELS_IN?' Level '+(level+1)+' takes '+needFor(level+1)+'.':''}</p>}
  {pick&&cards[pick]&&<p className="vp-small">{cards[pick].player.name}, {cards[pick].ovr}, at level {pick}.</p>}</section></Overlay>;
}
