import React,{useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';

let openLayers=0;
// Every full-screen layer goes through here. It renders into <body>, because the
// animated page wrappers use transforms and would trap position:fixed children,
// and it stops the page behind from scrolling.
export default function Overlay({className='',onClose,closeOnBackdrop=false,label,children}){
 const closeRef=useRef(onClose),layerRef=useRef(null);
 closeRef.current=onClose;
 useEffect(()=>{
  const previousFocus=document.activeElement;
  openLayers++;document.documentElement.classList.add('ui-locked');
  layerRef.current?.focus({preventScroll:true});
  const onKey=event=>{
   if(event.key!=='Escape'||!closeRef.current)return;
   const layers=document.querySelectorAll('.ui-overlay');
   if(layers[layers.length-1]===layerRef.current)closeRef.current();
  };
  window.addEventListener('keydown',onKey);
  return()=>{
   window.removeEventListener('keydown',onKey);
   openLayers--;if(openLayers<=0){openLayers=0;document.documentElement.classList.remove('ui-locked');}
   previousFocus?.focus?.({preventScroll:true});
  };
 },[]);
 return createPortal(<div ref={layerRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className={'ui-overlay '+className} onMouseDown={event=>{if(closeOnBackdrop&&event.target===event.currentTarget)onClose?.();}}>{children}</div>,document.body);
}
