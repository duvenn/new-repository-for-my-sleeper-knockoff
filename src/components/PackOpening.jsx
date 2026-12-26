import React,{useEffect,useMemo,useState} from 'react';
import {ArrowRight,FastForward,Layers,PackageOpen,Trash2,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {PlayerCard,PackArt} from './MyTeamCards.jsx';
import {RARITY_ORDER,cardRating,sellCardValue} from '../lib/myteamRules.js';

const tierRank=card=>RARITY_ORDER.indexOf(card.rarity);
// sealed -> one card at a time, best card last -> summary
export default function PackOpening({session,photoFor,artPlayer,sellable,onSellDuplicates,onOpenAnother,onClose}){
 const cards=useMemo(()=>[...session.cards].sort((a,b)=>tierRank(a)-tierRank(b)||cardRating(a)-cardRating(b)),[session]);
 const [step,setStep]=useState(-1),[flipped,setFlipped]=useState(false);
 const done=step>=cards.length,card=cards[step];
 useEffect(()=>{setStep(-1);setFlipped(false);},[session.id]);
 useEffect(()=>{
  if(step<0||done)return;
  setFlipped(false);
  const timer=window.setTimeout(()=>setFlipped(true),tierRank(cards[step])>=3?1150:520);
  return()=>window.clearTimeout(timer);
 },[step,done,cards]);
 const advance=()=>{if(step>=0&&!done&&!flipped){setFlipped(true);return;}setStep(value=>Math.min(cards.length,value+1));};
 const best=cards[cards.length-1];
 const duplicates=cards.filter(item=>item.isDuplicate&&sellable.has(item.id));
 const duplicateValue=duplicates.reduce((sum,item)=>sum+sellCardValue(cardRating(item)),0);
 return <Overlay className={'po-screen'+(card?' tier-'+card.rarity.toLowerCase():'')+(flipped?' flipped':'')} onClose={onClose} label={session.name+' opening'}>
  <header className="po-bar"><b>{session.name}</b><span>{done?cards.length+' cards added':step<0?cards.length+' cards':step+1+' of '+cards.length}</span><button type="button" onClick={onClose} aria-label="Close pack"><X size={18}/></button></header>
  {step<0&&<button type="button" className="po-sealed" onClick={advance}><PackArt type={session.packType} player={artPlayer}/><strong>Tap to rip it open</strong></button>}
  {card&&<div className="po-reveal" onClick={advance}>
   <div className="po-rays" aria-hidden="true"/>
   <div className={'po-card'+(flipped?' is-up':'')} key={card.id}>
    <div className="po-face po-back" aria-hidden={flipped}><span>CS</span><small>{tierRank(card)>=3?card.rarity:'COURTSIDE'}</small></div>
    <div className="po-face po-front" aria-hidden={!flipped}><PlayerCard card={card} photo={photoFor(card)} as="div"/></div>
   </div>
   <p className="po-note">{flipped?(card.isDuplicate?'Duplicate · sells for '+sellCardValue(cardRating(card)).toLocaleString()+' credits':'New to your collection'):'\u00a0'}</p>
  </div>}
  {done&&<div className="po-summary">
   <div className={'po-best tier-'+best.rarity.toLowerCase()}><small>Best pull</small><h2>{best.player.name}</h2><span>{cardRating(best)} OVR · {best.rarity}</span></div>
   <div className="po-grid">{[...cards].reverse().map((item,i)=><div key={item.id} style={{'--i':i}}><PlayerCard card={item} photo={photoFor(item)} as="div" compact/>{item.isDuplicate&&<small>{sellable.has(item.id)?'Duplicate':'Sold'}</small>}</div>)}</div>
   {session.missingGuarantee&&<p className="po-note">No player in the current pool reached the guaranteed tier, so you got the best one available.</p>}
  </div>}
  <footer className="po-actions">
   {step<0&&<button type="button" className="ui-btn" onClick={advance}><PackageOpen size={18}/> Open pack</button>}
   {card&&<><button type="button" className="ui-btn" onClick={advance}>{!flipped?'Reveal':step+1<cards.length?'Next card':'See all cards'} <ArrowRight size={18}/></button><button type="button" className="ui-btn ghost" onClick={()=>setStep(cards.length)}><FastForward size={18}/> Skip</button></>}
   {done&&<><button type="button" className="ui-btn" onClick={onOpenAnother}><PackageOpen size={18}/> Open another</button>{duplicates.length>0&&<button type="button" className="ui-btn ghost" onClick={()=>onSellDuplicates(duplicates.map(item=>item.id))}><Trash2 size={18}/> Sell {duplicates.length} {duplicates.length===1?'duplicate':'duplicates'} · {duplicateValue.toLocaleString()}</button>}<button type="button" className="ui-btn ghost" onClick={onClose}><Layers size={18}/> Done</button></>}
  </footer>
 </Overlay>;
}
