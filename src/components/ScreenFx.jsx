import React,{useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {X} from 'lucide-react';
import {isCalm,runCanvas} from '../lib/motion.js';

export const FX={confetti:{id:'confetti',name:'Confetti',text:'Rains over everything'},ballrain:{id:'ballrain',name:'Ball rain',text:'Basketballs bounce down the screen'},disco:{id:'disco',name:'Disco lights',text:'Slow colored spotlights'},quake:{id:'quake',name:'Earthquake',text:'The whole app shakes now and then'},blizzard:{id:'blizzard',name:'Blizzard',text:'A lot of snow'},fireworks:{id:'fireworks',name:'Fireworks',text:'Shells going off all over'},cards:{id:'cards',name:'Card rain',text:'HardwoodVault cards falling'}};
const TAU=Math.PI*2,COLORS=['#ff3b50','#ffd35c','#7fd6ff','#c57bff','#b9f24f','#ffffff'];
// A live screen effect. It never blocks taps, and anyone can turn it off for themselves.
export default function ScreenFx({kind,onClose,preview=false}){
 const ref=useRef(null),calm=isCalm();
 useEffect(()=>{
  if(calm||!FX[kind])return;
  if(kind==='quake'){const shake=()=>{const el=document.querySelector('.app-shell');el?.classList.add('fx-quake');window.setTimeout(()=>el?.classList.remove('fx-quake'),900);};shake();const timer=window.setInterval(shake,7000);return()=>window.clearInterval(timer);}
  const count={confetti:90,ballrain:14,blizzard:150,disco:0,fireworks:0,cards:26}[kind],bits=Array.from({length:count},(_,i)=>({x:Math.random(),y:-Math.random()*1.2,v:.12+Math.random()*.2,r:Math.random()*TAU,s:Math.random(),c:COLORS[i%COLORS.length],vy:0})),shells=[];let last=0,next=0;
  return runCanvas(ref.current,(c,w,h,now)=>{
   const dt=Math.min(.05,last?(now-last)/1000:.016),t=now/1000;last=now;c.clearRect(0,0,w,h);
   if(kind==='disco'){c.globalCompositeOperation='lighter';for(let i=0;i<5;i++){const x=w*(.5+.5*Math.sin(t*.35+i*1.7)),g=c.createRadialGradient(x,h*(.5+.4*Math.cos(t*.27+i*2.1)),0,x,h*.5,Math.max(w,h)*.42);g.addColorStop(0,COLORS[i]+'3d');g.addColorStop(1,'transparent');c.fillStyle=g;c.fillRect(0,0,w,h);}c.globalCompositeOperation='source-over';return;}
   // Each shell climbs, bursts, and its sparks fall and fade.
   if(kind==='fireworks'){next-=dt;if(next<=0&&shells.length<7){next=.35+Math.random()*.7;shells.push({x:.1+Math.random()*.8,y:1,to:.12+Math.random()*.4,t:0,c:COLORS[Math.floor(Math.random()*COLORS.length)],n:26+Math.floor(Math.random()*16),r:.7+Math.random()*.6});}
    c.globalCompositeOperation='lighter';for(let i=shells.length-1;i>=0;i--){const q=shells[i],x=q.x*w;if(q.y>q.to){q.y-=dt*.95;c.fillStyle='#fff3c4';c.fillRect(x-1.5,q.y*h,3,14);continue;}q.t+=dt;if(q.t>1.5){shells.splice(i,1);continue;}const k=1-(1-q.t/1.5)**2.4,far=Math.min(w,h)*.3*q.r*k,fall=q.t*q.t*h*.055;c.globalAlpha=Math.max(0,1-q.t/1.5);c.strokeStyle=q.c;c.lineWidth=2;c.beginPath();for(let s=0;s<q.n;s++){const a=s/q.n*TAU,u=.78+.22*Math.sin(s*7.3);c.moveTo(x+Math.cos(a)*far*u*.82,q.to*h+Math.sin(a)*far*u*.82+fall*.8);c.lineTo(x+Math.cos(a)*far*u,q.to*h+Math.sin(a)*far*u+fall);}c.stroke();}c.globalAlpha=1;c.globalCompositeOperation='source-over';return;}
   if(kind==='cards'){for(const b of bits){b.y+=b.v*dt*.9;if(b.y>1.1){b.y=-.12;b.x=Math.random();}const turn=Math.cos(t*(1.4+b.s*1.6)+b.r),W=26+b.s*16,H=W*1.4;c.save();c.translate(b.x*w+Math.sin(t+b.r)*18,b.y*h);c.rotate(Math.sin(t*.7+b.r)*.45);c.scale(Math.max(.05,Math.abs(turn)),1);c.fillStyle=turn>0?b.c:'#4a2170';c.beginPath();c.roundRect(-W/2,-H/2,W,H,4);c.fill();c.fillStyle='#0b0910';c.fillRect(-W/2+3,-H/2+3,W-6,H-6);c.fillStyle=turn>0?b.c:'#c57bff';if(turn>0){c.beginPath();c.arc(0,-H*.08,W*.2,0,TAU);c.fill();c.fillRect(-W/2+3,H*.2,W-6,H*.16);}else{c.font='italic 800 '+W*.5+'px "Barlow Condensed",sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('CS',0,0);}c.restore();}return;}
   for(const b of bits){
    if(kind==='ballrain'){b.vy+=1.5*dt;b.y+=b.vy*dt;const r=13+b.s*13,floor=1-r/h;if(b.y>floor&&b.vy>0){b.y=floor;b.vy*=-.62;if(Math.abs(b.vy)<.12){b.y=-.1-Math.random()*.7;b.x=Math.random();b.vy=0;}}const x=b.x*w,y=b.y*h;c.save();c.translate(x,y);c.rotate(t*2+b.r);c.fillStyle='#e2762a';c.beginPath();c.arc(0,0,r,0,TAU);c.fill();c.strokeStyle='#3a1606';c.lineWidth=1.6;c.beginPath();c.moveTo(-r,0);c.lineTo(r,0);c.moveTo(0,-r);c.lineTo(0,r);c.stroke();c.restore();continue;}
    b.y+=b.v*dt*(kind==='blizzard'?2.2:1);if(b.y>1.05){b.y=-.05;b.x=Math.random();}const x=b.x*w+Math.sin(t*1.4+b.r)*24+(kind==='blizzard'?((t*70+b.s*w)%w)-w/2:0),y=b.y*h;
    if(kind==='blizzard'){c.fillStyle='#ffffffd0';c.beginPath();c.arc((x+w)%w,y,1.2+b.s*2.6,0,TAU);c.fill();}else{c.save();c.translate(x,y);c.rotate(t*3+b.r);c.fillStyle=b.c;c.fillRect(-4,-7*Math.abs(Math.cos(t*4+b.r)),8,14*Math.abs(Math.cos(t*4+b.r)));c.restore();}
   }
  });
 },[kind]);
 if(!FX[kind])return null;
 return createPortal(<div className="fx-layer">{!calm&&kind!=='quake'&&<canvas ref={ref} aria-hidden="true"/>}<button type="button" className={'fx-off'+(preview?' pre':'')} onClick={onClose}>{preview?'Preview: ':''}{FX[kind].name} <X size={15}/></button></div>,document.body);
}
