import React,{useMemo,useState} from 'react';
import {PersonStanding} from 'lucide-react';
import Stage3D from '../Stage3D.jsx';
import {CardPhoto} from '../MyTeamCards.jsx';
import {POSE_NAMES} from '../../lib/actors.js';
import {groupShot,portraitShot} from '../../lib/sets.js';
import {TEAM_COLORS} from '../../lib/teamColors.js';
import {cleanName,seasonLabel,teamName} from '../../lib/cardLibrary.js';
import {kitFor} from '../../lib/vaultKit.js';
import {RARITIES,rarityOf} from '../../lib/myteamRules.js';

const best=list=>[...list].sort((a,b)=>b.ovr-a.ovr)[0];
// Any player from any season in 3D, in any uniform and pose. Swipe to walk around him.
export default function ModelLab({library}){
 const [query,setQuery]=useState(''),[who,setWho]=useState('stephencurry'),[v,setV]=useState(null),[kit,setKit]=useState('OWN'),[pose,setPose]=useState('hips'),[close,setClose]=useState(true),[five,setFive]=useState(false);
 const seasons=library.people.get(who)||[],card=seasons.find(c=>c.v===v)||best(seasons),wanted=cleanName(query),found=wanted.length>2?[...library.people.entries()].filter(([key])=>key.includes(wanted)).slice(0,6).map(([key,list])=>[key,best(list)]):[];
 const tint=TEAM_COLORS[card?.player.team]?.[0]||'#ff3b50',cast=useMemo(()=>{if(!card)return [];const list=five?[card,...library.list.filter(c=>c.player.team===card.player.team&&c.player.season===card.player.season&&c.player.id!==card.player.id).sort((a,b)=>b.ovr-a.ovr).slice(0,4)]:[card];return list.map(c=>({card:{...c,photo:c.player.headshotUrl},kit:kitFor(kit,c)}));},[card,kit,five]),set=useMemo(()=>five?groupShot({glow:tint,poses:'calm'}):portraitShot({glow:tint,pose,far:close?6.6:10.6,aim:close?4.7:3.6}),[tint,pose,close,five]);
 if(!card)return null;
 return <><section className="dc-model"><Stage3D cast={cast} set={set} look={kit+pose+close} tone="red" label={card.player.name+' in 3D'} fallback={<p className="dv-error">This device can’t draw 3D right now.</p>}><div className="dc-who"><b>{card.player.name}</b><small>{seasonLabel(card.player.season)} {teamName(card.player.team)}, {card.ovr}</small></div></Stage3D></section>
  <section className="ui-panel dp"><label className="dv-search"><PersonStanding size={18}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Find a player" aria-label="Find a player"/></label>{found.map(([key,c])=><button type="button" className="dp-find" key={key} onClick={()=>{setWho(key);setV(null);setQuery('');}}><CardPhoto url={c.player.headshotUrl} name={c.player.name}/><b>{c.player.name}</b><small>best {c.ovr}</small></button>)}
   <div className="dp-pair"><select value={card.v} aria-label="Season" onChange={event=>setV(event.target.value)}>{[...seasons].reverse().map(c=><option key={c.v} value={c.v}>{seasonLabel(c.player.season)} {teamName(c.player.team)}, {c.ovr}</option>)}</select><select value={kit} aria-label="Uniform" onChange={event=>setKit(event.target.value)}><option value="OWN">His own uniform</option><option value="VAULT">Vault purple</option>{Object.keys(TEAM_COLORS).map(code=><option key={code} value={code}>{teamName(code)}</option>)}</select></div>
   <h3>Pose</h3><div className="dp-chips">{POSE_NAMES.map(name=><button type="button" key={name} className={!five&&pose===name?'on':''} aria-pressed={!five&&pose===name} onClick={()=>{setFive(false);setPose(name);}}>{name.charAt(0).toUpperCase()+name.slice(1)}</button>)}</div>
   <h3>Camera</h3><div className="ui-seg" role="group" aria-label="Camera">{[['close','Face'],['full','Whole body'],['five','His team']].map(([id,name])=>{const on=id==='five'?five:!five&&close===(id==='close');return <button type="button" key={id} className={on?'active':''} aria-pressed={on} onClick={()=>{setFive(id==='five');if(id!=='five')setClose(id==='close');}}>{name}</button>;})}</div>
   <p>{card.player.headshotUrl?'This card has a photo.':'No photo for this card yet, so the face is drawn plain.'} Rarity: {RARITIES[card.rarity||rarityOf(card.ovr)]?.name}.</p></section></>;
}
