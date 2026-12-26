import {useCallback,useEffect,useRef,useState} from 'react';
const FIELDS='id,code,host,guest,host_name,guest_name,host_cards,guest_cards,status,host_score,guest_score,target,ball,turn,stamina,log,winner,ended_by,turn_started,updated_at';
export const TURN_SECONDS=30;
// Follows one game. Realtime brings each play in; a slow check covers a dropped connection.
export function useVaultMatch(supabase,id){
 const [match,setMatch]=useState(null),[lost,setLost]=useState(false),newest=useRef(-1);
 const take=useCallback(row=>{if(!row||row.id!==id)return;const age=row.turn*10+(['done','cancelled'].includes(row.status)?5:row.status==='live'?1:0);if(age<newest.current)return;newest.current=age;setMatch(row);},[id]);
 const load=useCallback(async()=>{if(!id)return;const {data,error}=await supabase.from('vault_matches').select(FIELDS).eq('id',id).maybeSingle();if(error){setLost(true);return;}setLost(false);take(data);},[supabase,id,take]);
 useEffect(()=>{
  newest.current=-1;setMatch(null);if(!id)return;load();
  const channel=supabase.channel('vault-'+id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'vault_matches',filter:'id=eq.'+id},change=>take(change.new)).subscribe();
  const timer=window.setInterval(()=>{if(document.visibilityState==='visible')load();},4000);
  return()=>{window.clearInterval(timer);supabase.removeChannel(channel);};
 },[supabase,id,load,take]);
 return {match,lost,reload:load};
}
export const sideOf=(match,userId)=>match.host===userId?'host':match.guest===userId?'guest':null;
