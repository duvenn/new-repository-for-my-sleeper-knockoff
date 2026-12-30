import React,{useEffect,useMemo,useState} from 'react';
import {ArrowUp,Check,Clock,Coins,Gift,Link2,Repeat,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {CardPhoto,Emblem,PlayerCard} from './MyTeamCards.jsx';
import {PACK_TYPES,RARITIES,SERIES,cardRating} from '../lib/myteamRules.js';
import {seasonLabel,teamName} from '../lib/cardLibrary.js';
import {MATE_LIMIT,MAX_LEVEL,PERKS,TRADES,TRADE_SIZE,dealsFor,fillTrade,levelBar,levelFor,needText,setReady,setsFor,weekEnds} from '../lib/vaultSystems.js';
import {teamLogo} from '../lib/mynba.js';
import {sfx} from '../lib/sound.js';

const tierClass=rarity=>'tier-'+rarity.toLowerCase();
const Bar=({share})=><span className="ui-bar"><i style={{width:Math.round(Math.max(0,Math.min(1,share))*100)+'%'}}/></span>;

// ---- Court Time ---------------------------------------------------------------------------------------------
export function CourtTimeGains({gains}){
 return <section className="ctm-gains"><h3>Court Time</h3><ul>{gains.map(({card,gain,to,from,xp})=>{const bar=levelBar(xp);return <li key={card.id}><CardPhoto url={card.photo||card.player.headshotUrl} name={card.player.name}/><span><b>{card.player.name}</b><Bar share={bar.share}/></span>{to>from?<strong className="up"><ArrowUp size={15}/> Level {to}</strong>:<strong>+{gain}</strong>}</li>;})}</ul></section>;
}
export function CourtTimePanel({xp=0,picks=[],onPick}){
 const bar=levelBar(xp);
 return <section className="ctm"><h3>Court Time <em>Level {bar.level}</em></h3><Bar share={bar.share}/><p>{bar.level>=MAX_LEVEL?'Maxed out.':bar.left+' to level '+(bar.level+1)+'. Play him against the CPU to earn it. It stays with you even if you sell the card.'}</p>
  {Object.entries(PERKS).map(([level,pair])=>{const open=levelFor(xp)>=Number(level),on=picks[Number(level)-2]===1?1:0;return <div key={level} className={'ctm-row'+(open?'':' locked')}><small>Level {level}</small>{pair.map((perk,i)=><button type="button" key={perk.id} disabled={!open} className={open&&on===i?'active':''} aria-pressed={open&&on===i} onClick={()=>onPick(Number(level)-2,i)}><b>{perk.name}</b><span>{perk.text}</span></button>)}</div>;})}
  <div className={'ctm-row last'+(bar.level>=MAX_LEVEL?'':' locked')}><small>Level {MAX_LEVEL}</small><p><Gift size={17}/> A free Headliners pack</p></div></section>;
}

// ---- Running Mates ------------------------------------------------------------------------------------------
export function MatesPanel({pairs}){
 return <section className="ui-panel vm"><h2><Link2 size={19}/> Running Mates</h2>{pairs.length?<ul>{pairs.map(({a,b,seasons})=><li key={a.id+b.id}><span className="vm-faces"><CardPhoto url={a.player.headshotUrl} name={a.player.name}/><CardPhoto url={b.player.headshotUrl} name={b.player.name}/></span><b>{a.player.name.split(' ').slice(1).join(' ')||a.player.name} and {b.player.name.split(' ').slice(1).join(' ')||b.player.name}</b><small>{seasons} {seasons===1?'season':'seasons'} together</small></li>)}</ul>:<p>Start two players who were real teammates, in any season, and they help each other.</p>}<p className="vm-rule">Each one gets +2 shooting, drives, passing and defense, for up to {MATE_LIMIT} mates. Counts against the CPU, not online.</p></section>;
}

// ---- keep one -----------------------------------------------------------------------------------------------
export function PickOne({title,cards,owned,photoFor,onKeep}){
 const [pick,setPick]=useState(null),[sure,setSure]=useState(false),chosen=cards.find(card=>card.v===pick);
 // Closing isn't offered: the choice is saved, so leaving the page brings you right back here.
 return <Overlay className="p1 ui-purple" onClose={()=>{}} label={title}><div className="p1-in"><h2>{title}</h2><p>Keep one. The rest go back.</p>
  <div className={'p1-cards n'+cards.length}>{cards.map((card,i)=><div key={card.v+(card.series||'')} style={{'--i':i}} className={pick===card.v?'on':pick?'off':''}><PlayerCard card={{...card,id:card.v}} photo={photoFor(card)} onClick={()=>{setPick(card.v);sfx('flip');}}/><small>{owned.has(card.v)?'You have him':'New'}</small></div>)}</div>
  <footer>{chosen?<p><b>{chosen.player.name}</b> {cardRating(chosen)}, {seasonLabel(chosen.player.season)} {teamName(chosen.player.team)}{SERIES[chosen.series]?', '+SERIES[chosen.series].name.toLowerCase()+' foil':''}</p>:<p>Tap a card</p>}<button type="button" className="ui-btn" disabled={!chosen||sure} onClick={()=>{setSure(true);sfx('rare');onKeep(chosen);}}><Check size={19}/> Keep {chosen?'him':'one'}</button></footer></div></Overlay>;
}

// ---- Trade-Up -----------------------------------------------------------------------------------------------
function TradeSheet({title,needs,cards,keep,photoFor,button,onTrade,onClose}){
 const [skip,setSkip]=useState(()=>new Set()),fill=useMemo(()=>fillTrade(cards,needs,{keep,skip}),[cards,needs,keep,skip]);
 return <Overlay className="ui-sheet-layer ui-purple" onClose={onClose} closeOnBackdrop label={title}><section className="ui-sheet tr-sheet"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>{title}</h2><p>These are the ones you’d miss least. Tap a card to keep it and use another. Lineup, locked and foil cards are never used.</p>
  {needs.map((need,i)=><div key={i} className="tr-need"><h3>{needText(need)} <em>{fill.parts[i].length}/{need.count}</em></h3><div>{fill.parts[i].map(card=><PlayerCard key={card.id} card={card} photo={photoFor(card)} compact onClick={()=>setSkip(old=>new Set(old).add(card.id))}/>)}{Array.from({length:need.count-fill.parts[i].length},(_,n)=><span key={n} className="tr-empty">Need one</span>)}</div></div>)}
  {skip.size>0&&<button type="button" className="ui-btn ghost" onClick={()=>setSkip(new Set())}><Repeat size={17}/> Put back the {skip.size} you kept</button>}
  <button type="button" className="ui-btn" disabled={!fill.ready} onClick={()=>onTrade(fill.cards)}>{fill.ready?button:'You don’t have enough yet'}</button></section></Overlay>;
}
export function TradeDesk({library,cards,keep,doneDeals,photoFor,onTradeUp,onDeal,onLook}){
 const [open,setOpen]=useState(null),[now]=useState(()=>Date.now()),deals=useMemo(()=>dealsFor(library,now),[library,now]),left=Math.max(1,Math.ceil((weekEnds(now)-now)/864e5));
 const rows=useMemo(()=>TRADES.map(trade=>({...trade,fill:fillTrade(cards,trade.needs,{keep})})),[cards,keep]);
 return <div className="tr">
  <section><header className="ui-head"><h2>This week’s deals</h2><span className="tr-clock"><Clock size={15}/> {left} {left===1?'day':'days'} left</span></header><div className="tr-deals">{deals.map(deal=>{const done=doneDeals.includes(deal.id),fill=fillTrade(cards,deal.needs,{keep});return <article key={deal.id} className={tierClass(deal.card.rarity)}><PlayerCard card={deal.card} photo={photoFor(deal.card)} compact onClick={()=>onLook(deal.card)}/><div><h3>{deal.card.player.name}</h3><p>{cardRating(deal.card)} {RARITIES[deal.card.rarity].name}, {seasonLabel(deal.card.player.season)}</p><ul>{deal.needs.map((need,i)=><li key={i} className={fill.parts[i].length>=need.count?'ok':''}>{needText(need)}<b>{fill.parts[i].length}/{need.count}</b></li>)}</ul><button type="button" className="ui-btn" disabled={done} onClick={()=>setOpen({deal})}>{done?<><Check size={17}/> Got him</>:fill.ready?'Make the deal':'See what you need'}</button></div></article>;})}</div></section>
  <section><header className="ui-head"><h2>Trade-Up</h2></header><p className="tr-how">Put in {TRADE_SIZE} cards, see three from the next rarity up, keep the one you want.</p><ul className="tr-list">{rows.map(row=><li key={row.id}><button type="button" onClick={()=>setOpen({row})}><i className={tierClass(row.needs[0].min)}><Emblem rarity={row.needs[0].min}/></i><ArrowUp size={16}/><i className={tierClass(row.gets)}><Emblem rarity={row.gets}/></i><span><b>{RARITIES[row.gets].name}</b><small>{TRADE_SIZE} {RARITIES[row.needs[0].min].name} or better</small></span><strong className={row.fill.ready?'ok':''}>{row.fill.ready?'Ready':row.fill.cards.length+'/'+TRADE_SIZE}</strong></button></li>)}</ul></section>
  {open?.deal&&<TradeSheet title={'Deal for '+open.deal.card.player.name} needs={open.deal.needs} cards={cards} keep={keep} photoFor={photoFor} button={'Trade '+open.deal.needs.reduce((n,x)=>n+x.count,0)+' cards for him'} onTrade={used=>{const {deal}=open;setOpen(null);onDeal(deal,used);}} onClose={()=>setOpen(null)}/>}
  {open?.row&&<TradeSheet title={'Trade up to '+RARITIES[open.row.gets].name} needs={open.row.needs} cards={cards} keep={keep} photoFor={photoFor} button={'Trade '+TRADE_SIZE+' cards'} onTrade={used=>{const {row}=open;setOpen(null);onTradeUp(row,used);}} onClose={()=>setOpen(null)}/>}
 </div>;
}

// ---- Sets ---------------------------------------------------------------------------------------------------
export function SetsBoard({library,cards,taken,photoFor,onClaim,onLook}){
 const all=useMemo(()=>setsFor(library,cards),[library,cards]),[open,setOpen]=useState(null),order=useMemo(()=>[...all].sort((a,b)=>setReady(b,taken[b.id])-setReady(a,taken[a.id])||(a.kind==='team')-(b.kind==='team')||b.have/b.of-a.have/a.of),[all]);
 return <div className="st">{order.map(set=>{const got=taken[set.id]||0,ready=setReady(set,got),next=set.steps[got],shown=open===set.id;return <article key={set.id} className={(ready?'ready':'')+(shown?' open':'')}>
  <button type="button" className="st-top" aria-expanded={shown} onClick={()=>setOpen(shown?null:set.id)}>{set.code?<img src={teamLogo(set.code)} alt="" loading="lazy" decoding="async"/>:<Coins size={24}/>}<span><b>{set.name}</b><small>{next?next[0]+' for '+PACK_TYPES[next[1]].name:'All rewards taken'}</small><Bar share={set.have/set.of}/></span><strong>{Math.min(set.have,set.of)}/{set.of}</strong></button>
  {ready&&<button type="button" className="ui-btn" onClick={()=>onClaim(set)}><Gift size={18}/> Take your {PACK_TYPES[next[1]].name} pack</button>}
  {shown&&<div className="st-more"><p>{set.text}</p><ol>{set.steps.map(([need,pack],i)=><li key={need} className={i<got?'done':''}>{i<got&&<Check size={15}/>}<b>{need}</b> {PACK_TYPES[pack].name}</li>)}</ol>{set.list&&<div className="st-greats">{set.list.map(({card,have})=><PlayerCard key={card.v} card={card} photo={photoFor(card)} compact missing={!have} onClick={()=>onLook(card)}/>)}</div>}</div>}</article>;})}</div>;
}
