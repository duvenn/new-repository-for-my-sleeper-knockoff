import React,{useEffect,useState} from 'react';
import {Check,ChevronRight,Footprints,MessageCircle,Swords,Users,Wallet} from 'lucide-react';
import {CardPhoto} from '../MyTeamCards.jsx';
import {BRANDS,CREW,cashLabel,crewCost,crewLevel,dealOffers,effectText,hire,mailById,signDeal} from '../../lib/roadLife.js';
import {sfx} from '../../lib/sound.js';

// A text waiting for an answer. What you say is up to you, and the small print says what it does.
export function MailCard({save,onReply}){
 const mail=mailById(save.mail),[after,setAfter]=useState(null);useEffect(()=>{if(save.mail)setAfter(null);},[save.mail]);
 if(!mail)return after?<section className="rx-mail done"><header><i><Check size={20}/></i><b>{after}</b></header></section>:null;
 return <section className="rx-mail"><header><i><MessageCircle size={20}/></i><span><small>New text</small><b>{mail.who}</b></span></header><p>{mail.text}</p><div>{mail.answers.map((answer,i)=>{const cost=-(answer.does.cash||0),poor=cost>0&&(save.cash||0)<cost;return <button type="button" key={answer.say} disabled={poor} onClick={()=>{sfx('pass');setAfter(onReply(i));}}><b>{answer.say}</b><small>{effectText(answer.does)||'Nothing changes'}</small></button>;})}</div></section>;
}
export const Goals=({goals,done=null,line=null,half=1})=>!!goals?.length&&<ul className="rx-goals">{goals.map((goal,i)=>{const row=done?.[i]??goal,need=['win','clean'].includes(goal.id)?null:Math.max(1,Math.ceil(goal.need/half)),have=line&&need?Math.min(need,goal.id==='stops'?(line.stl||0)+(line.blk||0):line[goal.id]||0):null;return <li key={goal.id} className={row.done||have===need&&need!==null?'done':done?'missed':''}><i>{(row.done||have===need&&need!==null)&&<Check size={14}/>}</i>{need?goal.text.replace(/\d+/,need):goal.text}{have!==null&&<b>{have}/{need}</b>}</li>;})}</ul>;
export default function RoadLife({save,setSave}){
 const offers=dealOffers(save),deal=save.deal,brand=deal&&BRANDS.find(b=>b.id===deal.id),rival=save.rival;
 return <div className="rr-home rx">
  <section className="rx-cash"><Wallet size={26}/><span><small>In the bank</small><b>{cashLabel(save.cash||0)}</b></span>{save.contract&&<em>{'$'+save.contract.salary}M a season</em>}</section>
  <section className="ui-panel rx-people"><header className="ui-head"><h2><Users size={19}/> Your crew</h2></header><ul className="rx-crew">{CREW.map(row=>{const level=crewLevel(save,row.id),cost=crewCost(save,row.id);return <li key={row.id}><span><b>{row.name}</b><small>{level<3?row.text[level]:row.text[2]}</small><i aria-label={'Level '+level+' of 3'}>{[1,2,3].map(n=><u key={n} className={level>=n?'on':''}/>)}</i></span>{cost===null?<em>Best there is</em>:<button type="button" className="ui-btn" disabled={(save.cash||0)<cost} onClick={()=>{sfx('coin');setSave(hire(save,row.id));}}>{cashLabel(cost)}</button>}</li>;})}</ul></section>
  <section className="ui-panel"><header className="ui-head"><h2><Footprints size={19}/> Shoe deal</h2></header>
   {deal?<div className="rx-deal" style={{'--c':brand.color}}><i aria-hidden="true"/><span><b>{brand.name}</b><small>{deal.text[0].toUpperCase()+deal.text.slice(1)} in {deal.hits} games. {deal.left} {deal.left===1?'game':'games'} left.</small></span><strong>{deal.have}/{deal.hits}</strong><p>Pays {cashLabel(deal.pay)} and you keep the shoes.</p></div>
   :offers.length?<div className="rr-offers">{offers.map(offer=>{const row=BRANDS.find(b=>b.id===offer.id);return <button type="button" key={offer.id} onClick={()=>{sfx('go');setSave(signDeal(save,offer));}}><i className="rx-shoe" style={{'--c':row.color}}/><span><b>{row.name}</b><small>{row.text}. Wants you to {offer.text}, {offer.hits} times in {offer.games} games. {cashLabel(offer.pay)}</small></span><ChevronRight size={18}/></button>;})}</div>
   :<p className="rr-text">{save.team?'Nobody new is calling. Get more fans and they will.':'Get drafted first.'}</p>}</section>
  <section className="ui-panel rr-wide"><header className="ui-head"><h2><Swords size={19}/> Head to head</h2><b>{save.duels?.you||0}–{save.duels?.him||0}</b></header>{rival?<div className="rx-rival"><CardPhoto url={rival.photo} name={rival.name} width={260}/><span><small>Your rival</small><b>{rival.name}</b><em>{rival.you>rival.him?'You’re up ':rival.you<rival.him?'He’s up ':'Even at '}{Math.max(rival.you,rival.him)}–{Math.min(rival.you,rival.him)}</em></span></div>:<p className="rr-text">Every game you’re measured against their best player at your spot. The first one to outscore you is your rival from then on.</p>}</section>
 </div>;
}
