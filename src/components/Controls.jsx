import React,{useEffect,useState} from 'react';
import {Gamepad2,Keyboard,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {useInput} from '../lib/gamepad.js';
import {ACTION_NAMES,LAYOUTS,buttonName,controlPrefs,keyFor,keysFor,setControlPrefs} from '../lib/controls.js';

const SHAPES={south:<path d="M7 7l10 10M17 7L7 17"/>,east:<circle cx="12" cy="12" r="6"/>,west:<rect x="6.5" y="6.5" width="11" height="11"/>,north:<path d="M12 5.8l6.4 11H5.6z"/>};
// A controller button the way your controller shows it.
export function PadButton({name,icons='xbox'}){
 const face=SHAPES[name],label=buttonName(icons,name);
 if(face)return <span className={'gp gp-'+icons+' gp-'+name} role="img" aria-label={label}>{icons==='playstation'?<svg viewBox="0 0 24 24" aria-hidden="true">{face}</svg>:label}</span>;
 return <span className="gp gp-wide">{label}</span>;
}
const Keys=({list})=><>{list.map(key=><kbd key={key}>{key}</kbd>)}</>;
const PAD_ATTACK=[['Shoot','west','Hold, let go on green. Tap for a pump fake.'],['Pass where you aim','south'],['Pass to a teammate','rb','Hold, then press the button over his head.'],['Dribble moves','rstick','Left, right, back, or up to burst.'],['Sprint','rt','Uses energy.']],PAD_DEFENSE=[['Steal','west'],['Block','north'],['Switch player','south'],['Sprint','rt']];
const MENU=[['Move around','lstick'],['Pick','south'],['Back','east'],['Main tabs','lb','rb'],['Second row','lt','rt'],['Scroll','rstick'],['Pause a game','start']];
const KEYS_ATTACK=[['shoot'],['pass'],['mates'],['crossLeft'],['stepBack'],['crossRight'],['burst'],['sprint']],KEYS_DEFENSE=[['block'],['steal'],['swap'],['sprint'],['pause']];
const mates=(layout)=>['1','2','3','4'].map(n=>keyFor(layout,'attack','mate'+n));
export function ControlsSheet({onClose}){
 const input=useInput(),[tab,setTab]=useState(input.device==='pad'?'pad':'keys'),prefs=controlPrefs(),{icons,layout,pad}=input,row=(name,keys,note)=><li key={name}><span><b>{name}</b>{note&&<small>{note}</small>}</span><i>{keys}</i></li>;
 return <Overlay className="ui-sheet-layer" onClose={onClose} closeOnBackdrop label="Controls"><section className="ui-sheet ct"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>Controls</h2>
  <div className="ui-tabs ct-tabs" role="tablist"><button type="button" role="tab" aria-selected={tab==='keys'} className={tab==='keys'?'active':''} onClick={()=>setTab('keys')}><i><Keyboard size={19}/></i>Keyboard</button><button type="button" role="tab" aria-selected={tab==='pad'} className={tab==='pad'?'active':''} onClick={()=>setTab('pad')}><i><Gamepad2 size={19}/></i>Controller</button></div>
  {tab==='keys'?<><div className="ct-layouts">{Object.entries(LAYOUTS).map(([id,set])=><button type="button" key={id} aria-pressed={layout===id} className={layout===id?'active':''} onClick={()=>setControlPrefs({layout:id})}><b>{set.name}</b><small>{set.text}</small></button>)}</div>
   <div className="ct-lists"><section><h3>With the ball</h3><ul>{row('Move',<Keys list={['up','left','down','right'].map(a=>keyFor(layout,'attack',a))}/>)}{KEYS_ATTACK.map(([a])=>row(ACTION_NAMES[a],<Keys list={a==='mates'?mates(layout):keysFor(layout,'attack',a)}/>,a==='shoot'?'Hold, let go on green. Tap for a pump fake.':a==='sprint'?'Uses energy.':''))}</ul></section><section><h3>On defense</h3><ul>{KEYS_DEFENSE.map(([a])=>row(ACTION_NAMES[a],<Keys list={keysFor(layout,'defense',a)}/>))}</ul></section></div></>
  :<><p className={'ct-pad'+(pad?' on':'')} role="status"><Gamepad2 size={26}/><span><b>{pad?pad.name:'No controller yet'}</b><small>{pad?'Connected':'Plug one in or pair it over Bluetooth, then press any button on it.'}</small></span></p>
   <div className="ct-opts"><span id="ct-icons">Button icons</span><div className="ui-seg" role="group" aria-labelledby="ct-icons">{[['auto','Auto'],['xbox','Xbox'],['playstation','PS5'],['nintendo','Switch']].map(([id,name])=><button type="button" key={id} className={prefs.icons===id?'active':''} aria-pressed={prefs.icons===id} onClick={()=>setControlPrefs({icons:id})}>{name}</button>)}</div><button type="button" className="fr-switch" role="switch" aria-checked={prefs.rumble} onClick={()=>setControlPrefs({rumble:!prefs.rumble})}><span><b>Vibration</b><small>Dunks, blocks and steals</small></span><i className={prefs.rumble?'on':''}/></button></div>
   <div className="ct-lists"><section><h3>With the ball</h3><ul>{row('Move',<PadButton name="lstick" icons={icons}/>)}{PAD_ATTACK.map(([name,b,note])=>row(name,<PadButton name={b} icons={icons}/>,note))}</ul></section><section><h3>On defense</h3><ul>{PAD_DEFENSE.map(([name,b])=>row(name,<PadButton name={b} icons={icons}/>))}</ul></section><section><h3>Menus</h3><ul>{MENU.map(([name,...list])=>row(name,list.map(b=><PadButton key={b} name={b} icons={icons}/>)))}</ul></section></div></>}</section></Overlay>;
}
// The same instructions everywhere, written for whatever you're holding.
export function HowTo({half=false}){
 const {device,icons,layout}=useInput(),[open,setOpen]=useState(false),pad=name=><PadButton name={name} icons={icons}/>,key=(side,action)=><kbd>{keyFor(layout,side,action)}</kbd>,on=device==='pad'?pad:null;
 return <><ul className="cg-how">{device==='touch'?<><li><b>Move</b> with the left pad. Pull past the ring to sprint, which uses energy.</li><li><b>Shoot:</b> hold, then let go on green. A quick tap is a pump fake. Tap near the rim to finish.</li><li><b>Pass</b> goes where you’re aiming. <b>Move</b> is a crossover that can freeze your man.</li><li><b>Defense:</b> stay in front, time your Block, and don’t reach too much.</li></>
  :<><li><b>Shoot</b> {on?pad('west'):key('attack','shoot')} Hold, then let go on green. A quick tap is a pump fake. Tap near the rim to finish.</li><li><b>Pass</b> {on?pad('south'):key('attack','pass')} goes where you’re aiming. {on?<>Hold {pad('rb')} to pick a teammate.</>:<>Press <kbd>1</kbd> to <kbd>4</kbd> to pick a teammate.</>}</li><li><b>Dribble</b> {on?<>with the right stick.</>:<>{key('attack','crossLeft')} left, {key('attack','crossRight')} right, {key('attack','stepBack')} back, {key('attack','burst')} to the rim.</>}</li><li><b>Sprint</b> {on?pad('rt'):key('attack','sprint')} is faster and uses energy.</li><li><b>Defense:</b> {on?pad('north'):key('defense','block')} block, {on?pad('west'):key('defense','steal')} steal, {on?pad('south'):key('defense','swap')} switch.</li></>}
  <li>{half?'After a steal or rebound, take it back past the arc.':'You always attack the far basket. Get back fast after a miss, because they will run.'}</li></ul><button type="button" className="ui-btn ghost" onClick={()=>setOpen(true)}><Gamepad2 size={18}/> Controls</button>{open&&<ControlsSheet onClose={()=>setOpen(false)}/>}</>;
}
// Says which controller just connected.
export function PadToast(){
 const {news,icons}=useInput(),[show,setShow]=useState(null);
 useEffect(()=>{if(!news)return;setShow(news);const timer=window.setTimeout(()=>setShow(null),3400);return()=>window.clearTimeout(timer);},[news?.id]);
 return show?<div className="ui-toast ct-toast" role="status"><Gamepad2 size={24}/><span><b>{show.name}</b><small>{show.on?'Connected':'Disconnected'}</small></span>{show.on&&<PadButton name="south" icons={icons}/>}</div>:null;
}
