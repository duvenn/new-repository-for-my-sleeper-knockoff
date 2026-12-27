import React,{useEffect,useRef,useState} from 'react';
import {Hand,Shuffle,Shield,Zap} from 'lucide-react';
import {holder,matesOf,stepCourt} from '../lib/court.js';
import {buttonName,keyFor,keyTable} from '../lib/controls.js';
import {claimPad,padNow,rumble,useInput} from '../lib/gamepad.js';
import {PadButton} from './Controls.jsx';
import {createCourtView} from '../lib/courtView.js';
import {crowdBed,crowdLift,sfx} from '../lib/sound.js';

const capture=event=>{try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* the finger already left */}};
const WAYS=new Set(['up','down','left','right']),FACE=['west','north','east','south'];
// Runs one live game. The parent owns the game object and hears about what happens through onEvent. A game against
// someone online also passes `link`, which moves the game instead of this device doing it alone, and the seat you have.
export default function CourtStage({game,tone='purple',paused=false,onEvent,onOver,mark='COURTSIDE',link=null,seat='you',watch=false,tv=false,speed=1,colors=null}){
 const canvasRef=useRef(null),glRef=useRef(null),input=useRef({x:0,y:0,shoot:false,sprint:false}),keys=useRef({}),stick=useRef(null),knob=useRef(null),pad=useRef(null),pausedRef=useRef(paused),speedRef=useRef(speed),watchRef=useRef(watch),hear=useRef({}),device=useInput(),dev=useRef(device),icon=useRef(false);
 const [side,setSide]=useState(game.side===seat?'you':'cpu'),[has,setHas]=useState(true),[clear,setClear]=useState(false);
 pausedRef.current=paused;speedRef.current=speed;watchRef.current=watch;hear.current={onEvent,onOver};dev.current=device;
 useEffect(()=>{
  const canvas=canvasRef.current,s=game,quiet=crowdBed(),ctrl=seat==='you'?'ctrl':'ctrl2',mineNow=()=>s.side===seat,view=createCourtView({game:s,canvas,glCanvas:glRef.current,tone,mark,seat,buttonName,watch,tv,colors});
  let raf=0,last=performance.now(),heard=s.events.length,acc=0,slow=0,done=false,uiKey='',step=0;
  const look=new ResizeObserver(view.size);look.observe(canvas);view.size();
  // Sounds and controller rumble. Everything you see comes from the view.
  const listen=event=>{
   const p=event.p!==undefined?s.P[event.p]:null,ours=p?.side===seat,kind=event.kind;view.listen(event);
   if(kind==='make'){const dunk=event.shot==='dunk';crowdLift(dunk?1:event.pts>2?.8:.45);if(ours)rumble(dunk?1:.35,dunk?.8:.5,dunk?320:120);sfx(dunk?'dunk':'swish');if(!dunk)sfx(ours?'cheer':'groan',.08);}
   else if(kind==='miss')sfx('rim');else if(kind==='shot'){if(ours&&s[ctrl]===p.id&&event.timing==='perfect'){sfx('perfect');rumble(.15,.6,70);}}
   else if(kind==='block'){sfx('block');crowdLift(.7);rumble(.8,.5,200);}else if(kind==='steal'){sfx('steal');rumble(.5,.5,150);}
   else if(kind==='ankles'){sfx('squeak');if(ours&&!link)slow=.45;}else if(kind==='move')sfx('squeak');else if(kind==='pass')sfx('pass');else if(kind==='catch')sfx('catch');else if(kind==='turnover'||kind==='quarter')sfx('buzzer');else if(kind==='timeout')sfx('whistle');
   hear.current.onEvent?.(event);
  };
  let was={},flick=false,padShot=false,cold=true;
  // One place for every device: a key, a button on a controller, or a thumb on the screen all end up here.
  const act=(action,on)=>{const i=input.current;
   if(action==='shoot'){i.shoot=on;return;}if(action==='sprint'){i.sprint=on;return;}if(!on)return;
   if(action==='block')i.jump=true;else if(action==='crossLeft')i.move='left';else if(action==='crossRight')i.move='right';else if(action==='stepBack')i.move='back';else if(action==='burst')i.move='rim';
   else if(action.startsWith('mate')){const id=matesOf(s)[Number(action[4])-1];if(id!==undefined&&holder(s)?.id===s[ctrl])i.passTo=id+1;else i.pass=true;}else i[action]=true;};
  const padIn=()=>{
   const p=dev.current.device==='pad'?padNow():null;if(!p){if(padShot){padShot=false;act('shoot',false);}icon.current=false;was={};return null;}
   if(cold){cold=false;was=p.down;flick=true;}
   const d=p.down,hit=name=>d[name]&&!was[name],attack=mineNow(),ball=holder(s)?.id===s[ctrl];icon.current=attack&&ball&&Boolean(d.rb);
   if(hit('start'))window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'}));
   act('sprint',Boolean(d.rt));
   if(icon.current){if(padShot){padShot=false;act('shoot',false);}FACE.forEach((name,i)=>{if(hit(name))act('mate'+(i+1),true);});}
   else if(attack){if(hit('west')){padShot=true;act('shoot',true);}if(hit('south')||hit('east'))act('pass',true);}
   else{if(hit('west'))act('steal',true);if(hit('north'))act('block',true);if(hit('south'))act('swap',true);}
   if(padShot&&!d.west){padShot=false;act('shoot',false);}
   const bend=Math.hypot(p.rx,p.ry);if(attack&&bend>.65&&!flick){flick=true;act(Math.abs(p.rx)>Math.abs(p.ry)?p.rx<0?'crossLeft':'crossRight':p.ry>0?'stepBack':'burst',true);}else if(bend<.3)flick=false;
   was=d;return p;
  };
  const read=()=>{if(watch)return link?input.current:null;const i=input.current,k=keys.current,p=padIn(),t=stick.current,x=(k.right?1:0)-(k.left?1:0),y=(k.down?1:0)-(k.up?1:0);
   if(t){i.x=t.x;i.y=t.y;i.sprint=Boolean(t.far);}else if(p){i.x=p.lx;i.y=p.ly;}else{i.x=x;i.y=y;i.sprint=Boolean(k.sprint);}return i;};
  const loop=now=>{
   raf=requestAnimationFrame(loop);if(pausedRef.current)cold=true;const dt=Math.min(.05,(now-last)/1000);last=now;if(document.hidden&&!link)return;
   if(!pausedRef.current&&!done){slow=Math.max(0,slow-dt);acc+=dt*(slow>0?.38:1)*(link?1:speedRef.current);const i=read();while(acc>=1/60){if(link)link.step(1/60,i);else stepCourt(s,1/60,i);acc-=1/60;}
    const h1=holder(s);if(h1&&s.phase==='live'&&!h1.shot){step+=dt;if(step>(Math.hypot(h1.vx,h1.vy)>3?.21:.35)/Math.min(2,speedRef.current)){step=0;sfx('bounce');}}}
   if(s.events.length-heard>25)heard=s.events.length-1;// somebody skipped ahead
   while(heard<s.events.length)listen(s.events[heard++]);
   const key=s.side+(holder(s)?.id===s[ctrl])+s.clear;if(key!==uiKey){uiKey=key;setSide(mineNow()?'you':'cpu');setHas(holder(s)?.id===s[ctrl]);setClear(s.clear&&mineNow());}
   view.draw(now,dt,{paused:pausedRef.current,keys:!watch&&dev.current.device==='keys',icon:icon.current,icons:dev.current.icons,lead:link?.lead});
   if(s.phase==='over'&&!done){done=true;window.setTimeout(()=>hear.current.onOver?.(s),s.moment?650:900);}
  };
  raf=requestAnimationFrame(loop);
  const held=new Map(),free=watch?()=>{}:claimPad(()=>!pausedRef.current&&!done);
  const typing=event=>/INPUT|TEXTAREA|SELECT/.test(event.target.tagName||'');
  const actionOf=code=>keyTable(dev.current.layout,mineNow()?'attack':'defense')[code];
  const down=event=>{if(typing(event)||event.ctrlKey||event.metaKey||event.altKey)return;const action=actionOf(event.code);if(action==='pause'){if(!event.repeat){event.preventDefault();window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'}));}return;}
   if(!action||pausedRef.current)return;event.preventDefault();if(WAYS.has(action)||action==='sprint'){keys.current[action]=true;held.set(event.code,action);return;}if(event.repeat)return;held.set(event.code,action);act(action,true);};
  const up=event=>{const action=held.get(event.code);if(!action)return;held.delete(event.code);if(WAYS.has(action)||action==='sprint')keys.current[action]=[...held.values()].includes(action);else if(action==='shoot'&&![...held.values()].includes('shoot'))act('shoot',false);};
  const blur=()=>{keys.current={};held.clear();stick.current=null;input.current.shoot=false;input.current.sprint=false;};
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
  return()=>{free();cancelAnimationFrame(raf);look.disconnect();view.close();quiet();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);};
 },[game,tv,watch]);
 // Three buttons. What they do depends on who has the ball.
 const press=(key,on)=>{const i=input.current,mine=game.side===seat;
  if(key==='a'){i.shoot=on;if(on&&!mine)i.jump=true;return;}if(!on)return;if(key==='b'){if(mine)i.pass=true;else i.steal=true;}else if(mine)i.move=true;else i.swap=true;};
 const hold=(key)=>({onPointerDown:event=>{event.preventDefault();capture(event);press(key,true);},onPointerUp:()=>press(key,false),onPointerCancel:()=>press(key,false),onContextMenu:event=>event.preventDefault()});
 const aim=event=>{const o=pad.current;if(!o||o.id!==event.pointerId)return;const dx=event.clientX-o.x,dy=event.clientY-o.y,d=Math.hypot(dx,dy)||1,k=Math.min(1,d/46);stick.current={x:dx/d*k,y:dy/d*k,far:d>84};event.currentTarget.classList.toggle('far',d>84);if(knob.current)knob.current.style.transform=`translate(${dx/d*k*40}px,${dy/d*k*40}px)`;};
 const grab=event=>{event.preventDefault();capture(event);const r=event.currentTarget.querySelector('.cg-ring').getBoundingClientRect();pad.current={id:event.pointerId,x:r.left+r.width/2,y:r.top+r.height/2};aim(event);};
 const drop=event=>{event.currentTarget.classList.remove('far');pad.current=null;stick.current=null;if(knob.current)knob.current.style.transform='';};
 const attack=side==='you',lock=game.lock!==null;
 return <><div className="cg-floor"><canvas key="gl" ref={glRef} className="cg-gl"/><canvas ref={canvasRef}/>{clear&&<p className="cg-hint">Take it back past the arc</p>}</div>
  {watch?null:device.device==='touch'?<div className={'cg-pad'+(paused?' off':'')} data-sfx="none"><div className="cg-stick" onPointerDown={grab} onPointerMove={aim} onPointerUp={drop} onPointerCancel={drop} role="application" aria-label="Move. Pull past the ring to sprint."><span className="cg-ring"><i ref={knob}/></span></div>
   <div className="cg-keys"><button type="button" className="b" {...hold('b')}>{attack?<Shuffle size={20}/>:<Hand size={20}/>}<b>{attack?has?'Pass':lock?'Call':'Pass':'Steal'}</b></button><button type="button" className="c" {...hold('c')}>{attack?<Zap size={20}/>:<Shuffle size={20}/>}<b>{attack?'Move':lock?'Guard':'Switch'}</b></button><button type="button" className="a" {...hold('a')}>{!attack&&<Shield size={24}/>}<b>{attack?'Shoot':'Block'}</b><small>{attack?'hold, release on green':'tap to jump'}</small></button></div></div>
  :<Hints attack={attack} has={has} lock={lock} input={device} off={paused}/>}</>;
}
// What each key or button does right now, for the device in your hands.
function Hints({attack,has,lock,input,off}){
 const pad=input.device==='pad',side=attack?'attack':'defense',k=(...actions)=>actions.map(a=><kbd key={a}>{keyFor(input.layout,side,a)}</kbd>),b=(...names)=>names.map(n=><PadButton key={n} name={n} icons={input.icons}/>);
 const rows=attack?has?[['Shoot',pad?b('west'):k('shoot')],['Pass',pad?b('south'):k('pass')],['Pick a teammate',pad?b('rb'):<><kbd>1</kbd><kbd>4</kbd></>],['Moves',pad?b('rstick'):k('crossLeft','stepBack','crossRight','burst')],['Sprint',pad?b('rt'):k('sprint')]]:[[lock?'Call for it':'Pass',pad?b('south'):k('pass')],['Sprint',pad?b('rt'):k('sprint')]]:[['Block',pad?b('north'):k('block')],['Steal',pad?b('west'):k('steal')],...(lock?[]:[['Switch',pad?b('south'):k('swap')]]),['Sprint',pad?b('rt'):k('sprint')]];
 return <ul className={'cg-hints'+(off?' off':'')} aria-label="Controls">{rows.map(([name,keys])=><li key={name}><i>{keys}</i>{name}</li>)}</ul>;
}
