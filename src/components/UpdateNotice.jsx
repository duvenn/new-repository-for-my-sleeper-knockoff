import React,{useCallback,useEffect,useRef,useState} from 'react';
import {RefreshCw,X} from 'lucide-react';
import {APP_STEP,fetchDeployedRelease,flushBeforeRefresh,loadLatestBuild} from '../lib/release.js';
import {isNewer} from '../lib/version.js';

const TRIED_KEY='courtside-refresh-tried',CHECK_EVERY=60000,QUIET_FOR=10*60000;
const readTried=()=>{try{return JSON.parse(sessionStorage.getItem(TRIED_KEY)||'null');}catch{return null;}};
// Mounted beside the app, so signed-out visitors, testers and developers all get it.
export default function UpdateNotice(){
 const [deployed,setDeployed]=useState(null),[phase,setPhase]=useState('idle'),[quiet,setQuiet]=useState({until:0,version:''});
 const lastCheck=useRef(0);
 const check=useCallback(async()=>{
  if(Date.now()-lastCheck.current<3000)return;
  lastCheck.current=Date.now();
  try{
   const live=await fetchDeployedRelease(),version='step '+live.step;
   if(!isNewer(live,APP_STEP)){setDeployed(null);try{sessionStorage.removeItem(TRIED_KEY);}catch{}return;}
   // A refresh that still landed on the old build must not turn into a loop of prompts.
   const tried=readTried();
   if(tried?.version===version&&Date.now()-tried.at<120000)return;
   setDeployed(version);
  }catch(error){console.warn('Courtside version check failed:',error.message||error);}
 },[]);
 useEffect(()=>{
  check();
  const timer=window.setInterval(()=>{setQuiet(value=>value.until&&value.until<Date.now()?{until:0,version:''}:value);if(document.visibilityState==='visible')check();},CHECK_EVERY);
  const onReturn=()=>{if(document.visibilityState==='visible')check();};
  window.addEventListener('focus',onReturn);document.addEventListener('visibilitychange',onReturn);window.addEventListener('online',onReturn);
  return()=>{window.clearInterval(timer);window.removeEventListener('focus',onReturn);document.removeEventListener('visibilitychange',onReturn);window.removeEventListener('online',onReturn);};
 },[check]);
 if(!deployed||quiet.until&&quiet.version===deployed)return null; // closing it only quiets this update, not the next one
 const reload=()=>{try{sessionStorage.setItem(TRIED_KEY,JSON.stringify({version:deployed,at:Date.now()}));}catch{}return loadLatestBuild();};
 const refresh=async()=>{
  setPhase('saving');
  try{await flushBeforeRefresh();}catch(error){console.warn('Save before refresh failed:',error.message||error);setPhase('unsaved');return;}
  await reload();
 };
 return <div className="ui-update" role="status">
  <p>This page is outdated, COURTSIDE got a new update{phase==='unsaved'&&<small>Your latest progress couldn’t be saved. Try again, or refresh and lose what changed since your last save.</small>}</p>
  <button type="button" className="ui-btn" onClick={refresh} disabled={phase==='saving'}><RefreshCw size={17} className={phase==='saving'?'cs-spin':''}/> {phase==='saving'?'SAVING':phase==='unsaved'?'TRY AGAIN':'REFRESH'}</button>
  {phase==='unsaved'?<button type="button" className="ui-update-anyway" onClick={reload}>Refresh anyway</button>
   :<button type="button" className="ui-update-later" onClick={()=>setQuiet({until:Date.now()+QUIET_FOR,version:deployed})} aria-label="Remind me in 10 minutes"><X size={18}/></button>}
 </div>;
}
