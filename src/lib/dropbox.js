// Streams music straight from the listener's own Dropbox, read-only. Files are never copied
// to Courtside, and each person only ever sees their own account.
import {DROPBOX_APP_KEY as BUILT_IN} from '../config.js';
import {isAudio,parseName} from './music.js';

const TOKENS='courtside-dropbox',PENDING='courtside-dropbox-pending',FOLDER='courtside-dropbox-folder',DEFAULT_FOLDER='/music for courtside';
const read=key=>{try{return JSON.parse(localStorage.getItem(key)||'null');}catch{return null;}};
const appKey=()=>BUILT_IN||read('courtside-dropbox-key')||'';
export const setDropboxKey=value=>write('courtside-dropbox-key',value);
export const dropboxReady=()=>Boolean(appKey());
const write=(key,value)=>{try{value===null?localStorage.removeItem(key):localStorage.setItem(key,JSON.stringify(value));}catch{}};
export const dropboxConnected=()=>Boolean(dropboxReady()&&read(TOKENS)?.refresh);
export const dropboxFolder=()=>read(FOLDER)??DEFAULT_FOLDER;
export const setDropboxFolder=path=>write(FOLDER,path);
const base64=bytes=>btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const secret=()=>base64(crypto.getRandomValues(new Uint8Array(48)));
const home=()=>window.location.origin+'/';

export async function connectDropbox(){
 const verifier=secret(),state=secret(),challenge=base64(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier)));
 write(PENDING,{verifier,state,at:Date.now()});
 window.location.assign('https://www.dropbox.com/oauth2/authorize?'+new URLSearchParams({client_id:appKey(),response_type:'code',code_challenge:challenge,code_challenge_method:'S256',token_access_type:'offline',redirect_uri:home(),state}));
}
async function token(body){
 const response=await fetch('https://api.dropboxapi.com/oauth2/token',{method:'POST',body:new URLSearchParams({client_id:appKey(),...body})});
 if(!response.ok){const problem=new Error('Dropbox did not accept the connection. Connect again.');problem.expired=response.status===400||response.status===401;throw problem;}
 return response.json();
}
// Called once when the app starts. Only answers a request this browser made itself.
export async function completeDropbox(){
 const params=new URLSearchParams(window.location.search),pending=read(PENDING),state=params.get('state'),code=params.get('code');
 if(!pending||!state||state!==pending.state)return false;
 write(PENDING,null);
 for(const key of ['code','state','error','error_description'])params.delete(key);
 window.history.replaceState(null,'',window.location.pathname+(String(params)?'?'+params:'')+window.location.hash);
 if(!code||Date.now()-pending.at>15*60000)throw new Error('Dropbox was not connected.');
 const data=await token({grant_type:'authorization_code',code,code_verifier:pending.verifier,redirect_uri:home()});
 write(TOKENS,{access:data.access_token,refresh:data.refresh_token,until:Date.now()+data.expires_in*1000});
 return true;
}
async function access(force=false){
 const saved=read(TOKENS);if(!saved?.refresh)throw new Error('Connect Dropbox first.');
 if(!force&&saved.until-60000>Date.now())return saved.access;
 try{const data=await token({grant_type:'refresh_token',refresh_token:saved.refresh});write(TOKENS,{...saved,access:data.access_token,until:Date.now()+data.expires_in*1000});return data.access_token;}
 catch(error){if(error.expired)write(TOKENS,null);throw error;}
}
async function call(path,body,retry=true){
 const response=await fetch('https://api.dropboxapi.com/2/'+path,{method:'POST',headers:{Authorization:'Bearer '+await access(),...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});
 if(response.status===401&&retry){await access(true);return call(path,body,false);}
 const data=await response.json().catch(()=>null);
 if(!response.ok){const problem=new Error(data?.error_summary?.includes('not_found')?'That Dropbox folder was not found.':response.status===429?'Dropbox is busy. Try again in a minute.':'Dropbox could not be reached.');problem.missing=Boolean(data?.error_summary?.includes('not_found'));throw problem;}
 return data;
}
async function listAll(path,recursive){
 let page=await call('files/list_folder',{path,recursive,limit:1000});const entries=[...page.entries];
 while(page.has_more){page=await call('files/list_folder/continue',{cursor:page.cursor});entries.push(...page.entries);}
 return entries;
}
// The same upload saved twice as "song (1).mp3" is listed once.
export function toTracks(entries){
 const seen=new Set();
 return entries.filter(entry=>entry['.tag']==='file'&&isAudio(entry)).sort((a,b)=>a.name.localeCompare(b.name,undefined,{numeric:true})).reverse().filter(entry=>{const key=entry.name.replace(/\s*\(\d+\)(?=\.[a-z0-9]+$)/i,'').toLowerCase()+':'+entry.size;return !seen.has(key)&&seen.add(key);}).reverse().map(entry=>({id:'dropbox-'+entry.id,dropbox:entry.id,...parseName(entry.name),fileName:entry.name,size:entry.size}));
}
export const dropboxTracks=async()=>toTracks(await listAll(dropboxFolder(),true));
export const dropboxFolders=async()=>(await listAll('',false)).filter(entry=>entry['.tag']==='folder').map(entry=>({path:entry.path_lower,name:entry.name})).sort((a,b)=>a.name.localeCompare(b.name));
export const dropboxLink=async id=>(await call('files/get_temporary_link',{path:id})).link;
export async function disconnectDropbox(){try{await call('auth/token/revoke');}catch{}write(TOKENS,null);}
