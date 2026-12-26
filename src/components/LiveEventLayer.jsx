import React,{useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import {Megaphone,X} from 'lucide-react';
import ScreenFx,{FX} from './ScreenFx.jsx';
import {sfx} from '../lib/sound.js';

const SEEN='courtside-messages-seen';
const readSeen=()=>{try{const value=JSON.parse(localStorage.getItem(SEEN)||'[]');return Array.isArray(value)?value:[];}catch{return [];}};
// Shows the newest unseen developer message, and any screen effect that is running.
export default function LiveEventLayer({live}){
 const [seen,setSeen]=useState(readSeen);
 const message=live.find(event=>event.kind==='message'&&!seen.includes(event.id)),fx=live.find(event=>event.kind==='fx'&&FX[event.payload?.fx]&&!seen.includes(event.id));
 const close=id=>{setSeen(current=>{const next=[id,...current].slice(0,50);try{localStorage.setItem(SEEN,JSON.stringify(next));}catch{}return next;});};
 useEffect(()=>{if(!message)return;sfx('match');const timer=window.setTimeout(()=>close(message.id),12000);return()=>window.clearTimeout(timer);},[message?.id]);
 useEffect(()=>{if(fx)sfx(fx.payload.fx==='quake'?'boom':'rare');},[fx?.id]);
 return <>{fx&&<ScreenFx key={fx.id} kind={fx.payload.fx} onClose={()=>close(fx.id)}/>}{message&&createPortal(<div className="le-message" role="alert" key={message.id}><Megaphone size={26}/><p><small>Courtside</small>{message.payload?.text}</p><button type="button" onClick={()=>close(message.id)} aria-label="Close message"><X size={18}/></button></div>,document.body)}</>;
}
