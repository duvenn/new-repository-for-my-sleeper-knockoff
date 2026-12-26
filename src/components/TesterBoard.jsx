import React,{useState} from 'react';
import {Bug,Check,Heart,Lightbulb,Send} from 'lucide-react';
import {APP_VERSION} from '../lib/release.js';
import {sfx} from '../lib/sound.js';

const KINDS=[['bug','Bug',Bug],['idea','Idea',Lightbulb],['love','Love it',Heart]],KEY='courtside-tester-tried:'+APP_VERSION;
const readTried=()=>{try{const list=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(list)?list:[];}catch{return [];}};
// Testers get a short list of what is new to try, and a direct line to the developer.
export default function TesterBoard({supabase,tries}){
 const [tried,setTried]=useState(readTried),[kind,setKind]=useState('bug'),[text,setText]=useState(''),[state,setState]=useState({busy:false,note:'',bad:false});
 const open=item=>{const next=[...new Set([...tried,item.id])];setTried(next);try{localStorage.setItem(KEY,JSON.stringify(next));}catch{}item.go();};
 const send=async event=>{event.preventDefault();if(text.trim().length<3)return;setState({busy:true,note:'',bad:false});const {error}=await supabase.rpc('send_feedback',{p_kind:kind,p_body:text.trim(),p_page:'menu',p_version:APP_VERSION});if(error){sfx('no');setState({busy:false,note:error.message||'That did not send. Try again.',bad:true});return;}sfx('coin');setText('');setState({busy:false,note:'Sent. Thank you.',bad:false});};
 return <section className="tb"><header className="ui-head"><h2>Try this first</h2><b>{tried.filter(id=>tries.some(item=>item.id===id)).length}/{tries.length}</b></header>
  <ul>{tries.map(item=>{const done=tried.includes(item.id);return <li key={item.id}><button type="button" className={done?'done':''} onClick={()=>open(item)}><i>{done&&<Check size={16}/>}</i><span><b>{item.name}</b><small>{item.text}</small></span></button></li>;})}</ul>
  <form onSubmit={send}><h3>Tell the developer</h3><div className="ui-seg">{KINDS.map(([id,name,Icon])=><button type="button" key={id} className={kind===id?'active':''} aria-pressed={kind===id} onClick={()=>setKind(id)}><Icon size={16}/> {name}</button>)}</div><textarea rows={3} maxLength={1000} value={text} onChange={event=>setText(event.target.value)} placeholder={kind==='bug'?'What went wrong, and where?':kind==='idea'?'What should we add or change?':'What’s working for you?'} aria-label="Your note"/><button type="submit" className="ui-btn" disabled={state.busy||text.trim().length<3}><Send size={17}/>{state.busy?'Sending…':'Send'}</button>{state.note&&<p className={state.bad?'bad':''} role="status">{state.note}</p>}</form></section>;
}
