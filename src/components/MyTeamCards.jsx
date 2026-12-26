import React,{useState} from 'react';
import {PartyPopper,Snowflake,Sparkles} from 'lucide-react';
import {cardArt} from '../lib/cardArt.js';
import {PACK_TYPES,RARITY_EDITIONS,cardRating} from '../lib/myteamRules.js';

const initials=name=>String(name||'NBA').split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase();
export function CardPhoto({url,name}){
 const [failed,setFailed]=useState(null);
 return <span className="tc-photo">{url&&failed!==url?<img src={url} alt="" loading="lazy" decoding="async" onError={()=>setFailed(url)}/>:<i>{initials(name)}</i>}</span>;
}
export function PlayerCard({card,photo,onClick,compact=false,as='button'}){
 const art=cardArt(card.player.name),p=card.player,Tag=as,rarity=card.rarity,[first,...rest]=String(p.name).split(' ');
 return <Tag {...(as==='button'?{type:'button',onClick,'aria-label':p.name+', '+cardRating(card)+' overall, '+rarity.toLowerCase()}:{})} className={'tc tier-'+rarity.toLowerCase()+(compact?' compact':'')+(art?' has-art':'')+(cardRating(card)>=99?' is-99':'')}>
  <span className="tc-rating"><b>{cardRating(card)}</b><small>{p.position}</small></span>
  <span className="tc-team">{p.team}</span>
  <CardPhoto url={art||photo||p.headshotUrl} name={p.name}/>
  <span className="tc-plate"><small>{rest.length?first:'\u00a0'}</small><b style={{fontSize:Math.min(12.6,140/Math.max(1,(rest.join(' ')||first).length))+'cqw'}}>{rest.length?rest.join(' '):first}</b></span>
  <span className="tc-edition">{rarity}<i>{RARITY_EDITIONS[rarity]}</i></span>
 </Tag>;
}
export function PackArt({type,player,small=false}){
 const pack=PACK_TYPES[type]||PACK_TYPES.pro,[lead,...rest]=pack.name.replace(' PACK','').split(' ');
 const Icon=pack.theme==='christmas'?Snowflake:pack.theme==='newyears'?PartyPopper:type==='galaxy'||type==='perfect99'?Sparkles:null;
 return <span className={'pk pk-'+pack.id+(small?' small':'')} aria-hidden="true">
  <span className="pk-foil"/>
  <span className="pk-top">CS{Icon&&<Icon size={16}/>}</span>
  {player?.headshotUrl&&<span className="pk-player"><img src={player.headshotUrl} alt="" loading="lazy" onError={event=>{event.currentTarget.style.display='none';}}/></span>}
  <span className="pk-title"><b>{lead}</b>{rest.length>0&&<b>{rest.join(' ')}</b>}<small>{pack.count} {pack.count===1?'card':'cards'}</small></span>
 </span>;
}
