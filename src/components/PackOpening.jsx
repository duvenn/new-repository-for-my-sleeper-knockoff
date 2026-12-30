import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ArrowRight,FastForward,Layers,PackageOpen,Trash2,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import RevealFX from './RevealFX.jsx';
import {PlayerCard} from './MyTeamCards.jsx';
import {PullScene,SealedPack} from './PackPull.jsx';
import {scenesFor} from '../lib/packScenes.js';
import {RARITIES,RARITY_ORDER,cardRating,sellCardValue} from '../lib/myteamRules.js';
import {TEAM_COLORS} from '../lib/teamColors.js';
import {seasonLabel,teamName} from '../lib/cardLibrary.js';
import {isCalm} from '../lib/motion.js';
import {sfx} from '../lib/sound.js';

const tierRank=card=>RARITY_ORDER.indexOf(card.rarity);
const TIER=RARITY_ORDER.map(name=>RARITIES[name].color),TOP=RARITY_ORDER.indexOf('LASTSHOT');
const light=hex=>{const n=parseInt(String(hex).slice(1,7),16)||0;return ((n>>16)*299+(n>>8&255)*587+(n&255)*114)/1000>120;};
const clues=card=>{const [main='#3b2a55',second='#ffffff']=TEAM_COLORS[card.player.team]||[];return {ovr:cardRating(card),team:card.player.team,nick:teamName(card.player.team)||'',position:card.player.position||'',main,trim:light(main)===light(second)?light(main)?'#16161d':'#ffffff':second,tier:TIER[tierRank(card)]};};
// sealed -> one card at a time, best card last -> summary. Blacktop and Steel deal fast; from Brass up each rarity has its own scene first.
export default function PackOpening({session,photoFor,sellable,onSellDuplicates,onOpenAnother,canOpenAnother=true,onClose}){
 const all=useMemo(()=>[...session.cards].sort((a,b)=>tierRank(a)-tierRank(b)||cardRating(a)-cardRating(b)),[session]),cards=useMemo(()=>session.count>1?all.slice(-6):all,[all]); // several packs at once: the six best get their moment, the rest wait in the list
 const [step,setStep]=useState(-1),[flipped,setFlipped]=useState(false),[go,setGo]=useState(false),[tossed,setTossed]=useState(null),shown=useRef(-1);
 const scenes=useMemo(()=>scenesFor(cards,tierRank),[cards]),done=step>=cards.length,card=cards[step],scene=card&&!isCalm()?scenes[step]:null;
 useEffect(()=>{setStep(-1);setFlipped(false);setGo(false);setTossed(null);},[session.id]);
 useEffect(()=>{if(step<0||done)return;setFlipped(false);if(scene)return;const timer=window.setTimeout(()=>setFlipped(true),isCalm()?60:tierRank(cards[step])>1?460:340);return()=>window.clearTimeout(timer);},[step,done,cards]);
 useEffect(()=>{if(!flipped||!card||shown.current===session.id+step)return;shown.current=session.id+step;const level=tierRank(card);sfx(level>=10?'galaxy':level>=6?'rare':'flip');if(level>=TOP)sfx('cheer',.25);},[flipped]);
 const rip=()=>setGo(true);
 const advance=()=>{if(step>=0&&!done&&!flipped){setFlipped(true);return;}if(card&&!isCalm()){setTossed({card,way:step%2?1:-1,key:step});window.setTimeout(()=>setTossed(old=>old?.key===step?null:old),420);}sfx('pass');setFlipped(false);setStep(value=>Math.min(cards.length,value+1));};
 // The next pictures load ahead of time. Nothing about a card is on the page before it turns over.
 useEffect(()=>{for(const next of cards.slice(Math.max(0,step),Math.max(0,step)+2)){const src=photoFor(next);if(typeof src==='string'&&src){const img=new Image();img.src=src;}}},[step,cards]);
 const best=cards[cards.length-1],level=card?tierRank(card):0,topLevel=tierRank(best);
 const duplicates=all.filter(item=>item.isDuplicate&&sellable.has(item.id));
 const duplicateValue=duplicates.reduce((sum,item)=>sum+sellCardValue(cardRating(item)),0);
 return <Overlay className={'po-screen'+(card?' tier-'+card.rarity.toLowerCase():'')+(flipped?' flipped':'')+(scene?' sc-'+scene:'')} onClose={onClose} label={session.name+' opening'}>
  <header className="po-bar"><b>{session.name}</b><span>{done?all.length+(all.length===1?' card':' cards')+' added':step<0?all.length+(all.length===1?' card':' cards'):step+1+' of '+cards.length}</span><button type="button" onClick={onClose} aria-label="Close pack"><X size={18}/></button></header>
  {step<0&&<SealedPack key={session.id} type={session.packType} best={topLevel} go={go} onOpen={()=>{setFlipped(false);setStep(0);}}/>}
  {card&&<div className="po-reveal" onClick={advance}>
   {scene&&<PullScene key={'scene-'+card.id} id={scene} card={card} info={clues(card)} done={flipped} onEnd={()=>setFlipped(true)}/>}
   {(flipped||!scene)&&<RevealFX key={card.id} level={level} phase={flipped?'burst':'charge'} seed={card.id}/>}
   <div className="po-rays" aria-hidden="true"/>
   <div className={'po-card'+(flipped?' is-up':'')} key={'card-'+card.id}>
    <div className="po-face po-back" aria-hidden={flipped}><span>CS</span></div>
    <div className="po-face po-front">{flipped&&<PlayerCard card={card} photo={photoFor(card)} as="div"/>}</div>
   </div>
   {tossed&&<div className={'po-tossed'+(tossed.way>0?' right':'')} key={'toss-'+tossed.key} aria-hidden="true"><PlayerCard card={tossed.card} photo={photoFor(tossed.card)} as="div"/></div>}
   {flipped&&level>=TOP&&<div className="po-ninety" aria-hidden="true"><b>{cardRating(card)}</b></div>}
   <p className="po-note" role="status">{flipped&&card.night?<><b>{card.night.title}</b><span>{card.night.text}</span><small>{card.night.date}</small></>:flipped?(card.isDuplicate?'Duplicate, sells for '+sellCardValue(cardRating(card)).toLocaleString()+' credits':'New to your collection'):'\u00a0'}</p>
   <ol className="po-pips" aria-hidden="true">{cards.map((item,i)=><li key={item.id} className={i<step||(i===step&&flipped)?'tier-'+item.rarity.toLowerCase():''}/>)}</ol>
  </div>}
  {done&&<div className="po-summary">
   <div className={'po-best tier-'+best.rarity.toLowerCase()}><small>Best pull</small><h2>{best.player.name}</h2><span>{cardRating(best)} {RARITIES[best.rarity].name}, {seasonLabel(best.player.season)} {teamName(best.player.team)}</span></div>
   <div className="po-grid">{[...all].reverse().map((item,i)=><div key={item.id} style={{'--i':i}}><PlayerCard card={item} photo={photoFor(item)} as="div" compact/>{item.isDuplicate&&<small>{sellable.has(item.id)?'Duplicate':'Sold'}</small>}</div>)}</div>
  </div>}
  <footer className="po-actions">
   {step<0&&<button type="button" className="ui-btn" onClick={rip} disabled={go}><PackageOpen size={18}/> Open pack</button>}
   {card&&<><button type="button" className="ui-btn" onClick={advance}>{!flipped?'Reveal':step+1<cards.length?'Next card':'See all cards'} <ArrowRight size={18}/></button><button type="button" className="ui-btn ghost" onClick={()=>setStep(cards.length)}><FastForward size={18}/> Skip</button></>}
   {done&&<>{onOpenAnother&&<button type="button" className="ui-btn" disabled={!canOpenAnother} onClick={onOpenAnother}><PackageOpen size={18}/> {session.count>1?'Open more':'Open another'}</button>}{duplicates.length>0&&<button type="button" className="ui-btn ghost" onClick={()=>onSellDuplicates(duplicates.map(item=>item.id))}><Trash2 size={18}/> Sell {duplicates.length} {duplicates.length===1?'duplicate':'duplicates'} · {duplicateValue.toLocaleString()}</button>}<button type="button" className="ui-btn ghost" onClick={onClose}><Layers size={18}/> Done</button></>}
  </footer>
 </Overlay>;
}
