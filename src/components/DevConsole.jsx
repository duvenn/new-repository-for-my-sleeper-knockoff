import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Activity,ClipboardList,Database,FlaskConical,Inbox,ListOrdered,Megaphone,PartyPopper,Play,RefreshCw,Save,Search,Server,Trash2} from 'lucide-react';
import AdminEvents from './AdminEvents.jsx';
import DevPlayground,{FeedbackInbox} from './DevPlayground.jsx';
import {ReleaseList} from './UpdateLog.jsx';
import {APP_BUILD,APP_VERSION,fetchDeployedRelease} from '../lib/release.js';
import {compareVersions} from '../lib/version.js';

const WORDS={ok:'Working',warn:'Check this',fail:'Problem',unknown:'Unknown',checking:'Checking'};
const size=bytes=>bytes==null?'–':bytes>=1048576?(bytes/1048576).toFixed(1)+' MB':Math.max(1,Math.round(bytes/1024)).toLocaleString()+' KB';
const when=value=>value?new Date(value).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}):'–';
const num=value=>value==null?'Not readable':Number(value).toLocaleString();
const Pill=({status})=><span className={'dv-pill '+status}>{WORDS[status]||status}</span>;

async function callConsole(supabase){
 const {data,error}=await supabase.functions.invoke('dev-console',{body:{action:'overview'}});
 if(!error)return data;
 const status=error.context?.status;let body=null;
 try{body=await error.context?.clone?.().json();}catch{}
 const what={401:'Your session is no longer valid. Sign out and back in.',403:'The server says this account is not a developer.',404:'The dev-console function is not deployed.',503:'The function is running, but the database refused the diagnostics.',546:'The function ran out of time or memory.'}[status];
 const problem=new Error([what||body?.error||error.message,body?.detail].filter(Boolean).join(' '));
 problem.status=status;problem.functions=body?.functions;
 throw problem;
}
// Opens a real channel and waits for the server to confirm it.
function testRealtime(supabase){
 return new Promise(resolve=>{
  const started=performance.now(),channel=supabase.channel('dev-check-'+Math.random().toString(36).slice(2));
  let settled=false;
  const finish=(status,detail)=>{if(settled)return;settled=true;window.clearTimeout(timer);supabase.removeChannel(channel);resolve({status,detail});};
  const timer=window.setTimeout(()=>finish('fail','No confirmation within 8 seconds.'),8000);
  channel.subscribe((state,error)=>{
   if(state==='SUBSCRIBED')finish('ok','Connected in '+Math.round(performance.now()-started)+' ms.');
   else if(['CHANNEL_ERROR','TIMED_OUT'].includes(state))finish('fail',error?.message||'The channel was refused.');
  });
 });
}
async function testRelease(notes){
 try{
  const live=await fetchDeployedRelease(),order=compareVersions(live.version,APP_VERSION);
  const names='Live '+live.version+(live.build?' ('+live.build+')':'')+', this page '+APP_VERSION+' ('+APP_BUILD+'). ';
  if(order>0)return {status:'warn',detail:names+'This page is outdated.'};
  if(order<0)return {status:'warn',detail:names+'This page is newer than the live version.'};
  if(notes&&!notes[live.version])return {status:'warn',detail:names+'This version has no release notes.'};
  if(live.build&&live.build!==APP_BUILD)return {status:'warn',detail:names+'Same version, different build. A deploy went out without a new version number, so open pages were not told.'};
  return {status:notes?'ok':'unknown',detail:names+(notes?notes[live.version]+' release notes.':'Release notes could not be checked.')};
 }catch(error){return {status:'fail',detail:error.message};}
}

export default function DevConsole({supabase,live,userId,startTab='play',onLaunchTestLeague}){
 const [data,setData]=useState(null),[error,setError]=useState(null),[loading,setLoading]=useState(true),[local,setLocal]=useState({}),[checkedAt,setCheckedAt]=useState(null);
 const [tab,setTab]=useState(startTab),[query,setQuery]=useState(''),[open,setOpen]=useState(''),[launching,setLaunching]=useState(false),[note,setNote]=useState('');
 const run=useRef(0);
 const load=useCallback(async()=>{
  const id=++run.current;
  setLoading(true);setError(null);setLocal({});
  if(!supabase){setError(new Error('Supabase is not set up in this build.'));setData(null);setLoading(false);return;}
  const realtime=testRealtime(supabase).then(value=>{if(id===run.current)setLocal(current=>({...current,realtime:value}));});
  let result=null;
  try{result=await callConsole(supabase);if(id!==run.current)return;setData(result);}
  catch(problem){if(id!==run.current)return;setError(problem);setData(null);}
  const release=await testRelease(result?.releaseNotes);
  await realtime;
  if(id!==run.current)return;
  setLocal(current=>({...current,release}));setCheckedAt(new Date());setLoading(false);
 },[supabase]);
 useEffect(()=>{load();return()=>{run.current++;};},[load]);
 useEffect(()=>{if(!note)return;const timer=window.setTimeout(()=>setNote(''),3000);return()=>window.clearTimeout(timer);},[note]);

 const checks=useMemo(()=>{
  const waiting={status:'checking',detail:'Waiting for an answer.'};
  const server=data?.checks||(loading?[{id:'server',label:'Diagnostics service',...waiting}]:[{id:'server',label:'Diagnostics service',status:'fail',detail:error?.message||'No answer.'},{id:'rest',label:'Database, saves and player data',status:'unknown',detail:'Not checked, because the diagnostics service did not answer.'}]);
  return [{id:'release',label:'Live version',...(local.release||waiting)},{id:'realtime',label:'Live updates',...(local.realtime||waiting)},...server];
 },[data,error,loading,local]);
 const problems=checks.filter(check=>check.status==='fail').length,warnings=checks.filter(check=>['warn','unknown'].includes(check.status)).length;
 const functions=data?.functions||error?.functions||[];
 const tables=useMemo(()=>{const text=query.trim().toLowerCase();return (data?.tables||[]).filter(table=>!text||table.name.includes(text)||(table.columns||[]).some(column=>column.name.includes(text)));},[data,query]);
 const copyReport=async()=>{
  const lines=['Courtside diagnostics · '+(checkedAt||new Date()).toISOString(),'Page '+APP_VERSION+' ('+APP_BUILD+')','',...checks.map(check=>'['+WORDS[check.status]+'] '+check.label+': '+check.detail),'',...functions.map(fn=>fn.name+': '+(fn.http??'no answer')+', '+fn.ms+' ms'+(fn.missing?.length?', missing '+fn.missing.join(', '):'')),'',...(data?.functionErrors||[]).slice(0,10).map(item=>item.created_at+' '+item.function_name+' '+(item.status??'network')+' '+item.message)];
  try{await navigator.clipboard.writeText(lines.join('\n'));setNote('Report copied.');}catch{setNote('Copying was blocked by the browser.');}
 };
 const clearPlayers=()=>{try{Object.keys(localStorage).filter(key=>key.startsWith('courtside-mynba-player-pool')).forEach(key=>localStorage.removeItem(key));setNote('Stored player list cleared on this device. Saves were not touched.');}catch{setNote('Device storage is blocked.');}};
 const launch=async()=>{setLaunching(true);try{await onLaunchTestLeague();}finally{setLaunching(false);}};
 const Missing=()=><div className="ui-empty"><b>{loading?'Checking…':'No data'}</b><p>{loading?'Waiting for the diagnostics service.':error?.message||'The diagnostics service did not return this.'}</p></div>;

 return <main className="dv ui-mode">
  <header className="ui-modebar"><h1 className="ui-wordmark">Dev<em>Menu</em></h1><button type="button" className="ui-btn" onClick={load} disabled={loading}><RefreshCw size={17} className={loading?'cs-spin':''}/>{loading?'Checking':'Run checks'}</button></header>
  <nav className="ui-tabs" aria-label="Developer Tools">{[['play','Play',PartyPopper],['inbox','Inbox',Inbox],['events','Events',Megaphone],['status','Status',Activity],['saves','Saves',Save],['database','Database',Database],['functions','Functions',Server],['updates','Updates',ListOrdered]].map(([id,label,Icon])=><button type="button" key={id} className={tab===id?'active':''} aria-current={tab===id?'page':undefined} onClick={()=>setTab(id)}><i><Icon size={17}/></i>{label}</button>)}</nav>

  {tab==='status'&&<>
   <section className={'dv-summary '+(loading?'checking':problems?'fail':warnings?'warn':'ok')} role="status"><b>{loading?'Running checks…':problems?problems+(problems===1?' problem found':' problems found'):warnings?'No failures, '+warnings+' to look at':'Every check passed'}</b><span>{checkedAt&&!loading?'Checked at '+checkedAt.toLocaleTimeString():'Results appear as each check answers.'}</span></section>
   <ul className="dv-checks">{checks.map(check=><li key={check.id} className={check.status}><div><b>{check.label}</b><p>{check.detail}</p></div><Pill status={check.status}/></li>)}</ul>
   <section className="ui-panel dv-tools"><h2>Tools</h2>
    <button type="button" onClick={launch} disabled={launching}><FlaskConical size={20}/><span><b>{launching?'Loading players…':'Open a test league'}</b><small>Eight sample teams. Nothing is saved, and it disappears when you leave.</small></span><Play size={16}/></button>
    <button type="button" onClick={copyReport} disabled={loading}><ClipboardList size={20}/><span><b>Copy diagnostics report</b><small>Every check and recent error as text.</small></span></button>
    <button type="button" onClick={clearPlayers}><Trash2 size={20}/><span><b>Clear stored player list</b><small>Only on this device. It downloads again next time.</small></span></button>
   </section></>}

  {tab==='play'&&<DevPlayground supabase={supabase} live={live} userId={userId}/>}
  {tab==='inbox'&&<FeedbackInbox supabase={supabase}/>}
  {tab==='events'&&<AdminEvents supabase={supabase} live={live}/>}

  {tab==='saves'&&(data?<>
   <section className="ui-panel"><header className="ui-head"><h2>MyFranchise</h2><span>{data.mynbaSaves?.length??0}</span></header>{data.mynbaSaves?.length?<ul className="dv-rows">{data.mynbaSaves.map(save=><li key={save.id}><div><b>{save.owner||save.user_id.slice(0,8)}</b><p>{save.franchise}, season {save.season}, day {save.day}, {num(save.games_simulated)} games simulated</p><small>{size(save.bytes)} · saved {when(save.updated_at)}</small>{save.problems.map(text=><em key={text}>{text}</em>)}</div><Pill status={save.problems.length?'warn':'ok'}/></li>)}</ul>:<p>{data.mynbaSaves?'No MyFranchise saves yet.':'MyFranchise saves could not be read.'}</p>}</section>
   <section className="ui-panel"><header className="ui-head"><h2>HardwoodVault</h2><span>{data.myteamSaves?.length??0}</span></header>{data.myteamSaves?.length?<ul className="dv-rows">{data.myteamSaves.map(save=><li key={save.id}><div><b>{save.owner||save.user_id.slice(0,8)}</b><p>{save.cards} cards, {save.lineup} of 5 in the lineup, {save.packs??'unknown'} packs opened, {save.credits??'unknown'} credits</p><small>{Object.entries(save.rarities||{}).map(([name,count])=>count+' '+name.toLowerCase()).join(', ')}</small><small>{size(save.bytes)} · saved {when(save.updated_at)}</small>{save.problems.map(text=><em key={text}>{text}</em>)}</div><Pill status={save.problems.length?'warn':'ok'}/></li>)}</ul>:<p>{data.myteamSaves?'No HardwoodVault saves yet.':'HardwoodVault saves could not be read.'}</p>}</section></>:<Missing/>)}

  {tab==='database'&&(data?<>
   <section className="dv-facts"><span><b>{size(data.databaseBytes)}</b><small>Database size</small></span><span><b>{data.elapsedMs} ms</b><small>Answer time</small></span><span><b>{data.connections}/{data.maxConnections}</b><small>Connections</small></span><span><b>{data.postgres?.split(' ')[0]}</b><small>Postgres</small></span></section>
   <label className="dv-search"><Search size={18}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search tables or columns" aria-label="Search tables or columns"/><span>{tables.length} of {data.tables.length}</span></label>
   {data.tableErrors?.map(item=><p className="dv-error" key={item.table}><b>{item.table}</b> {item.error}</p>)}
   <ul className="dv-tables">{tables.map(table=><li key={table.name}><button type="button" aria-expanded={open===table.name} onClick={()=>setOpen(open===table.name?'':table.name)}><span><b>{table.name}</b><small>{size(table.bytes)} · {table.rls?table.policies+(table.policies===1?' access rule':' access rules'):'No row security'}</small></span><strong>{num(table.rows)}</strong></button>{open===table.name&&<dl>{(table.columns||[]).map(column=><div key={column.name}><dt>{column.name}</dt><dd>{column.type}{column.required?'':', optional'}</dd></div>)}</dl>}</li>)}</ul>
   {!tables.length&&<div className="ui-empty"><b>No match</b><p>No table or column contains “{query}”.</p></div>}</>:<Missing/>)}

  {tab==='functions'&&<>
   {functions.length?<section className="ui-panel"><header className="ui-head"><h2>Edge Functions</h2></header><p>This starts each function and times the answer. It does not run a simulation or a sync.</p><ul className="dv-rows">{functions.map(fn=><li key={fn.name}><div><b>{fn.name}</b><p>{fn.detail} {fn.ms} ms</p>{!!fn.missing?.length&&<em>Not allowed to {fn.missing.join(', ')}</em>}</div><Pill status={fn.status!=='ok'?fn.status:fn.missing?.length?'fail':'ok'}/></li>)}</ul></section>:<Missing/>}
   {data&&<section className="ui-panel"><header className="ui-head"><h2>Recent errors</h2></header>{data.functionErrors?.length?<ul className="dv-rows">{data.functionErrors.map((item,index)=><li key={index}><div><b>{item.function_name}</b><p>{item.message}</p><small>{item.status?'HTTP '+item.status:'Network'} · {when(item.created_at)} · app {item.app_version||'unknown'}</small></div></li>)}</ul>:<p>No failed calls have been reported. Apps report them from version 0.11.0.</p>}</section>}</>}

  {tab==='updates'&&<ReleaseList supabase={supabase} viewer="developer"/>}
  {note&&<div className="ui-toast" role="status">{note}</div>}
 </main>;
}
