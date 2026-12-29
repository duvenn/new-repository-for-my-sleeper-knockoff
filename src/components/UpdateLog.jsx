import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {RefreshCw,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {APP_VERSION} from '../lib/release.js';
import {groupReleases,visibleTo} from '../lib/version.js';

const KINDS={feature:'New',qol:'Quality of life',fix:'Bug fix',ui:'Visual',animation:'Animation',gameplay:'Gameplay',backend:'Behind the scenes'};
const dateLabel=value=>new Date(value+'T12:00:00').toLocaleDateString([],{month:'long',day:'numeric',year:'numeric'});

// Rows come from the database already limited to what this account may see.
export function ReleaseList({supabase,viewer='user'}){
 const [rows,setRows]=useState(null),[error,setError]=useState(''),[kind,setKind]=useState('all'),[as,setAs]=useState(viewer),[older,setOlder]=useState(false);
 const load=useCallback(async()=>{
  setError('');setRows(null);
  try{
   if(!supabase)throw new Error('Sign-in service is not available in this build.');
   const {data,error:queryError}=await supabase.from('release_notes').select('id,version,released_on,position,category,area,title,body,audience,archived').eq('archived',older).limit(1000);
   if(queryError)throw queryError;
   setRows(data||[]);
  }catch(problem){setError(problem.message||'The request failed.');}
 },[supabase,older]);
 useEffect(()=>{load();},[load]);
 const seen=useMemo(()=>(rows||[]).filter(row=>visibleTo(as,row.audience)),[rows,as]);
 const kinds=useMemo(()=>Object.keys(KINDS).filter(id=>seen.some(row=>row.category===id)),[seen]);
 const releases=useMemo(()=>groupReleases(seen.filter(row=>kind==='all'||row.category===kind),APP_VERSION,older),[seen,kind,older]);
 if(error)return <div className="ui-empty"><b>Updates didn’t load</b><p>{error}</p><button type="button" className="ui-btn" onClick={load}><RefreshCw size={17}/> Try again</button></div>;
 if(!rows)return <p className="ul-wait" role="status">Loading updates…</p>;
 return <div className="ul">
  {viewer==='developer'&&<div className="ui-seg" role="group" aria-label="Preview as">{[['developer','Everything'],['tester','What testers see'],['user','What users see']].map(([id,label])=><button type="button" key={id} className={as===id?'active':''} aria-pressed={as===id} onClick={()=>{setAs(id);setKind('all');}}>{label}</button>)}</div>}
  <div className="ul-kinds" role="group" aria-label="Filter by type">{['all',...kinds].map(id=><button type="button" key={id} className={kind===id?'active':''} aria-pressed={kind===id} onClick={()=>setKind(id)}>{KINDS[id]||'All'}</button>)}</div>
  {releases.map(release=><section key={release.version}>
   <header><h3>{release.version}</h3><time dateTime={release.date}>{dateLabel(release.date)}</time>{release.version===APP_VERSION&&<b>You’re on this version</b>}</header>
   <ul>{release.entries.map(entry=><li key={entry.id}><small className={'ul-'+entry.category}>{KINDS[entry.category]}</small><div><b>{entry.title}</b><p>{entry.body}</p><span>{entry.area}{viewer==='developer'&&as==='developer'&&entry.audience!=='everyone'?' · '+(entry.audience==='tester'?'testers and developers':'developers only'):''}</span></div></li>)}</ul>
  </section>)}
  {viewer==='developer'&&<button type="button" className="ui-btn ghost" onClick={()=>{setKind('all');setOlder(!older);}}>{older?'Back to the new log':'Updates before 0.1'}</button>}
  {!releases.length&&<div className="ui-empty"><b>Nothing here yet</b><p>There are no updates of this type.</p></div>}
 </div>;
}
export default function UpdateLog({supabase,viewer,onClose}){
 return <Overlay className="ui-sheet-layer" onClose={onClose} closeOnBackdrop label="Update log"><section className="ui-sheet ul-sheet"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>What’s new</h2><ReleaseList supabase={supabase} viewer={viewer}/></section></Overlay>;
}
