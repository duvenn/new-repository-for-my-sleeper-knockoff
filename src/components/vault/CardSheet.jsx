import React,{useMemo} from 'react';
import {Flame,Lock,LockOpen,PackageOpen,Trash2,X} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import {PlayerCard} from '../MyTeamCards.jsx';
import Tilt from '../Tilt.jsx';
import {CourtTimePanel} from '../VaultDesk.jsx';
import {FIRE,fireOf,skillsOf} from '../../lib/court.js';
import {POSITIONS,RARITIES,SERIES,cardRating,fitsPosition,sellCardValue} from '../../lib/myteamRules.js';
import {TYPES,seasonLabel,teamName,versionsOf} from '../../lib/cardLibrary.js';
import {teamPhotoCredit} from '../../lib/teamPhotos.js';

const SKILLS=[['three','Three'],['mid','Midrange'],['finish','Inside'],['handle','Handle'],['pass','Passing'],['speed','Speed'],['defense','Defense'],['steal','Steals'],['block','Blocks'],['rebound','Boards']];
export default function CardSheet({card,library,save,ownedKeys,inLineup,isSyncing,photoFor,onAssign,onSell,onLock,onPerk,onVersion,onFindPack,onClose}){
 const versions=useMemo(()=>versionsOf(library,card),[library,card]),skills=useMemo(()=>skillsOf({...card,boosts:undefined}),[card]),style=FIRE[fireOf({sk:skills})],credit=teamPhotoCredit(card.player),tier='tier-'+card.rarity.toLowerCase(),locked=save.locked.includes(card.id);
 return <Overlay className="ui-sheet-layer ui-purple" onClose={onClose} closeOnBackdrop label={card.player.name}><section className={'ui-sheet cd '+tier}><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button>
  <div className="cd-top"><div className="cd-card"><Tilt><PlayerCard card={card} photo={photoFor(card)} as="div"/></Tilt></div><div><h2>{card.player.name}</h2><p>{seasonLabel(card.player.season)} {teamName(card.player.team)}, {card.player.position}</p><p className="cd-kind"><b>{RARITIES[card.rarity].name}</b>{card.night?'One Night':card.prime&&card.type!=='PRIME'?'The best season of his career':TYPES[card.type]?.[1]}</p>
   <div className="ui-facts">{[['PTS','ppg'],['REB','rpg'],['AST','apg'],['3PT','threePct']].map(([name,key])=>{const value=card.player.stats?.[key];return <span key={key}><b>{value==null?'–':key==='threePct'?Math.round(value*100)+'%':Number(value).toFixed(1)}</b><small>{name}</small></span>;})}</div></div></div>
  {card.night&&<blockquote className="cd-night"><small>{card.night.date}</small><b>{card.night.title}</b><p>{card.night.text}</p></blockquote>}
  {SERIES[card.series]&&<p className={'ps-foil series-'+card.series}><b>{SERIES[card.series].name}</b> {SERIES[card.series].text}</p>}
  <div className="cd-skills">{SKILLS.map(([key,name])=>{const value=Math.round(skills[key]);return <span key={key} className={value>=95?'top':value>=85?'good':value<70?'low':''}><small>{name}</small><i><u style={{width:Math.max(4,Math.min(100,(value-40)*1.55))+'%'}}/></i><b>{value}</b></span>;})}</div>
  <p className="cd-fire"><Flame size={17}/><b>{style.name}</b> When he heats up: {style.text[0].toLowerCase()+style.text.slice(1)}</p>
  {!card.missing&&<><h3>Put him in</h3><div className="mt-slots">{POSITIONS.map(slot=><button type="button" key={slot} className={save.lineup?.[slot]===card.id?'active':''} disabled={isSyncing||!fitsPosition(card.player,slot)} onClick={()=>onAssign(card.id,slot)}>{slot}</button>)}</div></>}
  {card.missing&&<button type="button" className="ui-btn" onClick={()=>onFindPack(card)}><PackageOpen size={18}/> You don’t have this one. Find a pack</button>}
  {versions.length>1&&<><h3>All {versions.length} versions</h3><div className="mt-versions">{versions.map(item=><button type="button" key={item.v} className={'tier-'+item.rarity.toLowerCase()+(item.v===card.v?' active':'')+(ownedKeys.has(item.v)?' have':'')} aria-pressed={item.v===card.v} onClick={()=>onVersion(item)}><b>{item.ovr}</b><small>{item.night?'One Night':seasonLabel(item.player.season)}</small><em>{item.player.team}</em></button>)}</div></>}
  {!card.missing&&<><CourtTimePanel xp={save.xp[card.v]} picks={save.perks[card.v]} onPick={(at,which)=>onPerk(card.v,at,which)}/>
   <div className="cd-end"><button type="button" className="ui-btn ghost" aria-pressed={locked} onClick={()=>onLock(card.id)}>{locked?<><Lock size={17}/> Locked</>:<><LockOpen size={17}/> Lock</>}</button><button type="button" className="ui-btn ghost" disabled={inLineup||isSyncing} onClick={()=>onSell(card.id)}><Trash2 size={17}/>{inLineup?'In your lineup':'Sell for '+sellCardValue(cardRating(card)).toLocaleString()}</button></div></>}
  {credit&&<p className="mt-credit">Photo: <a href={credit.source} target="_blank" rel="noreferrer">{credit.by}</a>, <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a>, cropped</p>}
 </section></Overlay>;
}
