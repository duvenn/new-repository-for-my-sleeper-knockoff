import React,{useEffect,useRef} from 'react';

const TAU=Math.PI*2;
// Everything on screen grows with the level: 0 Bronze, 1 Silver, 2 Gold, 3 Diamond, 4 Galaxy, 5 is a 99.
const LEVELS=[
 {colors:['#cf9468','#ffd9bd'],sparks:26,rings:1,power:.45},
 {colors:['#c5cedb','#ffffff'],sparks:55,rings:1,power:.65},
 {colors:['#f2c75c','#fff3c4','#ff9d2e'],sparks:130,rings:2,power:.9,confetti:40,glow:.35},
 {colors:['#62dfe8','#ffffff','#2f8bff'],sparks:190,rings:3,power:1.1,shards:46,bolts:3,glow:.5},
 {colors:['#d18bff','#ff6fc4','#6a8dff','#ffffff'],sparks:280,rings:4,power:1.35,confetti:90,bolts:4,warp:150,glow:.7,again:[.8]},
 {colors:['#fff1a8','#ffffff','#ff5fa8','#66e7ff','#c58bff'],sparks:360,rings:6,power:1.6,confetti:170,shards:60,bolts:7,warp:240,glow:1,again:[.55,1.1,1.7,2.4]},
];
export default function RevealFX({level=0,phase='charge',seed=0}){
 const ref=useRef(null),phaseRef=useRef(phase);phaseRef.current=phase;
 useEffect(()=>{
  if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches||document.documentElement.dataset.reducedMotion==='true')return;
  const canvas=ref.current,c=canvas.getContext('2d'),cfg=LEVELS[level],pick=()=>cfg.colors[Math.floor(Math.random()*cfg.colors.length)];
  let w=0,h=0,frame=0,last=performance.now(),burstAt=0,charge=0,bits=[],rings=[],bolts=[],fired=0;
  const size=()=>{const d=Math.min(2,window.devicePixelRatio||1);w=canvas.clientWidth;h=canvas.clientHeight;canvas.width=w*d;canvas.height=h*d;c.setTransform(d,0,0,d,0,0);};
  size();window.addEventListener('resize',size);
  const stars=Array.from({length:cfg.warp||0},()=>({a:Math.random()*TAU,z:Math.random(),v:.4+Math.random(),color:pick()}));
  const burst=(scale=1,x=w/2,y=h*.46)=>{
   const unit=Math.min(w,h);
   for(let i=0;i<cfg.sparks*scale;i++){const a=Math.random()*TAU,v=(.2+Math.random())*unit*cfg.power*1.25;bits.push({kind:0,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.6+Math.random()*1.1,age:0,r:1+Math.random()*2.6,color:pick()});}
   for(let i=0;i<(cfg.shards||0)*scale;i++){const a=Math.random()*TAU,v=(.3+Math.random())*unit;bits.push({kind:1,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1+Math.random(),age:0,r:6+Math.random()*20,spin:Math.random()*TAU,vs:(Math.random()-.5)*12,color:pick()});}
   for(let i=0;i<(cfg.confetti||0)*scale;i++)bits.push({kind:2,x:Math.random()*w,y:-20-Math.random()*h*.4,vx:(Math.random()-.5)*70,vy:130+Math.random()*190,life:4,age:0,r:4+Math.random()*6,spin:Math.random()*TAU,vs:(Math.random()-.5)*10,color:pick()});
   for(let i=0;i<Math.max(1,cfg.rings*scale);i++)rings.push({x,y,age:-i*.11,color:cfg.colors[i%cfg.colors.length]});
   bits=bits.slice(-1100);
  };
  const bolt=()=>{const side=Math.random()*TAU,far=Math.max(w,h)*.7,tx=w/2+Math.cos(side)*far,ty=h*.46+Math.sin(side)*far,points=[[w/2,h*.46]];for(let i=1;i<=9;i++)points.push([w/2+(tx-w/2)*i/9+(Math.random()-.5)*56,h*.46+(ty-h*.46)*i/9+(Math.random()-.5)*56]);bolts.push({points,age:0,color:pick()});};
  const draw=now=>{
   const dt=Math.min(.05,(now-last)/1000);last=now;c.clearRect(0,0,w,h);c.globalCompositeOperation='lighter';
   if(phaseRef.current==='charge'){
    charge+=dt;
    if(level>=2)for(let i=0;i<level*1.6;i++){const a=Math.random()*TAU,r=Math.min(w,h)*(.55+Math.random()*.3);bits.push({kind:3,x:w/2+Math.cos(a)*r,y:h*.46+Math.sin(a)*r,vx:-Math.cos(a)*r*1.9,vy:-Math.sin(a)*r*1.9,life:.5,age:0,r:1+Math.random()*2,color:pick()});}
    if(level>=3&&Math.random()<dt*(1.5+charge*2.4))bolt();
   }else if(phaseRef.current==='burst'){
    if(!burstAt){burstAt=now;burst();for(let i=0;i<(cfg.bolts||0);i++)bolt();}
    const again=cfg.again?.[fired];if(again&&now-burstAt>again*1000){fired++;burst(.35,w*(.2+Math.random()*.6),h*(.2+Math.random()*.45));bolt();}
   }
   if(stars.length){const speed=burstAt?.32:.25+charge*.5,reach=Math.hypot(w,h)*.6;for(const s of stars){s.z=(s.z+dt*s.v*speed)%1;const r=s.z*s.z*reach;c.strokeStyle=s.color;c.globalAlpha=s.z*.8;c.lineWidth=.5+s.z*2;c.beginPath();c.moveTo(w/2+Math.cos(s.a)*r,h*.46+Math.sin(s.a)*r);c.lineTo(w/2+Math.cos(s.a)*r*(1.05+speed*.16),h*.46+Math.sin(s.a)*r*(1.05+speed*.16));c.stroke();}}
   if(cfg.glow){const k=burstAt?Math.max(.35,1-(now-burstAt)/1500):Math.min(1,charge*.6),g=c.createRadialGradient(w/2,h*.46,0,w/2,h*.46,Math.max(w,h)*.55);g.addColorStop(0,cfg.colors[0]);g.addColorStop(1,'transparent');c.globalAlpha=cfg.glow*k*.55;c.fillStyle=g;c.fillRect(0,0,w,h);}
   rings=rings.filter(ring=>{ring.age+=dt;if(ring.age<0)return true;const p=ring.age/.85;if(p>=1)return false;c.globalAlpha=1-p;c.strokeStyle=ring.color;c.lineWidth=16*(1-p)*cfg.power+1;c.beginPath();c.arc(ring.x,ring.y,Math.max(w,h)*.62*cfg.power*(1-Math.pow(1-p,3)),0,TAU);c.stroke();return true;});
   bolts=bolts.filter(item=>{item.age+=dt;if(item.age>.24)return false;c.globalAlpha=(1-item.age/.24)*(Math.random()*.5+.5);c.strokeStyle=item.color;c.lineWidth=3;c.shadowColor=item.color;c.shadowBlur=20;c.beginPath();item.points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke();c.shadowBlur=0;return true;});
   bits=bits.filter(b=>{
    b.age+=dt;if(b.age>b.life||b.y>h+40)return false;
    if(b.kind<2){b.vx*=1-2.3*dt;b.vy=b.vy*(1-2.3*dt)+260*dt;}
    b.x+=b.vx*dt;b.y+=b.vy*dt;c.globalAlpha=b.kind===2?1:1-b.age/b.life;c.fillStyle=b.color;
    if(b.kind===0||b.kind===3){c.beginPath();c.arc(b.x,b.y,b.r,0,TAU);c.fill();}
    else{b.spin+=b.vs*dt;c.save();c.translate(b.x,b.y);c.rotate(b.spin);if(b.kind===1){c.beginPath();c.moveTo(0,-b.r);c.lineTo(b.r*.45,b.r*.6);c.lineTo(-b.r*.5,b.r*.35);c.fill();}else{c.globalCompositeOperation='source-over';c.scale(1,Math.cos(b.spin*1.7));c.fillRect(-b.r/2,-b.r/3,b.r,b.r*.66);}c.restore();}
    return true;});
   c.globalAlpha=1;frame=requestAnimationFrame(draw);
  };
  frame=requestAnimationFrame(draw);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',size);};
 },[level,seed]);
 return <canvas ref={ref} className="po-fx" aria-hidden="true"/>;
}
