import React,{useCallback,useMemo,useState} from 'react';
import World from '../world/World.jsx';
import WorldMenu from '../world/WorldMenu.jsx';
import {KitSheet} from '../vault/VaultHome.jsx';
import {buildOpponent} from '../../lib/myteamGame.js';
import {POSITIONS,cardRating,fitsPosition} from '../../lib/myteamRules.js';
import {cleanDesign,cleanWear} from '../../lib/wear.js';
import {cleanKit,gameKit,kitFor,kitName,wordOf,wornBy} from '../../lib/vaultKit.js';

const SPOTS={1:['SF'],2:['PG','PF'],3:['PG','SF','C'],4:['PG','SG','PF','C'],5:POSITIONS},hash=text=>{let h=7;for(const c of String(text))h=(h*31+c.charCodeAt(0))>>>0;return h;},CREWS=[['#22232b','#f0b545'],['#c0392b','#f1efe9'],['#2c5f8a','#f1efe9'],['#3f7d4a','#f1efe9'],['#d97b2b','#17151c']];
// The park, from the Vault: you walk around as one of your cards, and play with it against whoever is there.
export default function VaultPark({save,setSave,library,name,supabase,userId,five,giftReady,onGift,onContest,onSettle,onClose}){
 const you=save.you,[kits,setKits]=useState(false),mineAll=save.collection,sorted=useMemo(()=>[...mineAll].sort((a,b)=>cardRating(b)-cardRating(a)),[mineAll]),best=sorted[0]||library.list[0],top=[...five].sort((a,b)=>cardRating(b)-cardRating(a))[0]||best;
 const mine=mineAll.find(c=>c.id===you.card)||top,front=mineAll.find(c=>c.id===you.show)||best,kit=wornBy(save),setYou=change=>setSave(s=>({...s,you:{...s.you,...change}}));
 const info=useMemo(()=>({n:name,v:mine.v,o:cardRating(mine),k:kit,r:save.park.rep,d:front.v,p:you.plate,f:five.map(c=>c.v),w:you.wear}),[name,mine,JSON.stringify(kit),save.park.rep,front,you.plate,you.wear,five]);
 // Whoever this is on the other end, as a card we can put on the floor.
 const cardOf=useCallback(q=>{const known=library.byId.get(q.v)||library.list[hash(q.n)%library.list.length],k=q.k&&typeof q.k==='object'?cleanDesign(q.k):cleanKit(q.k);return {...known,ovr:Math.max(40,Math.min(110,q.o||known.ovr)),photo:known.player.headshotUrl,wear:q.w?cleanWear(q.w):null,kit:kitFor(k||'OWN',known)};},[library]);
 const shownOf=useCallback(q=>{const c=library.byId.get(q?.d);return c?{name:c.player.name,photo:c.player.headshotUrl,ovr:c.ovr,rarity:c.rarity}:null;},[library]);
 // One look per side: whatever the first real person over there wears. A crew has its own colors.
 const teamOf=useCallback((seats,side)=>{const lead=seats.find(q=>q?.u);if(!lead)return {colors:CREWS[hash(seats.map(q=>q?.v).join())%CREWS.length],word:'PARK'};const k=lead.k&&typeof lead.k==='object'?cleanDesign(lead.k):cleanKit(lead.k);if(k==='OWN'){const code=library.byId.get(lead.v)?.player.team;return code?{code,word:wordOf(code)}:gameKit('VAULT');}return gameKit(k);},[library]);
 // Your side's empty spots go to your own lineup. The other side's go to theirs, or to a crew if nobody real is over there.
 const fill=useCallback(({need,have,lead,crew,size})=>{
  if(need<1)return [];const used=new Set(have.map(q=>library.byId.get(q.v)?.player.id)),out=[],add=c=>{if(!c||used.has(c.player.id)||out.length>=need)return;used.add(c.player.id);out.push({n:c.player.name,v:c.v,o:cardRating(c),k:'VAULT'});},slots=SPOTS[size]||POSITIONS;
  if(lead){const own=lead.f.map(v=>library.byId.get(v)).filter(Boolean),open=slots.filter(slot=>!have.some(q=>fitsPosition(library.byId.get(q.v)?.player,slot)));for(const slot of open)add(own.find(c=>!used.has(c.player.id)&&fitsPosition(c.player,slot)));own.forEach(add);}
  const rating=lead?Math.max(74,lead.o-7):crew.rating;for(let i=0;i<4&&out.length<need;i++)buildOpponent(library,{rating:size===1&&!lead?Math.round((rating+cardRating(mine))/2):rating},Math.random,slots).forEach(add);return out;
 },[library,mine]);
 const me=useMemo(()=>({card:{...mine,photo:mine.player.headshotUrl,wear:you.wear},kit:kitFor(kit,mine)}),[mine,you.wear,JSON.stringify(kit)]);
 return <><World place="park" room="winter1" me={me} info={info} streak={save.park.streak} supabase={supabase} userId={userId} cardOf={cardOf} teamOf={teamOf} shownOf={shownOf} fill={fill} emotes={you.emotes} gift={{ready:giftReady}} onGift={onGift} onContest={()=>onContest(mine)} onSettle={result=>onSettle(result,mine)} onInvite={()=>''} onClose={onClose}
   menu={close=><WorldMenu info={info} shown={shownOf(info)} wear={you.wear} onWear={wear=>setYou({wear})} cards={sorted} current={mine.id} onCard={card=>setYou({card:card.id})} show={front.id} onShow={card=>setYou({show:card.id})} plate={you.plate} onPlate={plate=>setYou({plate})} emotes={you.emotes} onEmotes={emotes=>setYou({emotes})} onKit={()=>setKits(true)} kitName={kitName(save)} onClose={close}/>}/>
  {kits&&<KitSheet kit={save.kit} design={save.design} card={mine} onPick={id=>setSave(s=>({...s,kit:cleanKit(id)}))} onDesign={design=>setSave(s=>({...s,design,kit:'MINE'}))} onClose={()=>setKits(false)}/>}</>;
}
