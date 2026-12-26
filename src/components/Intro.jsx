import React,{useEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {drawGlow,isCalm,runCanvas} from '../lib/motion.js';
import {introSound,unlockSound,waitingForTap} from '../lib/sound.js';
import {askForIntroSong} from '../lib/introSong.js';

const TAU=Math.PI*2,SLAM=2.15,END=4.7;
const THEMES={
 boot:{a:'#ff3b50',b:'#ff8a5c',word:['COURT','SIDE'],line:'The game is yours'},
 dev:{a:'#ff3b50',b:'#7fd6ff',word:['COURT','SIDE'],line:'Developer build'},
 mynba:{a:'#c7fb62',b:'#f4ffd9',word:['MY','FRANCHISE'],line:'Thirty teams. One of them is yours.'},
 myteam:{a:'#c57bff',b:'#ff8ad8',word:['HARDWOOD','VAULT'],line:'Pull them. Play them. Run the floor.'},
 mycareer:{a:'#c7fb62',b:'#ffffff',word:['ROAD TO','THE RING'],line:'Walk out of the tunnel.'},
 fantasy:{a:'#ff3b50',b:'#ffc7cd',word:['FANTASY','LEAGUE'],line:'You are on the clock.'},
};
const ease=t=>1-Math.pow(1-Math.max(0,Math.min(1,t)),3),mix=(a,b,t)=>a+(b-a)*t,span=(t,a,b)=>Math.max(0,Math.min(1,(t-a)/(b-a)));
const alpha=(hex,o)=>hex+Math.round(Math.max(0,Math.min(1,o))*255).toString(16).padStart(2,'0');
const SHARE=[.4,.7,1];

function ball(c,x,y,r,spin){
 c.save();c.translate(x,y);c.rotate(spin);
 const g=c.createRadialGradient(-r*.35,-r*.4,r*.1,0,0,r);g.addColorStop(0,'#ffb067');g.addColorStop(.55,'#e2762a');g.addColorStop(1,'#6d2a0a');
 c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();c.clip();
 c.strokeStyle='#2a1006';c.lineWidth=Math.max(1.5,r*.045);
 c.beginPath();c.moveTo(-r,0);c.lineTo(r,0);c.moveTo(0,-r);c.lineTo(0,r);c.stroke();
 for(const s of [-1,1]){c.beginPath();c.arc(s*r*1.25,0,r*.95,0,TAU);c.stroke();}
 c.restore();
}
function floor(c,w,h,t,color,power){
 const horizon=h*.6;c.save();c.strokeStyle=alpha(color,.22*power);c.lineWidth=1.2;c.beginPath();
 for(let i=-14;i<=14;i++){c.moveTo(w/2+i*w*.035,horizon);c.lineTo(w/2+i*w*.32,h);}
 for(let i=0;i<14;i++){const z=((i/14+t*.32)%1),y=horizon+(h-horizon)*z*z;c.moveTo(0,y);c.lineTo(w,y);}
 c.stroke();
 const glow=c.createLinearGradient(0,horizon-90,0,horizon+140);glow.addColorStop(0,'transparent');glow.addColorStop(.45,alpha(color,.34*power));glow.addColorStop(1,'transparent');c.fillStyle=glow;c.fillRect(0,horizon-90,w,230);c.restore();
}
function beams(c,w,h,t,color,power,q){
 const n=q?7:4,g=c.createLinearGradient(0,0,0,h*.85);g.addColorStop(0,alpha(color,.32*power));g.addColorStop(1,alpha(color,0));
 c.save();c.globalCompositeOperation='lighter';c.fillStyle=g;
 for(let i=0;i<n;i++){const x=w*(i+.5)/n,sway=Math.sin(t*1.7+i*1.9)*w*.2;c.beginPath();c.moveTo(x-5,-10);c.lineTo(x+5,-10);c.lineTo(x+sway+w*.085,h*.85);c.lineTo(x+sway-w*.085,h*.85);c.fill();}
 c.restore();
}
function streaks(c,w,h,t,items,color,speed,q){
 c.save();c.translate(w/2,h*.47);c.globalCompositeOperation='lighter';c.lineCap='round';
 const reach=Math.hypot(w,h)*.62;
 for(let k=0;k<items.length*SHARE[q];k++){
  const s=items[k];
  const z=(s.z+t*speed*s.v)%1,r=z*z*reach,l=r*(.06+speed*.13);
  c.strokeStyle=alpha(s.i%4?color:'#ffffff',z*.85);c.lineWidth=.6+z*2.6;
  c.beginPath();c.moveTo(Math.cos(s.a)*r,Math.sin(s.a)*r);c.lineTo(Math.cos(s.a)*(r+l),Math.sin(s.a)*(r+l));c.stroke();
 }
 c.restore();
}
function picture(c,img,x,y,w,h,o=1){
 if(!img?.complete||!img.naturalWidth)return false;
 const k=Math.min(w/img.naturalWidth,h/img.naturalHeight),dw=img.naturalWidth*k,dh=img.naturalHeight*k;
 c.globalAlpha=o;c.drawImage(img,x-dw/2,y+h/2-dh,dw,dh);c.globalAlpha=1;return true;
}
const SCENES={
 // A ball drops, bounces twice, then flies through the camera.
 boot(c,w,h,t,th){
  const ground=h*.76,r=Math.min(w,h)*.075;let y=ground,k=1;
  if(t<.55)y=mix(-r*2,ground,Math.pow(t/.55,2));
  else if(t<1.1){const p=(t-.55)/.55;y=ground-Math.sin(p*Math.PI)*h*.34;}
  else if(t<1.5){const p=(t-1.1)/.4;y=ground-Math.sin(p*Math.PI)*h*.15;}
  else{const p=span(t,1.5,SLAM);y=mix(ground,h*.47,ease(p));k=1+Math.pow(p,5)*34;}
  for(const at of [.55,1.1,1.5]){const p=span(t,at,at+.7);if(p>0&&p<1){c.strokeStyle=alpha(th.a,(1-p)*.9);c.lineWidth=4*(1-p)+1;c.beginPath();c.ellipse(w/2,ground+r,w*.55*p,w*.12*p,0,0,TAU);c.stroke();}}
  c.fillStyle='rgba(0,0,0,.6)';c.beginPath();c.ellipse(w/2,ground+r*1.05,r*(1.3-(ground-y)/h),r*.22,0,0,TAU);c.fill();
  if(t<SLAM)ball(c,w/2,y,r*k,t*5);
 },
 // The court draws itself while the build is assembled.
 dev(c,w,h,t,th){
  const p=span(t,0,1.7),k=Math.min(w*.84,h*1.2),x=w/2-k/2,y=h*.47-k*.27;
  c.save();c.strokeStyle=th.b;c.lineWidth=2;c.setLineDash([k*3]);c.lineDashOffset=k*3*(1-p);
  c.beginPath();c.rect(x,y,k,k*.54);c.moveTo(x+k/2,y);c.lineTo(x+k/2,y+k*.54);c.moveTo(x+k*.5+k*.07,y+k*.27);c.arc(x+k/2,y+k*.27,k*.07,0,TAU);
  for(const s of [0,1]){const bx=s?x+k:x,d=s?-1:1;c.moveTo(bx,y+k*.18);c.lineTo(bx+d*k*.2,y+k*.18);c.lineTo(bx+d*k*.2,y+k*.36);c.lineTo(bx,y+k*.36);c.moveTo(bx,y+k*.03);c.quadraticCurveTo(bx+d*k*.5,y+k*.27,bx,y+k*.51);}
  c.stroke();c.setLineDash([]);
  const scan=(t*1.3%1)*h,g=c.createLinearGradient(0,scan-60,0,scan);g.addColorStop(0,'transparent');g.addColorStop(1,alpha(th.b,.28));c.fillStyle=g;c.fillRect(0,scan-60,w,60);
  if(t>1.7){c.globalAlpha=1-span(t,1.7,SLAM);c.fillStyle='#fff';c.globalAlpha*=.5+.5*Math.sin(t*50);c.fillRect(x,y,k,k*.54);}
  c.restore();
 },
 // Every team orbits in and collapses into yours.
 mynba(c,w,h,t,th,art){
  const cx=w/2,cy=h*.45,pull=ease(span(t,1.05,SLAM)),size=Math.min(w,h);
  art.forEach((img,i)=>{
   const ring=i%3,enter=ease(span(t,i*.022,i*.022+.7)),a=i*TAU/art.length*3+t*(ring%2?-1.1:1.1)+pull*5;
   const r=mix(size*.95,size*(.2+ring*.135),enter)*(1-pull),s=size*.105*mix(1,.35,pull);
   picture(c,img,cx+Math.cos(a)*r*1.12,cy+Math.sin(a)*r*.82,s,s,enter);
  });
  if(pull>.02){c.globalCompositeOperation='lighter';drawGlow(c,th.a,cx,cy,size*.5*pull);drawGlow(c,'#ffffff',cx,cy,size*.2*pull);c.globalAlpha=1;c.globalCompositeOperation='source-over';}
 },
 // Fly down a hallway of cards, one tier brighter each time.
 myteam(c,w,h,t,th,art){
  const tiers=['#cf9468','#c5cedb','#f2c75c','#62dfe8','#d18bff'],n=16,size=Math.min(w,h);
  for(let i=0;i<n;i++){
   const z=1.25-(t*.92-i*.082);if(z<=.045||z>1.25)continue;
   const s=size*.115/z,side=i%2?1:-1,x=w/2+side*(w*.1+size*.055)/z*.72,y=h*.46+((i*7)%5-2)*size*.011/z,o=span(1.25-z,0,.25),color=tiers[Math.min(4,Math.floor(i/n*5))];
   c.save();c.translate(x,y);c.transform(1,side*.1,0,1,0,0);drawGlow(c,color,0,0,s*1.15,o*.5);c.globalAlpha=o;
   const g=c.createLinearGradient(0,-s*.7,0,s*.7);g.addColorStop(0,color);g.addColorStop(1,'#120a1b');c.fillStyle=g;c.beginPath();c.roundRect(-s/2,-s*.7,s,s*1.4,s*.07);c.fill();
   picture(c,art[i%Math.max(1,art.length)],0,s*.05,s*.98,s*.85,o);c.fillStyle='#000a';c.fillRect(-s/2,s*.46,s,s*.12);c.strokeStyle=color;c.lineWidth=Math.max(1,s*.022);c.stroke();c.restore();
  }
 },
 // Out of the dark, toward the noise.
 mycareer(c,w,h,t,th,_,meta){
  const p=ease(span(t,.1,SLAM)),dw=mix(w*.11,w*1.5,Math.pow(p,2.4)),dh=dw*1.6,cx=w/2,base=h*.8+dh*.12*p;
  c.save();c.strokeStyle='#ffffff14';c.lineWidth=2;for(let i=0;i<9;i++){const k=((i/9+t*.4)%1),q=1+k*k*7;c.strokeRect(cx-dw*q/2,base-dh*q*.86,dw*q,dh*q);}
  const g=c.createLinearGradient(0,base-dh,0,base);g.addColorStop(0,'#fff');g.addColorStop(1,th.a);c.save();c.globalCompositeOperation='lighter';drawGlow(c,th.a,cx,base-dh*.5,dh*.95,.75);c.restore();c.fillStyle=g;c.beginPath();c.roundRect(cx-dw/2,base-dh,dw,dh,[dw*.4,dw*.4,0,0]);c.fill();
  for(let i=0;i<9;i++)if(Math.sin(t*23+i*11.3)>.93){c.fillStyle='#fff';c.beginPath();c.arc(cx+Math.sin(i*9.7)*dw*.42,base-dh*(.4+.4*Math.abs(Math.sin(i*4.1))),dw*.05,0,TAU);c.fill();}
  // Your jersey hangs in the light at the end of the tunnel.
  const s=mix(h*.2,h*.4,p),fx=cx,fy=base-dh*.5+Math.sin(t*2)*s*.02;c.translate(fx,fy);c.rotate(Math.sin(t*1.6)*.05);c.scale(s/196,s/196);c.translate(-88,-98);c.fillStyle='#050506';const body=new Path2D('M52 18Q60 62 88 64 116 62 124 18L146 26Q140 76 160 94L156 186Q88 198 20 186L16 94Q36 76 30 26Z');c.fill(body);c.lineWidth=6;c.strokeStyle=th.a;c.stroke(body);
  c.fillStyle=th.a;c.font='800 92px "Barlow Condensed","Arial Narrow",sans-serif';c.textAlign='center';c.fillText(String(meta??''),88,158);c.restore();
 },
 // Picks slam onto the board.
 fantasy(c,w,h,t,th,art){
  const cols=w<620?3:6,rows=w<620?5:3,cw=Math.min(w*.93/cols,190),ch=cw*.72,x0=w/2-cols*cw/2,y0=h*.47-rows*ch/2;
  for(let i=0;i<cols*rows;i++){
   const p=ease(span(t,i*.09,i*.09+.32));if(!p)continue;
   const x=x0+(i%cols+.5)*cw,y=y0+(Math.floor(i/cols)+.5)*ch,k=mix(3.4,1,p);
   c.save();c.translate(x,y);c.scale(k,k);c.globalAlpha=p;c.fillStyle=i%5===2?th.a:'#1d1d25';c.beginPath();c.roundRect(-cw*.46,-ch*.44,cw*.92,ch*.88,10);c.fill();
   picture(c,art[i%Math.max(1,art.length)],0,ch*.04,cw*.8,ch*.8,p);
   c.restore();
  }
  const out=span(t,1.75,SLAM);if(out){c.fillStyle=alpha('#050506',out*.9);c.fillRect(0,0,w,h);}
 },
};

// One stage for every opening. `ready` holds the last frame until loading is done.
export default function Intro({theme='boot',images=[],meta,ready=true,progress=null,status='',replay=false,onDone}){
 const th=THEMES[theme],canvasRef=useRef(null),readyRef=useRef(ready),doneRef=useRef(onDone),leaving=useRef(false);
 const [slam,setSlam]=useState(false),[out,setOut]=useState(false);
 // Browsers keep a page silent until it is tapped, so the first opening waits for that tap.
 const first=(theme==='boot'||theme==='dev')&&!replay,[gate,setGate]=useState(()=>first&&!isCalm()&&waitingForTap());
 const begin=()=>{unlockSound();setGate(false);};
 useEffect(()=>{if(!gate)return;const timer=window.setTimeout(()=>setGate(false),9000),key=event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();begin();}};window.addEventListener('keydown',key);return()=>{window.clearTimeout(timer);window.removeEventListener('keydown',key);};},[gate]);
 readyRef.current=ready;doneRef.current=onDone;
 const leave=useRef(()=>{if(leaving.current)return;leaving.current=true;setOut(true);window.setTimeout(()=>doneRef.current?.(),420);}).current;
 useEffect(()=>{
  if(gate)return;
  const still=isCalm();
  document.documentElement.classList.add('ui-locked');
  const art=images.slice(0,30).map(src=>{const img=new Image();img.decoding='async';img.src=src;return img;});
  const field=Array.from({length:110},(_,i)=>({i,a:Math.random()*TAU,z:Math.random(),v:.5+Math.random()}));
  const dust=Array.from({length:still?0:130},(_,i)=>({a:Math.random()*TAU,s:.25+Math.random()*1.5,r:1+Math.random()*3.4,i}));
  let slammed=false,settled=false;const start=performance.now(),hush=still?()=>{}:introSound(theme,SLAM,{music:askForIntroSong(first)});
  const stop=runCanvas(canvasRef.current,(c,w,h,now,_,q)=>{
   const t=still?SLAM+1:(now-start)/1000,after=t-SLAM;
   if(settled)return;
   if(still&&slammed)settled=true;
   c.globalAlpha=1;c.fillStyle='#050506';c.fillRect(0,0,w,h);c.save();
   if(after>0&&after<.5){const k=(1-after/.5)*16;c.translate((Math.random()-.5)*k,(Math.random()-.5)*k);}
   beams(c,w,h,t,th.a,after>0?1:span(t,0,1)*.5,q);
   if(theme!=='mycareer'||after>0)floor(c,w,h,t,th.a,after>0?1:span(t,.1,1)*.7);
   if(!still)streaks(c,w,h,t,field,th.a,after>0?mix(1.3,.22,span(after,0,1)):mix(.2,1.1,Math.pow(span(t,0,SLAM),2)),q);
   if(after<0)SCENES[theme](c,w,h,t,th,art,meta);
   else{
    c.globalCompositeOperation='lighter';
    for(const [delay,color] of [[0,'#ffffff'],[.09,th.a],[.2,th.b]]){const p=span(after,delay,delay+.95);if(p>0&&p<1){c.strokeStyle=alpha(color,1-p);c.lineWidth=20*(1-p)+1;c.beginPath();c.arc(w/2,h*.47,Math.hypot(w,h)*.62*ease(p),0,TAU);c.stroke();}}
    const p=span(after,0,1.9);
    if(p<1)for(let k=0;k<dust.length*SHARE[q];k++){const d=dust[k],r=ease(p)*Math.min(w,h)*d.s*.75;c.fillStyle=alpha(d.i%3?th.a:'#ffffff',1-p);c.fillRect(w/2+Math.cos(d.a)*r-d.r,h*.47+Math.sin(d.a)*r*.75+p*p*140-d.r,d.r*2,d.r*2);}
    const flash=1-span(after,0,.42);if(flash>0&&!still){c.globalCompositeOperation='source-over';c.fillStyle=alpha('#ffffff',flash*.92);c.fillRect(-30,-30,w+60,h+60);}
   }
   c.restore();
   if(t>=SLAM&&!slammed){slammed=true;setSlam(true);}
   if(!still&&t>=END&&readyRef.current)leave();
  });
  const reduced=still?window.setInterval(()=>{if(performance.now()-start>1200&&readyRef.current)leave();},200):0;
  const onKey=event=>{if(['Escape','Enter',' '].includes(event.key)&&readyRef.current){event.preventDefault();leave();}};
  window.addEventListener('keydown',onKey);
  return()=>{stop();hush();window.clearInterval(reduced);window.removeEventListener('keydown',onKey);document.documentElement.classList.remove('ui-locked');};
 },[gate]);
 return createPortal(<div className={'in in-'+theme+(slam?' slam':'')+(out?' out':'')} style={{'--a':th.a,'--b':th.b}} role="dialog" aria-label={th.word.join('')+' opening'} data-sfx="none" onClick={()=>{if(gate){begin();return;}if(readyRef.current)leave();}}>
  <canvas ref={canvasRef} aria-hidden="true"/>
  <div className="in-title"><h1><span>{th.word[0]}</span><em>{th.word[1]}</em></h1><p>{th.line}</p></div>
  {progress!==null&&<div className="in-load"><span>{status}</span><b>{progress}%</b><i><u style={{width:progress+'%'}}/></i></div>}
  {gate&&<button type="button" className="in-gate" onClick={event=>{event.stopPropagation();begin();}}><strong>COURT<em>SIDE</em></strong><b>Tap to start</b></button>}
  {ready&&!gate&&<button type="button" className="in-skip" onClick={leave}>{slam?'Continue':'Skip'}</button>}
 </div>,document.body);
}
