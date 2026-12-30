import React,{useEffect,useRef,useState} from 'react';
import {ArrowLeftRight,ChevronsUp,Flame,Hand,Send,Shield,ShieldCheck,UserRound,Users,Zap} from 'lucide-react';
import {FIRE,FIRE_TIME,canIgnite,canPost,fireOf,holder,matesOf,stepCourt} from '../lib/court.js';
import ShotRead from './ShotRead.jsx';
import {buttonName,controlPrefs,keyFor,keyTable} from '../lib/controls.js';
import {claimPad,padNow,rumble,useInput} from '../lib/gamepad.js';
import {PadButton} from './Controls.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {plateOf} from '../lib/wear.js';
import {rankOf} from '../lib/places.js';
import {createCourtView,openCourt,replaysOn,floorOf} from '../lib/courtView.js';
import Arriving,{fillBar} from './Arriving.jsx';
import {crowdBed,crowdLift,sfx} from '../lib/sound.js';
import {holdMusic} from '../lib/introSong.js';
import {casterFor} from '../lib/commentary.js';

const capture=event=>{try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* the finger already left */}};
const WAYS=new Set(['up','down','left','right']),FACE=['west','north','east','south'],buzz=ms=>{if(controlPrefs().rumble)try{navigator.vibrate?.(ms);}catch{/* no motor */}};
// Runs one live game. The parent owns the game object and hears about what happens through onEvent. A game against
// someone online also passes `link`, which moves the game instead of this device doing it alone, and the seat you have.
export default function CourtStage({game,tone='purple',paused=false,onEvent,onOver,mark='COURTSIDE',link=null,seat='you',watch=false,tv=false,speed=1,colors=null,teams=null,coach=null,home=null,venue='arena',stage=null,names=null,plate=null}){
 const canvasRef=useRef(null),glRef=useRef(null),input=useRef({x:0,y:0,shoot:false,sprint:false,guard:false,post:false,rhythm:false,flick:0}),keys=useRef({}),stick=useRef(null),knob=useRef(null),ring=useRef(null),pad=useRef(null),flick=useRef(null),viewRef=useRef(null),endRef=useRef(null),pausedRef=useRef(paused),speedRef=useRef(speed),watchRef=useRef(watch),hear=useRef({}),device=useInput(),dev=useRef(device),icon=useRef(false),en=useRef(null),heat=useRef(null),gas=useRef(null),push=useRef(null),near=useRef(null);
 const [side,setSide]=useState(game.side===seat?'you':'cpu'),[has,setHas]=useState(true),[clear,setClear]=useState(false),[me,setMe]=useState(null),[hot,setHot]=useState(''),[scene,setScene]=useState(game.phase),[read,setRead]=useState(null),[post,setPost]=useState(null),[call,setCall]=useState(null),[up,setUp]=useState(Boolean(stage)),bar=useRef(null);
 pausedRef.current=paused;speedRef.current=speed;watchRef.current=watch;hear.current={onEvent,onOver};dev.current=device;
 // The soundtrack steps aside for every game, in every mode.
 useEffect(()=>holdMusic(),[]);
 useEffect(()=>{
  // Out in the world the court is already there. Anywhere else it's built first, behind a cover, and nothing moves until it's up.
  let gone=false,leave=()=>{};const look0=home?floorOf(home,tone):tone;
  const begin=building=>{
  const canvas=canvasRef.current,s=game,quiet=crowdBed(),ctrl=seat==='you'?'ctrl':'ctrl2',mineNow=()=>s.side===seat,touch=!watch&&dev.current.device==='touch'&&window.innerWidth<760,view=viewRef.current=createCourtView({game:s,canvas,glCanvas:stage?stage.canvas:glRef.current,stage,names,tone:look0,building,mark,seat,buttonName,watch,tv,colors,teams,inset:touch?190:0,replays:replaysOn()&&!stage?.live,venue});
  let raf=0,last=performance.now(),heard=s.events.length,acc=0,slow=0,done=false,ended=false,uiKey='',step=0,tick=0,caster=null,film=null,anklesAt=null,lastMake=null,rolling=false;
  const look=new ResizeObserver(view.size);look.observe(canvas);view.size();
  // The two people calling it. A caption stays up as long as it takes to read.
  let callOff=0;caster=game.drill!==undefined&&game.drill!==null?null:casterFor({mode:venue==='arena'?'game':venue,game:s,onCaption:text=>{setCall({id:performance.now(),text});window.clearTimeout(callOff);callOff=window.setTimeout(()=>setCall(null),1500+text.length*38);}});if(s.t<1&&!s.moment&&!(s.time&&(s.time.q>1||s.time.left<s.time.len)))caster?.start();
  // Sounds and rumble. Everything you see comes from the view.
  const listen=event=>{
   const p=event.p!==undefined?s.P[event.p]:null,by=event.by!==undefined?s.P[event.by]:null,ours=p?.side===seat,kind=event.kind;view.listen(event);
   if(kind==='make'){const dunk=event.shot==='dunk',big=event.poster||event.oop;crowdLift(big?1.2:dunk?1:event.pts>2?.8:.45);if(ours){rumble(dunk?1:.35,dunk?.8:.5,dunk?320:120);buzz(dunk?60:18);}sfx(dunk?'dunk':'swish');if(!dunk||big)sfx(ours?'cheer':'groan',.08);if(big&&!link)slow=.5;
    lastMake={at:s.t,p,event};if(!link){const kind=big?'rim':anklesAt&&anklesAt.p===event.p&&s.t-anklesAt.at<3.6?'floor':null;if(kind&&view.sinceReplay>38)film={kind,who:kind==='floor'?anklesAt.by:event.p,side:p.side,wait:1.35};}anklesAt=null;}
   else if(kind==='miss')sfx('rim');else if(kind==='free'){sfx(event.made?'swish':'rim');if(event.made&&!event.left)crowdLift(.35);}
   else if(kind==='shot'){const want=controlPrefs().feedback;if(!watch&&event.read&&(want==='all'||want==='mine'&&ours&&s[ctrl]===p.id))setRead({...event.read,id:event.id,mine:ours,free:event.shot==='free',name:want==='all'&&s[ctrl]!==p.id?p.card.player.name:null});if(ours&&s[ctrl]===p.id&&!watch&&event.timing==='perfect'&&event.shot!=='dunk'){sfx('perfect');rumble(.15,.6,70);buzz(12);}}
   else if(kind==='block'){sfx('block');crowdLift(.7);rumble(.8,.5,200);if(by?.side===seat)buzz(30);}else if(kind==='steal'){sfx('steal');rumble(.5,.5,150);if(by?.side===seat)buzz(22);}
   else if(kind==='ankles'){sfx('squeak');anklesAt={p:event.p,by:event.by,at:s.t};if(ours&&!link)slow=.45;}else if(kind==='move'||kind==='size')sfx('squeak');else if(kind==='bump'){sfx('catch',0,event.hard?1.3:.8);if(ours||by?.side===seat){rumble(event.hard?.5:.25,.2,event.hard?120:60);if(event.hard)buzz(14);}}else if(kind==='pass')sfx('pass');else if(kind==='catch')sfx('catch');else if(kind==='quarter'||kind==='turnover'&&event.why==='clock')sfx('buzzer');else if(kind==='turnover'||kind==='goaltend'){if(s.rules==='full')sfx('whistle');}else if(kind==='timeout'||kind==='foul'||kind==='tip')sfx('whistle');else if(kind==='contact'||kind==='crash'||kind==='charge'){const power=kind==='contact'?event.power:kind==='charge'||event.hard?.9:.4;sfx(power>.6?'block':'catch',0,.35+power*.55);if(power>.5)crowdLift(.3+power*.3);if(ours||by?.side===seat){rumble(power*.7,.25,power>.6?190:90);if(power>.6)buzz(20);}}else if(kind==='fire'){sfx('rare');crowdLift(.8);}else if(kind==='screened')sfx('catch');
   caster?.hear(event,s);hear.current.onEvent?.(event);
  };
  let was={},bent=false,padShot=false,cold=true,flick=null;
  // One place for every device: a key, a button on a controller, or a thumb on the screen all end up here.
  const act=(action,on)=>{const i=input.current;
   if(on&&view.busy){view.skip();return;}
   if(action==='shoot'){i.shoot=on;return;}if(action==='sprint'){i.sprint=on;return;}if(action==='guard'){i.guard=on;return;}if(action==='post'){i.post=on;return;}if(!on)return;
   if(action==='block')i.jump=true;else if(action==='crossLeft')i.move='left';else if(action==='crossRight')i.move='right';else if(action==='stepBack')i.move='back';else if(action==='burst')i.move='rim';
   else if(action.startsWith('mate')){const id=matesOf(s)[Number(action[4])-1];if(id!==undefined&&holder(s)?.id===s[ctrl])i.passTo=id+1;else i.pass=true;}else i[action]=true;};
  const padIn=()=>{
   const p=dev.current.device==='pad'?padNow():null;if(!p){if(padShot){padShot=false;act('shoot',false);}icon.current=false;was={};return null;}
   if(cold){cold=false;was=p.down;bent=true;}
   const d=p.down,hit=name=>d[name]&&!was[name],line=s.phase==='ft',attack=mineNow()||line,ball=holder(s)?.id===s[ctrl];icon.current=!line&&attack&&ball&&Boolean(d.rb);
   if(hit('start'))window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'}));
   if(hit('rs')||hit('ls'))act('heat',true);act('sprint',Boolean(d.rt));act('guard',!attack&&Boolean(d.lt));act('post',attack&&!line&&ball&&Boolean(d.lt));
   if(icon.current){if(padShot){padShot=false;act('shoot',false);}FACE.forEach((name,i)=>{if(hit(name))act('mate'+(i+1),true);});}
   else if(attack){if(hit('west')){padShot=true;act('shoot',true);}if(hit('south')||hit('east'))act('pass',true);if(hit('lb'))act('screen',true);}
   else{if(hit('west'))act('steal',true);if(hit('north'))act('block',true);if(hit('south'))act('swap',true);}
   if(padShot&&!d.west){padShot=false;act('shoot',false);}
   // Rhythm shooting: pull the right stick down to gather, push it up to let go. How long the push takes is the tempo.
   if(controlPrefs().shot==='rhythm'&&(attack&&ball||line||flick)){const t=performance.now();if(!flick&&!bent&&p.ry>.62){flick={at:0,from:t};act('shoot',true);}else if(flick){if(!flick.at&&p.ry<.5)flick.at=t;if(p.ry<-.55||flick.at&&t-flick.at>420){input.current.flick=(t-flick.at)/1000;act('shoot',false);flick=null;}}if(flick||p.ry>.4||p.ry<-.3){bent=true;was=d;return p;}}
   const bend=Math.hypot(p.rx,p.ry);if(attack&&bend>.65&&!bent){bent=true;act(Math.abs(p.rx)>Math.abs(p.ry)?p.rx<0?'crossLeft':'crossRight':p.ry>0?'stepBack':'burst',true);}else if(bend<.3)bent=false;
   was=d;return p;
  };
  const read=()=>{if(watch)return link?input.current:null;const i=input.current;i.rhythm=controlPrefs().shot==='rhythm'&&dev.current.device!=='keys';const k=keys.current,p=padIn(),t=stick.current,x=(k.right?1:0)-(k.left?1:0),y=(k.down?1:0)-(k.up?1:0);
   if(t){i.x=t.x;i.y=t.y;i.sprint=Boolean(t.far);}else if(p){i.x=p.lx;i.y=p.ly;}else{i.x=x;i.y=y;i.sprint=Boolean(k.sprint);}return i;};
  const loop=now=>{
   raf=requestAnimationFrame(loop);if(pausedRef.current)cold=true;const dt=Math.min(.05,(now-last)/1000);last=now;if(document.hidden&&!link)return;
   if(film&&!pausedRef.current&&!view.busy){film.wait-=dt;if(film.wait<=0){view.roll(film.kind,film.who,film.side);film=null;}}
   if(view.busy!==rolling){rolling=view.busy;canvas.closest('.cg')?.classList.toggle('replaying',rolling);}
   if(!pausedRef.current&&!done&&!view.busy){slow=Math.max(0,slow-dt);acc+=dt*(slow>0?.42:1)*(link?1:speedRef.current);const i=read();while(acc>=1/60){view.mark();if(link)link.step(1/60,i);else stepCourt(s,1/60,i);acc-=1/60;}
    const h1=holder(s);if(h1&&s.phase==='live'&&!h1.shot){step+=dt;if(step>(Math.hypot(h1.vx,h1.vy)>3?.21:.35)/Math.min(2,speedRef.current)){step=0;sfx('bounce',0,h1.side===seat?1:.5);}}}
   else if(view.busy&&dev.current.device==='pad'){const p=padNow();if(p&&Object.entries(p.down).some(([k,v])=>v&&!was[k]))view.skip();was=p?.down||{};}
   if(s.events.length-heard>25)heard=s.events.length-1;// somebody skipped ahead
   while(heard<s.events.length)listen(s.events[heard++]);
   const key=s.side+(holder(s)?.id===s[ctrl])+s.clear+s.phase;if(key!==uiKey){uiKey=key;setSide(mineNow()?'you':'cpu');setHas(holder(s)?.id===s[ctrl]);setClear(s.clear&&mineNow());setScene(s.phase);}
   if((tick+=dt)>.12&&!watch){tick=0;const p=s.P[s[ctrl]];setMe(old=>old?.card===p.card?old:{card:p.card,name:p.card.player.name,photo:p.card.photo||p.card.player.headshotUrl});if(en.current)en.current.style.width=p.en+'%';if(gas.current)gas.current.style.width=(100-(p.wind??100))+'%';const state=s.phase==='live'&&holder(s)===p?p.post?'on':canPost(s,p)?'can':null:null;near.current=state;setPost(state);if(heat.current)heat.current.style.width=(p.fire>0?p.fire/FIRE_TIME*100:p.heat)+'%';setHot(p.fire>0?'on':canIgnite(p)?'ready:'+fireOf(p):'');}
   view.draw(now,dt*(slow>0&&!view.busy?.42:1),{paused:pausedRef.current,keys:!watch&&dev.current.device==='keys',icon:icon.current,icons:dev.current.icons,lead:link?.lead,ahead:acc*60});
   if(s.phase==='over'&&!done){
    // The winning basket gets one more look before the results.
    if(!ended){ended=true;film=null;if(!link&&!s.moment&&!pausedRef.current&&lastMake&&s.t-lastMake.at<1&&lastMake.event.p!==undefined)film={kind:lastMake.event.shot==='dunk'?'rim':lastMake.event.pts>2?'bomb':'rim',who:lastMake.event.p,side:lastMake.p.side,wait:.7};}
    if(!film&&!view.busy){done=true;const party=s.moment?0:view.finale(),wait=s.moment?650:party||700,go=()=>{if(!endRef.current)return;endRef.current=null;window.clearTimeout(timer);hear.current.onOver?.(s);},timer=window.setTimeout(go,wait);endRef.current=go;if(party)canvas.closest('.cg')?.classList.add('ending');}
   }
  };
  raf=requestAnimationFrame(loop);
  const held=new Map(),free=watch?()=>{}:claimPad(()=>!pausedRef.current&&!done);
  const typing=event=>/INPUT|TEXTAREA|SELECT/.test(event.target.tagName||'');
  const actionOf=code=>keyTable(dev.current.layout,mineNow()||s.phase==='ft'?'attack':'defense')[code];
  const down=event=>{if(typing(event)||event.ctrlKey||event.metaKey||event.altKey)return;if(view.busy&&!event.repeat){event.preventDefault();view.skip();return;}const action=actionOf(event.code);if(action==='pause'){if(!event.repeat){event.preventDefault();window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'}));}return;}
   if(!action||pausedRef.current)return;event.preventDefault();if(WAYS.has(action)||action==='sprint'){keys.current[action]=true;held.set(event.code,action);return;}if(event.repeat)return;held.set(event.code,action);act(action,true);};
  const up=event=>{const action=held.get(event.code);if(!action)return;held.delete(event.code);if(WAYS.has(action)||action==='sprint')keys.current[action]=[...held.values()].includes(action);else if((action==='shoot'||action==='guard'||action==='post')&&![...held.values()].includes(action))act(action,false);};
  const blur=()=>{keys.current={};held.clear();stick.current=null;Object.assign(input.current,{shoot:false,sprint:false,guard:false,post:false});};
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
  return()=>{canvas.closest('.cg')?.classList.remove('ending');free();caster?.close();window.clearTimeout(callOff);cancelAnimationFrame(raf);look.disconnect();view.close();quiet();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);};};
  if(stage){leave=begin(undefined);setUp(true);}else openCourt({game,glCanvas:glRef.current,tone:look0,mark,tv,teams,venue},{alive:()=>!gone,onPart:fillBar(bar)}).then(building=>{if(gone){building?.close();return;}leave=begin(building);setUp(true);});
  return()=>{gone=true;leave();};
 },[game,tv,watch]);
 const line=scene==='ft',tipping=scene==='tip',attack=side==='you'||line,lock=game.lock!==null||game.crew;
 // What each button does depends on who has the ball.
 const press=(key,on)=>{const i=input.current,mine=game.side===seat||game.phase==='ft';if(on&&viewRef.current?.busy){viewRef.current.skip();return;}
  if(key==='a'){i.shoot=on;if(on&&!mine||on&&game.phase==='tip')i.jump=true;return;}if(key==='d'&&!mine){i.guard=on;return;}if(key==='d'&&(near.current||i.post)){i.post=on;return;}if(!on)return;
  if(key==='b'){if(mine)i.pass=true;else i.steal=true;}else if(key==='d')i.screen=true;else if(key==='c'&&!mine)i.swap=true;else if(key==='heat')i.heat=true;};
 const hold=key=>({onPointerDown:event=>{event.preventDefault();capture(event);press(key,true);},onPointerUp:()=>press(key,false),onPointerCancel:()=>press(key,false),onContextMenu:event=>event.preventDefault()});
 // In rhythm mode the shoot button is a little stick: hold it, then slide up to let go.
 const shootPad={...hold('a'),onPointerDown:event=>{event.preventDefault();capture(event);push.current={id:event.pointerId,y:event.clientY,at:0,done:false};press('a',true);},onPointerMove:event=>{const q=push.current;if(!q||q.done||!input.current.rhythm||game.side!==seat)return;const up=q.y-event.clientY,t=performance.now();if(up<4){q.y=Math.max(q.y,event.clientY);q.at=0;return;}if(!q.at)q.at=t;if(up>42){q.done=true;input.current.flick=(t-q.at)/1000;press('a',false);}},onPointerUp:()=>{const q=push.current;push.current=null;if(q&&!q.done){input.current.flick=.6;press('a',false);}}};
 // Move is a small pad of its own: tap it for a crossover, or flick it the way you want to go.
 const dribble={onPointerDown:event=>{event.preventDefault();capture(event);if(game.side!==seat){press('c',true);return;}flick.current={id:event.pointerId,x:event.clientX,y:event.clientY,used:false};},onPointerMove:event=>{const f=flick.current;if(!f||f.used||f.id!==event.pointerId)return;const dx=event.clientX-f.x,dy=event.clientY-f.y;if(Math.hypot(dx,dy)<20)return;f.used=true;input.current.move=Math.abs(dx)>Math.abs(dy)?dx<0?'left':'right':dy>0?'back':'rim';},onPointerUp:()=>{const f=flick.current;flick.current=null;if(f&&!f.used)input.current.move=true;},onPointerCancel:()=>{flick.current=null;},onContextMenu:event=>event.preventDefault()};
 const aim=event=>{const o=pad.current;if(!o||o.id!==event.pointerId)return;const dx=event.clientX-o.x,dy=event.clientY-o.y,d=Math.hypot(dx,dy)||1,k=Math.min(1,d/46);stick.current={x:dx/d*k,y:dy/d*k,far:d>84};event.currentTarget.classList.toggle('far',d>84);if(knob.current)knob.current.style.transform=`translate(${dx/d*k*40}px,${dy/d*k*40}px)`;};
 // The stick comes to your thumb, wherever it lands on the left side.
 const grab=event=>{event.preventDefault();if(viewRef.current?.busy){viewRef.current.skip();return;}capture(event);const box=event.currentTarget.getBoundingClientRect(),x=Math.max(box.left+70,Math.min(box.right-62,event.clientX)),y=Math.max(box.top+66,Math.min(box.bottom-66,event.clientY));if(ring.current){ring.current.style.left=x-box.left+'px';ring.current.style.top=y-box.top+'px';}pad.current={id:event.pointerId,x,y};event.currentTarget.classList.add('on');aim(event);};
 const drop=event=>{event.currentTarget.classList.remove('far','on');pad.current=null;stick.current=null;if(knob.current)knob.current.style.transform='';};
 const rhythm=controlPrefs().shot==='rhythm',ready=hot.startsWith('ready'),style=ready?FIRE[hot.slice(6)]:null;
 return <><div className={'cg-floor'+(watch?'':' play')} onPointerDown={()=>{if(viewRef.current?.busy)viewRef.current.skip();else endRef.current?.();}}>{!stage&&<canvas key="gl" ref={glRef} className="cg-gl"/>}<canvas ref={canvasRef}/>{clear&&<p className="cg-hint">Take it back past the arc</p>}{coach}</div>
  {!stage&&<Arriving title={venue==='threes'?'3 on 3':teams?.cpu?.word?'Tip-off':'Game time'} text={teams?.cpu?.word&&teams?.you?.word?teams.you.word+' vs '+teams.cpu.word:''} bar={bar} done={up}/>}
  {call&&<p className="cg-call" key={call.id}>{call.text}</p>}
  {read&&<ShotRead key={read.id} read={read} onDone={()=>setRead(null)}/>}
  {!watch&&me&&<div className={'cg-me'+(hot==='on'?' lit':'')+(plate?' plated':'')} style={plate?{'--plate':plateOf(plate.info.p)[3]}:undefined} aria-hidden="true">{plate?.shown&&<span className="cg-shown"><CardPhoto url={plate.shown.photo} name={plate.shown.name} width={200}/></span>}<CardPhoto url={me.photo} name={me.name} width={200}/><span>{plate?<><b>{plate.info.n}</b><small><u>{rankOf(plate.info.r||0).level}</u>{me.name}<strong>{plate.info.o}</strong></small></>:<b>{me.name}</b>}<i className="en"><u ref={en}/><s ref={gas}/></i><i className="ht"><u ref={heat}/></i></span></div>}
  {watch?null:device.device==='touch'?<div className={'cg-pad'+(paused?' off':'')} data-sfx="none"><div className="cg-stick" onPointerDown={grab} onPointerMove={aim} onPointerUp={drop} onPointerCancel={drop} role="application" aria-label="Move. Pull past the ring to sprint."><span className="cg-ring" ref={ring}><i ref={knob}/></span></div>
   <div className={'cg-keys '+(attack?'atk':'def')}>
    {ready&&<button type="button" className="heat" {...hold('heat')}><Flame size={22}/><b>Heat up</b><small>{style?.name}</small></button>}
    {!line&&!tipping&&<><button type="button" className={'d'+(attack&&post?' post':'')+(post==='on'?' on':'')} {...hold('d')}>{attack?post?<UserRound size={20}/>:<Users size={19}/>:<ShieldCheck size={21}/>}<b>{attack?post?'Post up':'Screen':'Guard'}</b></button>{(attack||!lock)&&<button type="button" className="c" {...dribble}>{attack?<Zap size={20}/>:<ArrowLeftRight size={19}/>}<b>{attack?'Move':'Switch'}</b></button>}<button type="button" className="b" {...hold('b')}>{attack?<Send size={20}/>:<Hand size={21}/>}<b>{attack?has?'Pass':lock?'Call':'Pass':'Steal'}</b></button></>}
    <button type="button" className="a" {...shootPad}>{!attack&&!tipping&&<Shield size={24}/>}{attack&&rhythm&&<ChevronsUp size={22}/>}<b>{tipping?'Jump':attack?'Shoot':'Block'}</b><small>{tipping?'at the top':attack?rhythm?'hold, then slide up':'hold, let go on green':'tap to jump'}</small></button></div></div>
  :<Hints attack={attack} has={has} lock={lock} input={device} off={paused} line={line} tipping={tipping} heat={ready} post={post}/>}</>;
}
// What each key or button does right now, for the device in your hands.
function Hints({attack,has,lock,input,off,line,tipping,heat,post}){
 const pad=input.device==='pad',side=attack?'attack':'defense',k=(...actions)=>actions.map(a=><kbd key={a}>{keyFor(input.layout,side,a)}</kbd>),b=(...names)=>names.map(n=><PadButton key={n} name={n} icons={input.icons}/>);
 const rows=post==='on'?[['Hook, or aim away to fade',pad?b('west'):k('shoot')],['Drop step',pad?b('rstick'):k('crossLeft','crossRight')],['Shoulder him',pad?b('rstick'):k('burst')],['Face up',pad?b('rstick'):k('stepBack')],['Pass out',pad?b('south'):k('pass')]]:line?[['Hold, let go on green',pad?b('west'):k('shoot')]]:tipping?[['Jump at the top',pad?b('north','west'):k(attack?'shoot':'block')]]:attack?has?[['Shoot',pad?b('west'):k('shoot')],['Pass',pad?b('south'):k('pass')],['Pick a teammate',pad?b('rb'):<><kbd>1</kbd><kbd>4</kbd></>],['Moves',pad?b('rstick'):k('crossLeft','stepBack','crossRight','burst')],post?['Post up, hold',pad?b('lt'):k('post')]:['Screen',pad?b('lb'):k('screen')],['Sprint',pad?b('rt'):k('sprint')]]:[[lock?'Call for it':'Pass',pad?b('south'):k('pass')],['Sprint',pad?b('rt'):k('sprint')]]:[['Guard',pad?b('lt'):k('guard')],['Block',pad?b('north'):k('block')],['Steal',pad?b('west'):k('steal')],...(lock?[]:[['Switch',pad?b('south'):k('swap')]]),['Sprint',pad?b('rt'):k('sprint')]];
 if(heat)rows.unshift(['Heat up',pad?b('rs'):k('heat')]);
 return <ul className={'cg-hints'+(off?' off':'')} aria-label="Controls">{rows.map(([name,keys])=><li key={name} className={name==='Heat up'?'heat':''}><i>{keys}</i>{name}</li>)}</ul>;
}
