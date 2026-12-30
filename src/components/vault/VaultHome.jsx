import React,{useCallback,useMemo,useState} from 'react';
import {Check,ChevronRight,Coins,Gamepad2,Gift,Plus,Shirt,Users,Wand2,Wifi,X} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import Stage3D from '../Stage3D.jsx';
import {CardPhoto,PackArt,PlayerCard} from '../MyTeamCards.jsx';
import {DEAL_OFF} from '../../lib/vaultSystems.js';
import {METER_SIZE,PACK_TYPES,RARITIES,cardRating} from '../../lib/myteamRules.js';
import {NBA_TEAMS,teamLogo} from '../../lib/mynba.js';
import {TEAM_COLORS} from '../../lib/teamColors.js';
import {teamName} from '../../lib/cardLibrary.js';
import {groupShot} from '../../lib/sets.js';
import {kitFor,wornBy} from '../../lib/vaultKit.js';
import KitMaker from '../maker/KitMaker.jsx';
import {DAILY_PACK,dailyList,dailyReady,freshDaily} from '../../lib/vaultDaily.js';
import {NIGHT_GAMES,nightCardId} from '../../lib/nightGames.js';
import {SeasonBar} from './SeasonTrack.jsx';

const TONE={paint:'#3d1c5e',you:'#c57bff',cpu:'#ffb37a',glow:'#a04be8',ink:'#120a1b'};
// Your actual five, standing at center court in uniform. The ring under each one is the color of his card.
function Floor({five,kit,photoFor,onCard,onSlot,children}){
 const order=useMemo(()=>[...five].sort((a,b)=>(b.card?cardRating(b.card):0)-(a.card?cardRating(a.card):0)),[five]),cast=useMemo(()=>order.map(({card})=>card?{card,kit:kitFor(kit,card)}:null),[order,JSON.stringify(kit)]);
 const set=useMemo(()=>groupShot({form:'wedge',poses:'cards',glow:TONE.glow,colors:order.map(({card})=>card?RARITIES[card.rarity].color:'#6b5a80'),aim:3.5,low:2.7}),[order]);
 const tap=useCallback(i=>{const {slot,card}=order[i];if(card)onCard(card);else onSlot(slot);},[order,onCard,onSlot]);
 return <Stage3D className="vh-stage" cast={cast} look={JSON.stringify(kit)} set={set} tone={TONE} mark="HARDWOOD" label="Your starting five" onTap={tap}
  tag={(who,i)=>{const {slot,card}=order[i];return card?<button type="button" className={'vh-chip tier-'+card.rarity.toLowerCase()} onClick={()=>onCard(card)} aria-label={card.player.name+', '+slot+', '+cardRating(card)}><b>{cardRating(card)}</b><small>{slot}</small></button>:<button type="button" className="vh-chip add" onClick={()=>onSlot(slot)} aria-label={'Add a '+slot}><Plus size={15}/><small>{slot}</small></button>;}}
  fallback={<div className="vh-stage vh-flat">{order.map(({slot,card},i)=><button type="button" key={slot} className={'p'+i} onClick={()=>tap(i)} aria-label={card?card.player.name:'Add a '+slot}>{card?<><CardPhoto url={photoFor(card)} name={card.player.name} width={350}/><b>{cardRating(card)}</b></>:<Plus size={24}/>}</button>)}</div>}>{children}</Stage3D>;
}
export function KitSheet({kit,design=null,card=null,onPick,onDesign,onClose}){
 const [making,setMaking]=useState(false);
 const teams=NBA_TEAMS.map(([code])=>code),old=['SEA','VAN','CHH','NJN','BUF','SDC','NOJ','MNL','KCK','SYR','WSB','CIN'];
 const Row=({codes,title})=><><h3>{title}</h3><div className="kt-grid">{codes.map(code=>{const [main,trim]=TEAM_COLORS[code];return <button type="button" key={code} className={kit===code?'active':''} aria-pressed={kit===code} style={{'--main':main,'--trim':trim}} onClick={()=>onPick(code)}><i aria-hidden="true"/><span>{teamName(code)}</span></button>;})}</div></>;
 return <Overlay className="ui-sheet-layer ui-purple" onClose={onClose} closeOnBackdrop label="Uniforms"><section className="ui-sheet kt"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>Uniforms</h2><p>What your five wear, here and in games.</p>
  <div className="kt-big"><button type="button" className={kit==='OWN'?'active':''} aria-pressed={kit==='OWN'} onClick={()=>onPick('OWN')}><b>Their own</b><small>Each from his card’s team. In games they wear Vault purple.</small></button><button type="button" className={kit==='VAULT'?'active':''} aria-pressed={kit==='VAULT'} onClick={()=>onPick('VAULT')}><b>Vault purple</b><small>The house uniform</small></button>{onDesign&&<div className={'kt-mine'+(kit==='MINE'?' active':'')} style={design?{'--main':design.main,'--trim':design.trim}:undefined}><button type="button" aria-pressed={kit==='MINE'} onClick={()=>design?onPick('MINE'):setMaking(true)}><i aria-hidden="true"/><b>{design?'Your design':'Design your own'}</b><small>{design?design.word||'No words on it':'Colors, cut, pattern and letters'}</small></button>{design&&<button type="button" className="ui-btn ghost" onClick={()=>setMaking(true)}>Edit</button>}</div>}</div>{making&&card&&<KitMaker design={design} card={card} onSave={next=>{setMaking(false);onDesign(next);}} onClose={()=>setMaking(false)}/>}
  <Row title="Teams" codes={teams}/><Row title="Throwbacks" codes={old.filter(code=>TEAM_COLORS[code])}/></section></Overlay>;
}
// Three small jobs that change every day. Doing all of them is a pack.
export function Tonight({daily,onTake,compact=false}){
 const now=freshDaily(daily),list=dailyList(),paid=list.filter(item=>now.paid.includes(item.id)).length;
 return <section className="vd"><header className="ui-head"><h2>Tonight</h2><span>{paid===3?'All done. New ones tomorrow.':'All three for a free '+PACK_TYPES[DAILY_PACK].name.toLowerCase().replace(/\b\w/g,c=>c.toUpperCase())+' pack'}</span></header>
  <ul>{list.map(item=>{const have=Math.min(item.need,now.count[item.id]||0),done=now.paid.includes(item.id),ready=dailyReady(now,item);return <li key={item.id} className={done?'done':ready?'ready':''}><span className="vd-ring" style={{'--p':have/item.need}} aria-hidden="true"><b>{done?<Check size={17}/>:have}</b></span><span><b>{item.text}</b><small>{done?'Done':have+' of '+item.need}</small></span>{ready?<button type="button" className="ui-btn" data-sfx="coin" onClick={()=>onTake(item)}><Coins size={16}/>{item.credits}</button>:!done&&<em><Coins size={14}/>{item.credits}</em>}</li>;})}</ul></section>;
}
export default function VaultHome({save,five,rating,lineupReady,isSyncing,photoFor,library,queue,featured,isFree,waiting,recent,onCard,onSlot,onKit,onDesign,goTo,openShop,onAutoPick,onOnline,onTakeDaily,onNight,onSeason,onPark}){
 const [kits,setKits]=useState(false),{record}=save,played=record.wins+record.losses,next=NIGHT_GAMES.find(game=>(save.stars[game.id]||0)<3),nightCard=next&&library?.byId.get(nightCardId(next)),free=Object.entries(save.freePacks).filter(([id,n])=>PACK_TYPES[id]&&n>0),count=free.reduce((sum,[,n])=>sum+n,0);
 return <div className="vh">
  <section className="vh-hero"><Floor five={five} kit={wornBy(save)} photoFor={photoFor} onCard={onCard} onSlot={onSlot}/>
   <div className="vh-copy"><strong>{rating||'–'}<small>OVR</small></strong><p><b>{played?record.wins+'–'+record.losses:'No games yet'}</b>{record.streak>1?record.streak+' wins in a row':played?'Best streak '+(record.best||0):'Your first win pays extra'}</p>
    <button type="button" className="vh-round" onClick={()=>setKits(true)} aria-label="Uniforms"><Shirt size={20}/></button><button type="button" className="vh-round" onClick={()=>goTo('lineup')} aria-label="Lineup"><Users size={20}/></button></div>
   <button type="button" className="vh-play" onClick={()=>lineupReady?goTo('play'):onAutoPick()}>{lineupReady||isSyncing?<><Gamepad2 size={24}/> Play</>:<><Wand2 size={24}/> Build my five</>}</button></section>

  {queue.searching>0&&lineupReady&&<button type="button" className="vh-alert" onClick={onOnline}><Wifi size={20}/><span><b>Someone is looking for a game</b><small>Join and you’ll be matched</small></span><ChevronRight size={20}/></button>}
  <SeasonBar season={save.season} onOpen={onSeason}/>
  <button type="button" className="vp-mode park" data-guide="park" onClick={onPark}><span><small>{save.park.streak>1?save.park.streak+' in a row on the main court':'Walk in and get next'}</small><b>The park</b></span></button>
  <Tonight daily={save.daily} onTake={onTakeDaily}/>
  <button type="button" className="vh-pack" onClick={()=>openShop(featured)}><PackArt type={featured}/><span><small>{count?count+(count===1?' free pack':' free packs')+' to open':'Deal of the day, '+DEAL_OFF*100+'% off'}</small><b>{PACK_TYPES[featured].name}</b><em>{PACK_TYPES[featured].description}</em></span><ChevronRight size={22}/></button>
  {nightCard&&<button type="button" className="vh-night" onClick={()=>onNight(next)}><PlayerCard card={nightCard} photo={photoFor(nightCard)} as="div" compact/><span><small>One Night Only</small><b>{next.name}</b><em>{next.text}</em><i className="vn-stars" aria-label={(save.stars[next.id]||0)+' of 3 stars'}>{[1,2,3].map(n=><u key={n} className={(save.stars[next.id]||0)>=n?'on':''}/>)}</i></span></button>}
  <div className="vh-track"><button type="button" onClick={()=>goTo('play')}><small>The Climb</small><b>Floor {save.climb.floor}</b><span className="ui-bar"><i style={{width:(save.climb.floor-1)*10+'%'}}/></span></button><button type="button" onClick={()=>goTo('packs')}><small>Free Aurora Chase in</small><b>{METER_SIZE-save.meter} {METER_SIZE-save.meter===1?'pack':'packs'}</b><span className="ui-bar"><i style={{width:save.meter/METER_SIZE*100+'%'}}/></span></button><button type="button" className={waiting?'hot':''} onClick={()=>goTo('collection','sets')}><small>Sets</small><b>{waiting?<><Gift size={17}/> {waiting} ready</>:'Collect for packs'}</b></button><button type="button" onClick={()=>goTo('collection','trade')}><small>Trade-Up</small><b>5 cards for 1 better</b></button></div>
  {!!recent.length&&<section className="vh-recent"><header className="ui-head"><h2>Latest pulls</h2><button type="button" onClick={()=>goTo('collection')}>All {save.collection.length} <ChevronRight size={16}/></button></header><div className="mt-rail">{recent.map(card=><PlayerCard key={card.id} card={card} photo={photoFor(card)} compact onClick={()=>onCard(card)}/>)}</div></section>}
  {kits&&<KitSheet kit={save.kit} design={save.design} card={five.map(row=>row.card).filter(Boolean).sort((a,b)=>cardRating(b)-cardRating(a))[0]||library?.list[0]} onDesign={onDesign} onPick={id=>onKit(id)} onClose={()=>setKits(false)}/>}
 </div>;
}
