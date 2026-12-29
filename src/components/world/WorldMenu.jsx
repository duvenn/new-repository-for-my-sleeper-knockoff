import React,{useMemo,useState} from 'react';
import {Check,Lock,Search,Shirt,X} from 'lucide-react';
import {Chips,Swatches} from '../maker/LookMaker.jsx';
import PlayerPlate from './PlayerPlate.jsx';
import {CardPhoto} from '../MyTeamCards.jsx';
import {PARTY} from '../../lib/actions.js';
import {FITS,HATS,PLATES,SHADES} from '../../lib/wear.js';
import {RANKS,rankOf} from '../../lib/places.js';

const NEED={santa:true,elf:true,antlers:true};
const Picks=({cards,value,onPick,empty})=>{const [find,setFind]=useState(''),list=useMemo(()=>{const q=find.trim().toLowerCase();return cards.filter(c=>!q||(c.player.name+' '+c.player.team).toLowerCase().includes(q)).slice(0,60);},[cards,find]);return <><label className="wmn-find"><Search size={17}/><input value={find} onChange={event=>setFind(event.target.value)} placeholder="Find a player" aria-label="Find a player"/></label><div className="wmn-cards">{list.map(c=><button type="button" key={c.id} className={'tier-'+String(c.rarity).toLowerCase()+(value===c.id?' on':'')} aria-pressed={value===c.id} aria-label={c.player.name+', '+c.ovr} onClick={()=>onPick(c)}><CardPhoto url={c.player.headshotUrl} name={c.player.name} width={260}/><b>{c.ovr}</b><small>{c.player.name.split(' ').slice(1).join(' ')||c.player.name}</small></button>)}{!list.length&&<p>{empty}</p>}</div></>;};
// Everything about you in the park: who you play as, what he wears, your plate, and what your emote button does.
export default function WorldMenu({info,shown,wear,onWear,cards=null,current=null,onCard=null,show=null,onShow,plate,onPlate,emotes,onEmotes,onKit=null,kitName='',look=null,size=null,onClose}){
 const tabs=[...(cards&&onCard?[['player','Player']]:[]),...(size?[['court','Court']]:[]),['fit','Fit'],...(look?[['look','Look']]:[]),['plate','Plate'],['emotes','Emotes']],[tab,setTab]=useState(tabs[0][0]),level=rankOf(info.r).level,put=change=>onWear({...wear,...change});
 const toggle=n=>onEmotes(emotes.includes(n)?emotes.length>1?emotes.filter(v=>v!==n):emotes:[...emotes.slice(emotes.length>3?1:0),n]);
 return <section className="wmn" role="dialog" aria-label="Your player"><header><PlayerPlate big info={info} shown={shown}/><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button></header>
  <nav className="ui-seg" aria-label="Your player">{tabs.map(([id,name])=><button type="button" key={id} className={tab===id?'active':''} aria-pressed={tab===id} onClick={()=>setTab(id)}>{name}</button>)}</nav>
  <div className="wmn-body">
   {tab==='player'&&<><p>Who you walk around and play as.</p><Picks cards={cards} value={current} onPick={onCard} empty="No card of yours matches that."/></>}
   {tab==='court'&&size}
   {tab==='fit'&&<><Chips name="Clothes" list={FITS} value={wear.fit} onPick={fit=>put({fit})}/>{onKit&&wear.fit==='kit'&&<button type="button" className="ui-btn ghost" onClick={onKit}><Shirt size={18}/> Uniform: {kitName}</button>}{wear.fit!=='kit'&&<><Swatches name="Top" list={SHADES} value={wear.top} onPick={top=>put({top})}/><Swatches name="Bottom" list={SHADES} value={wear.bottom} onPick={bottom=>put({bottom})}/><Swatches name={wear.fit==='suit'?'Tie':'Details'} list={SHADES} value={wear.trim} onPick={trim=>put({trim})}/></>}
    <Swatches name="Shoes" list={SHADES} value={wear.shoe} onPick={shoe=>put({shoe:wear.shoe===shoe?null:shoe})}/><Chips name="On his head" list={HATS} value={wear.hat} onPick={hat=>put({hat})}/>{['beanie','phones','santa'].includes(wear.hat)&&<Swatches name="Color" list={SHADES} value={wear.hatColor} onPick={hatColor=>put({hatColor})}/>}
    <fieldset className="lm-chips"><legend>Extras</legend><div>{[['sleeve','Arm sleeve'],['band','Headband'],['socks','High socks']].map(([id,name])=><button type="button" key={id} className={wear[id]?'on':''} aria-pressed={wear[id]} onClick={()=>put({[id]:!wear[id]})}>{name}</button>)}</div></fieldset><p className="wmn-note">In a game everybody wears the team uniform. Shoes, hats and extras stay on.</p></>}
   {tab==='look'&&look}
   {tab==='plate'&&<><p>Everybody sees this over your head, before games and during them.</p><div className="wmn-plates">{PLATES.map(([id,name,need,bg])=>{const shut=level<need;return <button type="button" key={id} disabled={shut} className={plate===id?'on':''} aria-pressed={plate===id} style={{background:bg}} onClick={()=>onPlate(id)}><b>{name}</b>{shut?<small><Lock size={12}/> {RANKS[need-1][1]}</small>:plate===id&&<Check size={17}/>}</button>;})}</div>{cards&&<><h3>Card on display</h3><Picks cards={cards} value={show} onPick={onShow} empty="No card of yours matches that."/></>}</>}
   {tab==='emotes'&&<><p>Pick four for your emote button.</p><div className="lm-chips"><div>{PARTY.map(([id,name],n)=><button type="button" key={id} className={emotes.includes(n)?'on':''} aria-pressed={emotes.includes(n)} onClick={()=>toggle(n)}>{name}</button>)}</div></div></>}
  </div></section>;
}
export {NEED};
