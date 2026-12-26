import {useCallback,useEffect,useRef,useState} from 'react';
const FIELDS='id,host,guest,host_name,guest_name,host_cards,guest_cards,status,host_score,guest_score,target,turn,log,winner,ended_by,turn_started,updated_at';
export const ROUND_SECONDS=45;
// Follows one game. Realtime brings each round in; a slow check covers a dropped connection.
export function useVaultMatch(supabase,id){
 const [match,setMatch]=useState(null),[lost,setLost]=useState(false),newest=useRef(-1);
 const take=useCallback(row=>{if(!row||row.id!==id)return;const age=row.turn*10+(['done','cancelled'].includes(row.status)?5:row.status==='live'?1:0);if(age<newest.current)return;newest.current=age;setMatch(row);},[id]);
 const load=useCallback(async()=>{if(!id)return;const {data,error}=await supabase.from('vault_matches').select(FIELDS).eq('id',id).maybeSingle();if(error){setLost(true);return;}setLost(false);take(data);},[supabase,id,take]);
 useEffect(()=>{
  newest.current=-1;setMatch(null);if(!id)return;load();
  const channel=supabase.channel('vault-'+id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'vault_matches',filter:'id=eq.'+id},change=>take(change.new)).subscribe();
  const timer=window.setInterval(()=>{if(document.visibilityState==='visible')load();},3000);
  return()=>{window.clearInterval(timer);supabase.removeChannel(channel);};
 },[supabase,id,load,take]);
 return {match,lost,reload:load};
}
export const sideOf=(match,userId)=>match.host===userId?'host':match.guest===userId?'guest':null;
// How many people are looking for a game right now, not counting you.
export function useQueueStatus(supabase,on){
 const [status,setStatus]=useState({searching:0,playing:0});
 useEffect(()=>{if(!supabase||!on)return;let gone=false;const load=()=>supabase.rpc('vault_queue_status').then(({data})=>{if(!gone&&data)setStatus({searching:Number(data.searching)||0,playing:Number(data.playing)||0});});load();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')load();},10000);return()=>{gone=true;window.clearInterval(timer);};},[supabase,on]);
 return status;
}
export const ROUND_TEXT={make:row=>row.name+' for '+row.points,miss:()=>'No basket',rebound:()=>'Stopped',steal:()=>'Ball stolen',block:()=>'Blocked',turnover:()=>'Shot clock ran out',late:()=>'Ran out of time',stop:()=>'Stopped'};
export const roundText=row=>(ROUND_TEXT[row?.kind]||ROUND_TEXT.stop)(row||{});
