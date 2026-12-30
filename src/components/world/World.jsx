import React,{useEffect,useMemo,useRef,useState} from 'react';
import {ArrowLeft,DoorOpen,Flame,Gift,Hand,MapPinned,Play,Settings2,Trophy,UserPlus,Users,Wifi} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import PlayerPlate from './PlayerPlate.jsx';
import WorldMap from './WorldMap.jsx';
import WorldMatch from './WorldMatch.jsx';
import DirectAsk from '../DirectAsk.jsx';
import {directAsked,hasDirect} from '../../lib/rtc.js';
import {makeCamera,openArena} from '../../lib/arena.js';
import Arriving,{fillBar} from '../Arriving.jsx';
import {createActor,moveActor,perform,settle as snap,styleActor} from '../../lib/actors.js';
import {createCourt} from '../../lib/court.js';
import {dress,kitsFor} from '../../lib/looks.js';
import {PARTY} from '../../lib/actions.js';
import {worldTime} from '../../lib/worldVenues.js';
import {PLACES,besideOf,courtOf,createWalker,crewFor,lengthOf,middleOf,rankOf,settle as fitIn,spotsOf,stepWalker} from '../../lib/places.js';
import {joinRoom,newCode} from '../../lib/worldRoom.js';
import {openLine} from '../../lib/gameLine.js';
import {joinGame} from '../../lib/netplay.js';
import {createSideView} from '../../lib/sideView.js';
import {WORDS} from '../../lib/wear.js';
import {claimPad,padNow,useInput} from '../../lib/gamepad.js';
import {ambience,bells,sfx} from '../../lib/sound.js';
import {fxLevel,isCalm} from '../../lib/motion.js';
import {createSparks} from '../../lib/fireworks.js';
import {newYearNow} from '../../lib/newYear.js';

const TONES={park:{paint:'#24545e',you:'#ffd35c',cpu:'#ff7a4d',glow:'#4a5a72',ink:'#120a1b',court:'#2f6f7a',fans:'#c57bff'},pier:{paint:'#2b2d5b',you:'#b9f24f',cpu:'#ff7a4d',glow:'#5a3a4a',ink:'#12200a',fans:'#b9f24f'}};TONES.rec=TONES.home=TONES.pier;
const AIR={park:'snow',pier:'sea',rec:'gym',home:'gym'},NONE={vx:0,vy:0,air:0,airMax:0,stun:0,guard:0,shot:null,ball:false};
// Who is drawn where: you, the man by the tree, everybody around you, a game you're watching, and a game you're in.
const ME=0,HOST=1,FOLK=2,MANY=14,WATCH=16,PLAY=26,SLOTS=36,AUTO=6,say2=n=>n===1?'1 on 1':n===2?'2 on 2':n===3?'3 on 3':n===4?'4 on 4':'5 on 5';
const SANTA={id:'santa',ovr:99,look:{skin:'#c99b75',hair:'#f2f2f4',cut:'short',beard:3,long:.115,brows:2,build:{heavy:1.6},tall:.95,shape:[1.12,1.06,1.05,1],age:1,outfit:{kind:'santa',top:'#b3121d',bottom:'#a80f1a',shirt:'#f4f2ee'}},wear:null,player:{id:'santa',name:'Santa',position:'C',number:''}};
// A real place with real people in it. Everybody you see is somebody on another device. Stand on a spot to get in a game,
// and play it right there on that court.
export default function World({place,room:code,me,info,streak=0,supabase,userId,cardOf,teamOf,shownOf,fill,emotes=[9,1,5,11],each=null,options=null,word,colors,gift=null,onGift,onDoor,onContest,onSettle,onInvite,menu,extra=null,start=null,doorExtra=null,onClose}){
 const gl=useRef(null),sky=useRef(null),stick=useRef(null),keys=useRef({}),knob=useRef(null),ring=useRef(null),pad=useRef(null),turn=useRef(null),yaw=useRef(0),tags=useRef([]),names=useRef([]),emote=useRef(null),walker=useRef(null),nearRef=useRef(null),goRef=useRef(null),roomRef=useRef(null),arenaRef=useRef(null),matchRef=useRef(null),busyRef=useRef(false),stageRef=useRef(null),live=useRef({}),jump=useRef(null);
 const [near,setNear]=useState(null),[flat,setFlat]=useState(false),[here,setHere]=useState(0),[claims,setClaims]=useState(null),[match,setMatch]=useState(null),[open,setOpen]=useState(null),[tray,setTray]=useState(false),[who,setWho]=useState(null),[ask,setAsk]=useState(null),[count,setCount]=useState(null),[got,setGot]=useState(null),[status,setStatus]=useState({}),device=useInput(),time=useMemo(()=>worldTime(),[]),P=PLACES[place],rank=rankOf(info.r),[owner,setOwner]=useState(null),[opened,setOpened]=useState(false),bar=useRef(null),[straight,setStraight]=useState(()=>directAsked()||!hasDirect()),size=each||owner?.hs?.[0]||null;
 live.current={cardOf,info,me,size,streak,fill,teamOf};matchRef.current=match;busyRef.current=Boolean(open||tray||who);
 // Your card, your clothes or your plate changed in the menu.
 useEffect(()=>{roomRef.current?.update(info);},[JSON.stringify(info)]);
 useEffect(()=>{arenaRef.current?.wearMe();},[me.card,JSON.stringify(me.card.wear||null),JSON.stringify(me.kit)]);
 // Somebody else's court: how big a game he runs and whose name is on the wall come from him.
 useEffect(()=>{if(owner&&!each)arenaRef.current?.arena.scene.reword(P.courts[0].id,owner.hw,owner.hc);},[owner]);
 useEffect(()=>{if(!got)return;const timer=window.setTimeout(()=>setGot(null),4200);return()=>window.clearTimeout(timer);},[got]);
 useEffect(()=>{if(!ask)return;const timer=window.setTimeout(()=>setAsk(null),20000);return()=>window.clearTimeout(timer);},[ask]);
 const courtHere=near?.court?courtOf(place,near.court):null,eachHere=courtHere?courtHere.any&&size?size:courtHere.each:0,toHere=courtHere?courtHere.any?options?.to||owner?.hs?.[1]||courtHere.to:courtHere.to:0;
 // Everybody standing on this court's spots, then whoever fills the rest.
 const seatsFor=(court,list)=>{const n=court.any&&size?size:court.each,at=new Map(list.map(q=>[q.team+q.k,q])),seats=['you','cpu'].flatMap(side=>Array.from({length:n},(_,k)=>{const q=at.get(side+k);return q?{u:q.id,...q.info}:null;}));return {n,seats,real:seats.filter(Boolean).length};};
 const begin=(court,again=null)=>{
  const r=roomRef.current,at=again?null:[...(r?.claimsAt(court.id).values()||[])],mine=r?.me||'me';let {n,seats}=again?{n:again.seats.length/2,seats:again.seats.map(q=>q?.u?q:null)}:seatsFor(court,at);if(!seats.some(q=>q?.u===mine)){const k=near?.team?(near.team==='cpu'?n:0)+near.k:0;if(k<seats.length)seats[k]={u:mine,...live.current.info};}
  const side=t=>seats.slice(t*n,t*n+n),crew=crewFor(court,court.stay?streak:0),solo=[0,1].filter(t=>!side(t).some(Boolean)).length>0,rows=[0,1].map(t=>{const have=side(t),lead=have.find(Boolean)||null;return live.current.fill({need:n-have.filter(Boolean).length,have:have.filter(Boolean),lead,crew,court,size:n});});
  const full=seats.map((q,i)=>q||{...rows[i<n?0:1].shift(),u:undefined}),game={id:newCode(8),court:court.id,seats:full,to:toHere||court.to};sfx('whistle');const row=r?.ready?r.start(game):{...game,host:mine};setCount(null);setMatch({...row,host:mine,crew:solo?crew.name:null,sharp:solo?crew.sharp:.62});
 };
 const canStart=Boolean(courtHere&&near.kind==='spot'&&claims?.captain),go=()=>{const q=nearRef.current;if(!q||matchRef.current)return;if(q.kind==='door')onDoor?.(q.id);else if(q.kind==='gift'){if(gift?.ready){setGot(onGift());sfx('rare');}}else if(q.kind==='contest')onContest?.(q.court);else if(q.kind==='spot'&&live.current.captain)begin(courtOf(place,q.court));};goRef.current=go;live.current.captain=canStart;
 useEffect(()=>{
  const slow=!/iP(hone|ad|od)/.test(navigator.userAgent)&&fxLevel()===0,w=walker.current??=Object.assign(createWalker(place),start?{x:start.x,y:start.y}:{}),room=supabase&&userId?joinRoom(supabase,{room:code,place,userId,info:live.current.info,solids:()=>solids,onGo:game=>{if(!matchRef.current){sfx('match');setMatch(game);}},onAsk:q=>{sfx('match');setAsk(q);}}):null;roomRef.current=room;if(start?.yaw!==undefined)yaw.current=start.yaw;let solids=[];
  // The place goes up a bit at a time behind its own cover, so nothing you came from is ever left on the screen.
  let gone=false,leave=()=>{};setOpened(false);openArena(gl.current,TONES[place],P.name.toUpperCase(),{venue:place,people:SLOTS,light:slow,time,calm:isCalm(),word,colors},{alive:()=>!gone,onPart:fillBar(bar)}).then(arena=>{if(gone){arena?.close();return;}if(!arena){setFlat(true);setOpened(true);return;}leave=live1(arena);});
  const live1=arena=>{solids=arena.place.solids;let drawn=0;
  const actors=Array.from({length:PLAY},()=>createActor(0,-1)),looks=[],worn=Array(PLAY).fill(null),seat=new Map(),box=arena.place.room;
  const wear=(i,card,kit,key,opts={})=>{if(worn[i]===key)return;const fresh=worn[i]===null;worn[i]=key;styleActor(actors[i],card);const l=looks[i]=dress(card,kit,{light:i>HOST||slow,...opts},x=>{if(looks[i]===l||worn[i]===key){looks[i]=x;arena.dress(i,x);}});arena.dress(i,l);if(fresh)snap(actors[i]);};
  const wearMe=()=>{const {me:m}=live.current;wear(ME,m.card,m.kit,JSON.stringify([m.card.id,m.card.v,m.card.wear,m.kit,m.card.look?.outfit]));};wearMe();arenaRef.current={arena,wearMe,repaint:(id,art)=>arena.scene.repaint(id,art)};
  const man=(P.extras||[]).find(q=>q.kind==='gift'),santa=man&&time.festive?SANTA:null;if(santa)wear(HOST,santa,kitsFor({colors:['#b3121d','#ffffff'],word:''},{colors:['#fff','#000']})[0],'santa');
  const sparks=newYearNow()&&!box?createSparks(sky.current):null,hush=ambience(AIR[place]);let raf=0,past=performance.now(),cam=null,scale=Math.min(slow?1:1.7,globalThis.devicePixelRatio||1),W=0,H=0,load=0,frames=0,was={},shown='',clock=0,told=0,watching=null,claimKey='',ready=0,said='',rang=0,looked=-9;
  const size1=()=>{if(matchRef.current)return;const r=gl.current.getBoundingClientRect();if(!r.width)return;W=r.width;H=r.height;gl.current.width=Math.round(W*scale);gl.current.height=Math.round(H*scale);sparks?.size();};size1();const fit=new ResizeObserver(size1);fit.observe(gl.current);const free=claimPad(()=>!matchRef.current&&!busyRef.current);
  // Everybody around you, moved along by dt. ox and oy say which spot of the park is 0,0 in the picture being drawn.
  const folks=(dt,ox,oy,most)=>{
   const people=[],list=room?room.near(w,most):[],keep=new Set(list.map(o=>o.id));for(const [id,i] of seat)if(!keep.has(id)){seat.delete(id);worn[i]=null;}
   for(const o of list){let i=seat.get(o.id);if(i===undefined){for(i=FOLK;i<FOLK+MANY;i++)if(![...seat.values()].includes(i))break;if(i>=FOLK+MANY)continue;seat.set(o.id,i);}
    const q=live.current.cardOf(o.info);wear(i,q,q.kit,JSON.stringify(o.info));const a=actors[i];if(o.emote&&o.emote!==o.did){o.did=o.emote;perform(a,'cheer',1.6,{n:o.emote.n,own:true});}
    const v=Math.hypot(o.vx,o.vy);moveActor(a,{...NONE,x:o.x-ox,y:o.y-oy,vx:o.vx,vy:o.vy,size:looks[i]?.size||1,hoop:{x:o.x-ox+a.fx*20,y:o.y-oy+a.fy*20},look:v>1?{x:o.x-ox+o.vx*4,y:o.y-oy+o.vy*4}:o.spot?spotLook(o,ox,oy):{x:w.x-ox,y:w.y-oy},pose:v<.6?o.spot?'hips':'easy':null},dt);people.push({i,bones:a.bones,sway:a.sway,blink:a.blink,gaze:a.gaze,hat:looks[i]?.hat,wet:.12,low:Math.hypot(o.x-w.x,o.y-w.y)>40?1:0,cast:1});}
   if(santa){const a=actors[HOST],d=Math.hypot(man.x-w.x,man.y-w.y);if(d<24&&!matchRef.current&&clock-(a.hi||-99)>9){a.hi=clock;perform(a,'wave',2);}moveActor(a,{...NONE,x:man.x-ox,y:man.y-oy,size:looks[HOST].size,hoop:{x:man.x-ox,y:man.y-oy+20},look:d<30?{x:w.x-ox,y:w.y-oy}:{x:man.x-ox,y:man.y-oy+20},pose:'easy'},dt);people.push({i:HOST,bones:a.bones,sway:a.sway,blink:a.blink,gaze:a.gaze,hat:{id:'santa',color:'#b3121d'},wet:.1,cast:1});}
   return people;
  };
  const spotLook=(o,ox,oy)=>{const c=courtOf(place,o.spot.court),m=c?middleOf(c):{x:0,y:0};return {x:m.x-ox,y:m.y-oy};};
  // The closest game that isn't yours, watched from where you're standing.
  const watchOne=dt=>{
   const best=room?[...room.games.values()].filter(g=>g.seats&&g.id!==matchRef.current?.id&&!g.seats.some(q=>q?.u===room.me)).map(g=>({g,c:courtOf(place,g.court)})).filter(q=>q.c).map(q=>{const m=middleOf(q.c);return {...q,d:Math.hypot(m.x-w.x,m.y-w.y)};}).filter(q=>q.d<135).sort((a,b)=>a.d-b.d)[0]:null;
   if(watching&&watching.id!==best?.g.id){watching.line.close();watching=null;}
   if(!watching&&best){const {g,c}=best,n=g.seats.length/2,cards=g.seats.map((q,i)=>({...live.current.cardOf(q),id:'w'+i})),s=createCourt({you:cards.slice(0,n),cpu:cards.slice(n),target:g.to,full:!c.half,crew:true}),link=joinGame({game:s,watch:true,delay:.42,send(){}}),view=createSideView({game:s,arena,first:WATCH,court:c,teams:{you:live.current.teamOf(g.seats.slice(0,n),'you'),cpu:live.current.teamOf(g.seats.slice(n),'cpu')},light:true});let heard=false;watching={id:g.id,c,s,link,view,line:openLine(supabase,'park:'+g.id,{me:room.me,host:g.host,watch:true,onMessage:m=>{heard=true;link.receive(m);}}),get on(){return heard;}};}
   if(!watching?.on)return null;watching.link.step(dt,{});const out=watching.view.step(dt);if(out.bounced){const m=middleOf(watching.c),d=Math.hypot(m.x-w.x,m.y-w.y);sfx('bounce',0,.5*(1-Math.min(1,d/120)));}return out;
  };
  // What a game on one of these courts needs from the park around it.
  stageRef.current=c=>({arena,canvas:gl.current,origin:[c.x,c.y],court:c.id,room:box,first:PLAY,extra:dt=>{const step=Math.min(.05,dt);clock+=step;const spot=besideOf(c);room?.step(step,{x:spot.x,y:spot.y,vx:0,vy:0},null,matchRef.current?.id);return {people:folks(step,c.x,c.y,8)};},done(){}});
  const loop=now=>{
   raf=requestAnimationFrame(loop);const dt=Math.max(0,Math.min(.05,(now-past)/1000));past=now;if(document.hidden||arena.lost)return;
   if(matchRef.current){W=0;return;}if(!W){size1();cam=null;frames=0;load=0;if(!W)return;}
   clock+=dt;load+=(dt-load)*.05;if(++frames>90&&load>.034&&scale>.7){scale=Math.max(.7,scale*.82);frames=0;size1();}
   const p=padNow(),k=keys.current;let s=stick.current||{x:(k.right?1:0)-(k.left?1:0),y:(k.down?1:0)-(k.up?1:0),far:k.run};if(busyRef.current)s={x:0,y:0};else if(p&&!stick.current){if(Math.hypot(p.lx,p.ly)>.15)s={x:p.lx,y:p.ly,far:p.down.rt};if(Math.abs(p.rx)>.2)yaw.current-=p.rx*dt*2.6;const hit=n=>p.down[n]&&!was[n];if(hit('south')||hit('west'))goRef.current?.();if(hit('north'))setTray(on=>!on);if(hit('select'))setOpen('map');if(hit('start'))setOpen('menu');if(hit('east'))window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'}));}if(p)was={...p.down};
   if(jump.current){const [x,y]=fitIn(place,jump.current.x,jump.current.y,{solids,busy:null});Object.assign(w,{x,y,vx:0,vy:0});if(jump.current.yaw!==undefined)yaw.current=jump.current.yaw;jump.current=null;cam=null;snap(actors[ME]);}
   const busy=new Set(room?room.games.keys():[]);stepWalker(w,dt,s,yaw.current,place,{solids,busy,each:live.current.size});const act=emote.current;emote.current=null;if(act?.n!==undefined){perform(actors[ME],'cheer',1.6,{n:act.n,own:true});room?.emote(act.n);}if(act?.say){room?.say(act.say);said=act.say;ready=clock;}
   room?.step(dt,w,w.near);const others=folks(dt,0,0,MANY),game=watchOne(dt);
   // Standing still next to a game turns you with the ball, until you look somewhere yourself.
   const ball0=game&&w.near?.kind==='busy'&&watching.c.id===w.near.court?game.balls[0]:null;if(turn.current||p&&Math.abs(p.rx)>.2)looked=clock;if(ball0&&Math.hypot(w.vx,w.vy)<.4&&clock-looked>2.5){const to=Math.atan2(w.x-ball0.x,w.y-ball0.y),d=Math.atan2(Math.sin(to-yaw.current),Math.cos(to-yaw.current));yaw.current+=d*(1-Math.exp(-dt*1.1));}
   const tall=H>W,back=box?tall?13:12:tall?18:15.5,a=yaw.current,eye=[w.x+Math.sin(a)*back,w.y+Math.cos(a)*back,box?tall?7.6:6.9:tall?8.8:7.6],look=[w.x-Math.sin(a)*9,w.y-Math.cos(a)*9,tall?3.6:4.8],q=cam?1-Math.exp(-dt*7):1;if(box){eye[0]=Math.max(box[0],Math.min(box[2],eye[0]));eye[1]=Math.max(box[1],Math.min(box[3],eye[1]));}cam=cam?{eye:cam.eye.map((v,i)=>v+(eye[i]-v)*q),look:cam.look.map((v,i)=>v+(look[i]-v)*q)}:{eye,look};
   const C=makeCamera(cam.eye,cam.look,tall?.88:.74,W,H),people=[...others,...(game?.people||[])],marks=[],mine=actors[ME],v=Math.hypot(w.vx,w.vy);wearMe();
   moveActor(mine,{...NONE,x:w.x,y:w.y,vx:w.vx,vy:w.vy,size:looks[ME].size,hoop:{x:w.x+w.fx*30,y:w.y+w.fy*30},look:ball0&&v<1?{x:ball0.x,y:ball0.y}:w.near?.court&&v<1?(m=>({x:m.x,y:m.y}))(middleOf(courtOf(place,w.near.court))):{x:w.x+w.fx*20,y:w.y+w.fy*20},pose:v<.6?w.near?.kind==='spot'?'hips':'easy':null},dt);people.push({i:ME,bones:mine.bones,sway:mine.sway,blink:mine.blink,gaze:mine.gaze,hat:looks[ME].hat,wet:.12});
   // Rings on the spots of the courts near you. The one you're on lights up, the ones somebody else has are filled.
   for(const c of P.courts){const m=middleOf(c);if(Math.hypot(m.x-w.x,m.y-w.y)>95||busy.has(c.id))continue;const taken=room?room.claimsAt(c.id):new Map(),on=w.near?.court===c.id;if(c.contest)continue;for(const z of spotsOf(c,c.any&&live.current.size?live.current.size:c.each)){const has=taken.get(z.team+z.k),me1=on&&w.near.team===z.team&&w.near.k===z.k;if(me1||has)marks.push({x:z.x,y:z.y,r:2.7,kind:me1?1:6,color:me1?'#ffffff':z.team==='you'?'#ffd35c':'#9ad8ff',amount:1},{x:z.x,y:z.y,r:4,kind:5,color:z.team==='you'?'#ffd35c':'#9ad8ff',amount:.4+.12*Math.sin(clock*4)});}}
   if(man&&gift?.ready)marks.push({x:man.x,y:man.y+2,r:3,kind:5,color:'#ffd35c',amount:.5+.2*Math.sin(clock*3)});for(const d of P.doors||[])marks.push({x:d.x,y:d.y,r:4.4,kind:1,color:'#ffffff'},{x:d.x,y:d.y,r:6,kind:5,color:d.id==='home'?'#a97bff':'#ffb25a',amount:.4+.15*Math.sin(clock*3)});
   arena.draw(C,{time:clock,cheer:.1,people,balls:game?.balls||[],marks,nets:game?.nets||null});sparks?.step(dt,C);if(++drawn===3)setOpened(true);
   // Bells, when the sleigh goes over.
   if(santa&&clock-rang>.21){const t=isCalm()?0:clock,b=t*.126,d=Math.hypot(Math.cos(b)*236-w.x,Math.sin(b)*190-w.y);if(d<150){rang=clock;bells((1-d/150)*.9);}}
   P.courts.forEach((c,i)=>{const el=tags.current[i];if(!el)return;const m=middleOf(c),z=C.to(m.x,m.y,box?14:19),d=Math.hypot(m.x-w.x,m.y-w.y),show=!z.behind&&d<230&&d>38&&z.x>-60&&z.x<W+60;el.style.opacity=show?1:0;if(show)el.style.transform='translate('+Math.max(80,Math.min(W-80,z.x)).toFixed(1)+'px,'+Math.max(104,z.y).toFixed(1)+'px) translate(-50%,-50%)';});
   const list=room?room.near(w,MANY):[];names.current.forEach((el,i)=>{if(!el)return;const o=list[i];if(!o){if(el.style.opacity!=='0')el.style.opacity=0;return;}const z=C.to(o.x,o.y,7.7*(looks[seat.get(o.id)]?.size||1)),far=Math.hypot(o.x-w.x,o.y-w.y),talk=o.say&&clock-o.say.at<4.5&&room?o.say.text:'';el.style.opacity=z.behind||far>120?0:1;const key=o.id+o.info.n+o.info.o+talk;if(el.dataset.key!==key){el.dataset.key=key;el.dataset.id=o.id;el.children[0].textContent=talk;el.children[1].textContent=o.info.n;el.children[2].textContent=o.info.o;}el.style.transform='translate('+z.x.toFixed(1)+'px,'+z.y.toFixed(1)+'px) translate(-50%,-100%)';});
   const key=w.near?[w.near.kind,w.near.court||w.near.id,w.near.team,w.near.k].join():'';if(key!==shown){shown=key;nearRef.current=w.near;setNear(w.near);if(w.near)sfx('tab');}
   if(clock-told>.25){told=clock;
    if(w.near?.court&&room){const at=[...room.claimsAt(w.near.court).values()],cap=room.captainOf(w.near.court),c=courtOf(place,w.near.court),n=c.any&&live.current.size?live.current.size:c.each,mineAt=at.find(q=>q.id===room.me),full=n>0&&at.length>=n*2,ck=JSON.stringify([w.near.court,at.map(q=>[q.id,q.team,q.k,q.info.n]),cap?.id]);if(ck!==claimKey){claimKey=ck;setClaims({court:w.near.court,list:at,captain:cap?.id===room.me,lead:cap?.info.n,mine:Boolean(mineAt)});}
     // Every spot has somebody on it, so it starts by itself.
     if(full&&cap?.id===room.me){if(!w.full)w.full=clock;const left=AUTO-(clock-w.full);setCount(Math.max(1,Math.ceil(left)));if(left<=0){w.full=0;goRef.current?.();}}else{w.full=0;setCount(null);}}
    else if(claimKey!=='none'){claimKey='none';setClaims(w.near?.court?{court:w.near.court,list:[],captain:true,mine:true}:null);setCount(null);}
    const now1={};for(const c of P.courts){const g=room?.games.get(c.id);now1[c.id]=g?{on:true,score:g.score}:{n:room?room.claimsAt(c.id).size:0};}setStatus(old=>JSON.stringify(old)===JSON.stringify(now1)?old:now1);setHere(room?room.others.size:0);if(P.courts[0].any&&!each&&room){const boss=[...room.others.values()].find(o=>o.info.hs)?.info;if(boss)setOwner(old=>old&&JSON.stringify([old.hs,old.hw,old.hc])===JSON.stringify([boss.hs,boss.hw,boss.hc])?old:boss);}}
  };
  raf=requestAnimationFrame(loop);
  const MOVE={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',ShiftLeft:'run',ShiftRight:'run'},key=ev=>{if(matchRef.current||/INPUT|TEXTAREA|SELECT/.test(ev.target.tagName||''))return;const on=ev.type==='keydown';if(MOVE[ev.code]){keys.current[MOVE[ev.code]]=on;ev.preventDefault();}else if(on&&!ev.repeat&&!busyRef.current&&(ev.code==='KeyE'||ev.code==='Enter'||ev.code==='Space')){ev.preventDefault();goRef.current?.();}else if(on&&!ev.repeat){if(ev.code==='KeyF')setTray(v=>!v);else if(ev.code==='KeyM')setOpen(v=>v==='map'?null:'map');else if(ev.code==='Tab'){ev.preventDefault();setOpen(v=>v==='menu'?null:'menu');}}},off=()=>{keys.current={};};
  window.addEventListener('keydown',key);window.addEventListener('keyup',key);window.addEventListener('blur',off);
  return()=>{cancelAnimationFrame(raf);free();fit.disconnect();watching?.line.close();arenaRef.current=null;sparks?.close();arena.close();hush();window.removeEventListener('keydown',key);window.removeEventListener('keyup',key);window.removeEventListener('blur',off);};};
  return()=>{gone=true;leave();room?.close();roomRef.current=null;};
 },[place,code]);
 // The left side walks, the right side looks around.
 const cap=event=>{try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* gone */}},aim=event=>{const o=pad.current;if(!o||o.id!==event.pointerId)return;const dx=event.clientX-o.x,dy=event.clientY-o.y,d=Math.hypot(dx,dy)||1,k=Math.min(1,d/46);stick.current={x:dx/d*k,y:dy/d*k,far:d>70};if(knob.current)knob.current.style.transform=`translate(${dx/d*k*40}px,${dy/d*k*40}px)`;},grab=event=>{event.preventDefault();cap(event);const b=event.currentTarget.getBoundingClientRect(),x=Math.max(b.left+66,Math.min(b.right-60,event.clientX)),y=Math.max(b.top+66,Math.min(b.bottom-66,event.clientY));if(ring.current){ring.current.style.left=x-b.left+'px';ring.current.style.top=y-b.top+'px';}pad.current={id:event.pointerId,x,y};aim(event);},drop=()=>{pad.current=null;stick.current=null;if(knob.current)knob.current.style.transform='';};
 const lookOn=event=>{cap(event);turn.current={id:event.pointerId,x:event.clientX};},lookAt=event=>{const t=turn.current;if(!t||t.id!==event.pointerId)return;yaw.current+=(event.clientX-t.x)*.0068;t.x=event.clientX;},lookOff=()=>{turn.current=null;};
 const leaveMatch=again=>{const m=match,c=courtOf(place,m.court),mine=m.seats.findIndex(q=>q?.u===(roomRef.current?.me||'me')),n=m.seats.length/2,spot=spotsOf(c,n)[mine];setMatch(null);if(again&&m.seats.filter(q=>q?.u).length<2){window.setTimeout(()=>begin(c,m),60);jump.current={...(spot||besideOf(c))};return;}jump.current=again&&spot?{x:spot.x,y:spot.y}:besideOf(c);};
 const door=near?.kind==='door'?P.doors.find(d=>d.id===near.id):null,person=who&&roomRef.current?.others.get(who),busyGame=near?.kind==='busy'?status[near.court]:null,mineId=roomRef.current?.me||'me',back=()=>open?setOpen(null):who?setWho(null):tray?setTray(false):match?null:onClose();
 const slots=courtHere&&near.kind==='spot'?['you','cpu'].map(side=>Array.from({length:eachHere},(_,k)=>claims?.list?.find(q=>q.team===side&&q.k===k)||(!roomRef.current?.ready&&near.team===side&&near.k===k?{id:mineId,info}:null))):null,real=slots?slots.flat().filter(Boolean).length:0,taken=slots&&near.kind==='spot'&&claims?.court===near.court&&claims.list.length>0&&!claims.mine;
 return <Overlay className={'prk cg '+(place==='park'?'ui-purple':'ui-lime')+(match?' playing':'')} onClose={back} label={P.name}><div className="prk-floor" onPointerDown={lookOn} onPointerMove={lookAt} onPointerUp={lookOff} onPointerCancel={lookOff}><canvas ref={gl} aria-hidden="true"/><canvas ref={sky} className="prk-sky" aria-hidden="true"/></div>
  <Arriving title={P.name} text={here>0?here+(here===1?' person is':' people are')+' here':''} kind={place==='park'?'park':place==='pier'?'pier':'court'} bar={bar} done={opened} onClose={onClose}/>
  {!match&&<><header className="prk-top"><button type="button" onClick={onClose} aria-label={'Leave '+P.name}><ArrowLeft size={21}/></button><span><b>{P.name}</b><small>{rank.name}</small><i className="ui-bar"><u style={{width:rank.part*100+'%'}}/></i></span>{streak>0&&<em><Flame size={16}/>{streak} in a row</em>}<em className="on">{here>0?<Users size={15}/>:<Wifi size={15}/>}{here>0?here+(here===1?' other':' others'):'Just you'}</em>{extra}<nav><button type="button" onClick={()=>setOpen('map')} aria-label="Map"><MapPinned size={20}/></button><button type="button" onClick={()=>setOpen('menu')} aria-label="Your player"><Settings2 size={20}/></button></nav></header>
  {P.courts.map((c,i)=>{const s=status[c.id];return <span key={c.id} ref={el=>{tags.current[i]=el;}} className={'prk-tag'+(s?.on?' on':'')}><b>{c.name}</b><small>{s?.on?s.score.join('–')+' to '+c.to:c.contest?'3-point contest':(c.any?'Any size':say2(c.each)+' to '+c.to)+(s?.n?', '+s.n+' waiting':'')}</small></span>;})}
  {Array.from({length:MANY},(_,i)=><button type="button" key={'g'+i} ref={el=>{names.current[i]=el;}} className="prk-name" tabIndex={-1} onClick={event=>setWho(event.currentTarget.dataset.id)}><q/><b/><i/></button>)}
  {flat&&<p className="prk-flat">This device can’t draw {P.name.toLowerCase()}. You can still play from the other tabs.</p>}
  {slots&&!open&&<section className="prk-card spots" key={near.court}><h2>{courtHere.name}</h2><p>{say2(eachHere)}, first to {toHere}.{courtHere.stay&&streak>0?' You’ve held it '+streak+(streak===1?' time.':' times in a row.'):courtHere.stay?' Winner stays on.':''}</p>
    <div className="prk-sides">{slots.map((list,t)=><ol key={t} className={t?'them':'us'}>{list.map((q,k)=><li key={k} className={(q?'real':'')+(near.team===(t?'cpu':'you')&&near.k===k?' mine':'')}>{q?<PlayerPlate info={q.info} shown={shownOf(q.info)}/>:<span>{k+1}</span>}</li>)}</ol>)}</div>
    {taken?<p className="prk-need">Somebody has this spot. Step onto another one.</p>:canStart||!roomRef.current?.ready?<button type="button" className="ui-btn" onClick={go}><Play size={18}/> {count?'Starting in '+count:real>=eachHere*2?'Start':real<2?'Run it with the CPU':'Start, CPU fills '+(eachHere*2-real)}</button>:<p className="prk-need">{claims?.lead||'The first one here'} starts the game.</p>}</section>}
  {near?.kind==='contest'&&!open&&<section className="prk-card"><h2>{courtHere.name}</h2><p>{courtHere.text}</p><button type="button" className="ui-btn" onClick={go}><Trophy size={18}/> Shoot</button></section>}
  {busyGame?.on&&!open&&<section className="prk-card small"><h2>{busyGame.score.join(' – ')}</h2><p>{courtHere.name}, first to {toHere}. You’re up next.</p></section>}
  {door&&!open&&<section className="prk-card"><h2>{door.name}</h2><p>{door.text}</p><button type="button" className="ui-btn" onClick={go}><DoorOpen size={18}/> {door.id==='out'?'Go outside':'Go in'}</button>{doorExtra?.(door.id)}</section>}
  {near?.kind==='gift'&&!open&&<section className="prk-card"><h2>{time.festive?'Santa':'The cart'}</h2>{gift?.ready?<><p>{time.festive?'One for you. Come back tomorrow for another.':'Something hot, and something for the road.'}</p><button type="button" className="ui-btn" onClick={go}><Gift size={18}/> Open it</button></>:<p>You already got today’s. Come back tomorrow.</p>}</section>}
  {!straight&&here>0&&!open&&!who&&!ask&&<DirectAsk compact onPick={()=>setStraight(true)}/>}
  {got&&<p className="prk-got" role="status"><Gift size={18}/> {got}</p>}
  {ask&&<section className="prk-ask" role="alertdialog" aria-label="Invite"><PlayerPlate info={ask.from.info} shown={shownOf(ask.from.info)} note={ask.kind==='home'?'Come to my court':'Let’s run'}/><div><button type="button" className="ui-btn" onClick={()=>{const q=ask;setAsk(null);if(q.kind==='home')onDoor?.('join',q.code);else jump.current={x:q.from.x+3,y:q.from.y+3};}}>Join</button><button type="button" className="ui-btn ghost" onClick={()=>setAsk(null)}>Not now</button></div></section>}
  {person&&<section className="prk-who" aria-label={person.info.n}><PlayerPlate big info={person.info} shown={shownOf(person.info)}/><div>{onInvite&&<button type="button" className="ui-btn" onClick={()=>{const home=onInvite();roomRef.current.ask(person.id,home?'home':'come',home||'');setWho(null);setGot('Invited '+person.info.n+'.');}}><UserPlus size={17}/> {place==='pier'?'Invite to your court':'Ask to play'}</button>}{person.info.b&&place==='pier'&&<button type="button" className="ui-btn ghost" onClick={()=>onDoor?.('join',person.info.b)}><DoorOpen size={17}/> Go to their court</button>}<button type="button" className="ui-btn ghost" onClick={()=>setWho(null)}>Close</button></div></section>}
  {tray&&<div className="prk-tray" role="menu">{emotes.map(n=><button type="button" role="menuitem" key={n} onClick={()=>{emote.current={n};setTray(false);}}>{PARTY[n][1]}</button>)}{WORDS.map(text=><button type="button" role="menuitem" className="say" key={text} onClick={()=>{emote.current={say:text};setTray(false);}}>{text}</button>)}</div>}
  <div className="prk-pad" data-sfx="none"><div className="cg-stick" onPointerDown={grab} onPointerMove={aim} onPointerUp={drop} onPointerCancel={drop} role="application" aria-label="Walk. Pull past the ring to run."><span className="cg-ring" ref={ring}><i ref={knob}/></span></div><button type="button" className="prk-emote" onClick={()=>setTray(on=>!on)} aria-expanded={tray} aria-label="Emotes and quick words"><Hand size={24}/></button></div>
  {device.device==='keys'&&!near&&<p className="prk-hint">WASD to walk, Shift to run, drag to look, F for emotes, M for the map</p>}</>}
  {open==='map'&&<WorldMap place={place} status={status} walker={walker.current} others={roomRef.current?[...roomRef.current.others.values()]:[]} onGo={spot=>{jump.current=spot;setOpen(null);}} onClose={()=>setOpen(null)}/>}
  {open==='menu'&&menu?.(()=>setOpen(null))}
  {match&&stageRef.current&&<WorldMatch key={match.id} match={match} me={mineId} place={place} stage={{...stageRef.current(courtOf(place,match.court)),live:match.seats.filter(q=>q?.u).length>1}} supabase={supabase} room={roomRef.current} cardOf={cardOf} teamOf={teamOf} shownOf={shownOf} tone={TONES[place]} mark={P.name.toUpperCase()} onSettle={onSettle} onClose={()=>leaveMatch(false)} onAgain={()=>leaveMatch(true)}/>}
 </Overlay>;
}
