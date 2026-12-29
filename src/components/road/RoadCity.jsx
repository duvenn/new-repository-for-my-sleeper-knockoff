import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {Copy,DoorOpen} from 'lucide-react';
import World from '../world/World.jsx';
import WorldMenu from '../world/WorldMenu.jsx';
import KitMaker from '../maker/KitMaker.jsx';
import {Chips} from '../maker/LookMaker.jsx';
import {LookPicker} from './Locker.jsx';
import {courtSkills,lookOf,overallOf,normalizeBuild,streetGame} from '../../lib/road.js';
import {cardOf as streetCard,ownOf,streetPlayer} from '../../lib/street.js';
import {facePicture} from '../../lib/ownFace.js';
import {newCode} from '../../lib/worldRoom.js';
import {oneKit,wordOf} from '../../lib/vaultKit.js';
import {useLibrary} from '../../lib/useLibrary.js';
import {VAULT_LOCAL} from '../../lib/slots.js';
import {TEAM_COLORS} from '../../lib/teamColors.js';

const SIDES=[{colors:['#2b2d5b','#f6c465'],word:'PIER'},{colors:['#e8734a','#fff6e6'],word:'SAND'}],SPOTS={1:['SF'],2:['PG','PF'],3:['PG','SF','C'],4:['PG','SG','PF','C'],5:['PG','SG','SF','PF','C']};
// The card you picked to show in the Vault is on your plate here too.
const shownFrom=userId=>{try{const save=JSON.parse(localStorage.getItem(VAULT_LOCAL+String(userId||'local'))||'null'),list=save?.collection||[];return (list.find(c=>c.id===save?.you?.show)||[...list].sort((a,b)=>(b.ovr||0)-(a.ovr||0))[0])?.v||'';}catch{return '';}};
// Road to the Ring, off the clock: the boardwalk, the rec, and your own court with a door your friends can come through.
export default function RoadCity({save,setSave,say,face,onFace,userId,name,supabase,onClose}){
 const {library}=useLibrary(),[at,setAt]=useState({place:'pier',room:'pier1',n:0}),[kits,setKits]=useState(false),[typed,setTyped]=useState(''),[copied,setCopied]=useState(false),b=save.build,you=save.you,home=save.home,front=useMemo(()=>shownFrom(userId),[userId]),setYou=change=>setSave(s=>({...s,you:{...s.you,...change}})),setHome=change=>setSave(s=>({...s,home:{...s.home,...change}}));
 // Your court needs a code before anybody can find it.
 useEffect(()=>{if(!home.code)setHome({code:newCode(6)});},[home.code]);
 const ovr=overallOf(save.attributes,b.position),card=useMemo(()=>({id:'me',v:'me',ovr,skills:courtSkills(save.attributes),photo:facePicture(face),look:{...lookOf(save),face},wear:you.wear,player:{id:'me',name:b.name,position:b.position,team:save.team,number:b.number,season:0,stats:{}}}),[ovr,save.attributes,face,b,save.shoe,save.team,you.wear]);
 const side=save.design?{kit:save.design,word:save.design.word,colors:[save.design.main,save.design.trim]}:save.team?{code:save.team,word:wordOf(save.team)}:{colors:['#4f7a1a','#ffffff'],word:'PROSPECT'},kit=oneKit(side),colors=save.design?[save.design.main,save.design.trim]:TEAM_COLORS[save.team]||['#5f8a1c','#ffffff'],mine=at.place==='home'&&at.room==='h'+home.code,word=home.word||b.name.split(' ').at(-1)||'MY COURT';
 const info=useMemo(()=>({n:name||b.name,v:'',k:save.design||'',r:save.street.rep,o:ovr,d:front,p:you.plate,f:[],w:you.wear,own:ownOf(card),...(home.open&&home.code?{b:home.code}:{}),...(mine?{hs:[home.each,home.to],hw:word,hc:colors}:{})}),[name,b,save.design,save.street.rep,ovr,front,you,card,home,mine]);
 const cardOf=useCallback(q=>{const c=streetCard(q),d=c.design;return {...c,kit:oneKit(d?{kit:d,word:d.word,colors:[d.main,d.trim]}:SIDES[0])};},[]);
 const shownOf=useCallback(q=>{const c=library?.byId.get(q?.d);return c?{name:c.player.name,photo:c.player.headshotUrl,ovr:c.ovr,rarity:c.rarity}:null;},[library]);
 const teamOf=useCallback((seats,s)=>{const d=seats.find(q=>q?.u&&q.k&&typeof q.k==='object')?.k,c=d&&streetCard({k:d}).design;return c?{kit:c,word:c.word,colors:[c.main,c.trim]}:SIDES[s==='you'?0:1];},[]);
 const fill=useCallback(({need,have,lead,crew,size})=>{const used=new Set(have.map(q=>q.n)),open=(SPOTS[size]||SPOTS[5]).filter(pos=>!have.some(q=>q.own?.pos===pos)),rating=lead?Math.max(66,lead.o-4):Math.round((crew.rating+ovr*2)/3);return Array.from({length:need},(_,i)=>streetPlayer(rating,open[i]||SPOTS[5][i%5],used));},[ovr]);
 const settle=result=>{const out=streetGame(save,result);say(save,out.save);setSave(out.save);return {rep:out.rep,total:out.save.street.rep,text:out.text};};
 const go=(id,code='')=>{const clean=String(code).toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,10);setAt(old=>id==='rec'?{place:'rec',room:'rec1',n:old.n+1}:id==='home'?{place:'home',room:'h'+home.code,n:old.n+1}:id==='join'&&clean?{place:'home',room:'h'+clean,n:old.n+1}:id==='out'?{place:'pier',room:'pier1',n:old.n+1,start:old.place==='rec'?{x:-78,y:34,yaw:-Math.PI/2}:{x:78,y:34,yaw:Math.PI/2}}:old);setTyped('');};
 const copy=()=>{navigator.clipboard?.writeText(home.code.toUpperCase()).then(()=>{setCopied(true);window.setTimeout(()=>setCopied(false),1600);}).catch(()=>{});};
 const court=<><Chips name="Size" list={[1,2,3,4,5].map(n=>[n,n+' on '+n])} value={home.each} onPick={each=>setHome({each})}/><Chips name="Play to" list={[7,11,15,21].map(n=>[n,String(n)])} value={home.to} onPick={to=>setHome({to})}/><label className="km-word">On the floor and the wall<input value={home.word} maxLength={14} onChange={event=>setHome({word:event.target.value.toUpperCase()})} placeholder={word.toUpperCase()}/></label><Chips name="Front door" list={[[true,'Open to the boardwalk'],[false,'Only with the code']]} value={home.open} onPick={open=>setHome({open})}/><p className="wmn-note">Your floor and walls take the colors of your uniform. The new ones show up the next time you walk in.</p></>;
 return <><World key={at.room+at.n} place={at.place} room={at.room} start={at.start} me={{card,kit}} info={info} streak={save.street.streak} supabase={supabase} userId={userId} cardOf={cardOf} teamOf={teamOf} shownOf={shownOf} fill={fill} emotes={you.emotes} each={at.place==='home'&&mine?home.each:null} options={mine?{to:home.to}:null} word={mine?word:undefined} colors={mine?colors:undefined} onDoor={go} onInvite={at.place==='pier'?()=>home.code:null} onSettle={settle} onClose={at.place==='pier'?onClose:()=>go('out')}
   doorExtra={id=>id==='home'&&<form className="rc-join" onSubmit={event=>{event.preventDefault();go('join',typed);}}><input value={typed} maxLength={10} onChange={event=>setTyped(event.target.value.toUpperCase())} placeholder="A friend’s code" aria-label="A friend’s code" autoCapitalize="characters" autoComplete="off" spellCheck={false}/><button type="submit" className="ui-btn ghost" disabled={typed.trim().length<4}><DoorOpen size={17}/> Join</button></form>}
   extra={mine&&home.code?<button type="button" className="rc-code" onClick={copy} aria-label={'Copy your court code, '+home.code}><Copy size={15}/>{copied?'Copied':home.code.toUpperCase()}</button>:null}
   menu={close=><WorldMenu info={info} shown={shownOf(info)} wear={you.wear} onWear={wear=>setYou({wear})} plate={you.plate} onPlate={plate=>setYou({plate})} emotes={you.emotes} onEmotes={emotes=>setYou({emotes})} onKit={()=>setKits(true)} kitName={save.design?'Your design':save.team?wordOf(save.team):'Prospect'} size={mine?court:null} look={<LookPicker build={b} onChange={change=>setSave(s=>({...s,build:normalizeBuild({...s.build,...change})}))} face={face} onFace={onFace} brands={save.brands||[]} shoe={save.shoe} onShoe={shoe=>setSave(s=>({...s,shoe}))} onMove={()=>{}}/>} onClose={close}/>}/>
  {kits&&<KitMaker design={save.design} card={{...card,wear:null}} theme="mycareer" word={word} onSave={design=>{setSave(s=>({...s,design}));setKits(false);}} onClose={()=>setKits(false)}/>}</>;
}
