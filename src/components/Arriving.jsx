import React from 'react';
import {ArrowLeft} from 'lucide-react';

// What you see between choosing a place and standing in it. It covers whatever you came from from the very first frame,
// fills up as the place is really being built (see openArena in arena.js), and fades once there's something to look at.
export default function Arriving({title,text='',kind='court',bar=null,done=false,onClose=null}){
 return <div className={'arv '+kind+(done?' done':'')} role="status" aria-hidden={done||undefined}>
  {onClose&&!done&&<button type="button" className="arv-back" onClick={onClose} aria-label="Go back"><ArrowLeft size={21}/></button>}
  <div><b>{title}</b>{text&&<small>{text}</small>}<i><u ref={bar}/></i></div>
 </div>;
}
// Moves the bar without redrawing the screen it's on.
export const fillBar=bar=>part=>{if(bar.current)bar.current.style.transform='scaleX('+part.toFixed(3)+')';};
