import React,{useCallback,useEffect,useState} from 'react';
import {RefreshCw,Sparkles,X} from 'lucide-react';
function compareVersions(a,b){
 const aa=String(a||'0').split('.').map(Number),bb=String(b||'0').split('.').map(Number);
 for(let i=0;i<Math.max(aa.length,bb.length);i++){const x=aa[i]||0,y=bb[i]||0;if(x!==y)return x>y?1:-1;}
 return 0;
}
export default function UpdateNotice({currentVersion,isDeveloper=false}){
 const [release,setRelease]=useState(null),[dismissed,setDismissed]=useState(false);
 const check=useCallback(async()=>{
  try{
   const response=await fetch('/version.json?check='+Date.now(),{cache:'no-store'});
   if(!response.ok)return;
   const data=await response.json();
   if(data?.audience==='developer'&&!isDeveloper){setRelease(null);return;}
   if(data?.version&&compareVersions(data.version,currentVersion)>0)setRelease(prev=>prev||data);
   else setRelease(null);
  }catch(error){console.warn('Courtside version check failed:',error);}
 },[currentVersion,isDeveloper]);
 useEffect(()=>{
  check();
  const interval=window.setInterval(check,60000);
  const onFocus=()=>check();
  const onVisible=()=>{if(document.visibilityState==='visible')check();};
  window.addEventListener('focus',onFocus);
  document.addEventListener('visibilitychange',onVisible);
  return()=>{window.clearInterval(interval);window.removeEventListener('focus',onFocus);document.removeEventListener('visibilitychange',onVisible);};
 },[check]);
 if(!release||dismissed)return null;
 const refresh=async()=>{
  try{const registration=await navigator.serviceWorker?.getRegistration();await registration?.update();}catch{}
  window.location.reload();
 };
 return <div className="cs-update-notice" role="status"><div className="cs-update-notice-icon"><Sparkles size={17}/></div><div className="cs-update-notice-copy"><b>COURTSIDE HAS AN UPDATE</b><span>{release.version?'Version '+release.version+' is ready. ':''}{release.message||'Refresh to load the latest build.'}</span></div><button className="cs-update-refresh" onClick={refresh}><RefreshCw size={14}/> REFRESH</button><button className="cs-update-dismiss" onClick={()=>setDismissed(true)} aria-label="Dismiss update notice"><X size={15}/></button></div>;
}
