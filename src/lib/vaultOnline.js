import {useCallback,useEffect,useRef,useState} from 'react';
const FIELDS='id,host,guest,host_name,guest_name,host_cards,guest_cards,status,host_score,guest_score,target,winner,ended_by,updated_at';
const RANK={waiting:0,live:1,done:2,cancelled:2};
export const FORFEIT_AFTER=20;
// Who is playing, and how it ended. The game itself travels on its own channel (useGameLine).
export function useVaultMatch(supabase,id){
 const [match,setMatch]=useState(null),[lost,setLost]=useState(false),rank=useRef(-1);
 const take=useCallback(row=>{if(!row||row.id!==id||RANK[row.status]<rank.current)return;rank.current=RANK[row.status];setMatch(row);},[id]);
 const load=useCallback(async()=>{if(!id)return;const {data,error}=await supabase.from('vault_matches').select(FIELDS).eq('id',id).maybeSingle();if(error){setLost(true);return;}setLost(false);take(data);},[supabase,id,take]);
 useEffect(()=>{
  rank.current=-1;setMatch(null);if(!id)return;load();
  const channel=supabase.channel('vault-row-'+id).on('postgres_changes',{event:'UPDATE',schema:'public',table:'vault_matches',filter:'id=eq.'+id},change=>take(change.new)).subscribe();
  const timer=window.setInterval(()=>{if(document.visibilityState==='visible')load();},5000);
  return()=>{window.clearInterval(timer);supabase.removeChannel(channel);};
 },[supabase,id,load,take]);
 return {match,lost,reload:load};
}
// The live line between the two players. Private: the server only lets the two of them talk and Early Access listen.
export function useGameLine(supabase,id,on,receive){
 const hear=useRef(receive),line=useRef(null),open=useRef(false),[state,setState]=useState('connecting');hear.current=receive;
 useEffect(()=>{
  if(!on)return;let gone=false;const channel=supabase.channel('vault:'+id,{config:{private:true,broadcast:{self:false,ack:false}}});line.current=channel;channel.on('broadcast',{event:'g'},({payload})=>hear.current?.(payload));
  (async()=>{try{await supabase.realtime?.setAuth?.();}catch{/* it signs in again by itself */}if(!gone)channel.subscribe(status=>{open.current=status==='SUBSCRIBED';if(!gone)setState(open.current?'open':status==='CLOSED'?'connecting':'retrying');});})();
  return()=>{gone=true;open.current=false;line.current=null;supabase.removeChannel(channel);};
 },[supabase,id,on]);
 const send=useCallback(message=>{if(open.current)line.current?.send({type:'broadcast',event:'g',payload:message});},[]);
 return {send,state};
}
export const sideOf=(match,userId)=>match.host===userId?'host':match.guest===userId?'guest':null;
// How many people are looking for a game right now, not counting you.
export function useQueueStatus(supabase,on){
 const [status,setStatus]=useState({searching:0,playing:0});
 useEffect(()=>{if(!supabase||!on)return;let gone=false;const load=()=>supabase.rpc('vault_queue_status').then(({data})=>{if(!gone&&data)setStatus({searching:Number(data.searching)||0,playing:Number(data.playing)||0});});load();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')load();},10000);return()=>{gone=true;window.clearInterval(timer);};},[supabase,on]);
 return status;
}
