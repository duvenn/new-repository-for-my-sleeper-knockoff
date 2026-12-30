// Shows a live court game. The building, the players, the hoops and the ball are real 3D (arena.js and actors.js).
// Names, the shot meter and callouts are drawn on a second canvas on top, placed by the same camera.
// You always attack the far basket, so up is always forward.
import {ARC,FULL,HOOP,METER,VIOLATIONS,canLob,contestBy,contestOn,facing,holder,matesOf,passTarget,windowOf,worldOf} from './court.js';
import {createArena,flatFloor,makeCamera,openArena} from './arena.js';
import {LAYUPS,createActor,dunkStyle,moveActor,perform,styleActor} from './actors.js';
import {BONE_FLOATS,middleOf} from './skeleton.js';
import {floorFor} from './courts.js';
import {controlPrefs} from './controls.js';
import {dress,fontsReady,kitsFor} from './looks.js';
import {createSideline,crewSize} from './sideline.js';
import {createInbetween} from './inbetween.js';
import {SPRITE,makeSprite} from './courtArt.js';
import {TEAM_COLORS} from './teamColors.js';
import {fxLevel,isCalm} from './motion.js';
const {min,max,abs,sin,cos,hypot,PI}=Math,TAU=PI*2,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
export const TONES={purple:{paint:'#5b2a86',you:'#c57bff',cpu:'#ff7a4d',glow:'#7a3cc0',ink:'#1b0a2b'},lime:{paint:'#3f6d17',you:'#b9f24f',cpu:'#ff7a4d',glow:'#5f8a1c',ink:'#12200a'},red:{paint:'#8f1626',you:'#ff7b8b',cpu:'#7fd6ff',glow:'#b02338',ink:'#2a070d'}};
// A home team's own floor and lights.
export const floorOf=(code,tone='purple')=>floorFor(code,TONES[tone]||tone);
const CALL={perfect:'Perfect',good:'Good',ok:'Off a bit',bad:'Way off'},METERED=new Set(['jump','fade','free','hook','turn']);
const FACE=['west','north','east','south'],FACE_COLORS={xbox:{south:'#7fdc6a',east:'#ff7468',west:'#6cb8ff',north:'#ffd75a'},playstation:{south:'#9db8ff',east:'#ff8a8a',west:'#ff9fd8',north:'#79e6c3'},nintendo:{}};
const font=(size,style='')=>style+'800 '+size+'px "Barlow Condensed","Arial Narrow",sans-serif',last=name=>String(name||'').replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i,'').split(' ').slice(1).join(' ')||String(name||'');
// How close the camera sits. Saved on the device.
const CAM_KEY='courtside-camera';export const CAMERAS={close:['Close',.86],normal:['Normal',1],wide:['Wide',1.24]};
export const cameraPref=()=>{try{const v=localStorage.getItem(CAM_KEY);return CAMERAS[v]?v:'normal';}catch{return 'normal';}};
export const setCameraPref=v=>{try{localStorage.setItem(CAM_KEY,v);}catch{/* private mode */}};
const REPLAY_KEY='courtside-replays';export const replaysOn=()=>{try{return localStorage.getItem(REPLAY_KEY)!=='off';}catch{return true;}};export const setReplays=on=>{try{localStorage.setItem(REPLAY_KEY,on?'on':'off');}catch{/* private mode */}};

const isSlow=()=>!/iP(hone|ad|od)/.test(navigator.userAgent)&&fxLevel()===0,kitsOf=(look,teams)=>kitsFor(teams?.you||{colors:[look.paint,'#ffffff'],word:'HOME'},teams?.cpu||{colors:['#d2541f','#ffffff'],word:'AWAY'});
const planFor=(s,{tv,venue})=>({calm:isCalm(),light:isSlow(),tv,people:s.P.length+(venue==='arena'&&s.full?crewSize(isSlow()):0),venue});
// Gets the building and everybody's uniforms ready without holding up the page. What comes back goes in as `building`.
export async function openCourt({game:s,glCanvas,tone='purple',mark='COURTSIDE',tv=false,teams=null,venue='arena'},{alive=()=>true,onPart}={}){
 const look=typeof tone==='string'?TONES[tone]:tone,arena=await openArena(glCanvas,look,mark,planFor(s,{tv,venue}),{alive,onPart:k=>onPart?.(k*.6)}),[a,b]=kitsOf(look,teams);if(!arena||!alive()){arena?.close();return null;}await fontsReady();
 for(const [i,p] of s.P.entries()){if(!alive()){arena.close();return null;}dress(p.card,p.side==='you'?a:b,{light:isSlow()});onPart?.(.6+.4*(i+1)/s.P.length);await new Promise(done=>setTimeout(done,0));}
 return arena;
}
export function createCourtView({game:s,canvas,glCanvas,tone='purple',mark='COURTSIDE',seat='you',buttonName,watch=false,tv=false,colors=null,teams=null,inset=0,replays=false,venue='arena',stage=null,names=null,building=undefined}){
 const c=canvas.getContext('2d'),look=typeof tone==='string'?TONES[tone]:tone,calm=isCalm(),key=seat==='you'?'ctrl':'ctrl2',slowDevice=isSlow(),N=s.P.length,size1=s.mods.has('tiny')?.62:1;
 // stage: a game out in the world, on a court that's already there (see World.jsx). It's drawn with everything around it.
 const crewed=venue==='arena'&&s.full&&!stage,arena=stage?stage.arena:building!==undefined?building:createArena(glCanvas,look,mark,planFor(s,{tv,venue})),SLOT=stage?.first||0,CUT=(s.full?FULL:47)+(stage?3.4:0),around=stage?{origin:stage.origin,court:stage.court,cut:CUT}:null;if(!stage)glCanvas.hidden=!arena;
 const [kitA,kitB]=kitsOf(look,teams),kitOf=side=>side==='you'?kitA:kitB;
 // Everyone who dressed, so a substitute already has his jersey and his face when he checks in.
 const looks=new Map(),worn=s.P.map(()=>null),wear=(card,side)=>{if(!looks.has(card))looks.set(card,dress(card,kitOf(side),{light:slowDevice},l=>{s.P.forEach((p,i)=>{if(p.card===card)arena?.dress(SLOT+i,l);});}));return looks.get(card);};
 if(arena){for(const p of s.P)wear(p.card,p.side);for(const side of ['you','cpu'])for(const b of s.bench[side])wear(b.card,side);}
 const sideline=arena&&crewed?createSideline({arena,game:s,seat,kitOf,first:N,light:slowDevice}):null;let crew=[];
 const flatArt=new Map(),token=p=>{if(!flatArt.has(p.card))flatArt.set(p.card,makeSprite(p.card,TEAM_COLORS[p.card.player.team]||['#3b3b4a','#ffffff'],p.side===seat?'#ffffff':'#16121c'));return flatArt.get(p.card);};
 fontsReady().then(()=>{if(!arena||arena.lost)return;looks.clear();worn.fill(null);});
 const mid=createInbetween(s),W=p=>worldOf(s,mid.of(p),seat),mine=side=>side===seat,hoopFor=side=>s.full&&!mine(side)?{x:25,y:FULL-HOOP.y,end:'near'}:{x:25,y:HOOP.y,end:'far'},actors=s.P.map(p=>{const f=facing(s,seat);return styleActor(createActor(p.fx*f,p.fy*f),p.card);});
 const nets={far:{x:0,y:0,vx:0,vy:0,flick:0,pull:0,lit:0,fade:1},near:{x:0,y:0,vx:0,vy:0,flick:0,pull:0,lit:0,fade:tv?1:.34}},pops=[],bits=[],later=[],turnM=new Float32Array([1,0,0,0,1,0,0,0,1]);
 let w=0,h=0,cam=null,at=null,shake=0,flash=0,cheer=0,arcs=[],asking=0,wants=new Set(),punch=0,scale=min(slowDevice?1.25:2,globalThis.devicePixelRatio||1),load=0,frames=0,time=0,drop=null,lastBall=null,show=0,banner=null,stripe=0,stripeEnd=1;
 const zoom=CAMERAS[cameraPref()][1],after=(delay,run)=>later.push({t:delay,run});
 const size=()=>{const r=canvas.getBoundingClientRect(),d=min(2,globalThis.devicePixelRatio||1);if(!r.width)return;w=r.width;h=r.height;canvas.width=w*d;canvas.height=h*d;c.setTransform(d,0,0,d,0,0);sizeGl();};
 const sizeGl=()=>{if(!arena)return;glCanvas.width=Math.round(w*scale);glCanvas.height=Math.round(h*scale);};
 const pop=(text,p,color,big=30,sub='')=>{pops.push({text,x:p.x,y:p.y,color,size:big,sub,t:0});if(pops.length>4)pops.shift();};
 const burst=(p,z,color,n)=>{if(calm)return;for(let i=0;i<n;i++)bits.push({x:p.x,y:p.y,z,vx:(Math.random()-.5)*17,vy:(Math.random()-.5)*10,vz:Math.random()*16,t:0,color});};
 // ---- the camera ----
 // It trails the ball, and looks further down the floor when the play is coming at you. On TV it slides along the sideline.
 const aim=dt=>{
  if(fin&&!calm){fin.t+=dt;const q=W(s.P[fin.who]),k=smooth(fin.t/2.8),turn=fin.a+fin.t*.3*(fin.a>0?1:-1),r=lerp(h>w?21:18,h>w?13:11,k),eye=[clamp(q.x+sin(turn)*r,-2,52),clamp(q.y+cos(turn)*r,-3,CUT+3),lerp(4.4,5.6,k)],see=[q.x,q.y,h>w?5.4:5],b=smooth(fin.t/.9);fin.from??=cam&&{eye:cam.eye,see:cam.d.map((v,i)=>cam.eye[i]+v*40)};const f=fin.from||{eye,see};cam=makeCamera(f.eye.map((v,i)=>lerp(v,eye[i],b)),f.see.map((v,i)=>lerp(v,see[i],b)),.72,w,h);return;}
  const b=W(s.ball),tall=h>w,ratio=w/h,jolt=shake>0&&!calm?shake:0,jx=(Math.random()-.5)*jolt*1.3,jz=(Math.random()-.5)*jolt*1.3;
  if(tv){const y=tall?clamp(b.y,13,81):clamp(47+(b.y-47)*.66,24,70);if(!at)at={x:25,y};at.y=lerp(at.y,y,min(1,dt*(tall?3.4:2.4)));const fov=tall?.8:.6,span=(tall?34:clamp(66-ratio*3,54,64))/2/(Math.tan(fov/2)*ratio),dist=max(span,48),rise=tall?.56:.36;cam=makeCamera([27+dist*cos(rise)+jx,at.y+jx,dist*sin(rise)+3.5+jz],[24,at.y+(47-at.y)*.06,3.8],fov,w,h);return;}
  if(s.phase==='tip'){if(!at)at={x:25,y:47,k:0};at.k=min(1,(at.k||0)+dt*.42);const k=smooth(at.k),a=lerp(.95,0,k),dist=lerp(25,tall?48:42,k);cam=makeCamera([25+sin(a)*dist,47+cos(a)*dist,lerp(5,tall?25:17,k)],[25,47-lerp(0,tall?3:4,k),lerp(7,4,k)],tall?.86:.66,w,h);at.x=25;at.y=40;return;}
  const h0=holder(s),spot=h0?W(h0):b,going=mine(s.side)||!s.full,line=s.phase==='ft',ballY=lerp(b.y,spot.y,.5),deep=line?going?20:FULL-20:ballY,y=s.full?going?clamp(deep-5-deep*.12,tall?15:16,70):clamp(deep+3+(94-deep)*.1,24,75):tall?15:16,x=25+((line?25:b.x)-25)*(tall?.76:.42);
  if(!at||at.k!==undefined)at={x:at?.x??x,y:at?.y??y};const quick=min(1,dt*(s.phase==='inbound'||s.phase==='dead'?2.1:3.2));at.x=lerp(at.x,x,quick);at.y=lerp(at.y,y,quick);
  const fov=(tall?.84:.66)*(1-.1*punch),wide=(tall?31:clamp(54-ratio*4,42,50))*zoom*(line?.84:1),span=wide/2/(Math.tan((tall?.84:.66)/2)*ratio),dist=tall?span:max(span,36),rise=tall?.6:.43,low=inset/h;
  const eye=[at.x+jx,at.y+dist*cos(rise)+2,min(stage?.room?stage.room[4]-1:99,dist*sin(rise)+jz+2)],lift=(tall?-3.4:-6)+low*dist*.42,seeAt=()=>[at.x+(25-at.x)*.12,at.y+lift,1.5+(at.up||0)];cam=makeCamera(eye,seeAt(),fov,w,h);
  // Tilt up just enough that the basket you're attacking never hides behind the scoreboard.
  if(going&&s.phase!=='inbound'&&deep<46){const top=cam.to(25,4,13.4).y,room=tall?118:86,need=clamp((room-top)/cam.to(25,at.y,0).k*1.15,0,14);at.up=lerp(at.up||0,(at.up||0)+need-(top>room+14?(top-room-14)/cam.to(25,at.y,0).k:0),min(1,dt*4));at.up=clamp(at.up,0,16);cam=makeCamera(eye,seeAt(),fov,w,h);}else at.up=lerp(at.up||0,0,min(1,dt*2));
  // At the line the camera stands behind whoever is shooting and looks at the basket he's really shooting at. Your own
  // free throws ease in. At the other end that would spin the whole building around, so it cuts, the way TV does.
  const was=stripe;stripe=clamp(stripe+dt*(line?1.9:-2.6),0,1);if(line)stripeEnd=going?1:-1;if(stripe>0){
   const k=stripeEnd>0?smooth(stripe):line||was<1&&stripe>.75?1:0,end=stripeEnd>0?HOOP.y:FULL-HOOP.y,back=tall?18.5:17,side=(tall?3.4:6.4)*zoom,to=[25+side+jx,end+stripeEnd*(13.7+back*zoom),(tall?8.6:7.6)+jz],see=[25-side*.12,end+stripeEnd*3.5,(tall?6.6:6.1)-low*7],seen=seeAt();
   if(k>0)cam=makeCamera(eye.map((v,i)=>lerp(v,to[i],k)),seen.map((v,i)=>lerp(v,see[i],k)),lerp(fov,tall?.8:.62,k),w,h);}
 };
 // ---- the ending ----
 // The winners get to enjoy it for a second: confetti, and a slow walk around whoever carried them. Says how long it takes.
 let fin=null;const paper=[];
 const ex0=(x,a)=>{const e=x+sin(a)*14;return e>-2&&e<52;};
 const finale=()=>{
  const side=s.over?.winner;if(fin||!side||s.over.cut||s.moment||s.drill!==undefined&&s.drill!==null)return 0;const list=s.P.filter(p=>p.side===side),worth=p=>{const r=s.stats[p.id];return r.pts+r.reb*1.1+r.ast*1.4+r.stl*2+r.blk*2;},best=list.reduce((a,b)=>worth(b)>worth(a)?b:a),ours=watch||mine(side),star=W(best);
  // Of the ways around him, the one where nobody stands in front of the camera.
  let turn=.5,room=-1;for(const way of [1,-1])for(let k=0;k<6;k++){const from=way*(.25+k*.42);let near=99;for(let i=0;i<=4;i++){const a=from+way*i*.22,ex=star.x+sin(a)*14,ey=star.y+cos(a)*14;for(const p of s.P){if(p===best)continue;const q=W(p),t=clamp(((q.x-star.x)*(ex-star.x)+(q.y-star.y)*(ey-star.y))/196,.12,1.1);near=min(near,hypot(q.x-star.x-(ex-star.x)*t,q.y-star.y-(ey-star.y)*t));}}near=min(near,6)-(ex0(star.x,from)?0:2);if(near>room+.4){room=near;turn=from;}}
  fin={who:best.id,t:0,a:turn,from:null};list.forEach((p,i)=>{const go=n=>perform(actors[p.id],'cheer',1.7,{n,own:true});after(i*.12,()=>go(actors[p.id].style+i*3));after(1.8+i*.1,()=>go([2,1,11,8,0][i%5]));});s.P.forEach((p,i)=>{if(p.side!==side)after(.1+i*.07,()=>perform(actors[p.id],'down',2.2));});cheer=1.5;sideline?.party?.(side);
  if(ours&&!calm){const kit=kitOf(side),tones=[kit.main,kit.trim||'#ffffff','#ffffff',look.you];for(let i=0;i<(slowDevice?46:110);i++)paper.push({x:Math.random(),y:-Math.random()*1.05,v:.27+Math.random()*.25,s:Math.random()*TAU,w:3+Math.random()*4,l:6+Math.random()*6,c:tones[i%tones.length]});}
  return calm?1200:ours?3300:2100;
 };
 // ---- things people do once ----
 const listen=e=>{
  sideline?.listen(e);
  const p=e.p!==undefined?s.P[e.p]:null,by=e.by!==undefined?s.P[e.by]:null,a=p&&actors[p.id],b=by&&actors[by.id],ours=p&&mine(p.side),color=q=>colors?colors[q.side]:mine(q.side)?look.you:look.cpu,k=e.kind;
  if(k==='gather'){if(e.shot==='dunk')a.dunk=p.shot?.poster?['tomahawk','hammer','one','two','statue'][(a.style+e.id)%5]:dunkStyle(a,p.sk.finish,e.id);else a.way=p.y<HOOP.y+1&&abs(p.x-HOOP.x)>3?'reverse':LAYUPS[(a.style+e.id)%4];}
  // Bodies. The man with the ball leans into it or hangs through it; the other one holds his ground, stumbles or goes down.
  else if(k==='contact'){if(b)perform(b,e.poster?'flat':e.power>.66&&!e.air?'stumble':'shove',e.poster?2.1:e.power>.66&&!e.air?.8:.4,{hard:e.power>.6});if(e.power>.55){shake=max(shake,.10+e.power*.14);cheer=max(cheer,.2);}}
  else if(k==='crash'){if(b)perform(b,'shove',e.hard?.44:.3,{hard:e.hard});if(!a.act)perform(a,'bump',.28);if(e.hard)shake=max(shake,.12);}
  else if(k==='charge'){perform(b,'flat',2.2);perform(a,'stumble',.7);shake=max(shake,.22);cheer=.7;}
  else if(k==='fake')perform(a,'fake',.5);
  else if(k==='goaltend')pop('Goaltending',W(by),'#ffe07a',28);
  else if(k==='shot'){perform(a,e.shot==='dunk'?'flush':'follow',e.shot==='dunk'?.24:.6);if(ours&&s[key]===p.id&&!watch&&METERED.has(e.shot)&&(controlPrefs().feedback==='off'||e.timing==='perfect'))pop(CALL[e.timing],W(p),e.timing==='perfect'?'#8dff9a':e.timing==='good'?'#ffffff':'#ffb3a6',21);const by1=e.shot!=='free'&&contestBy(s,p);if(by1&&e.contest>.05){const q=W(p),o=W(s.P[by1.id]);arcs.push({x:q.x,y:q.y,amount:min(1,e.contest),turn:Math.atan2(o.y-q.y,o.x-q.x),t:0});}}
  else if(k==='make'){
   const at=hoopFor(p.side),n=nets[at.end],slam=e.shot==='dunk';n.flick=slam?.6:1;n.vx+=(Math.random()-.5)*9;n.vy+=(Math.random()-.5)*6;cheer=slam||e.pts>2?1:.7;drop={end:at.end,t:0};
   if(slam){shake=e.poster?.9:.6;flash=e.poster||e.oop?.7:.45;n.pull=.34;n.lit=.5;punch=1;perform(a,'hang',.62);}
   const text=e.poster?'Posterized':e.oop?'Alley-oop':e.and1?'And one':'';if(text)banner={text,color:color(p),t:0};pop('+'+e.pts,{x:at.x+(slam?6.5:4.5),y:at.y+(at.end==='far'?1:-1)},color(p),40,slam?'Slam':e.timing==='perfect'&&METERED.has(e.shot)?'Swish':'');burst(at,9,color(p),e.pts>2||slam?28:14);
   if((e.pts>2||slam)&&!e.and1)after(slam?.72:.3,()=>{if(['dead','inbound','over'].includes(s.phase)||e.and1)perform(a,'cheer',1.35,{n:a.style+e.id,own:true});});
   if(slam||e.pts>2||e.and1)hype={text:e.poster?'POSTER':e.oop?'ALLEY-OOP':slam?'SLAM':e.and1?'AND ONE':'THREE',name:last(p.card.player.name).toUpperCase(),color:kitOf(p.side).main,at:time};
   if(e.helper!==null&&e.helper!==undefined&&slam)after(.35,()=>perform(actors[e.helper],'cheer',.9,{n:0}));
  }
  else if(k==='free'){const at=hoopFor(p.side),n=nets[at.end];if(e.made){n.flick=1;drop={end:at.end,t:0};pop('+1',{x:at.x,y:at.y+3},color(p),34);}else{n.vx+=5;}}
  else if(k==='miss'){if(p){const n=nets[hoopFor(p.side).end];n.vx+=(Math.random()-.5)*12;n.pull=max(n.pull,.05);if(ours)after(.25,()=>perform(a,'down',.8));}}
  else if(k==='pass'){const q=e.to!==undefined?s.P[e.to]:null,far=q?hypot(q.x-p.x,q.y-p.y):20;perform(a,'pass',.42,{lob:e.lob,way:e.skip?'lob':far<12?p.sk.pass>86&&e.id%3===0?'back':'bounce':far>24?'one':'chest'});}else if(k==='catch'&&!e.lob)perform(a,'catch',.3);
  else if(k==='size'){const w1=['front','legs','back'];perform(a,'size',.34*(2+e.id%2),{many:2+e.id%2,ways:[w1[(a.style+e.id)%3],w1[(a.style+e.id*2+1)%3],w1[e.id%3]]});}
  else if(k==='bump'){perform(a,'bump',.36,{hard:e.hard});if(b)perform(b,'shove',e.hard?.46:.34);if(e.hard)shake=max(shake,.16);}
  else if(k==='move'){if(e.way==='drop')perform(a,'drop',.36,{way:e.turn});else if(e.way==='faceup')perform(a,'back',.26);else if(e.way==='spin')perform(a,'spin',.6,{way:e.turn});else if(e.way==='back')perform(a,'back',.32);else if(e.way==='burst')perform(a,'hesi',.32);else perform(a,'cross',.4,{way:['front','legs','back'][e.id%3]});}
  else if(k==='block'){shake=.35;cheer=.85;pop('Blocked',W(p),color(by),36);perform(b,'swat',.5,{side:e.id%2?1:-1});after(.5,()=>perform(b,'cheer',.9,{n:3}));}
  else if(k==='steal'){pop('Stolen',W(by),color(by),32);perform(b,'reach',.3,{side:1});// The one who lost it goes after it with the hand it came out of.
   if(a)perform(a,'reach',.46,{side:a.hand});}
  else if(k==='reach')perform(a,'reach',.42,{side:e.id%2?1:-1});
  else if(k==='ankles'){banner={text:'Ankles',color:'#ffe07a',t:0};cheer=.8;perform(b,'fall',1.6);}
  else if(k==='rebound'){perform(a,'grab',.36);if(e.offense&&ours)pop('Second chance',W(p),look.you,22);}
  else if(k==='foul'){pop('Foul',W(by),'#ffe07a',30,{shot:'On the shot',block:'Blocking'}[e.why]||'Reach in');}
  else if(k==='fire'){pop('On fire',W(p),'#ff9a3c',38);perform(a,'flex',1.05);cheer=max(cheer,.7);burst(W(p),3,'#ff9a3c',22);}
  else if(k==='set')perform(a,'screen',1.4);else if(k==='screened'){if(ours)pop('Screen',W(by),'#ffffff',22);}
  else if(k==='turnover'){banner={text:VIOLATIONS[e.why]||'Turnover',color:'#ffb3a6',t:0,small:true};}
  else if(k==='quarter')cheer=1;
  else if(k==='clearfirst')pop('Take it back first',W(s.ball),'#ffe07a',22);
 };
 // ---- replays ----
 // The last few seconds are kept as finished poses, so a replay is exactly what happened, from a better seat.
 const KEEP=replays&&arena&&!slowDevice&&!calm?170:0,reel=[];let show1=null,lastReplay=-99;
 const keep=(ball)=>{if(!KEEP)return;const row=reel.length>=KEEP?reel.shift():{bones:new Float32Array(BONE_FLOATS*N)};actors.forEach((a,i)=>row.bones.set(a.bones,i*BONE_FLOATS));row.t=time;row.ball=ball?[ball.x,ball.y,ball.z]:null;row.nets=[nets.far.flick,nets.far.pull,nets.near.flick,nets.near.pull];row.fire=s.P.map(p=>p.fire>0?1:0);reel.push(row);};
 const roll=(kind,who,side)=>{if(!KEEP||show1||reel.length<60)return false;show1={kind,who,hoop:hoopFor(side),t:0,from:time-(kind==='bomb'?1.75:1.35),to:time+.02,rate:kind==='bomb'?.8:.52,sway:Math.random()<.5?-1:1};lastReplay=time;return true;};
 const replayCam=(q,row,u)=>{
  const hoop=q.hoop,way=hoop.end==='far'?1:-1,ball=row.ball||[25,hoop.y,8],[px,py]=middleOf(row.bones,q.who*BONE_FLOATS);
  if(q.kind==='rim'){const a=lerp(.35,1.05,smooth(u))*q.sway,r=lerp(17,11,smooth(u));return makeCamera([25+sin(a)*r,hoop.y+way*cos(a)*r,lerp(3.2,5.5,u)],[lerp(px,25,.5+.4*u),lerp(py,hoop.y,.5+.4*u),lerp(5.5,8.6,smooth(u*1.3))],.78,w,h);}
  if(q.kind==='bomb'){const dx=25-px,dy=hoop.y-py,l=hypot(dx,dy)||1,r=lerp(11,15,u);return makeCamera([px-dx/l*r+q.sway*3,py-dy/l*r,lerp(3.4,6.5,u)],[lerp(px,25,.35+.4*u),lerp(py,hoop.y,.35+.4*u),lerp(6,9,u)],.74,w,h);}
  const a=lerp(-.7,.5,u)*q.sway,r=lerp(12,9.5,u);return makeCamera([px+sin(a)*r,py+way*cos(a)*r,lerp(2.6,3.8,u)],[px,py,3.2],.72,w,h);
 };
 const drawReplay=dt=>{
  const q=show1;q.t+=dt*q.rate;const now=q.from+q.t,u=clamp((now-q.from)/(q.to-q.from),0,1);let i=reel.findIndex(r=>r.t>=now);if(i<1)i=reel.length-1;const a=reel[max(0,i-1)],b=reel[i],k=clamp((now-a.t)/max(.001,b.t-a.t),0,1);cam=replayCam(q,b,u);
  const list=actors.map((x,j)=>{const bones=x.reel??=new Float32Array(BONE_FLOATS);for(let n=0;n<BONE_FLOATS;n++)bones[n]=lerp(a.bones[j*BONE_FLOATS+n],b.bones[j*BONE_FLOATS+n],k);return {i:SLOT+j,bones,fire:b.fire[j],hat:looks.get(s.P[j].card)?.hat};}),ball=b.ball&&a.ball?a.ball.map((v,n)=>lerp(v,b.ball[n],k)):b.ball;
  arena.draw(cam,{...around,time,cheer:.9,flash:0,people:list,balls:ball?[{x:ball[0],y:ball[1],z:ball[2]}]:[],nets:{far:{flick:b.nets[0],pull:b.nets[1],fade:1},near:{flick:b.nets[2],pull:b.nets[3],fade:1}}});
  const bar=h*.075;c.fillStyle='#050407';c.fillRect(0,0,w,bar);c.fillRect(0,h-bar,w,bar);c.textAlign='left';c.textBaseline='middle';c.fillStyle='#fff';c.font=font(22,'italic ');c.fillText('REPLAY',18,bar+24);c.textAlign='right';c.font='700 13px "Space Grotesk",sans-serif';c.fillStyle='#ffffffb8';c.fillText('Tap to skip',w-18,bar+24);c.textBaseline='alphabetic';
  if(now>=q.to){show1=null;cam=null;}
 };
 // Right before the game takes a step.
 let leadNow=null;const mark1=()=>mid.mark(leadNow,s[key]);
 // ---- one frame ----
 const draw=(now,dt,{paused=false,keys=false,icon=false,icons='xbox',lead:lead1=null,live=true,skipGl=false,ahead=0}={})=>{
  if(!w)return;c.globalAlpha=1;c.clearRect(0,0,w,h);const step=paused?0:dt;time+=step;
  if(show1&&arena&&!arena.lost){drawReplay(dt);return;}
  mid.set(ahead);const lead=mid.lead(lead1,s[key]);leadNow=lead1;
  aim(step||.001);frames++;load=lerp(load,dt,.05);if(arena&&frames>90&&load>.023&&(arena.shine||scale>.7)){if(arena.shine)arena.shine=false;else{scale=max(.7,scale*.82);sizeGl();}frames=0;}
  shake=max(0,shake-step*1.7);flash=max(0,flash-step*3);cheer=max(0,cheer-step*.42);punch=max(0,punch-step*1.4);
  for(const n of Object.values(nets)){n.vx+=(-n.x*90-n.vx*7)*step;n.vy+=(-n.y*90-n.vy*7)*step;n.x=clamp(n.x+n.vx*step,-.5,.5);n.y=clamp(n.y+n.vy*step,-.5,.5);n.flick=max(0,n.flick-step*3);n.pull=lerp(n.pull,0,min(1,step*5));n.lit=max(0,n.lit-step*2);}
  for(let i=later.length-1;i>=0;i--){later[i].t-=step;if(later[i].t<=0)later.splice(i,1)[0].run();}
  const face=facing(s,seat),h0=holder(s),b=mid.ball(),me0=s.P[s[key]],spot=p=>{const q=W(p),l=!lead?null:p===me0?lead:lead.old?.id===p.id?lead.old:null;return l?{x:q.x+l.x,y:q.y+l.y}:q;};
  const bw=W(b),atkHoop=hoopFor(s.side),foul=s.phase==='ft';
  // Teammates who are open put a hand up when you have it.
  if((asking+=step)>.35){asking=0;wants.clear();if(s.phase==='live'&&h0&&!s.clear)for(const p of s.P)if(p.side===h0.side&&p!==h0&&!(p.cut>0)&&s.P.every(d=>d.side===p.side||hypot(d.x-p.x,d.y-p.y)>6.8))wants.add(p.id);}
  // ---- everybody moves ----
  s.P.forEach((p,i)=>{
   const a=actors[i],q=spot(p),own=p.side===s.side,rim=hoopFor(p.side),man=!own&&s.marks[p.id]!==undefined?s.P[s.marks[p.id]]:null,ballNear=hypot(bw.x-q.x,bw.y-q.y),onBall=man&&h0===man;
   const guard=s.phase==='live'&&!own?p.sliding?1:onBall?.95:man&&hypot(W(man).x-q.x,W(man).y-q.y)<11&&(s.full?W(h0||man).y*(rim.end==='far'?1:-1)<200:true)?.35:0:0;
   const bump=p.shot?.bump,shot=p.shot?{kind:p.shot.kind,t:mid.shot(p.shot.t),dur:p.shot.dur,turn:p.shot.turn,way:bump&&bump.power>.5&&a.way!=='reverse'?'power':a.way,style:p.shot.kind==='dunk'?a.dunk||'one':null,hit:bump?-bump.side*bump.power:0}:null,inAir=b.s==='pass'&&!b.wild&&b.target===p.id,foe=h0===p?s.P.reduce((m,d)=>d.side!==p.side&&(!m||hypot(d.x-p.x,d.y-p.y)<hypot(m.x-p.x,m.y-p.y))?d:m,null):null,foeAt=foe&&W(foe),tight=foe?clamp(1-(hypot(foe.x-p.x,foe.y-p.y)-2.7)/3.4,0,1):0,armSide=onBall&&h0?((bw.x-q.x)*-a.fy+(bw.y-q.y)*a.fx>0?1:-1):0;
   // The ball goes in the hand that's further from the defender.
   if(foe&&tight>.45&&!a.act&&!p.shot&&!p.post&&time-(a.swapped||0)>1.5){const at=(foeAt.x-q.x)*-a.fy+(foeAt.y-q.y)*a.fx;if(abs(at)>1.1&&(at>0?1:-1)===a.hand){a.swapped=time;perform(a,'cross',.36,{way:hypot(p.vx,p.vy)>6?'front':'legs'});}}
   const lookAt=inAir?{x:bw.x,y:bw.y,z:b.z}:foul?{x:25,y:atkHoop.y}:onBall?W(man):b.s==='loose'||b.s==='shot'?atkHoop:{x:bw.x,y:bw.y,z:b.s==='held'?4.5:b.z};
   // Everybody gives him room.
   let walk=null;if(fin&&step){const c0=W(s.P[fin.who]),o=(fin.at??=[])[i]??={x:q.x,y:q.y};if(i!==fin.who){let dx=o.x-c0.x,dy=o.y-c0.y,d=hypot(dx,dy);if(d<.6){dx=cos(i*2.1);dy=sin(i*2.1);d=1;}const want=max(d,6.4),v=min(5,(want-d)*3);walk=v>.2?[dx/d*v,dy/d*v]:null;if(walk){o.x+=walk[0]*step;o.y+=walk[1]*step;}}q.x=o.x;q.y=o.y;}
   // At the end he plays to the camera, his team looks at him, and the others would rather not.
   const last1=fin&&(i===fin.who?{x:cam.eye[0],y:cam.eye[1],z:6}:p.side===s.P[fin.who].side?{...W(s.P[fin.who]),z:6}:{x:q.x+(q.x<25?-20:20),y:q.y,z:1.5});
   if(step)moveActor(a,{x:q.x,y:q.y,vx:walk?walk[0]:p.vx*face,vy:walk?walk[1]:p.vy*face,size:(looks.get(p.card)?.size||1)*size1,jolt:p.jolt?p.jolt.seen===face?p.jolt.world:(p.jolt.seen=face,p.jolt.world={x:p.jolt.x*face,y:p.jolt.y*face}):null,hoop:last1||rim,look:last1||(ballNear<1.5&&!onBall?rim:lookAt),ball:h0===p,shot,air:p.air,airMax:p.airMax,stun:p.stun,guard:guard*(p.air>0?0:1),handsUp:guard>.2&&onBall&&h0?.shot&&ballNear<6,side:armSide,tight,catching:inAir&&b.dur-b.t<.5?[bw.x,bw.y,b.z]:null,reach:b.s==='loose'||b.s==='shot'||h0&&h0!==p?[bw.x,bw.y,b.s==='held'?h0?.shot?8.6:3.2:b.z]:null,block:Boolean(h0?.shot||b.s==='shot'&&!b.free&&b.t<.3)&&p.side!==s.side,inbound:s.phase==='inbound'&&h0===p,moon:s.mods.has('moon'),tired:p.en<22,lob:p.lob,post:p.post&&h0===p?p.post.side:0,bodyUp:Boolean(onBall&&man?.post),happy:s.phase!=='dead'||s.side!==p.side,mood:s.phase==='dead'||s.phase==='over'||s.phase==='ft'?'dead':wants.has(p.id)?'call':null},step);
   if(arena&&worn[i]!==p.card){if(worn[i])styleActor(a,p.card);worn[i]=p.card;arena.dress(SLOT+i,wear(p.card,p.side));}
  });
  // ---- the ball ----
  let ball=null;const spinBall=(vx,vy)=>{const v=hypot(vx,vy);if(v<.2||!step)return;const ax=-vy/v,ay=vx/v,an=v*step*1.6,cs=cos(an),sn=sin(an),t=1-cs,m=[t*ax*ax+cs,t*ax*ay,sn*ay,t*ax*ay,t*ay*ay+cs,-sn*ax,-sn*ay,sn*ax,cs],o=turnM.slice();for(let i=0;i<3;i++)for(let j=0;j<3;j++)turnM[i*3+j]=o[i*3]*m[j]+o[i*3+1]*m[3+j]+o[i*3+2]*m[6+j];};
  if(b.s==='held'&&h0&&actors[h0.id].ball){const q=actors[h0.id].ball;ball={x:q[0],y:q[1],z:q[2]};}
  else if(b.s==='net'){if(!drop)ball={x:bw.x,y:bw.y,z:.46};else{drop.t+=step;const t=drop.t,hoop=drop.end==='near'?{x:25,y:FULL-HOOP.y}:{x:25,y:HOOP.y},fall=t<.12?9.7-t*9:max(.46,abs(8.6-16*(t-.12)**2)*(t>.86?Math.exp(-(t-.86)*2.2):1)),z=t<.86?max(.46,8.6-16*(t-.12)**2):.46+abs(sin((t-.86)*7.4))*3.4*Math.exp(-(t-.86)*2.1);ball={x:hoop.x+(t>.86?(t-.86)*1.6:0),y:hoop.y+(drop.end==='near'?-1:1)*(t>.86?(t-.86)*2.6:0),z:t<.12?fall:z};}}
  else ball={x:bw.x,y:bw.y,z:b.z??3};
  if(b.s!=='net')drop=null;
  // Going up, the ball leaves from his hands and not from the floor plan.
  if(ball&&b.s==='shot'&&b.t<.12&&lastBall){const k=b.t/.12;ball={x:lerp(lastBall.x,ball.x,k),y:lerp(lastBall.y,ball.y,k),z:lerp(lastBall.z,ball.z,k)};}else if(ball&&b.s==='pass'&&b.t<.08&&lastBall&&!lastBall.gone){const k=b.t/.08;ball={x:lerp(lastBall.x,ball.x,k),y:lerp(lastBall.y,ball.y,k),z:lerp(lastBall.z,ball.z,k)};}else if(ball)lastBall={...ball};
  if(ball)spinBall(b.s==='held'?(h0?.vx||0)*face+2:(b.from?(atkHoop.x-(W(b.from).x))*.5:4),b.s==='shot'?-9:4);
  const live1=!paused&&s.phase==='live',mates=!watch&&live1&&h0?.id===s[key]&&(keys||icon)?matesOf(s):[],target=!watch&&live1&&s.lock===null?passTarget(s,key):null,lobTo=!watch&&live1&&h0?.id===s[key]?s.P.find(p=>p!==h0&&p.side===seat&&canLob(s,p)):null;
  // ---- marks on the floor ----
  const marks=[];if(!watch&&!foul)marks.push({...spot(me0),r:2.15,kind:0,color:look.you,amount:p_en(me0),cap:(me0.wind??100)/100});
  // Who is bothering a shot, and from which side: small and white is a late hand, wide and red is a wall.
  if(controlPrefs().feedback!=='off'){for(const p of s.P)if(p.shot&&METERED.has(p.shot.kind)&&p.shot.kind!=='free'){const by=contestBy(s,p),k=by?contestOn(s,p):0;if(k>.04){const q=spot(p),o=spot(s.P[by.id]);marks.push({x:q.x,y:q.y,r:2.9,kind:7,amount:min(1,k),turn:Math.atan2(o.y-q.y,o.x-q.x)});}}for(let i=arcs.length-1;i>=0;i--){const q=arcs[i];q.t+=step;if(q.t>.7)arcs.splice(i,1);else marks.push({x:q.x,y:q.y,r:2.9+q.t,kind:7,amount:q.amount,turn:q.turn});}}
  if(s.spot)marks.push({...W(s.spot),r:2.6,kind:1,color:look.you},{...W(s.spot),r:3.2,kind:5,color:look.you,amount:.5});
  for(const p of s.P)if(p.fire>0)marks.push({...spot(p),r:3,kind:2,amount:min(1,p.fire/3)});
  if(!watch&&target!==null&&target!==undefined)marks.push({...spot(s.P[target]),r:1.9,kind:1,color:'#ffffff'});
  if(b.s==='loose'&&b.to&&s.phase==='live')marks.push({...W(b.to),r:2.2,kind:3,color:'#ffb45c'});
  if(slowDevice||!arena)for(const p of s.P)marks.push({...spot(p),r:1.6,kind:4});
  if(step&&!skipGl)screenUp(step);
  if(sideline&&step&&!skipGl)crew=sideline.step(step,{ball:ball||{x:bw.x,y:bw.y,z:b.z??3},time});
  const more=stage?.extra?.(step,cam),people=s.P.map((p,i)=>({i:SLOT+i,bones:actors[i].bones,hat:looks.get(p.card)?.hat,sway:actors[i].sway,blink:actors[i].blink,gaze:actors[i].gaze,wet:.15+.75*(1-(p.wind??100)/100)+.35*(1-p.en/100),fire:p.fire>0?1:0})).concat(crew,more?.people||[]).filter(q=>{const star=fin?fin.who:foul?s.ft?.p:null;if(star===null||star===undefined||q.i===SLOT+star)return true;const [x,y]=middleOf(q.bones),ex=x-cam.eye[0],ey=y-cam.eye[1];if(hypot(ex,ey)<5.5)return false;if(fin)return true;
   // At the line nobody stands between you and the shooter.
   const at=spot(s.P[star]),dx=at.x-cam.eye[0],dy=at.y-cam.eye[1],d=hypot(dx,dy)||1,along=(ex*dx+ey*dy)/d,side=abs(ex*dy-ey*dx)/d;return along>d-1.6||side>2.5;}),balls=[...(more?.balls||[])];
  if(ball){if(b.s==='shot'&&b.from&&!calm){const from=W(b.from);for(let i=1;i<6;i++){const u=b.t/b.dur-i*.04;if(u>0)balls.push({x:lerp(from.x,atkHoop.x,u),y:lerp(from.y,atkHoop.y,u),z:lerp(b.from.z,10.3,u)+sin(u*PI)*b.arc,r:.36-i*.042,alpha:.32-.05*i,skin:b.timing==='perfect'?[.45,1,.55]:[1,.62,.3],seam:b.timing==='perfect'?[.45,1,.55]:[1,.62,.3]});}}balls.push({...ball,r:.41,turn:turnM,glow:h0?.fire>0?.6:0});}
  if(skipGl){/* only a test runs the game without drawing it */}else if(arena&&!arena.lost){arena.draw(cam,{...around,time,cheer:.08+cheer,flash,people,balls,marks,nets:more?.nets?{...more.nets,...nets}:nets,show});if(step)keep(ball);}
  else flat(ball,spot);
  overlay(now,step,{paused,keys,icon,icons,mates,target,lobTo,spot,live1});
 };
 // ---- the big screen ----
 const big=arena&&venue==='arena'&&s.full&&typeof document!=='undefined'?document.createElement('canvas'):null,bigC=big?.getContext('2d');let shown='',sinceBig=9,hype=null;if(big){big.width=704;big.height=272;}
 const nameOf=side=>String((side==='you'?teams?.you:teams?.cpu)?.word||(side==='you'?teams?.you:teams?.cpu)?.code||(side==='you'?'HOME':'AWAY')).toUpperCase();
 const screenUp=dt=>{
  if(!big||(sinceBig+=dt)<.24)return;sinceBig=0;if(hype&&time-hype.at>3.2)hype=null;const t=s.time,left=t?t.left>=60?Math.floor(Math.ceil(t.left)/60)+':'+String(Math.ceil(t.left)%60).padStart(2,'0'):t.left.toFixed(1):s.target<900?'TO '+s.target:'LIVE',key=[s.score.you,s.score.cpu,left,t?.q,hype?.text,hype?Math.floor(time*3)%2:0].join('|');if(key===shown)return;shown=key;
  const g=bigC,write=(text,x,y,size,color,wide)=>{g.font='italic 800 '+size+'px "Barlow Condensed","Arial Narrow",sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillStyle=color;g.fillText(text,x,y,wide);};g.fillStyle='#08070c';g.fillRect(0,0,704,272);
  if(hype){const on=Math.floor(time*3)%2;g.fillStyle=on?hype.color:'#08070c';g.fillRect(0,0,704,272);write(hype.text,352,104,118,on?'#0a0810':hype.color,660);write(hype.name,352,214,58,'#fff',660);}
  else{[['you',118],['cpu',586]].forEach(([side,x])=>{const k=kitOf(side);g.fillStyle=k.main;g.fillRect(x-108,14,216,66);write(nameOf(side),x,48,46,k.ink||'#fff',200);write(String(s.score[side]),x,168,158,'#fff',214);});write(left,352,150,92,'#ffb347',230);if(t)write(t.q>t.of?'OT':['1ST','2ND','3RD','4TH'][t.q-1]||'',352,58,52,'#d9d2e2',200);if(s.fouls){write('FOULS',352,214,26,'#a59db0');write(s.fouls.you+'   '+s.fouls.cpu,352,244,34,'#d9d2e2');}}
  g.fillStyle='#0003';for(let y=0;y<272;y+=4)g.fillRect(0,y,704,1.3);arena.screen(big);
 };
 const p_en=p=>p.en/100;
 // No WebGL on this device: the same floor in plain lines with a round picture for everybody.
 const flat=(ball,spot)=>{flatFloor(c,cam,look);const list=[...s.P].map(p=>({p,...spot(p)})).sort((a,b)=>a.y-b.y);for(const {p,x,y} of list){const a=cam.to(x,y,actors[p.id].z),big=a.k*6.2,wide=big*SPRITE[0]/SPRITE[1],g=cam.to(x,y);c.fillStyle='#0007';c.beginPath();c.ellipse(g.x,g.y,g.k*1.7,g.k*1.1,0,0,TAU);c.fill();c.drawImage(token(p).img,a.x-wide/2,a.y-big,wide,big);if(!watch&&p.id===s[key]){c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.ellipse(g.x,g.y,g.k*2.3,g.k*1.4,0,0,TAU);c.stroke();}}for(const y of s.full?[HOOP.y,FULL-HOOP.y]:[HOOP.y]){const r=cam.to(25,y,10);c.strokeStyle='#ff6a3d';c.lineWidth=max(2,r.k*.25);c.beginPath();c.ellipse(r.x,r.y,r.k*.9,r.k*.5,0,0,TAU);c.stroke();}if(ball){const q=cam.to(ball.x,ball.y,ball.z);c.fillStyle='#e07a2c';c.beginPath();c.arc(q.x,q.y,q.k*.7,0,TAU);c.fill();}};
 // ---- text on top ----
 const label=(text,x,y,size,color='#fff',style='')=>{c.font=font(size,style);c.textAlign='center';c.lineJoin='round';c.strokeStyle='#0a0810cc';c.lineWidth=size*.24;c.strokeText(text,x,y);c.fillStyle=color;c.fillText(text,x,y);};
 const overlay=(now,dt,{paused,icon,icons,mates,target,lobTo,spot,live1})=>{
  const me0=s.P[s[key]],headOf=p=>{const q=actors[p.id].head||[p.x,p.y,7];return cam.to(q[0],q[1],q[2]+.75);},live=!paused&&['live','ft','inbound','tip'].includes(s.phase);
  // The shot clock sits on top of the glass.
  if(s.full&&s.phase!=='over'&&!tv){const p=cam.to(25,4,14.6),k=p.k,low=s.clock<5&&s.phase==='live',off=s.time&&s.time.left<s.clock;if(p.y>-20&&p.y<h){const hh=k*2,ww=k*2.9;c.fillStyle='#0b0910';c.beginPath();c.roundRect(p.x-ww/2,p.y-hh/2,ww,hh,k*.3);c.fill();if(!off){c.fillStyle=low?'#ff5247':'#ffb347';c.textAlign='center';c.textBaseline='middle';c.font=font(k*1.9);c.fillText(max(0,Math.ceil(s.clock)),p.x,p.y+k*.1);c.textBaseline='alphabetic';}}}
  if(s.clear&&mine(s.side)){c.strokeStyle=look.you;c.lineWidth=4;c.globalAlpha=.55+.4*sin(now*.009);c.setLineDash([12,9]);c.lineDashOffset=-now*.03;c.beginPath();for(let i=0;i<=40;i++){const a=.16+(PI-.32)*i/40,p=cam.to(25+cos(a)*ARC,5.3+sin(a)*ARC);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);}c.stroke();c.setLineDash([]);c.globalAlpha=1;}
  if(!watch&&live&&s.phase!=='ft'){const p=headOf(me0),y=p.y-7+sin(now*.008)*2;c.fillStyle=look.you;c.strokeStyle='#0a0810';c.lineWidth=2;c.beginPath();c.moveTo(p.x-8,y-9);c.lineTo(p.x+8,y-9);c.lineTo(p.x,y);c.closePath();c.stroke();c.fill();const g=spot(me0),f=cam.to(g.x,g.y,0);label(last(me0.card.player.name).toUpperCase(),f.x,f.y+f.k*1.55+13,14,'#fff');}
  // The people who are really here have their names over them.
  if(names&&s.phase!=='over')s.P.forEach((p,i)=>{if(!names[i]||p===me0&&!watch)return;const q=headOf(p);if(q.x<-40||q.x>w+40)return;label(names[i],q.x,q.y-(mates.includes(i)?30:6),13,mine(p.side)?look.you:look.cpu);});
  mates.forEach((id,n)=>{const p=headOf(s.P[id]),name=FACE[n],text=icon?buttonName(icons,name):String(n+1),r=icon?13:10,y=p.y-r-2;c.fillStyle='#0b0910ee';c.beginPath();c.arc(p.x,y,r,0,TAU);c.fill();c.strokeStyle=id===target?'#fff':'#ffffff66';c.lineWidth=id===target?3:1.5;c.stroke();c.fillStyle=icon?FACE_COLORS[icons]?.[name]||'#fff':'#fff';c.textAlign='center';c.textBaseline='middle';c.font=font(icon?16:14);c.fillText(text,p.x,y+1);c.textBaseline='alphabetic';});
  if(lobTo){const p=headOf(lobTo);label('LOB',p.x,p.y-(mates.length?30:8),19+sin(now*.012)*1.5,'#ffe07a','italic ');}
  // The shot meter.
  const shot=me0.shot;if(!watch&&shot&&METERED.has(shot.kind)&&shot.by===seat){const p=headOf(me0),k=clamp(p.k*5.2,58,120),x=min(w-24,p.x+p.k*1.7+12),y=clamp(p.y+p.k*.4,44,h-k-20),fill=min(1.2,shot.t/shot.dur),win=windowOf(me0,shot.kind==='free'?0:contestOn(s,me0)),gx=x,ok=.1+win*.4;c.fillStyle='#0b0910e6';c.beginPath();c.roundRect(gx-8,y-5,16,k+10,8);c.fill();c.fillStyle='#ffffff38';c.beginPath();c.roundRect(gx-4,y+k*(1-min(1,METER+ok)),8,k*ok*2,4);c.fill();c.fillStyle=me0.fire>0?'#ffb03c':'#4dff70';c.beginPath();c.roundRect(gx-5,y+k*(1-METER-win),10,max(5,k*win*2),3);c.fill();const fy=y+k*(1-min(1,fill)),hit=abs(fill-METER)<=win;c.shadowColor=hit?'#4dff70':'transparent';c.shadowBlur=hit?14:0;c.fillStyle='#fff';c.beginPath();c.roundRect(gx-11,fy-2.5,22,5,2.5);c.fill();c.shadowBlur=0;}
  // You are off the screen: an arrow at the edge says where.
  if(!watch&&live1){const q=spot(me0),p=cam.to(q.x,q.y,3);if(p.x<8||p.x>w-8||p.y<8||p.y>h+10){const x=clamp(p.x,22,w-22),y=clamp(p.y,54,h-22-inset),a=Math.atan2(p.y-y,p.x-x);c.save();c.translate(x,y);c.rotate(a);c.fillStyle=look.you;c.beginPath();c.moveTo(13,0);c.lineTo(-8,-10);c.lineTo(-8,10);c.fill();c.restore();}}
  for(let i=bits.length-1;i>=0;i--){const q=bits[i];q.t+=dt;q.vz-=38*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;if(q.t>1||q.z<0){bits.splice(i,1);continue;}const p=cam.to(q.x,q.y,q.z);c.globalAlpha=1-q.t;c.fillStyle=i%3?q.color:'#fff';c.fillRect(p.x-2.5,p.y-2.5,5,5);}
  for(let i=pops.length-1;i>=0;i--){const q=pops[i];q.t+=dt;if(q.t>1.15){pops.splice(i,1);continue;}const p=cam.to(q.x,q.y,9),k=min(1,q.t*9),y=clamp(p.y-q.t*22,64,h-30-inset),x=clamp(p.x,64,w-64);c.globalAlpha=clamp((1.15-q.t)*3,0,1);c.save();c.translate(x,y);c.scale(lerp(1.7,1,k),lerp(1.7,1,k));label(q.text,0,0,q.size,q.color,'italic ');if(q.sub){c.font='700 15px "Space Grotesk",sans-serif';c.lineWidth=4;c.strokeText(q.sub,0,20);c.fillStyle='#fff';c.fillText(q.sub,0,20);}c.restore();}
  // Big plays get one big word across the screen.
  if(banner){banner.t+=dt;const t=banner.t,size=min(w*.17,92)*(banner.small?.62:1),y=h>w?h*.3:h*.33,into=smooth(t/.16),out=smooth((t-1.25)/.3);if(t>1.55)banner=null;else{c.save();c.globalAlpha=into*(1-out);c.translate(w/2+(1-into)*-w*.35+out*w*.3,y);c.transform(1,0,-.16,1,0,0);c.font=font(size);c.textAlign='center';c.lineJoin='round';c.strokeStyle='#07060acc';c.lineWidth=size*.16;c.strokeText(banner.text.toUpperCase(),0,0);c.fillStyle='#fff';c.fillText(banner.text.toUpperCase(),0,0);c.globalCompositeOperation='source-atop';c.restore();c.save();c.globalAlpha=into*(1-out);c.fillStyle=banner.color;c.transform(1,0,-.16,1,0,0);const bw1=min(w*.62,size*4.4)*smooth(t/.4);c.fillRect(w/2-bw1/2+y*.16,y+size*.16,bw1,size*.08);c.restore();}}
  for(const q of paper){q.y+=q.v*dt;q.s+=dt*5;if(q.y>1.05)continue;const x=(q.x+sin(q.s*.4+q.w)*.03)*w,y=q.y*h,f=cos(q.s);c.save();c.translate(x,y);c.rotate(q.s*.35);c.fillStyle=q.c;c.globalAlpha=f>0?1:.72;c.fillRect(-q.w/2,-q.l*abs(f)/2,q.w,max(1.2,q.l*abs(f)));c.restore();}
  c.globalAlpha=1;if(paused){c.fillStyle='#08070bb0';c.fillRect(0,0,w,h);}
 };
 return {size,draw,mark:mark1,listen,flat:!arena,get busy(){return Boolean(show1);},skip(){show1=null;cam=null;},get sinceReplay(){return time-lastReplay;},roll,finale,spotlight(v){show=v;},close:()=>stage?stage.done?.():arena?.close()};
}
