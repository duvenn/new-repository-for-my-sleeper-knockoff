import React,{useCallback,useEffect,useState} from 'react';
import {CalendarDays,Clock,MapPin,Plus,RefreshCw,Sparkles,Trophy,Users,PartyPopper,Trash2,ArrowUpRight} from 'lucide-react';

const CATEGORIES=[
 ['community','Community'],['tournament','Tournament'],['watch_party','Watch party'],
 ['league_night','League night'],['challenge','Challenge'],['announcement','Announcement']
];
const icons={community:Users,tournament:Trophy,watch_party:PartyPopper,league_night:CalendarDays,challenge:Sparkles,announcement:CalendarDays};
const pretty=d=>new Date(d).toLocaleString([], {weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
export default function EventsHub({supabase,userId,isDeveloper=false}){
 const [events,setEvents]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[showForm,setShowForm]=useState(false),[busy,setBusy]=useState(false);
 const [form,setForm]=useState({title:'',description:'',category:'community',starts_at:'',ends_at:'',location:''});
 const load=useCallback(async()=>{
  if(!supabase||!userId){setEvents([]);setLoading(false);return;}
  setLoading(true);setError('');
  const {data,error}=await supabase.from('courtside_events').select('*').order('starts_at',{ascending:true}).limit(100);
  if(error)setError(error.message);else setEvents(data||[]);
  setLoading(false);
 },[supabase,userId]);
 useEffect(()=>{load();},[load]);
 async function create(e){
  e.preventDefault();setBusy(true);setError('');
  try{
   if(!form.title.trim()||!form.starts_at)throw new Error('Add an event name and start time.');
   const {error}=await supabase.from('courtside_events').insert({...form,title:form.title.trim(),created_by:userId,starts_at:new Date(form.starts_at).toISOString(),ends_at:form.ends_at?new Date(form.ends_at).toISOString():null});
   if(error)throw error;
   setForm({title:'',description:'',category:'community',starts_at:'',ends_at:'',location:''});setShowForm(false);await load();
  }catch(e){setError(e.message||'Could not create event.');}
  finally{setBusy(false);}
 }
 async function remove(id){
  const {error}=await supabase.from('courtside_events').delete().eq('id',id);
  if(error)setError(error.message);else setEvents(items=>items.filter(x=>x.id!==id));
 }
 const now=Date.now(),upcoming=events.filter(e=>new Date(e.starts_at).getTime()>=now),past=events.filter(e=>new Date(e.starts_at).getTime()<now).reverse();
 const eventCard=e=>{const Icon=icons[e.category]||CalendarDays;return <article className="cs-event-card" key={e.id}><div className="cs-event-date"><b>{new Date(e.starts_at).toLocaleDateString([],{day:'2-digit'})}</b><small>{new Date(e.starts_at).toLocaleDateString([],{month:'short'}).toUpperCase()}</small></div><div className="cs-event-info"><div className="cs-event-meta"><span><Icon size={12}/>{CATEGORIES.find(x=>x[0]===e.category)?.[1]||'Event'}</span><time>{pretty(e.starts_at)}</time></div><h3>{e.title}</h3>{e.description&&<p>{e.description}</p>}{e.location&&<small className="cs-event-location"><MapPin size={12}/>{e.location}</small>}</div>{isDeveloper&&<button className="cs-event-delete" onClick={()=>remove(e.id)} aria-label="Delete event"><Trash2 size={15}/></button>}</article>};
 return <main className="cs-events-page">
  <header className="cs-events-hero"><div><div className="cs-eyebrow"><i/> COURTSIDE COMMUNITY</div><h1>MAKE A<br/><em>DATE WITH THE GAME.</em></h1><p>{isDeveloper?'Set up watch parties, tournaments, league nights and challenges.':'Watch parties, tournaments, league nights and challenges.'}</p></div><div className="cs-events-mark"><CalendarDays size={33}/><b>THE COURTSIDE<br/>EVENT BOARD</b><small>MAKE IT HAPPEN</small></div></header>
  <div className="cs-events-actions"><div><small>YOUR COMMUNITY CALENDAR</small><h2>Upcoming events <span>{upcoming.length}</span></h2></div>{isDeveloper&&<button onClick={()=>setShowForm(v=>!v)}><Plus size={16}/>{showForm?'CLOSE FORM':'CREATE EVENT'}</button>}</div>
  {error&&<div className="cs-dev-error">{error}</div>}
  {isDeveloper&&showForm&&<form className="cs-event-form" onSubmit={create}><div className="cs-event-form-heading"><Sparkles size={18}/><div><b>Build an event</b><small>Publish it to the shared Courtside event board.</small></div></div><label>EVENT NAME<input required maxLength={100} value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Courtside 2K Night"/></label><label>EVENT TYPE<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}>{CATEGORIES.map(x=><option key={x[0]} value={x[0]}>{x[1]}</option>)}</select></label><label>STARTS<input required type="datetime-local" value={form.starts_at} onChange={e=>setForm({...form,starts_at:e.target.value})}/></label><label>ENDS (OPTIONAL)<input type="datetime-local" value={form.ends_at} onChange={e=>setForm({...form,ends_at:e.target.value})}/></label><label>LOCATION / SERVER<input maxLength={160} value={form.location} onChange={e=>setForm({...form,location:e.target.value})} placeholder="Discord, Roblox server, arena…"/></label><label className="cs-event-description">DESCRIPTION<textarea maxLength={1200} rows={3} value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="What is happening? Who should join?"/></label><button type="submit" disabled={busy}>{busy?'PUBLISHING…':'PUBLISH EVENT'} <ArrowUpRight size={16}/></button></form>}
  {loading?<div className="cs-events-empty"><RefreshCw className="cs-spin"/> Loading events…</div>:upcoming.length?<section className="cs-event-list">{upcoming.map(eventCard)}</section>:<div className="cs-events-empty"><CalendarDays size={27}/><b>No events on the calendar</b><span>{isDeveloper?'Create the first event and give everyone something to show up for.':'New events show up here.'}</span></div>}
  {!!past.length&&<section className="cs-past-events"><div className="cs-events-actions"><div><small>THE HIGHLIGHT REEL</small><h2>Past events</h2></div></div>{past.slice(0,8).map(eventCard)}</section>}
 </main>;
}
