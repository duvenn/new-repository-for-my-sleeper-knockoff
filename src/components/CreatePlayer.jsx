import React,{useState} from 'react';
import {Trash2,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import Jersey from './Jersey.jsx';
import {MAX_CREATED,PLAYER_TYPES,makeCreated,readCreated,writeCreated} from '../lib/createdPlayers.js';

export const Silhouette=({size=24})=><svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="5" fill="#050506"/><path d="M2.5 24c.3-6.6 4-9.6 9.5-9.6s9.2 3 9.5 9.6z" fill="#050506"/></svg>;
const blank={name:'',number:1,position:'PG',type:'scorer',overall:75,age:21};
export default function CreatePlayer({onClose}){
 const [list,setList]=useState(readCreated),[form,setForm]=useState(blank),[note,setNote]=useState(''),set=(key,value)=>setForm(old=>({...old,[key]:value}));
 const save=event=>{event.preventDefault();if(!form.name.trim())return;const next=[makeCreated(form),...list];if(!writeCreated(next)){setNote('This device is out of storage, so the player was not saved.');return;}setList(next);setNote(form.name.trim()+' is ready. Add them from My Team in MyFranchise.');setForm({...blank});};
 const remove=id=>{const next=list.filter(p=>p.id!==id);writeCreated(next);setList(next);};
 return <Overlay className="ui-sheet-layer" onClose={onClose} closeOnBackdrop label="Create a player"><section className="ui-sheet cp"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>Create a player</h2>
  <form onSubmit={save}><Jersey className="cp-jersey" team={null} number={form.number||0} name={form.name||'Your Player'}/><label className="wide">Name<input value={form.name} maxLength={24} onChange={event=>set('name',event.target.value)} placeholder="Player name"/></label><label>Number<input type="number" inputMode="numeric" min="0" max="99" value={form.number} onChange={event=>set('number',event.target.value)}/></label><label>Age<input type="number" inputMode="numeric" min="19" max="38" value={form.age} onChange={event=>set('age',event.target.value)}/></label><label>Position<select value={form.position} onChange={event=>set('position',event.target.value)}>{['PG','SG','SF','PF','C'].map(p=><option key={p}>{p}</option>)}</select></label><label>Type<select value={form.type} onChange={event=>set('type',event.target.value)}>{Object.entries(PLAYER_TYPES).map(([id,item])=><option key={id} value={id}>{item.name}</option>)}</select></label><label className="wide">Rating <b>{form.overall}</b><input type="range" min="60" max="90" value={form.overall} onChange={event=>set('overall',Number(event.target.value))}/></label>
   <button type="submit" className="ui-btn wide" disabled={!form.name.trim()||list.length>=MAX_CREATED}>{list.length>=MAX_CREATED?'You have '+MAX_CREATED+' players already':'Create player'}</button></form>{note&&<p role="status">{note}</p>}
  {!!list.length&&<ul>{list.map(p=><li key={p.id}><b>{p.overall}</b><span><strong>{p.name}</strong><small>#{p.number}, {p.position}, {PLAYER_TYPES[p.type].name}</small></span><button type="button" onClick={()=>remove(p.id)} aria-label={'Delete '+p.name}><Trash2 size={17}/></button></li>)}</ul>}</section></Overlay>;
}
