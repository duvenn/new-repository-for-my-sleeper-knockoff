import React,{useEffect,useRef,useState} from 'react';
import {Hand,Shuffle,Shield,Zap} from 'lucide-react';
import {ARC,HOOP,METER,contestOn,holder,matesOf,passTarget,stepCourt,windowOf} from '../lib/court.js';
import {buttonName,keyFor,keyTable} from '../lib/controls.js';
import {claimPad,padNow,rumble,useInput} from '../lib/gamepad.js';
import {PadButton} from './Controls.jsx';
import {SPRITE,makeSprite,paintFloor} from '../lib/courtArt.js';
import {TEAM_COLORS} from '../lib/teamColors.js';
import {crowdBed,sfx} from '../lib/sound.js';
import {isCalm} from '../lib/motion.js';

export const TONES={purple:{paint:'#5b2a86',you:'#c57bff',cpu:'#ff7a4d',glow:'#7a3cc0',ink:'#1b0a2b'},lime:{paint:'#3f6d17',you:'#b9f24f',cpu:'#ff7a4d',glow:'#5f8a1c',ink:'#12200a'}};
const capture=event=>{try{event.currentTarget.setPointerCapture(event.pointerId);}catch{/* the finger already left */}};
const {min,max,abs,sin,cos,PI}=Math,TAU=PI*2,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const SEATS=['#3a3345','#4a4159','#2f2939','#574c69'];
const CALL={perfect:'Perfect',good:'Good',ok:'Early or late',bad:'Way off'};
const WAYS=new Set(['up','down','left','right']),FACE=['west','north','east','south'],FACE_COLORS={xbox:{south:'#7fdc6a',east:'#ff7468',west:'#6cb8ff',north:'#ffd75a'},playstation:{south:'#9db8ff',east:'#ff8a8a',west:'#ff9fd8',north:'#79e6c3'},nintendo:{}};
// Runs one live game on a canvas. The parent owns the game object and hears about what happens through onEvent.
export default function CourtStage({game,tone='purple',paused=false,onEvent,onOver,mark='COURTSIDE',compact=false}){
 const canvasRef=useRef(null),input=useRef({x:0,y:0,shoot:false,sprint:false}),keys=useRef({}),stick=useRef(null),knob=useRef(null),pad=useRef(null),pausedRef=useRef(paused),hear=useRef({}),device=useInput(),dev=useRef(device),icon=useRef(false);
 const [side,setSide]=useState(game.side),[has,setHas]=useState(true),[clear,setClear]=useState(false);
 pausedRef.current=paused;hear.current={onEvent,onOver};dev.current=device;
 useEffect(()=>{
  const canvas=canvasRef.current,c=canvas.getContext('2d'),look=TONES[tone],s=game,calm=isCalm(),quiet=crowdBed();
  const sprites=s.P.map(p=>makeSprite(p.card,TEAM_COLORS[p.card.player.team]||['#3b3b4a','#ffffff'],p.side==='you'?'#ffffff':'#16121c'));
  let view=null,floor=null,crowd=[],raf=0,last=performance.now(),heard=s.events.length,acc=0,cam=25,shake=0,flash=0,net=0,cheer=0,slow=0,done=false,uiKey='',bouncePhase=0,step=0;
  const pops=[],bits=[],feel=s.P.map(()=>({tilt:0,bob:Math.random()*6,pop:0}));
  const big=s.mods.has('bighead')?1.5:1;
  const resize=()=>{const r=canvas.getBoundingClientRect(),d=min(2,window.devicePixelRatio||1);if(!r.width)return;canvas.width=r.width*d;canvas.height=r.height*d;c.setTransform(d,0,0,d,0,0);
   const top=r.width<700?92:112,sq=.8,fit=(r.height-top-8)/(47*sq),size=r.width<700?clamp(fit,r.width/50.4,r.width/39):max(fit,min(r.width/50.4,(r.height-top-14)/(37*sq)));view={w:r.width,h:r.height,top:max(top,min(r.height-47*size*sq-6,top+190)),s:size,sq};const rows=clamp(Math.floor((view.top-42)/15),4,14);
   floor=paintFloor(view,look,mark);const seats=Math.ceil(r.width/13)+1;crowd=Array.from({length:seats*rows},(_,i)=>({x:(i%seats)*13+(Math.floor(i/seats)%2)*6.5,row:rows-1-Math.floor(i/seats),v:Math.random(),hue:Math.random()}));};
  const look2=new ResizeObserver(resize);look2.observe(canvas);resize();
  const X=x=>view.w/2+(x-cam)*view.s,Y=y=>view.top+y*view.s*view.sq,K=y=>.86+.26*(y/47),Z=z=>z*view.s*.6;
  const pop=(text,x,y,color,size=30,sub='')=>{pops.push({text,x,y,color,size,sub,t:0});if(pops.length>5)pops.shift();};
  const burst=(x,y,z,color,n)=>{if(calm)return;for(let i=0;i<n;i++)bits.push({x,y,z,vx:(Math.random()-.5)*17,vy:(Math.random()-.5)*10,vz:Math.random()*16,t:0,color});};
  const listen=event=>{
   const p=event.p!==undefined?s.P[event.p]:null,you=p?.side==='you',by=event.by!==undefined?s.P[event.by]:null,mine=p&&s.ctrl===p.id;
   if(event.kind==='make'){if(you)rumble(event.shot==='dunk'?1:.35,event.shot==='dunk'?.8:.5,event.shot==='dunk'?320:120);sfx(event.shot==='dunk'?'dunk':'swish');net=1;cheer=1;if(event.shot==='dunk'){shake=.5;flash=.5;}if(event.shot!=='dunk')sfx(you?'cheer':'groan',.08);pop('+'+event.pts,HOOP.x,HOOP.y+4,you?look.you:look.cpu,46,event.timing==='perfect'&&event.shot==='jump'?'Swish':event.shot==='dunk'?'Dunk':'');burst(HOOP.x,HOOP.y,9,you?look.you:look.cpu,event.pts>2?26:16);feel[p.id].pop=1;}
   else if(event.kind==='miss'){sfx('rim');net=.35;}
   else if(event.kind==='shot'){if(mine&&you){pop(CALL[event.timing],p.x,p.y,event.timing==='perfect'?'#8dff9a':event.timing==='good'?'#ffffff':'#ffb3a6',21,event.contest>.55?'Contested':'');if(event.timing==='perfect'){sfx('perfect');rumble(.15,.6,70);}}}
   else if(event.kind==='block'){sfx('block');rumble(.8,.5,200);shake=.35;cheer=.8;pop('Blocked',p.x,p.y,by.side==='you'?look.you:look.cpu,36);feel[by.id].pop=1;}
   else if(event.kind==='steal'){sfx('steal');rumble(.5,.5,150);pop('Stolen',by.x,by.y,by.side==='you'?look.you:look.cpu,32);feel[by.id].pop=1;}
   else if(event.kind==='ankles'){sfx('squeak');pop('Ankles',by.x,by.y,'#ffe07a',30);cheer=.7;if(you)slow=.45;}
   else if(event.kind==='move')sfx('squeak');else if(event.kind==='pass')sfx('pass');else if(event.kind==='catch')sfx('catch');
   else if(event.kind==='turnover'){sfx('buzzer');pop('Shot clock',25,20,'#ffb3a6',30);}
   else if(event.kind==='clearfirst')pop('Take it back first',s.ball.x,s.ball.y,'#ffe07a',22);
   else if(event.kind==='rebound'&&event.offense&&you)pop('Second chance',p.x,p.y,look.you,22);
   hear.current.onEvent?.(event);
  };
  let was={},flick=false,padShot=false,cold=true;
  // One place for every device: a key, a button on a controller, or a thumb on the screen all end up here.
  const act=(action,on)=>{const i=input.current;
   if(action==='shoot'){i.shoot=on;return;}if(action==='sprint'){i.sprint=on;return;}if(!on)return;
   if(action==='block')i.jump=true;else if(action==='crossLeft')i.move='left';else if(action==='crossRight')i.move='right';else if(action==='stepBack')i.move='back';else if(action==='burst')i.move='rim';
   else if(action.startsWith('mate')){const id=matesOf(s)[Number(action[4])-1];if(id!==undefined&&holder(s)?.id===s.ctrl)i.passTo=id+1;else i.pass=true;}else i[action]=true;};
  const padIn=()=>{
   const p=dev.current.device==='pad'?padNow():null;if(!p){if(padShot){padShot=false;act('shoot',false);}icon.current=false;was={};return null;}
   if(cold){cold=false;was=p.down;flick=true;}
   const d=p.down,hit=name=>d[name]&&!was[name],attack=s.side==='you',ball=holder(s)?.id===s.ctrl;icon.current=attack&&ball&&Boolean(d.rb);
   if(hit('start'))window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'}));
   act('sprint',Boolean(d.rt));
   if(icon.current){if(padShot){padShot=false;act('shoot',false);}FACE.forEach((name,i)=>{if(hit(name))act('mate'+(i+1),true);});}
   else if(attack){if(hit('west')){padShot=true;act('shoot',true);}if(hit('south')||hit('east'))act('pass',true);}
   else{if(hit('west'))act('steal',true);if(hit('north'))act('block',true);if(hit('south'))act('swap',true);}
   if(padShot&&!d.west){padShot=false;act('shoot',false);}
   const bend=Math.hypot(p.rx,p.ry);if(attack&&bend>.65&&!flick){flick=true;act(abs(p.rx)>abs(p.ry)?p.rx<0?'crossLeft':'crossRight':p.ry>0?'stepBack':'burst',true);}else if(bend<.3)flick=false;
   was=d;return p;
  };
  const read=()=>{const i=input.current,k=keys.current,p=padIn(),t=stick.current,x=(k.right?1:0)-(k.left?1:0),y=(k.down?1:0)-(k.up?1:0);
   if(t){i.x=t.x;i.y=t.y;i.sprint=Boolean(t.far);}else if(p){i.x=p.lx;i.y=p.ly;}else{i.x=x;i.y=y;i.sprint=Boolean(k.sprint);}return i;};
  const draw=(now,dt)=>{
   if(!view)return;const {w,h}=view;cam=lerp(cam,clamp(s.ball.x,w/view.s/2-.6>25?25:w/view.s/2-.4,w/view.s/2-.6>25?25:50.4-w/view.s/2),min(1,dt*3));
   c.globalAlpha=1;c.fillStyle='#08070b';c.fillRect(0,0,w,h);c.save();if(shake>0&&!calm)c.translate((Math.random()-.5)*shake*18,(Math.random()-.5)*shake*18);
   const glow=c.createLinearGradient(0,0,0,view.top+30);glow.addColorStop(0,'#08070b');glow.addColorStop(1,look.glow+'88');c.fillStyle=glow;c.fillRect(-20,0,w+40,view.top+30);
   for(const q of crowd){const jump=abs(sin(now*.006+q.v*9))*cheer*9*(.4+q.v),y=view.top-12-q.row*15-jump;c.fillStyle=q.hue<.16?look.you:q.hue<.3?'#e8e2d6':SEATS[Math.floor(q.v*4)];c.globalAlpha=max(.16,.95-.1*q.row);c.beginPath();c.arc(q.x,y,5.4,0,TAU);c.fill();c.fillRect(q.x-5.6,y+4,11.2,13);}
   c.globalAlpha=1;c.fillStyle='#14101a';c.fillRect(-20,view.top-7,w+40,9);
   const fx=X(0);if(fx>0||X(50)<w){c.fillStyle='#16121c';c.fillRect(-20,view.top,w+40,h);}
   c.drawImage(floor.img,fx,view.top,floor.w,floor.h);
   if(s.clear&&s.side==='you'){c.save();c.beginPath();c.ellipse(X(25),Y(5.3),ARC*view.s,ARC*view.s*view.sq,0,.16,PI-.16);c.strokeStyle=look.you;c.lineWidth=4;c.globalAlpha=.55+.4*sin(now*.009);c.setLineDash([12,9]);c.lineDashOffset=-now*.03;c.stroke();c.restore();}
   // Backboard, then everyone from far to near, then the front of the rim.
   const bx=X(25),by=Y(4),bz=Z(10);c.fillStyle='#22202b';c.fillRect(bx-3,by-bz-Z(4),6,bz+Z(4)-Z(.5));c.fillStyle='#f6f4ffdd';c.fillRect(bx-view.s*3,by-Z(13.4),view.s*6,Z(4));c.strokeStyle='#ff5a3c';c.lineWidth=2;c.strokeRect(bx-view.s,by-Z(11.9),view.s*2,Z(1.7));c.strokeStyle='#ffffff';c.strokeRect(bx-view.s*3,by-Z(13.4),view.s*6,Z(4));
   const rimY=Y(HOOP.y)-Z(10),rimR=view.s*.98,front=()=>{c.strokeStyle='#ff6a3d';c.lineWidth=max(3,view.s*.34);c.beginPath();c.ellipse(bx,rimY,rimR,rimR*.4,0,0,PI);c.stroke();const sway=sin(now*.02)*net*5,len=Z(1.9)*(1+net*.35);c.strokeStyle='#fffffff0';c.lineWidth=1.3;c.beginPath();for(let i=0;i<=6;i++){const a=PI*i/6,x=bx+cos(a)*rimR,q=bx+cos(a)*rimR*.55+sway;c.moveTo(x,rimY+sin(a)*rimR*.4);c.lineTo(q,rimY+len+sin(a)*3);}for(const u of [.38,.72]){c.moveTo(bx-rimR*(1-.45*u)+sway*u,rimY+len*u);c.quadraticCurveTo(bx+sway*u,rimY+len*u+6,bx+rimR*(1-.45*u)+sway*u,rimY+len*u);}c.stroke();};
   c.strokeStyle='#c9431f';c.lineWidth=max(3,view.s*.34);c.beginPath();c.ellipse(bx,rimY,rimR,rimR*.4,0,PI,TAU);c.stroke();
   const h0=holder(s),mates=!pausedRef.current&&s.phase==='live'&&h0?.id===s.ctrl&&(dev.current.device==='keys'||icon.current)?matesOf(s):[],target=!pausedRef.current&&s.phase==='live'&&s.lock===null?passTarget(s):null,b=s.ball,rows=[...s.P].sort((p,q)=>p.y-q.y),ballAt=b.s==='held'?h0.y+.1:b.s==='shot'||b.s==='net'?HOOP.y+.2:b.y;let ballDrawn=false,rimDrawn=false;
   const drawBall=()=>{ballDrawn=true;let x=X(b.x),z=b.z,y=Y(b.y);const k=K(b.y),r=view.s*.86*k;if(b.s==='held'&&!h0.shot){const v=Math.hypot(h0.vx,h0.vy);bouncePhase+=dt*(v>3?15:9);z=abs(sin(bouncePhase))*3.2;const sideOf=h0.fx>=0?1:-1;x=X(h0.x)+sideOf*view.s*2.1*k;y=Y(h0.y)+2;}
    c.fillStyle='#0005';c.beginPath();c.ellipse(x,y+2,r*(1.1-min(.6,z*.04)),r*.38,0,0,TAU);c.fill();const cy=y-Z(z)-r*.6;if(b.s==='shot'&&!calm){c.fillStyle=b.timing==='perfect'?'#8dff9a':'#ffc07a';for(let i=1;i<5;i++){const u=max(0,b.t/b.dur-i*.045),q=lerp(b.from.z,10.3,u)+sin(u*PI)*b.arc;c.globalAlpha=.26-.05*i;c.beginPath();c.arc(X(lerp(b.from.x,HOOP.x,u)),Y(lerp(b.from.y,HOOP.y,u))-Z(q),r*(1-i*.1),0,TAU);c.fill();}c.globalAlpha=1;}
    c.save();c.translate(x,cy);c.rotate(now*.006);const g=c.createRadialGradient(-r*.3,-r*.35,1,0,0,r);g.addColorStop(0,'#ffb56b');g.addColorStop(1,'#c4581a');c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();c.strokeStyle='#3a1606';c.lineWidth=1.2;c.beginPath();c.moveTo(-r,0);c.lineTo(r,0);c.moveTo(0,-r);c.lineTo(0,r);c.stroke();c.restore();};
   for(const p of rows){
    if(!ballDrawn&&ballAt<p.y&&b.s!=='shot'&&b.s!=='net')drawBall();if(!rimDrawn&&p.y>HOOP.y+1){if((b.s==='shot'||b.s==='net')&&!ballDrawn)drawBall();front();rimDrawn=true;}
    const f=feel[p.id],v=Math.hypot(p.vx,p.vy),k=K(p.y),me=p.id===s.ctrl,own=p.side==='you',x=X(p.x),y=Y(p.y),u=p.airMax>0&&p.air>0?sin((1-p.air/p.airMax)*PI):0,lift=Z(u*(p.shot?.kind==='dunk'?5:3.1)*(s.mods.has('moon')?1.8:1))+(p.shot?.kind==='jump'?Z(sin(min(1,p.shot.t/(p.shot.dur*METER))*PI*.5)*2.1):0);
    f.bob+=dt*(4+v*1.1);f.tilt=lerp(f.tilt,clamp(p.vx*.018,-.24,.24)+(p.stun>.3?sin(now*.03)*.3:0),min(1,dt*10));f.pop=max(0,f.pop-dt*1.8);
    const size=view.s*(s.n>3?6.1:6.8)*k*(1+f.pop*.22),wide=size*SPRITE[0]/SPRITE[1],hop=abs(sin(f.bob))*min(1,v/9)*view.s*.35,color=own?look.you:look.cpu,rx=view.s*1.75*k;
    c.fillStyle='#0006';c.beginPath();c.ellipse(x,y+3,rx*(1.08-u*.3),rx*.42,0,0,TAU);c.fill();
    if(me){c.strokeStyle='#fff';c.lineWidth=3;c.beginPath();c.ellipse(x,y+1,rx*1.38,rx*.6,0,0,TAU);c.stroke();c.strokeStyle=p.en>30?'#7dff8a':'#ff7a6b';c.lineWidth=4;c.beginPath();c.ellipse(x,y+1,rx*1.38,rx*.6,0,PI*.5,PI*.5+TAU*p.en/100);c.stroke();}
    const base=y-lift;c.fillStyle=own?look.ink:'#2a1008';c.beginPath();c.ellipse(x,base+4*k,rx,rx*.42,0,0,TAU);c.fill();c.fillStyle=color;c.beginPath();c.ellipse(x,base,rx,rx*.42,0,0,TAU);c.fill();c.fillStyle='#0003';c.beginPath();c.ellipse(x,base,rx*.72,rx*.28,0,0,TAU);c.fill();
    c.save();c.translate(x,base-hop);c.rotate(f.tilt);if(p.hot>=2){c.shadowColor='#ff9a2e';c.shadowBlur=16;}const sp=sprites[p.id];c.drawImage(sp.img,-wide*big/2,-size*big,wide*big,size*big);c.restore();
    if(me){const ay=base-hop-size*big-9+sin(now*.008)*2.5;c.fillStyle=look.you;c.beginPath();c.moveTo(x-8,ay-9);c.lineTo(x+8,ay-9);c.lineTo(x,ay);c.fill();}
    else if(mates.includes(p.id)){const n=mates.indexOf(p.id),pad=icon.current,face=FACE[n],text=pad?buttonName(dev.current.icons,face):String(n+1),r=pad?13:10,ty=base-hop-size*big-r-1;c.fillStyle='#0b0910ee';c.beginPath();c.arc(x,ty,r,0,TAU);c.fill();c.strokeStyle=p.id===target?'#fff':'#ffffff66';c.lineWidth=p.id===target?3:1.5;c.stroke();c.fillStyle=pad?FACE_COLORS[dev.current.icons]?.[face]||'#fff':'#fff';c.textAlign='center';c.textBaseline='middle';c.font='800 '+(pad?16:14)+'px "Barlow Condensed","Arial Narrow",sans-serif';c.fillText(text,x,ty+1);c.textBaseline='alphabetic';}
    else if(p.id===target){c.fillStyle='#fff';c.globalAlpha=.9;c.beginPath();c.arc(x,base-hop-size*big-8,4.5,0,TAU);c.fill();c.globalAlpha=1;}
    if(me&&p.shot?.kind==='jump'&&p.shot.by==='you'){const fill=min(1.2,p.shot.t/p.shot.dur),mh=size*1.05,mx=x+wide*.72,my=base-size*1.02,win=windowOf(p,contestOn(s,p));c.fillStyle='#0b0910e6';c.beginPath();c.roundRect(mx-2,my-2,15,mh+4,7);c.fill();c.fillStyle='#ffffff2e';c.fillRect(mx+1.5,my+mh*(1-min(1,METER+.1+win*.4)),8,mh*(.2+win*.8));c.fillStyle='#4dff70';c.fillRect(mx+1.5,my+mh*(1-METER-win),8,max(5,mh*win*2));const fy=my+mh*(1-min(1,fill));c.fillStyle='#fff';c.fillRect(mx-3,fy-2,17,4);}
   }
   if(!ballDrawn)drawBall();if(!rimDrawn)front();
   for(let i=bits.length-1;i>=0;i--){const q=bits[i];q.t+=dt;q.vz-=38*dt;q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;if(q.t>1||q.z<0){bits.splice(i,1);continue;}c.globalAlpha=1-q.t;c.fillStyle=i%3?q.color:'#fff';c.fillRect(X(q.x)-2.5,Y(q.y)-Z(q.z)-2.5,5,5);}
   c.textAlign='center';for(let i=pops.length-1;i>=0;i--){const q=pops[i];q.t+=dt;if(q.t>1.15){pops.splice(i,1);continue;}const k=min(1,q.t*9),y=clamp(Y(q.y)-view.s*7-q.t*22,64,h-20),x=clamp(X(q.x),64,w-64);c.globalAlpha=clamp((1.15-q.t)*3,0,1);c.save();c.translate(x,y);c.scale(lerp(1.7,1,k),lerp(1.7,1,k));c.font='italic 800 '+q.size+'px "Barlow Condensed","Arial Narrow",sans-serif';c.lineJoin='round';c.strokeStyle='#0a0810';c.lineWidth=q.size*.22;c.strokeText(q.text,0,0);c.fillStyle=q.color;c.fillText(q.text,0,0);if(q.sub){c.font='700 15px "Space Grotesk",sans-serif';c.lineWidth=4;c.strokeText(q.sub,0,20);c.fillStyle='#fff';c.fillText(q.sub,0,20);}c.restore();}
   c.globalAlpha=1;c.restore();if(flash>0){c.fillStyle='rgba(255,255,255,'+flash*.45+')';c.fillRect(0,0,w,h);}
   if(s.phase!=='over'){c.textAlign='center';const low=s.clock<5&&s.phase==='live';c.font='800 21px "Barlow Condensed","Arial Narrow",sans-serif';c.fillStyle='#0b0910d9';const cx=w<700?w/2:X(25)+view.s*3+44;c.beginPath();c.roundRect(cx-24,8,48,27,8);c.fill();c.fillStyle=low?'#ff6b5e':'#fff';c.fillText(s.phase==='live'?Math.max(0,Math.ceil(s.clock)):'–',cx,29);}
   if(pausedRef.current){c.fillStyle='#08070bb0';c.fillRect(0,0,w,h);}
  };
  const loop=now=>{
   raf=requestAnimationFrame(loop);if(pausedRef.current)cold=true;let dt=min(.05,(now-last)/1000);last=now;if(document.hidden)return;
   if(!pausedRef.current&&!done){slow=max(0,slow-dt);acc+=dt*(slow>0?.38:1);const i=read();while(acc>=1/60){stepCourt(s,1/60,i);acc-=1/60;}
    const h1=holder(s);if(h1&&s.phase==='live'&&!h1.shot){step+=dt;if(step>(Math.hypot(h1.vx,h1.vy)>3?.21:.35)){step=0;sfx('bounce');}}}
   while(heard<s.events.length)listen(s.events[heard++]);
   net=max(0,net-dt*1.6);shake=max(0,shake-dt*1.6);flash=max(0,flash-dt*3);cheer=max(0,cheer-dt*.6);
   const key=s.side+(holder(s)?.id===s.ctrl)+s.clear;if(key!==uiKey){uiKey=key;setSide(s.side);setHas(holder(s)?.id===s.ctrl);setClear(s.clear&&s.side==='you');}
   draw(now,dt);
   if(s.phase==='over'&&!done){done=true;window.setTimeout(()=>hear.current.onOver?.(s),s.moment?650:900);}
  };
  raf=requestAnimationFrame(loop);
  const held=new Map(),free=claimPad(()=>!pausedRef.current&&!done);
  const typing=event=>/INPUT|TEXTAREA|SELECT/.test(event.target.tagName||'');
  const actionOf=code=>keyTable(dev.current.layout,s.side==='you'?'attack':'defense')[code];
  const down=event=>{if(typing(event)||event.ctrlKey||event.metaKey||event.altKey)return;const action=actionOf(event.code);if(action==='pause'){if(!event.repeat){event.preventDefault();window.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',code:'Escape'}));}return;}
   if(!action||pausedRef.current)return;event.preventDefault();if(WAYS.has(action)||action==='sprint'){keys.current[action]=true;held.set(event.code,action);return;}if(event.repeat)return;held.set(event.code,action);act(action,true);};
  const up=event=>{const action=held.get(event.code);if(!action)return;held.delete(event.code);if(WAYS.has(action)||action==='sprint')keys.current[action]=[...held.values()].includes(action);else if(action==='shoot'&&![...held.values()].includes('shoot'))act('shoot',false);};
  const blur=()=>{keys.current={};held.clear();stick.current=null;input.current.shoot=false;input.current.sprint=false;};
  window.addEventListener('keydown',down);window.addEventListener('keyup',up);window.addEventListener('blur',blur);
  return()=>{free();cancelAnimationFrame(raf);look2.disconnect();quiet();window.removeEventListener('keydown',down);window.removeEventListener('keyup',up);window.removeEventListener('blur',blur);};
 },[game]);
 // Three buttons. What they do depends on who has the ball.
 const press=(key,on)=>{const i=input.current,mine=game.side==='you',ballMine=holder(game)?.id===game.ctrl;
  if(key==='a'){i.shoot=on;if(on&&!mine)i.jump=true;return;}if(!on)return;if(key==='b'){if(mine)i.pass=true;else i.steal=true;}else if(mine)i.move=true;else i.swap=true;};
 const hold=(key)=>({onPointerDown:event=>{event.preventDefault();capture(event);press(key,true);},onPointerUp:()=>press(key,false),onPointerCancel:()=>press(key,false),onContextMenu:event=>event.preventDefault()});
 const aim=event=>{const o=pad.current;if(!o||o.id!==event.pointerId)return;const dx=event.clientX-o.x,dy=event.clientY-o.y,d=Math.hypot(dx,dy)||1,k=Math.min(1,d/46);stick.current={x:dx/d*k,y:dy/d*k,far:d>84};event.currentTarget.classList.toggle('far',d>84);if(knob.current)knob.current.style.transform=`translate(${dx/d*k*40}px,${dy/d*k*40}px)`;};
 const grab=event=>{event.preventDefault();capture(event);const r=event.currentTarget.querySelector('.cg-ring').getBoundingClientRect();pad.current={id:event.pointerId,x:r.left+r.width/2,y:r.top+r.height/2};aim(event);};
 const drop=event=>{event.currentTarget.classList.remove('far');pad.current=null;stick.current=null;if(knob.current)knob.current.style.transform='';};
 const attack=side==='you',lock=game.lock!==null;
 return <><div className="cg-floor"><canvas ref={canvasRef}/>{clear&&<p className="cg-hint">Take it back past the arc</p>}</div>
  {device.device==='touch'?<div className={'cg-pad'+(paused?' off':'')} data-sfx="none"><div className="cg-stick" onPointerDown={grab} onPointerMove={aim} onPointerUp={drop} onPointerCancel={drop} role="application" aria-label="Move. Pull past the ring to sprint."><span className="cg-ring"><i ref={knob}/></span></div>
   <div className="cg-keys"><button type="button" className="b" {...hold('b')}>{attack?<Shuffle size={20}/>:<Hand size={20}/>}<b>{attack?has?'Pass':lock?'Call':'Pass':'Steal'}</b></button><button type="button" className="c" {...hold('c')}>{attack?<Zap size={20}/>:<Shuffle size={20}/>}<b>{attack?'Move':lock?'Guard':'Switch'}</b></button><button type="button" className="a" {...hold('a')}>{!attack&&<Shield size={24}/>}<b>{attack?'Shoot':'Block'}</b><small>{attack?'hold, release on green':'tap to jump'}</small></button></div></div>
  :<Hints attack={attack} has={has} lock={lock} input={device} off={paused}/>}</>;
}
// What each key or button does right now, for the device in your hands.
function Hints({attack,has,lock,input,off}){
 const pad=input.device==='pad',side=attack?'attack':'defense',k=(...actions)=>actions.map(a=><kbd key={a}>{keyFor(input.layout,side,a)}</kbd>),b=(...names)=>names.map(n=><PadButton key={n} name={n} icons={input.icons}/>);
 const rows=attack?has?[['Shoot',pad?b('west'):k('shoot')],['Pass',pad?b('south'):k('pass')],['Pick a teammate',pad?b('rb'):<><kbd>1</kbd><kbd>4</kbd></>],['Moves',pad?b('rstick'):k('crossLeft','stepBack','crossRight','burst')],['Sprint',pad?b('rt'):k('sprint')]]:[[lock?'Call for it':'Pass',pad?b('south'):k('pass')],['Sprint',pad?b('rt'):k('sprint')]]:[['Block',pad?b('north'):k('block')],['Steal',pad?b('west'):k('steal')],...(lock?[]:[['Switch',pad?b('south'):k('swap')]]),['Sprint',pad?b('rt'):k('sprint')]];
 return <ul className={'cg-hints'+(off?' off':'')} aria-label="Controls">{rows.map(([name,keys])=><li key={name}><i>{keys}</i>{name}</li>)}</ul>;
}
