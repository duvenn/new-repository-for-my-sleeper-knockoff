import React,{useState} from 'react';
import {ChevronDown,Gamepad2,GraduationCap,Play,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {ControlsSheet} from './Controls.jsx';
import {askForGuide} from './Guide.jsx';
import {GUIDES} from '../data/guides.js';
import {toneOf} from '../lib/openings.js';

// Every tour in one place, plus the controls and the practice court.
export default function HowToPlay({modes,onClose}){
 const [open,setOpen]=useState(modes[0]?.id),[controls,setControls]=useState(false),show=mode=>{askForGuide(mode.id);onClose();mode.onOpen();},vault=modes.find(mode=>mode.id==='myteam');
 return <Overlay className="ui-sheet-layer" onClose={onClose} closeOnBackdrop label="How to play"><section className="ui-sheet hp"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>How to play</h2>
  <div className="hp-top">{vault&&<button type="button" onClick={()=>{askForGuide('practice');onClose();vault.onOpen();}}><GraduationCap size={26}/><b>Practice</b><small>Learn it on the court</small></button>}<button type="button" onClick={()=>setControls(true)}><Gamepad2 size={26}/><b>Controls</b><small>Touch, keys and controller</small></button></div>
  <div className="hp-list">{modes.map(mode=>{const guide=GUIDES[mode.id];if(!guide)return null;const on=open===mode.id;return <article key={mode.id} style={{'--t':toneOf(mode.id).you}} className={on?'open':''}><button type="button" aria-expanded={on} onClick={()=>setOpen(on?null:mode.id)}><b>{guide.name}</b><ChevronDown size={20}/></button>{on&&<div><p>{mode.blurb}</p>{guide.tips&&<ul>{guide.tips.map(tip=><li key={tip}>{tip}</li>)}</ul>}<button type="button" className="ui-btn" onClick={()=>show(mode)}><Play size={17}/> Show me around</button></div>}</article>;})}</div>
  {controls&&<ControlsSheet onClose={()=>setControls(false)}/>}</section></Overlay>;
}
