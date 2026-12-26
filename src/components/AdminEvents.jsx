import React,{useState} from 'react';
import {Coins,Megaphone,PackageOpen,Square,TrendingUp} from 'lucide-react';
import {PACK_TYPES} from '../lib/myteamRules.js';
import {isLive,timeLeft} from '../lib/liveEvents.js';

const summary=event=>event.kind==='odds'?event.payload.multiplier+'x Diamond and Galaxy odds':event.kind==='pack'?event.payload.quantity+' '+(PACK_TYPES[event.payload.pack]?.name||event.payload.pack):event.kind==='credits'?Number(event.payload.amount).toLocaleString()+' credits':'“'+event.payload.text+'”';
const KINDS=[['odds','Boosted odds',TrendingUp],['pack','Free packs',PackageOpen],['credits','Credit drop',Coins],['message','Screen message',Megaphone]];
export default function AdminEvents({supabase,live:{events,now,reload}}){
 const [kind,setKind]=useState('odds'),[form,setForm]=useState({multiplier:2,pack:'primetime',quantity:1,amount:1000,text:'',minutes:30}),[confirming,setConfirming]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const set=(key,value)=>{setForm(current=>({...current,[key]:value}));setConfirming(false);};
 const payload=kind==='odds'?{multiplier:Number(form.multiplier)}:kind==='pack'?{pack:form.pack,quantity:Number(form.quantity)}:kind==='credits'?{amount:Number(form.amount)}:{text:form.text.trim()};
 const valid=kind!=='message'||payload.text;
 const call=async(name,args)=>{setBusy(true);setError('');try{const {error:problem}=await supabase.rpc(name,args);if(problem)throw problem;setConfirming(false);await reload();}catch(problem){setError(problem.message||'The event could not be sent.');}finally{setBusy(false);}};
 const running=events.filter(event=>isLive(event,now)),past=events.filter(event=>!isLive(event,now)).slice(0,12);
 return <><section className="ui-panel ae"><header className="ui-head"><h2>Start an event</h2></header>
  <div className="ui-seg">{KINDS.map(([id,label,Icon])=><button type="button" key={id} className={kind===id?'active':''} aria-pressed={kind===id} onClick={()=>{setKind(id);setConfirming(false);setError('');}}><Icon size={16}/>{label}</button>)}</div>
  <div className="ae-form">
   {kind==='odds'&&<label>Diamond and Galaxy odds<select value={form.multiplier} onChange={e=>set('multiplier',e.target.value)}>{[1.5,2,3,5].map(value=><option key={value} value={value}>{value}x</option>)}</select></label>}
   {kind==='pack'&&<><label>Pack<select value={form.pack} onChange={e=>set('pack',e.target.value)}>{Object.values(PACK_TYPES).map(pack=><option key={pack.id} value={pack.id}>{pack.name}</option>)}</select></label><label>How many each<input type="number" min="1" max="10" value={form.quantity} onChange={e=>set('quantity',e.target.value)}/></label></>}
   {kind==='credits'&&<label>Credits each<input type="number" min="1" max="100000" value={form.amount} onChange={e=>set('amount',e.target.value)}/></label>}
   {kind==='message'&&<label className="wide">Message<input maxLength={200} value={form.text} onChange={e=>set('text',e.target.value)} placeholder="What should everyone see?"/></label>}
   <label>{kind==='odds'?'Lasts':kind==='message'?'Show to people who arrive within':'Can be claimed for'}<select value={form.minutes} onChange={e=>set('minutes',e.target.value)}>{[5,15,30,60,180,1440].map(value=><option key={value} value={value}>{value<60?value+' minutes':value===60?'1 hour':value/60+' hours'}</option>)}</select></label>
  </div>
  <p>{kind==='message'?'Pops up for everyone who is signed in, testers included.':'Reaches everyone with HardwoodVault. That is developers and testers right now.'}{kind==='pack'||kind==='credits'?' Each person can claim it once.':''}</p>
  {error&&<p className="dv-error" role="alert">{error}</p>}
  {confirming?<div className="ae-confirm"><b>Send {summary({kind,payload})}?</b><button type="button" className="ui-btn" disabled={busy} onClick={()=>call('start_live_event',{p_kind:kind,p_payload:payload,p_minutes:Number(form.minutes)})}>{busy?'Sending…':'Send now'}</button><button type="button" className="ui-btn ghost" onClick={()=>setConfirming(false)}>Cancel</button></div>
   :<button type="button" className="ui-btn" disabled={!valid} onClick={()=>setConfirming(true)}>Review</button>}
 </section>
 <section className="ui-panel"><header className="ui-head"><h2>Live now</h2></header>{running.length?<ul className="dv-rows">{running.map(event=><li key={event.id}><div><b>{summary(event)}</b><small>{timeLeft(event,now)} left</small></div><button type="button" className="ae-stop" disabled={busy} onClick={()=>call('stop_live_event',{p_id:event.id})}><Square size={14}/> Stop</button></li>)}</ul>:<p>Nothing is running.</p>}</section>
 <section className="ui-panel"><header className="ui-head"><h2>History</h2></header>{past.length?<ul className="dv-rows">{past.map(event=><li key={event.id}><div><b>{summary(event)}</b><small>{new Date(event.starts_at).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}{event.stopped_at?', stopped early':''}</small></div></li>)}</ul>:<p>No past events.</p>}</section></>;
}
