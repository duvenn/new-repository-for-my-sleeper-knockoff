import {useCallback,useEffect,useMemo,useState} from 'react';

export const isLive=(event,now=Date.now())=>!event.stopped_at&&Date.parse(event.starts_at)<=now&&Date.parse(event.ends_at)>now;
export const timeLeft=(event,now=Date.now())=>{const s=Math.max(0,Math.ceil((Date.parse(event.ends_at)-now)/1000));return s>=3600?Math.floor(s/3600)+'h '+Math.floor(s%3600/60)+'m':Math.floor(s/60)+':'+String(s%60).padStart(2,'0');};

// The database only returns events this account may see. Realtime delivers new ones
// at once; the slow poll covers a dropped connection.
export function useLiveEvents(supabase,userId){
 const [events,setEvents]=useState([]),[now,setNow]=useState(Date.now());
 const load=useCallback(async()=>{
  if(!supabase||!userId)return;
  const {data,error}=await supabase.from('live_events').select('id,kind,payload,starts_at,ends_at,stopped_at').order('starts_at',{ascending:false}).limit(40);
  if(error)console.warn('Live events unavailable:',error.message);else setEvents(data||[]);
 },[supabase,userId]);
 useEffect(()=>{
  if(!supabase||!userId){setEvents([]);return;}
  load();
  const channel=supabase.channel('live-events-'+userId).on('postgres_changes',{event:'*',schema:'public',table:'live_events'},load).subscribe();
  const timer=window.setInterval(()=>{if(document.visibilityState==='visible')load();},60000);
  return()=>{window.clearInterval(timer);supabase.removeChannel(channel);};
 },[supabase,userId,load]);
 const running=events.some(event=>isLive(event,now));
 useEffect(()=>{if(!running&&!events.length)return;const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer);},[running,events.length]);
 const live=useMemo(()=>events.filter(event=>isLive(event,now)),[events,now]);
 return {live,events,now,reload:load};
}
