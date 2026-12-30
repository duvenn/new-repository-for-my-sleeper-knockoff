// A straight line between the devices in one game, so a move doesn't have to stop at a server on the way. They find each
// other over the game's own private channel. If a network won't allow it, the game keeps going over that channel instead.
// Your device's internet address is visible to the other player's device while it's on, so nothing does this until you've
// said yes once (DirectAsk.jsx), and it's a switch in Settings.
const KEY='courtside-direct',SERVERS=[{urls:['stun:stun.l.google.com:19302','stun:stun.cloudflare.com:3478']}],TRIES=6;
export const directAsked=()=>{try{return ['on','off'].includes(localStorage.getItem(KEY));}catch{return true;}};
export const directOn=()=>{try{return localStorage.getItem(KEY)==='on';}catch{return false;}};
export const setDirect=on=>{try{localStorage.setItem(KEY,on?'on':'off');}catch{/* private mode */}};
export const hasDirect=()=>typeof RTCPeerConnection!=='undefined';
export const canDirect=()=>hasDirect()&&directOn();
// host: this device runs the game and talks to everybody. A guest only ever talks to `host` (an id).
// say(message) reaches everybody on the channel. Messages between two devices carry who they're for.
export function createLinks({me,host,say,onMessage,Peer=globalThis.RTCPeerConnection}){
 const running=host===me,links=new Map();let closed=false,timer=0,tries=0;
 const drop=id=>{const l=links.get(id);if(!l)return;links.delete(id);try{l.pc.close();}catch{/* already gone */}};
 const make=id=>{
  drop(id);const pc=new Peer({iceServers:SERVERS}),l={pc,early:[],ready:false,open:()=>l.fast.readyState==='open'&&l.sure.readyState==='open'};links.set(id,l);
  // Two lanes: pictures of the game can be late or lost, button presses can't.
  l.fast=pc.createDataChannel('fast',{negotiated:true,id:1,ordered:false,maxRetransmits:0});l.sure=pc.createDataChannel('sure',{negotiated:true,id:2});
  for(const lane of [l.fast,l.sure])lane.onmessage=event=>{if(closed)return;try{onMessage(JSON.parse(event.data),id);}catch{/* not one of ours */}};
  pc.onicecandidate=event=>{if(event.candidate&&!closed)say({r:'ice',to:id,from:me,d:event.candidate.toJSON?event.candidate.toJSON():event.candidate});};
  pc.onconnectionstatechange=()=>{if(['failed','closed'].includes(pc.connectionState)&&links.get(id)===l)drop(id);};return l;
 };
 const settle=async(l,answer)=>{await l.pc.setRemoteDescription(answer);l.ready=true;for(const c of l.early.splice(0))await l.pc.addIceCandidate(c).catch(()=>{});};
 const knock=()=>{if(closed||running||links.get(host)?.open()||tries>=TRIES)return;tries++;say({r:'hey',to:host,from:me});timer=setTimeout(knock,2600);};
 return {
  start(){if(!running)knock();},
  async hear(m){
   if(closed||!m||m.to!==me||typeof m.from!=='string'||m.from===me||!running&&m.from!==host)return;
   try{
    if(m.r==='hey'&&running){if(links.get(m.from)?.open()||links.size>9)return;const l=make(m.from);await l.pc.setLocalDescription(await l.pc.createOffer());say({r:'offer',to:m.from,from:me,d:l.pc.localDescription});}
    else if(m.r==='offer'&&!running){const l=make(m.from);await settle(l,m.d);await l.pc.setLocalDescription(await l.pc.createAnswer());say({r:'answer',to:m.from,from:me,d:l.pc.localDescription});}
    else if(m.r==='answer'&&running){const l=links.get(m.from);if(l&&!l.ready)await settle(l,m.d);}
    else if(m.r==='ice'){const l=links.get(m.from);if(!l)return;if(l.ready)await l.pc.addIceCandidate(m.d).catch(()=>{});else l.early.push(m.d);}
   }catch{drop(m.from);}
  },
  // How many devices we have a straight line to.
  get open(){let n=0;for(const l of links.values())if(l.open())n++;return n;},
  reaches:id=>Boolean(links.get(id)?.open()),
  // sure: it has to arrive. Everything else is out of date in a moment anyway.
  send(message,{sure=false}={}){const text=JSON.stringify(message);let n=0;for(const [id,l] of links)if(l.open()){const lane=sure?l.sure:l.fast;if(!sure&&lane.bufferedAmount>60000)continue;try{lane.send(text);n++;}catch{drop(id);}}return n;},
  close(){closed=true;clearTimeout(timer);for(const id of [...links.keys()])drop(id);},
 };
}
