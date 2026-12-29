/* global __APP_BUILD__ */
import release from '../release.json';

export const APP_VERSION=release.version;
export const APP_STEP=release.step;
export const APP_DATE=release.date;
export const APP_BUILD=typeof __APP_BUILD__==='string'?__APP_BUILD__:'local';

export async function fetchDeployedRelease(){
 const response=await fetch('/version.json?check='+Date.now(),{cache:'no-store'});
 if(!response.ok)throw new Error('version.json returned HTTP '+response.status);
 const data=await response.json();
 if(!Number.isInteger(data?.step)||!data.name)throw new Error('version.json has no version');
 return {...data,version:data.name};
}

const BEFORE_REFRESH='courtside:before-refresh';
// Modes with unsaved work register here. Return a promise that rejects if the work could not be saved.
export function onBeforeRefresh(save){
 const listener=event=>event.detail.waitUntil(save());
 window.addEventListener(BEFORE_REFRESH,listener);
 return()=>window.removeEventListener(BEFORE_REFRESH,listener);
}
export async function flushBeforeRefresh(timeoutMs=10000){
 const work=[];
 window.dispatchEvent(new CustomEvent(BEFORE_REFRESH,{detail:{waitUntil:item=>work.push(Promise.resolve(item))}}));
 let timer;
 const timeout=new Promise((_,reject)=>{timer=window.setTimeout(()=>reject(new Error('Saving took too long.')),timeoutMs);});
 try{await Promise.race([Promise.all(work),timeout]);}finally{window.clearTimeout(timer);}
}
export async function loadLatestBuild(){
 // Drop the stored app shell first, so the reload can only come from the network.
 try{const keys=await window.caches?.keys();await Promise.all((keys||[]).filter(key=>key.startsWith('courtside-')).map(key=>window.caches.delete(key)));}catch{}
 try{const registration=await navigator.serviceWorker?.getRegistration();await registration?.update();}catch{}
 window.location.reload();
}
