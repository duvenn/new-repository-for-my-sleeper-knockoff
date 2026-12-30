import React,{useMemo,useState} from 'react';
import {Check,Link2,Plus,Search,Shirt,Wand2,X} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import {CardPhoto,PlayerCard} from '../MyTeamCards.jsx';
import {KitSheet} from './VaultHome.jsx';
import {FIRE,fireOf,skillsOf} from '../../lib/court.js';
import {POSITIONS,cardRating,fitsPosition} from '../../lib/myteamRules.js';
import {seasonLabel,teamName} from '../../lib/cardLibrary.js';
import {MATE_LIMIT,playedTogether,readyLineup} from '../../lib/vaultSystems.js';

const SPOT={C:[50,19],SF:[18,49],PF:[82,49],PG:[30,81],SG:[70,81]},AREAS=[['Shooting',k=>(k.three*1.3+k.mid*.7)/2],['Inside',k=>k.finish],['Playmaking',k=>(k.pass+k.handle)/2],['Defense',k=>(k.defense*1.4+k.steal*.6)/2],['Boards',k=>(k.rebound*1.4+k.block*.6)/2]];
export const strengths=cards=>AREAS.map(([name,of])=>{const list=cards.map(card=>of(skillsOf(card))).sort((a,b)=>b-a);return [name,list.length?Math.round(list.slice(0,3).reduce((a,b)=>a+b,0)/Math.min(3,list.length)):0];});
const last=name=>name.split(' ').slice(1).join(' ')||name;
export default function VaultLineup({save,library,lineupCards,rating,pairs,photoFor,isSyncing,lineupReady,onSwitch,onSlot,onAutoPick,onKit,onDesign}){
 const [kits,setKits]=useState(false),cards=lineupCards.map(row=>row.card).filter(Boolean),ready=useMemo(()=>readyLineup(library,cards,save),[library,save.lineup,save.xp,save.perks,save.collection]),bars=useMemo(()=>strengths(ready),[ready]),where=card=>lineupCards.find(row=>row.card===card)?.slot;
 return <div className="vl">
  <header className="vl-top"><strong>{rating||'–'}<small>OVR</small></strong><button type="button" className="vh-round" onClick={()=>setKits(true)} aria-label="Uniforms"><Shirt size={20}/></button><button type="button" className="ui-btn" onClick={onAutoPick} disabled={isSyncing}><Wand2 size={18}/> Best five</button></header>
  <div className="ui-seg vl-boards" role="group" aria-label="Saved lineups">{[0,1,2].map(i=><button type="button" key={i} className={save.board===i?'active':''} aria-pressed={save.board===i} disabled={isSyncing} onClick={()=>onSwitch(i)}>Lineup {i+1}</button>)}</div>
  <div className="vl-floor"><svg viewBox="0 0 100 124" preserveAspectRatio="none" aria-hidden="true"><path d="M0 1H100M34 0V34H66V0M34 34A16 11 0 0 0 66 34M6 0V26A46 52 0 0 0 94 26V0M36 124A14 12 0 0 1 64 124"/><circle cx="50" cy="8" r="2.4"/></svg>
   <svg className="vl-links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">{pairs.map(({a,b})=>{const [x,y]=SPOT[where(a)]||[],[p,q]=SPOT[where(b)]||[];return x===undefined||p===undefined?null:<line key={a.id+b.id} x1={x} y1={y} x2={p} y2={q}/>;})}</svg>
   {lineupCards.map(({slot,card})=><div key={slot} className="vl-spot" style={{left:SPOT[slot][0]+'%',top:SPOT[slot][1]+'%'}}><b>{slot}</b>{card?<PlayerCard card={card} photo={photoFor(card)} compact onClick={()=>onSlot(slot)}/>:<button type="button" className="vl-empty" onClick={()=>onSlot(slot)}><Plus size={26}/>Add</button>}</div>)}</div>
  <div className="vl-side"><section className="ui-panel vl-bars"><h2>What you’re good at</h2><ul>{bars.map(([name,value])=><li key={name}><span>{name}</span><i><u style={{width:Math.max(0,Math.min(100,(value-60)*2.2))+'%'}}/></i><b>{value||'–'}</b></li>)}</ul>{!lineupReady&&<p>Fill all five spots to play.</p>}</section>
   <section className="ui-panel vm"><h2><Link2 size={19}/> Running Mates</h2>{pairs.length?<ul>{pairs.map(({a,b,seasons})=><li key={a.id+b.id}><span className="vm-faces"><CardPhoto url={a.player.headshotUrl} name={a.player.name}/><CardPhoto url={b.player.headshotUrl} name={b.player.name}/></span><b>{last(a.player.name)} and {last(b.player.name)}</b><small>{seasons} {seasons===1?'season':'seasons'} together</small></li>)}</ul>:<p>Start two players who were real teammates, in any season, and they help each other.</p>}<p className="vm-rule">Each one gets +2 shooting, drives, passing and defense, for up to {MATE_LIMIT} mates. Counts against the CPU, not online.</p></section></div>
  {kits&&<KitSheet kit={save.kit} design={save.design} card={[...cards].sort((a,b)=>cardRating(b)-cardRating(a))[0]||library?.list[0]} onDesign={onDesign} onPick={onKit} onClose={()=>setKits(false)}/>}
 </div>;
}
// Who goes in this spot. Shows what changes: the rating, and who he really played with.
export function SwapSheet({slot,save,library,lineupCards,isSyncing,photoFor,onAssign,onClear,onClose}){
 const [find,setFind]=useState(''),now=lineupCards.find(row=>row.slot===slot)?.card,others=lineupCards.filter(row=>row.card&&row.slot!==slot).map(row=>row.card),wanted=find.toLowerCase().trim(),list=useMemo(()=>save.collection.filter(card=>fitsPosition(card.player,slot)&&(!wanted||(card.player.name+' '+teamName(card.player.team)+' '+card.player.season).toLowerCase().includes(wanted))).sort((a,b)=>cardRating(b)-cardRating(a)).slice(0,60),[save.collection,slot,wanted]);
 return <Overlay className="ui-sheet-layer ui-purple" onClose={onClose} closeOnBackdrop label={'Choose a '+slot}><section className="ui-sheet sw"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>Choose your {slot}</h2>
  {save.collection.length>14&&<label className="sw-find"><Search size={17}/><input value={find} onChange={event=>setFind(event.target.value)} placeholder="Name, team or year" aria-label="Search your cards"/></label>}
  <div className="mt-picker">{list.map(card=>{const on=now?.id===card.id,at=POSITIONS.find(p=>p!==slot&&save.lineup[p]===card.id),same=!at&&others.some(other=>other.player.id===card.player.id),mates=library?others.filter(other=>playedTogether(library,card,other)).length:0,gap=now&&!on?cardRating(card)-cardRating(now):0,style=FIRE[fireOf({sk:skillsOf(card)})].name;return <button type="button" key={card.id} className={'tier-'+card.rarity.toLowerCase()+(on?' current':'')} disabled={isSyncing||same} onClick={()=>on?onClose():onAssign(card.id,slot)}><CardPhoto url={photoFor(card)} name={card.player.name}/><span><b>{card.player.name}</b><small>{seasonLabel(card.player.season)} {teamName(card.player.team)}, {style}{same?'. Already starting':at?'. Now at '+at:''}</small>{mates>0&&<em><Link2 size={13}/> {mates} {mates===1?'mate':'mates'}</em>}</span>{on?<Check size={18}/>:gap!==0&&<i className={gap>0?'up':'down'}>{gap>0?'+':''}{gap}</i>}<strong>{cardRating(card)}</strong></button>;})}{!list.length&&<p>{wanted?'Nobody matches that.':'None of your cards can play '+slot+'. Open a pack to find one.'}</p>}</div>
  {now&&<button type="button" className="ui-btn ghost" onClick={()=>onClear(slot)}>Remove from lineup</button>}</section></Overlay>;
}
