import React,{useEffect,useMemo,useState} from 'react';
import {ArrowRight,FastForward,Layers,PackageOpen,Trash2,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import RevealFX from './RevealFX.jsx';
import {PlayerCard,PackArt} from './MyTeamCards.jsx';
import {RARITY_ORDER,cardRating,sellCardValue} from '../lib/myteamRules.js';
import {playSound} from '../lib/audio.js';

const tierRank=card=>RARITY_ORDER.indexOf(card.rarity);
const levelOf=card=>cardRating(card)>=99?5:tierRank(card);
// Longer build-up for better cards.
const CHARGE=[260,480,900,2100,3100,4300];
// sealed -> one card at a time, best card last -> summary
export default function PackOpening({session,photoFor,sellable,onSellDuplicates,onOpenAnother,onClose}){
 const cards=useMemo(()=>[...session.cards].sort((a,b)=>tierRank(a)-tierRank(b)||cardRating(a)-cardRating(b)),[session]);
 const [step,setStep]=useState(-1),[flipped,setFlipped]=useState(false),[tearing,setTearing]=useState(false),[clue,setClue]=useState(0),[count,setCount]=useState(90);
 const done=step>=cards.length,card=cards[step];
 useEffect(()=>{setStep(-1);setFlipped(false);setTearing(false);},[session.id]);
 useEffect(()=>{
  if(step<0||done)return;
  setFlipped(false);setClue(0);setCount(90);
  if(levelOf(cards[step])>=3)playSound(levelOf(cards[step])===5?'pack-99':'pack-rare',levelOf(cards[step]));
  const level=levelOf(cards[step]),wait=CHARGE[level],timers=[];
  // Diamond and up tease position, then team, then rating before the card turns.
  if(level>=3)[.16,.42,.68].forEach((at,index)=>timers.push(window.setTimeout(()=>setClue(index+1),wait*at)));
  if(level===5)for(let n=91;n<=99;n++)timers.push(window.setTimeout(()=>setCount(n),wait*(.68+.3*(n-90)/9)));
  timers.push(window.setTimeout(()=>{playSound('pack-flip');setFlipped(true);},wait));
  return()=>timers.forEach(window.clearTimeout);
 },[step,done,cards]);
 const rip=()=>{if(tearing)return;playSound('pack-rip');setTearing(true);window.setTimeout(()=>{setTearing(false);setStep(0);},950);};
 const advance=()=>{if(step>=0&&!done&&!flipped){playSound('pack-flip');setFlipped(true);return;}setStep(value=>Math.min(cards.length,value+1));};
 const best=cards[cards.length-1],level=card?levelOf(card):0,topLevel=levelOf(best);
 const duplicates=cards.filter(item=>item.isDuplicate&&sellable.has(item.id));
 const duplicateValue=duplicates.reduce((sum,item)=>sum+sellCardValue(cardRating(item)),0);
 return <Overlay className={'po-screen'+(card?' tier-'+card.rarity.toLowerCase():'')+(flipped?' flipped':'')+' level-'+(card?level:topLevel)+(tearing?' tearing':'')} onClose={onClose} label={session.name+' opening'}>
  <header className="po-bar"><b>{session.name}</b><span>{done?cards.length+(cards.length===1?' card':' cards')+' added':step<0?cards.length+(cards.length===1?' card':' cards'):step+1+' of '+cards.length}</span><button type="button" onClick={onClose} aria-label="Close pack"><X size={18}/></button></header>
  {step<0&&<button type="button" className="po-sealed" onClick={rip}><span className="po-pack"><span className="po-half top"><PackArt type={session.packType}/></span><span className="po-half bottom"><PackArt type={session.packType}/></span><i/></span><strong>{tearing?'\u00a0':'Tap to rip it open'}</strong></button>}
  {tearing&&<RevealFX level={Math.min(3,topLevel)} phase="burst" seed="rip"/>}
  {card&&<div className="po-reveal" onClick={advance}>
   <RevealFX key={card.id} level={level} phase={flipped?'burst':'charge'} seed={card.id}/>
   <div className="po-rays" aria-hidden="true"/>
   <div className={'po-card'+(flipped?' is-up':'')} key={'card-'+card.id}>
    <div className="po-face po-back" aria-hidden={flipped}><span>CS</span></div>
    <div className="po-face po-front" aria-hidden={!flipped}><PlayerCard card={card} photo={photoFor(card)} as="div"/></div>
   </div>
   {!flipped&&level>=3&&clue>0&&<div className="po-clue" aria-hidden="true"><b key={clue===3&&level===5?'n'+count:clue}>{clue===1?card.player.position:clue===2?(card.series==='legend'?'LEGEND':card.player.team):level===5?count:cardRating(card)}</b></div>}
   {flipped&&level===5&&<div className="po-ninety" aria-hidden="true"><b>99</b><span>Overall</span></div>}
   <p className="po-note" role="status">{flipped?(card.isDuplicate?'Duplicate, sells for '+sellCardValue(cardRating(card)).toLocaleString()+' credits':'New to your collection'):'\u00a0'}</p>
  </div>}
  {done&&<div className="po-summary">
   <div className={'po-best tier-'+best.rarity.toLowerCase()}><small>Best pull</small><h2>{best.player.name}</h2><span>{cardRating(best)} OVR · {best.rarity}</span></div>
   <div className="po-grid">{[...cards].reverse().map((item,i)=><div key={item.id} style={{'--i':i}}><PlayerCard card={item} photo={photoFor(item)} as="div" compact/>{item.isDuplicate&&<small>{sellable.has(item.id)?'Duplicate':'Sold'}</small>}</div>)}</div>
   {session.missingGuarantee&&<p className="po-note">No player in the current pool reached the guaranteed tier, so you got the best one available.</p>}
  </div>}
  <footer className="po-actions">
   {step<0&&<button type="button" className="ui-btn" onClick={rip} disabled={tearing}><PackageOpen size={18}/> Open pack</button>}
   {card&&<><button type="button" className="ui-btn" onClick={advance}>{!flipped?'Reveal':step+1<cards.length?'Next card':'See all cards'} <ArrowRight size={18}/></button><button type="button" className="ui-btn ghost" onClick={()=>setStep(cards.length)}><FastForward size={18}/> Skip</button></>}
   {done&&<><button type="button" className="ui-btn" onClick={onOpenAnother}><PackageOpen size={18}/> Open another</button>{duplicates.length>0&&<button type="button" className="ui-btn ghost" onClick={()=>onSellDuplicates(duplicates.map(item=>item.id))}><Trash2 size={18}/> Sell {duplicates.length} {duplicates.length===1?'duplicate':'duplicates'} · {duplicateValue.toLocaleString()}</button>}<button type="button" className="ui-btn ghost" onClick={onClose}><Layers size={18}/> Done</button></>}
  </footer>
 </Overlay>;
}
