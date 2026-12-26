import React,{useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {Megaphone,X} from 'lucide-react';

const SEEN='courtside-messages-seen';
const readSeen=()=>{try{const value=JSON.parse(localStorage.getItem(SEEN)||'[]');return Array.isArray(value)?value:[];}catch{return [];}};
// Shows the newest unseen developer message over whatever the player is doing.
export default function LiveEventLayer({live}){
 const [seen,setSeen]=useState(readSeen);
 const message=live.find(event=>event.kind==='message'&&!seen.includes(event.id));
 const close=()=>{const next=[message.id,...seen].slice(0,50);setSeen(next);try{localStorage.setItem(SEEN,JSON.stringify(next));}catch{}};
 useEffect(()=>{if(!message)return;const timer=window.setTimeout(close,12000);return()=>window.clearTimeout(timer);},[message?.id]);
 if(!message)return null;
 return createPortal(<div className="le-message" role="alert" key={message.id}><Megaphone size={26}/><p><small>Courtside</small>{message.payload?.text}</p><button type="button" onClick={close} aria-label="Close message"><X size={18}/></button></div>,document.body);
}
