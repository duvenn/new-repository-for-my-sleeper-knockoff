import React,{useCallback,useEffect,useState} from 'react';
import {Bug,Smartphone} from 'lucide-react';
import {CRASHED,crashes} from '../../lib/crash.js';
const when=value=>new Date(value).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
// The same problem from ten people is one row that says ten.
export const groupCrashes=rows=>{const map=new Map();for(const row of rows||[]){const key=row.message+'|'+row.place,old=map.get(key);if(old){old.ids.push(row.id);old.people.add(row.name||'Someone');old.devices.add(row.device);old.versions.add(row.version);old.count+=1;if(row.created_at>old.last)old.last=row.created_at;}else map.set(key,{key,message:row.message,place:row.place,ids:[row.id],people:new Set([row.name||'Someone']),devices:new Set([row.device]),versions:new Set([row.version]),count:1,last:row.created_at});}return [...map.values()].sort((a,b)=>b.last.localeCompare(a.last));};
export default function CrashLog({supabase}){
 const [rows,setRows]=useState(null),[error,setError]=useState(''),[mine,setMine]=useState(crashes);
 const load=useCallback(async()=>{const {data,error:problem}=await supabase.from('crash_reports').select('id,created_at,name,message,place,version,device').eq('fixed',false).order('created_at',{ascending:false}).limit(300);if(problem){setError(problem.message);setRows([]);}else{setError('');setRows(data||[]);}},[supabase]);
 useEffect(()=>{load();const more=()=>setMine(crashes());window.addEventListener(CRASHED,more);return()=>window.removeEventListener(CRASHED,more);},[load]);
 const fix=async group=>{setRows(list=>list.filter(row=>!group.ids.includes(row.id)));const {error:problem}=await supabase.rpc('fix_crashes',{p_ids:group.ids});if(problem){setError(problem.message);load();}};
 const list=groupCrashes(rows);
 return <><section className="ui-panel"><header className="ui-head"><h2><Bug size={20}/> Crash reports</h2><button type="button" className="dc-link" onClick={load}>Refresh</button></header><p>When something breaks on anyone’s screen it shows up here by itself: the error, the screen, the version and the kind of device.</p>{error&&<p className="dv-error" role="alert">{error}</p>}
  {!rows?<p>Loading…</p>:list.length?<ul className="dv-rows dc-crash">{list.map(g=><li key={g.key}><div><b>{g.message}</b><p>{g.place||'No location'}</p><small>{g.count} {g.count===1?'time':'times'}, {[...g.people].join(', ')} · {[...g.devices].join(', ')} · {[...g.versions].join(', ')} · {when(g.last)}</small></div><button type="button" className="ui-btn ghost" onClick={()=>fix(g)}>Fixed</button></li>)}</ul>:<p>{error?'':'Nothing has broken for anybody.'}</p>}</section>
  <section className="ui-panel"><header className="ui-head"><h2><Smartphone size={20}/> This device, since you opened it</h2></header>{mine.length?<ul className="dv-rows dc-crash">{mine.map(row=><li key={row.key}><div><b>{row.message}</b><p>{[row.screen,row.place].filter(Boolean).join(', ')}</p><small>{row.count} {row.count===1?'time':'times'}</small></div></li>)}</ul>:<p>No errors.</p>}</section></>;
}
