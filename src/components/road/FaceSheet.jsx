import React,{useEffect,useRef,useState} from 'react';
import {Camera,Trash2,X} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import {cropFace} from '../../lib/ownFace.js';

const W=240,H=300;
// Pick a photo, line your face up with the oval, done. Two fingers or the slider to zoom.
export default function FaceSheet({has,onSave,onRemove,onClose}){
 const [img,setImg]=useState(null),[view,setView]=useState({x:0,y:0,k:1}),[least,setLeast]=useState(1),[error,setError]=useState(''),input=useRef(null),fingers=useRef(new Map());
 const pick=event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;setError('');const url=URL.createObjectURL(file),next=new Image();next.onload=()=>{const k=Math.max(W/next.naturalWidth,H/next.naturalHeight);setLeast(k);setView({k:k*1.15,x:(W-next.naturalWidth*k*1.15)/2,y:(H-next.naturalHeight*k*1.15)/2});setImg(next);};next.onerror=()=>{URL.revokeObjectURL(url);setError('That picture didn’t open. Try another one.');};next.src=url;};
 useEffect(()=>()=>{if(img)URL.revokeObjectURL(img.src);},[img]);
 const keep=next=>{const k=Math.max(least,Math.min(least*6,next.k)),w=img.naturalWidth*k,h=img.naturalHeight*k;return {k,x:Math.min(0,Math.max(W-w,next.x)),y:Math.min(0,Math.max(H-h,next.y))};};
 const zoomTo=(k,cx=W/2,cy=H/2)=>setView(old=>{const next=Math.max(least,Math.min(least*6,k)),r=next/old.k;return keep({k:next,x:cx-(cx-old.x)*r,y:cy-(cy-old.y)*r});});
 const move=event=>{const f=fingers.current,was=f.get(event.pointerId);if(!was||!img)return;const now={x:event.clientX,y:event.clientY};if(f.size===1)setView(old=>keep({...old,x:old.x+now.x-was.x,y:old.y+now.y-was.y}));else{const other=[...f.entries()].find(([id])=>id!==event.pointerId)[1],before=Math.hypot(was.x-other.x,was.y-other.y),after=Math.hypot(now.x-other.x,now.y-other.y);if(before>8)zoomTo(view.k*after/before);}f.set(event.pointerId,now);};
 const save=()=>{const out=cropFace(img,view,W,H);onSave(out);};
 return <Overlay className="ui-sheet-layer ui-lime" onClose={onClose} closeOnBackdrop label="Your face"><section className="ui-sheet fs"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>Put your face on him</h2><p>{img?'Line your face up with the oval, chin at the bottom.':'Use a photo looking straight at the camera, in good light. It stays on this device and is never uploaded.'}</p>
  <input ref={input} type="file" accept="image/*" hidden onChange={pick}/>
  {img?<><div className="fs-frame" style={{width:W,height:H}} onPointerDown={event=>{event.preventDefault();event.currentTarget.setPointerCapture(event.pointerId);fingers.current.set(event.pointerId,{x:event.clientX,y:event.clientY});}} onPointerMove={move} onPointerUp={event=>fingers.current.delete(event.pointerId)} onPointerCancel={event=>fingers.current.delete(event.pointerId)}><img src={img.src} alt="" draggable={false} style={{width:img.naturalWidth*view.k,height:img.naturalHeight*view.k,transform:`translate(${view.x}px,${view.y}px)`}}/><span aria-hidden="true"/></div>
   <input className="fs-zoom" type="range" min={least} max={least*5} step={least/50} value={view.k} onChange={event=>zoomTo(Number(event.target.value))} aria-label="Zoom"/>
   <button type="button" className="ui-btn" onClick={save}>That’s me</button><button type="button" className="ui-btn ghost" onClick={()=>input.current.click()}>Different photo</button></>
  :<><button type="button" className="ui-btn" onClick={()=>input.current.click()}><Camera size={19}/> Choose a photo</button>{has&&<button type="button" className="ui-btn ghost" onClick={onRemove}><Trash2 size={17}/> Take my face off him</button>}</>}
  {error&&<p className="rr-error" role="alert">{error}</p>}</section></Overlay>;
}
