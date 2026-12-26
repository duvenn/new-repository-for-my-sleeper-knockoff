// Draws a live court game. The building is real 3D (arena.js). Players, the ball, the hoops and every bit of text are
// drawn on a second canvas on top, placed by the same camera. You always attack the far basket, so up is always forward.
import {ARC,FULL,HOOP,METER,contestOn,facing,holder,matesOf,passTarget,windowOf,worldOf} from './court.js';
import {createArena,flatFloor,makeCamera} from './arena.js';
import {SPRITE,makeSprite} from './courtArt.js';
import {TEAM_COLORS} from './teamColors.js';
import {isCalm} from './motion.js';
const {min,max,abs,sin,cos,hypot,PI}=Math,TAU=PI*2,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
export const TONES={purple:{paint:'#5b2a86',you:'#c57bff',cpu:'#ff7a4d',glow:'#7a3cc0',ink:'#1b0a2b'},lime:{paint:'#3f6d17',you:'#b9f24f',cpu:'#ff7a4d',glow:'#5f8a1c',ink:'#12200a'},red:{paint:'#8f1626',you:'#ff7b8b',cpu:'#7fd6ff',glow:'#b02338',ink:'#2a070d'}};
const CALL={perfect:'Perfect',good:'Good',ok:'Early or late',bad:'Way off'};
const FACE=['west','north','east','south'],FACE_COLORS={xbox:{south:'#7fdc6a',east:'#ff7468',west:'#6cb8ff',north:'#ffd75a'},playstation:{south:'#9db8ff',east:'#ff8a8a',west:'#ff9fd8',north:'#79e6c3'},nintendo:{}};
const font=(size,style='')=>style+'800 '+size+'px "Barlow Condensed","Arial Narrow",sans-serif';
export function createCourtView({game:s,canvas,glCanvas,tone='purple',mark='COURTSIDE',seat='you',buttonName,watch=false,tv=false,colors=null}){
 const c=canvas.getContext('2d'),look=TONES[tone],calm=isCalm(),key=seat==='you'?'ctrl':'ctrl2',slowDevice=(navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=3;
 const arena=createArena(glCanvas,look,mark,{calm,light:slowDevice,tv});glCanvas.hidden=!arena;
 const sprite1=p=>makeSprite(p.card,TEAM_COLORS[p.card.player.team]||['#3b3b4a','#ffffff'],p.side===seat?'#ffffff':'#16121c');
 const kept=new Map(),paint=p=>{if(!kept.has(p.card))kept.set(p.card,sprite1(p));return kept.get(p.card);};
 // Everyone on the bench is painted too, so a substitute never walks on as a blank.
 for(const side of ['you','cpu'])for(const b of s.bench[side])paint({card:b.card,side});
 const sprites=s.P.map(paint),worn=s.P.map(p=>p.card);// painted again when somebody checks in
 const feel=s.P.map(()=>({tilt:0,bob:Math.random()*6,pop:0})),pops=[],bits=[],nets={far:0,near:0};
 let w=0,h=0,cam=null,at=null,shake=0,flash=0,cheer=0,bounce=0,scale=min(slowDevice?1.25:2,globalThis.devicePixelRatio||1),load=0,frames=0;
 const mine=side=>side===seat,W=p=>worldOf(s,p,seat),hoopFor=side=>s.full&&!mine(side)?{x:25,y:FULL-HOOP.y,end:'near'}:{x:25,y:HOOP.y,end:'far'};
 const size=()=>{const r=canvas.getBoundingClientRect(),d=min(2,globalThis.devicePixelRatio||1);if(!r.width)return;w=r.width;h=r.height;canvas.width=w*d;canvas.height=h*d;c.setTransform(d,0,0,d,0,0);sizeGl();};
 const sizeGl=()=>{if(!arena)return;glCanvas.width=Math.round(w*scale);glCanvas.height=Math.round(h*scale);};
 const pop=(text,p,color,big=30,sub='')=>{pops.push({text,x:p.x,y:p.y,color,size:big,sub,t:0});if(pops.length>5)pops.shift();};
 const burst=(p,z,color,n)=>{if(calm)return;for(let i=0;i<n;i++)bits.push({x:p.x,y:p.y,z,vx:(Math.random()-.5)*17,vy:(Math.random()-.5)*10,vz:Math.random()*16,t:0,color});};
 // Where the camera wants to be. It trails the ball, and looks further down the floor when the play is coming at you.
 // On TV it sits at the sideline and slides with the ball.
 const aim=dt=>{
  if(tv){const b=W(s.ball),y=h>w?clamp(b.y,13,81):clamp(47+(b.y-47)*.62,26,68);if(!at)at={x:25,y};at.y=lerp(at.y,y,min(1,dt*(h>w?3.4:2.4)));const ratio=w/h,tall=h>w,fov=tall?.8:.62,span=(tall?36:clamp(74-ratio*3,62,72))/2/(Math.tan(fov/2)*ratio),dist=max(span,52),rise=tall?.6:.44,jolt=shake>0&&!calm?shake:0;cam=makeCamera([27+dist*cos(rise)+(Math.random()-.5)*jolt,at.y+(Math.random()-.5)*jolt*1.4,dist*sin(rise)+4],[24,at.y+(47-at.y)*.06,3.4],fov,w,h);return;}
  const b=W(s.ball),tall=h>w,ratio=w/h,h0=holder(s),spot=h0?W(h0):b,going=mine(s.side)||!s.full,ballY=lerp(b.y,spot.y,.5),y=s.full?going?clamp(ballY-5-ballY*.12,tall?17:18,70):clamp(ballY+3+(94-ballY)*.1,24,75):tall?17:18,x=25+(b.x-25)*(tall?.72:.3);
  if(!at)at={x,y};const k=min(1,dt*(s.phase==='inbound'||s.phase==='dead'?2.1:3.2));at.x=lerp(at.x,x,k);at.y=lerp(at.y,y,k);
  const jolt=shake>0&&!calm?shake:0,jx=(Math.random()-.5)*jolt*1.6,jz=(Math.random()-.5)*jolt*1.6,fov=tall?.92:.68,wide=tall?42:clamp(64-ratio*4,54,62),span=wide/2/(Math.tan(fov/2)*ratio),dist=tall?span:max(span,45),rise=tall?.66:.52;
  const eye=[at.x+jx,at.y+dist*cos(rise)+2,dist*sin(rise)+jz+2],lift=tall?-4:-8;cam=makeCamera(eye,[at.x+(25-at.x)*.12,at.y+lift,1],fov,w,h);
 };
 const ring=(x,y,r,z=0)=>{const p=cam.to(x,y,z),k=cam.flat(x,y);return {x:p.x,y:p.y,rx:r*p.k,ry:r*p.k*k,k:p.k,far:p.far};};
 // The shot clock sits on top of the glass, like the real one.
 const shotClock=(p,k,near)=>{if(!s.full||near&&!tv||s.phase==='over')return;const low=s.clock<5&&s.phase==='live',off=s.time&&s.time.left<s.clock,hh=k*2.5,ww=k*3.5;c.globalAlpha=1;c.fillStyle='#0b0910';c.beginPath();c.roundRect(p.x-ww/2,p.y-hh/2,ww,hh,k*.35);c.fill();if(!off){c.fillStyle=low?'#ff5247':'#ffb347';c.textAlign='center';c.textBaseline='middle';c.font=font(k*2.3);c.fillText(max(0,Math.ceil(s.clock)),p.x,p.y+k*.12);c.textBaseline='alphabetic';}};
 const hoopParts=end=>{
  const near=end==='near',y=near?FULL-HOOP.y:HOOP.y,board=near?FULL-4:4,back=-1.5,q=(x,yy,z)=>cam.to(x,yy,z),line=(pts,close)=>{c.beginPath();pts.forEach((p,i)=>i?c.lineTo(p.x,p.y):c.moveTo(p.x,p.y));if(close)c.closePath();},rim=cam.to(25,y,10),rr=.98*rim.k,up=max(.12,(cam.eye[2]-10)/hypot(cam.eye[0]-25,cam.eye[1]-y,cam.eye[2]-10)),ry=rr*up,thick=max(2.4,rim.k*.3);
  const panel=()=>{
   c.globalAlpha=near&&!tv?.34:1;if(!near||tv){const pole=near?[q(25,FULL+4.5,0),q(25,FULL+3.5,8.5),q(25,board,11.4)]:[q(25,back-3,0),q(25,back-2,8.5),q(25,board,11.4)];c.strokeStyle='#26232f';c.lineWidth=rim.k*.9;c.lineJoin='round';line(pole);c.stroke();}
   const box=(x0,x1,z0,z1)=>[q(x0,board,z1),q(x1,board,z1),q(x1,board,z0),q(x0,board,z0)];line(box(22,28,9.4,13.2),true);c.fillStyle=near&&!tv?'#ffffff30':'#eef2ff52';c.fill();c.strokeStyle='#ffffff';c.lineWidth=max(1.6,rim.k*.16);c.stroke();line(box(24,26,10.1,11.7),true);c.strokeStyle='#ff5a3c';c.stroke();
   shotClock(q(25,board,15.1),rim.k,near);c.globalAlpha=near&&!tv?.5:1;c.strokeStyle='#c9431f';c.lineWidth=thick;c.beginPath();c.ellipse(rim.x,rim.y,rr,ry,0,PI,TAU);c.stroke();c.globalAlpha=1;
  };
  const front=now=>{c.globalAlpha=near&&!tv?.55:1;c.strokeStyle='#ff6a3d';c.lineWidth=thick;c.beginPath();c.ellipse(rim.x,rim.y,rr,ry,0,0,PI);c.stroke();const n=nets[end],sway=sin(now*.02)*n*rim.k*.3,len=rim.k*1.7*(1+n*.4);c.strokeStyle='#fffffff0';c.lineWidth=max(1,rim.k*.075);c.beginPath();for(let i=0;i<=6;i++){const a=PI*i/6,x=rim.x+cos(a)*rr,t=rim.x+cos(a)*rr*.55+sway;c.moveTo(x,rim.y+sin(a)*ry);c.lineTo(t,rim.y+len+sin(a)*ry*.5);}for(const u of [.38,.72]){const e=rr*(1-.45*u);c.moveTo(rim.x-e+sway*u,rim.y+len*u);c.quadraticCurveTo(rim.x+sway*u,rim.y+len*u+ry,rim.x+e+sway*u,rim.y+len*u);}c.stroke();c.globalAlpha=1;};
  return {y,panel,front};
 };
 const listen=e=>{
  const p=e.p!==undefined?s.P[e.p]:null,by=e.by!==undefined?s.P[e.by]:null,ours=p&&mine(p.side),color=q=>mine(q.side)?look.you:look.cpu;
  if(e.kind==='make'){const at=hoopFor(p.side);nets[at.end]=1;cheer=1;if(e.shot==='dunk'){shake=.6;flash=.5;}pop('+'+e.pts,{x:at.x,y:at.y+(at.end==='far'?3:-3)},color(p),46,e.timing==='perfect'&&e.shot==='jump'?'Swish':e.shot==='dunk'?'Dunk':'');burst(at,9,color(p),e.pts>2?28:16);feel[p.id].pop=1;}
  else if(e.kind==='miss'){if(p)nets[hoopFor(p.side).end]=.35;}
  else if(e.kind==='shot'){if(ours&&s[key]===p.id)pop(CALL[e.timing],W(p),e.timing==='perfect'?'#8dff9a':e.timing==='good'?'#ffffff':'#ffb3a6',21,e.contest>.55?'Contested':'');}
  else if(e.kind==='block'){shake=.35;cheer=.8;pop('Blocked',W(p),color(by),36);feel[by.id].pop=1;}
  else if(e.kind==='steal'){pop('Stolen',W(by),color(by),32);feel[by.id].pop=1;}
  else if(e.kind==='ankles'){pop('Ankles',W(by),'#ffe07a',30);cheer=.7;}
  else if(e.kind==='turnover')pop('Shot clock',{x:25,y:s.full?47:20},'#ffb3a6',30);
  else if(e.kind==='quarter'){cheer=1;}
  else if(e.kind==='clearfirst')pop('Take it back first',W(s.ball),'#ffe07a',22);
  else if(e.kind==='rebound'&&e.offense&&ours)pop('Second chance',W(p),look.you,22);
 };
 const draw=(now,dt,{paused=false,keys=false,icon=false,icons='xbox',lead=null}={})=>{
  if(!w)return;aim(dt);frames++;load=lerp(load,dt,.05);if(arena&&frames>90&&load>.024&&scale>.8){scale=max(.8,scale*.8);frames=0;sizeGl();}
  nets.far=max(0,nets.far-dt*1.6);nets.near=max(0,nets.near-dt*1.6);shake=max(0,shake-dt*1.6);flash=max(0,flash-dt*3);cheer=max(0,cheer-dt*.5);
  c.globalAlpha=1;if(arena&&!arena.lost){c.clearRect(0,0,w,h);arena.draw(cam,{time:now/1000,cheer:.08+cheer,flash});}else flatFloor(c,cam,look);
  const face=facing(s,seat),h0=holder(s),b=s.ball,me0=s.P[s[key]];
  if(s.clear&&mine(s.side)){c.strokeStyle=look.you;c.lineWidth=4;c.globalAlpha=.55+.4*sin(now*.009);c.setLineDash([12,9]);c.lineDashOffset=-now*.03;c.beginPath();for(let i=0;i<=40;i++){const a=.16+(PI-.32)*i/40,p=cam.to(25+cos(a)*ARC,5.3+sin(a)*ARC);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);}c.stroke();c.setLineDash([]);c.globalAlpha=1;}
  const live=!paused&&s.phase==='live',mates=!watch&&live&&h0?.id===s[key]&&(keys||icon)?matesOf(s):[],target=!watch&&live&&s.lock===null?passTarget(s,key):null,shooting=b.s==='shot'||b.s==='net',bw=W(b),hoop=hoopFor(s.side);
  const spot=p=>{const q=W(p),l=!lead?null:p===me0?lead:lead.old?.id===p.id?lead.old:null;return l?{x:q.x+l.x,y:q.y+l.y}:q;};
  const drawBall=()=>{let {x,y}=bw,z=b.z;if(b.s==='held'&&!h0.shot){const q=spot(h0),v=hypot(h0.vx,h0.vy);bounce+=dt*(v>3?15:9);z=s.phase==='inbound'?5:abs(sin(bounce))*3.1;const hand=((tv?-h0.fy:h0.fx)*face>=0?1:-1);if(tv){x=q.x+.6;y=q.y-hand*1.9;}else{x=q.x+hand*1.9;y=q.y+.6;}}
   const r=ring(x,y,.62),p=cam.to(x,y,z+.55),size=.86*p.k;c.fillStyle='#0006';c.beginPath();c.ellipse(r.x,r.y,r.rx*(1.2-min(.6,z*.04)),r.ry*1.1,0,0,TAU);c.fill();
   if(b.s==='shot'&&b.from&&!calm){const from=W(b.from);c.fillStyle=b.timing==='perfect'?'#8dff9a':'#ffc07a';for(let i=1;i<6;i++){const u=max(0,b.t/b.dur-i*.045),q=cam.to(lerp(from.x,hoop.x,u),lerp(from.y,hoop.y,u),lerp(b.from.z,10.3,u)+sin(u*PI)*b.arc);c.globalAlpha=.28-.045*i;c.beginPath();c.arc(q.x,q.y,size*(1-i*.1),0,TAU);c.fill();}c.globalAlpha=1;}
   c.save();c.translate(p.x,p.y);c.rotate(now*.006);const g=c.createRadialGradient(-size*.3,-size*.35,1,0,0,size);g.addColorStop(0,'#ffb56b');g.addColorStop(1,'#c4581a');c.fillStyle=g;c.beginPath();c.arc(0,0,size,0,TAU);c.fill();c.strokeStyle='#3a1606';c.lineWidth=1.2;c.beginPath();c.moveTo(-size,0);c.lineTo(size,0);c.moveTo(0,-size);c.lineTo(0,size);c.stroke();c.restore();};
  const drawPlayer=p=>{
   if(worn[p.id]!==p.card){worn[p.id]=p.card;sprites[p.id]=paint(p);}const f=feel[p.id],q=spot(p),v=hypot(p.vx,p.vy),me=!watch&&p===me0,own=mine(p.side),u=p.airMax>0&&p.air>0?sin((1-p.air/p.airMax)*PI):0,shot=p.shot,z=u*(shot?.kind==='dunk'?5:3.1)*(s.mods.has('moon')?1.8:1)+(shot?.kind==='jump'?sin(min(1,shot.t/(shot.dur*METER))*PI*.5)*2.1:0);
   f.bob+=dt*(4+v*1.1);f.tilt=lerp(f.tilt,clamp((tv?-p.vy:p.vx)*face*.018,-.24,.24)+(p.stun>.3?sin(now*.03)*.3:0),min(1,dt*10));f.pop=max(0,f.pop-dt*1.8);
   const g=ring(q.x,q.y,1.75),top=cam.to(q.x,q.y,z),size=top.k*(s.n>3?6.2:6.8)*(1+f.pop*.22)*(s.mods.has('tiny')?.55:1),wide=size*SPRITE[0]/SPRITE[1],hop=abs(sin(f.bob))*min(1,v/9)*top.k*.35,color=colors?colors[p.side]:own?look.you:look.cpu,x=top.x,y=top.y;
   c.fillStyle='#0007';c.beginPath();c.ellipse(g.x,g.y+2,g.rx*(1.12-u*.3),g.ry*1.12,0,0,TAU);c.fill();
   if(me){c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.ellipse(g.x,g.y,g.rx*1.42,g.ry*1.42,0,0,TAU);c.stroke();c.strokeStyle=p.en>30?'#7dff8a':'#ff7a6b';c.lineWidth=4.5;c.beginPath();c.ellipse(g.x,g.y,g.rx*1.42,g.ry*1.42,0,PI*.5,PI*.5+TAU*p.en/100);c.stroke();}
   // A round base with real height, so everybody stands on the floor.
   const lip=top.k*.42;c.fillStyle=own?look.ink:'#2a1008';c.beginPath();c.ellipse(x,y,g.rx,g.ry,0,0,PI);c.ellipse(x,y-lip,g.rx,g.ry,0,PI,0,true);c.fill();c.fillStyle=color;c.beginPath();c.ellipse(x,y-lip,g.rx,g.ry,0,0,TAU);c.fill();c.fillStyle='#0003';c.beginPath();c.ellipse(x,y-lip,g.rx*.72,g.ry*.72,0,0,TAU);c.fill();
   const base=y-lip,big=s.mods.has('bighead')?1.5:1;c.save();c.translate(x,base-hop);c.rotate(f.tilt);if(p.hot>=2){c.shadowColor='#ff9a2e';c.shadowBlur=16;}c.drawImage(sprites[p.id].img,-wide*big/2,-size*big,wide*big,size*big);c.restore();
   const head=base-hop-size*big;
   if(me){const ay=head-9+sin(now*.008)*2.5;c.fillStyle=look.you;c.beginPath();c.moveTo(x-8,ay-9);c.lineTo(x+8,ay-9);c.lineTo(x,ay);c.fill();}
   else if(mates.includes(p.id)){const n=mates.indexOf(p.id),name=FACE[n],text=icon?buttonName(icons,name):String(n+1),r=icon?13:10,ty=head-r-1;c.fillStyle='#0b0910ee';c.beginPath();c.arc(x,ty,r,0,TAU);c.fill();c.strokeStyle=p.id===target?'#fff':'#ffffff66';c.lineWidth=p.id===target?3:1.5;c.stroke();c.fillStyle=icon?FACE_COLORS[icons]?.[name]||'#fff':'#fff';c.textAlign='center';c.textBaseline='middle';c.font=font(icon?16:14);c.fillText(text,x,ty+1);c.textBaseline='alphabetic';}
   else if(p.id===target){c.fillStyle='#fff';c.globalAlpha=.9;c.beginPath();c.arc(x,head-8,4.5,0,TAU);c.fill();c.globalAlpha=1;}
   if(me&&shot?.kind==='jump'&&shot.by===seat){const fill=min(1.2,shot.t/shot.dur),mh=max(62,size*1.05),mx=min(w-22,x+wide*.72),my=max(46,base-mh),win=windowOf(p,shot.contest??contestOn(s,p));c.fillStyle='#0b0910e6';c.beginPath();c.roundRect(mx-2,my-2,15,mh+4,7);c.fill();c.fillStyle='#ffffff2e';c.fillRect(mx+1.5,my+mh*(1-min(1,METER+.1+win*.4)),8,mh*(.2+win*.8));c.fillStyle='#4dff70';c.fillRect(mx+1.5,my+mh*(1-METER-win),8,max(5,mh*win*2));const fy=my+mh*(1-min(1,fill));c.fillStyle='#fff';c.fillRect(mx-3,fy-2,17,4);}
  };
  // Everything on the floor, far to near.
  const list=s.P.map(p=>({...spot(p),go:()=>drawPlayer(p)})),far=hoopParts('far');list.push({x:25,y:3.9,go:far.panel},{x:tv?26.2:25,y:tv?far.y:far.y+1,go:()=>far.front(now)});
  if(s.full){const near=hoopParts('near');list.push({x:tv?26.2:25,y:tv?near.y:near.y+1.1,go:()=>near.front(now)},{x:tv?24:25,y:near.y+1.4,go:near.panel});}
  list.push({x:b.s==='held'?spot(h0).x+(tv?.1:0):shooting?tv?25.6:25:bw.x,y:b.s==='held'?spot(h0).y+(tv?0:.1):shooting?hoop.y+(tv?0:hoop.end==='far'?.6:.9):bw.y,go:drawBall});for(const item of list)item.far=tv?-item.x:item.y;list.sort((a,q)=>tv?q.far-a.far:a.far-q.far);for(const item of list)item.go();
  // You are off the screen: an arrow at the edge says where.
  if(!watch&&live&&me0){const q=spot(me0),p=cam.to(q.x,q.y,3);if(p.x<8||p.x>w-8||p.y<8||p.y>h+10){const x=clamp(p.x,22,w-22),y=clamp(p.y,54,h-22),a=Math.atan2(p.y-y,p.x-x);c.save();c.translate(x,y);c.rotate(a);c.fillStyle=look.you;c.beginPath();c.moveTo(13,0);c.lineTo(-8,-10);c.lineTo(-8,10);c.fill();c.restore();}}
  for(let i=bits.length-1;i>=0;i--){const q=bits[i];q.t+=dt;q.vz-=38*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;if(q.t>1||q.z<0){bits.splice(i,1);continue;}const p=cam.to(q.x,q.y,q.z);c.globalAlpha=1-q.t;c.fillStyle=i%3?q.color:'#fff';c.fillRect(p.x-2.5,p.y-2.5,5,5);}
  c.textAlign='center';for(let i=pops.length-1;i>=0;i--){const q=pops[i];q.t+=dt;if(q.t>1.15){pops.splice(i,1);continue;}const p=cam.to(q.x,q.y,9),k=min(1,q.t*9),y=clamp(p.y-q.t*22,64,h-30),x=clamp(p.x,64,w-64);c.globalAlpha=clamp((1.15-q.t)*3,0,1);c.save();c.translate(x,y);c.scale(lerp(1.7,1,k),lerp(1.7,1,k));c.font=font(q.size,'italic ');c.lineJoin='round';c.strokeStyle='#0a0810';c.lineWidth=q.size*.22;c.strokeText(q.text,0,0);c.fillStyle=q.color;c.fillText(q.text,0,0);if(q.sub){c.font='700 15px "Space Grotesk",sans-serif';c.lineWidth=4;c.strokeText(q.sub,0,20);c.fillStyle='#fff';c.fillText(q.sub,0,20);}c.restore();}
  c.globalAlpha=1;if(flash>0&&!arena){c.fillStyle='rgba(255,255,255,'+flash*.4+')';c.fillRect(0,0,w,h);}
  if(paused){c.fillStyle='#08070bb0';c.fillRect(0,0,w,h);}
 };
 return {size,draw,listen,flat:!arena,close:()=>arena?.close()};
}
