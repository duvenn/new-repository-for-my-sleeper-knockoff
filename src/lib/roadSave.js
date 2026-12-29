import {useCallback,useEffect,useRef,useState} from 'react';
import {normalizeRoad} from './road.js';
import {onBeforeRefresh} from './release.js';
import {ROAD_LOCAL,ROAD_SLOT} from './slots.js';
const keyFor=userId=>ROAD_LOCAL+(userId||'local');
const read=key=>{try{return normalizeRoad(JSON.parse(localStorage.getItem(key)||'null'));}catch{return null;}};
const newer=(a,b)=>!a?b:!b?a:Date.parse(b.savedAt||0)>Date.parse(a.savedAt||0)?b:a;
// The device copy is written at once and the cloud copy shortly after. Whichever is newer wins on open.
export function useRoadSave(supabase,userId){
 const key=keyFor(userId),[save,setSaveState]=useState(()=>read(key)),[status,setStatus]=useState(supabase&&userId?'loading':'local');
 const latest=useRef(save),cloud=useRef(false),timer=useRef(null),dirty=useRef(false);
 const push=useCallback(async()=>{
  window.clearTimeout(timer.current);if(!cloud.current||!dirty.current||!latest.current)return;
  dirty.current=false;
  const {error}=await supabase.from('road_saves').upsert({user_id:userId,save_slot:ROAD_SLOT,save_state:latest.current,updated_at:new Date().toISOString()},{onConflict:'user_id,save_slot'});
  if(error){dirty.current=true;setStatus('device');throw error;}setStatus('cloud');
 },[supabase,userId]);
 const setSave=useCallback(change=>{
  const next=typeof change==='function'?change(latest.current):change;if(!next||next===latest.current)return;
  const stamped={...next,savedAt:new Date().toISOString()};latest.current=stamped;dirty.current=true;setSaveState(stamped);
  try{localStorage.setItem(key,JSON.stringify(stamped));}catch{setStatus('unsaved');}
  window.clearTimeout(timer.current);timer.current=window.setTimeout(()=>push().catch(()=>{}),1200);
 },[key,push]);
 useEffect(()=>{
  if(!supabase||!userId)return;let gone=false;
  supabase.from('road_saves').select('save_state').eq('user_id',userId).eq('save_slot',ROAD_SLOT).maybeSingle().then(({data,error})=>{
   if(gone)return;
   if(error){setStatus('device');return;}
   cloud.current=true;const best=newer(latest.current,normalizeRoad(data?.save_state));setStatus('cloud');
   if(best&&best!==latest.current){latest.current=best;setSaveState(best);try{localStorage.setItem(key,JSON.stringify(best));}catch{}}
   else if(best){dirty.current=true;push().catch(()=>{});}
  });
  const leave=()=>push().catch(()=>{});window.addEventListener('pagehide',leave);
  return()=>{gone=true;window.removeEventListener('pagehide',leave);leave();};
 },[supabase,userId,key,push]);
 useEffect(()=>onBeforeRefresh(push),[push]);
 return [save,setSave,status];
}
