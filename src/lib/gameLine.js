// How the devices in a game talk. It opens the game's private channel, and tries for a straight line between the devices
// at the same time. Whatever has a straight line uses it, and whatever doesn't keeps using the channel. People watching
// always listen on the channel, and only cost anything while they're there.
import {canDirect,createLinks} from './rtc.js';
const LOOK=4000,THIN=3;
// me and host are ids. guests: everybody else in the game (the host needs to know who should be on a straight line).
// open: people may be watching even if we never hear from them (the channel won't let them say so).
export function openLine(supabase,topic,{me,host,guests=[],watch=false,open=false,onMessage,onState,direct=canDirect()}){
 let ready=false,closed=false,channel=null,eyes=-1e9,n=0,timer=0;const running=me===host&&!watch,now=()=>performance.now();
 const post=(event,payload)=>{if(ready)channel.send({type:'broadcast',event,payload});},links=direct&&!watch?createLinks({me,host,say:m=>post('r',m),onMessage:m=>onMessage?.(m)}):null;
 (async()=>{
  try{await supabase.realtime?.setAuth?.();}catch{/* it signs in again by itself */}
  if(closed)return;channel=supabase.channel(topic,{config:{private:true,broadcast:{self:false,ack:false}}});
  channel.on('broadcast',{event:'g'},({payload})=>{if(!closed)onMessage?.(payload);}).on('broadcast',{event:'r'},({payload})=>{if(!closed)links?.hear(payload);}).on('broadcast',{event:'eyes'},()=>{eyes=now();})
   .subscribe(status=>{if(closed)return;const was=ready;ready=status==='SUBSCRIBED';onState?.(ready?'open':status==='CLOSED'?'connecting':'retrying');if(ready&&!was){links?.start();if(watch){const look=()=>{if(closed)return;post('eyes',{});timer=setTimeout(look,LOOK);};look();}}});
 })();
 return {
  send(message){
   if(closed||watch)return;
   if(!running){if(!links?.send(message,{sure:true}))post('g',message);return;}
   n++;links?.send(message);const all=links&&guests.length>0&&guests.every(id=>links.reaches(id)),seen=open||now()-eyes<LOOK*2.2;if(!all||seen&&n%THIN===0||message.ph>=4)post('g',message);
  },
  get ready(){return ready;},get direct(){return links?running?guests.length>0&&links.open===guests.length:links.open>0:false;},
  close(){closed=true;clearTimeout(timer);links?.close();if(channel)supabase.removeChannel(channel);},
 };
}
