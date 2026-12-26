import React,{useEffect,useRef} from 'react';
import {drawGlow,isCalm,runCanvas} from '../lib/motion.js';

const TAU=Math.PI*2;
// Everything on screen grows with the level: 0 Bronze, 1 Silver, 2 Gold, 3 Diamond, 4 Galaxy, 5 is a 99.
const LEVELS=[
 {colors:['#cf9468','#ffd9bd'],sparks:26,rings:1,power:.45},
 {colors:['#c5cedb','#ffffff'],sparks:55,rings:1,power:.65},
 {colors:['#f2c75c','#fff3c4','#ff9d2e'],sparks:120,rings:2,power:.9,confetti:36,glow:.4},
 {colors:['#62dfe8','#ffffff','#2f8bff'],sparks:160,rings:3,power:1.1,shards:40,bolts:3,glow:.55},
 {colors:['#d18bff','#ff6fc4','#6a8dff','#ffffff'],sparks:220,rings:4,power:1.35,confetti:70,bolts:4,warp:120,glow:.75,again:[.8]},
 {colors:['#fff1a8','#ffffff','#ff5fa8','#66e7ff','#c58bff'],sparks:260,rings:5,power:1.6,confetti:130,shards:46,bolts:6,warp:170,glow:1,again:[.55,1.1,1.7,2.4]},
];
const SHARE=[.4,.7,1];
export default function RevealFX({level=0,phase='charge',seed=0}){
 const ref=useRef(null),phaseRef=useRef(phase);phaseRef.current=phase;
 useEffect(()=>{
  if(isCalm())return;
  const cfg=LEVELS[level],pick=()=>cfg.colors[Math.floor(Math.random()*cfg.colors.length)];
  let bits=[],rings=[],bolts=[],burstAt=0,charge=0,fired=0;
  const stars=Array.from({length:cfg.warp||0},()=>({a:Math.random()*TAU,z:Math.random(),v:.4+Math.random(),color:pick()}));
  return runCanvas(ref.current,(c,w,h,now,dt,q)=>{
   const share=SHARE[q],cy=h*.46,unit=Math.min(w,h);
   const burst=(scale=1,x=w/2,y=cy)=>{
    scale*=share;
    for(let i=0;i<cfg.sparks*scale;i++){const a=Math.random()*TAU,v=(.2+Math.random())*unit*cfg.power*1.25;bits.push({kind:0,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.6+Math.random()*1.1,age:0,r:1.2+Math.random()*2.8,color:pick()});}
    for(let i=0;i<(cfg.shards||0)*scale;i++){const a=Math.random()*TAU,v=(.3+Math.random())*unit;bits.push({kind:1,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1+Math.random(),age:0,r:6+Math.random()*20,spin:Math.random()*TAU,vs:(Math.random()-.5)*12,color:pick()});}
    for(let i=0;i<(cfg.confetti||0)*scale;i++)bits.push({kind:2,x:Math.random()*w,y:-20-Math.random()*h*.4,vx:(Math.random()-.5)*70,vy:130+Math.random()*190,life:4,age:0,r:4+Math.random()*6,spin:Math.random()*TAU,vs:(Math.random()-.5)*10,color:pick()});
    for(let i=0;i<Math.max(1,cfg.rings*scale);i++)rings.push({x,y,age:-i*.11,color:cfg.colors[i%cfg.colors.length]});
    const room=Math.round(620*share);if(bits.length>room)bits=bits.slice(-room);
   };
   const bolt=()=>{const side=Math.random()*TAU,far=Math.max(w,h)*.7,tx=Math.cos(side)*far,ty=Math.sin(side)*far,path=new Path2D();path.moveTo(w/2,cy);for(let i=1;i<=8;i++)path.lineTo(w/2+tx*i/8+(Math.random()-.5)*56,cy+ty*i/8+(Math.random()-.5)*56);bolts.push({path,age:0,color:pick()});};
   c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,w,h);c.globalCompositeOperation='lighter';
   if(phaseRef.current==='charge'){
    charge+=dt;
    if(level>=2)for(let i=0;i<level*1.5*share;i++){const a=Math.random()*TAU,r=unit*(.55+Math.random()*.3);bits.push({kind:0,pull:1,x:w/2+Math.cos(a)*r,y:cy+Math.sin(a)*r,vx:-Math.cos(a)*r*1.9,vy:-Math.sin(a)*r*1.9,life:.5,age:0,r:1.2+Math.random()*2,color:pick()});}
    if(level>=3&&Math.random()<dt*(1.5+charge*2.4)*share)bolt();
   }else if(phaseRef.current==='burst'){
    if(!burstAt){burstAt=now;burst();for(let i=0;i<(cfg.bolts||0);i++)bolt();}
    const again=cfg.again?.[fired];if(again&&now-burstAt>again*1000){fired++;burst(.3,w*(.2+Math.random()*.6),h*(.2+Math.random()*.45));bolt();}
   }
   if(cfg.glow){const k=burstAt?Math.max(.35,1-(now-burstAt)/1500):Math.min(1,charge*.6);drawGlow(c,cfg.colors[0],w/2,cy,Math.max(w,h)*.55,cfg.glow*k*.6);}
   if(stars.length){
    const speed=burstAt?.32:.25+charge*.5,reach=Math.hypot(w,h)*.6,count=stars.length*share;
    for(let i=0;i<count;i++){const s=stars[i];s.z=(s.z+dt*s.v*speed)%1;const r=s.z*s.z*reach,x=Math.cos(s.a),y=Math.sin(s.a),l=1.05+speed*.16;c.strokeStyle=s.color;c.globalAlpha=s.z*.8;c.lineWidth=.6+s.z*2;c.beginPath();c.moveTo(w/2+x*r,cy+y*r);c.lineTo(w/2+x*r*l,cy+y*r*l);c.stroke();}
   }
   rings=rings.filter(ring=>{ring.age+=dt;if(ring.age<0)return true;const p=ring.age/.85;if(p>=1)return false;c.globalAlpha=1-p;c.strokeStyle=ring.color;c.lineWidth=16*(1-p)*cfg.power+1;c.beginPath();c.arc(ring.x,ring.y,Math.max(w,h)*.62*cfg.power*(1-Math.pow(1-p,3)),0,TAU);c.stroke();return true;});
   // Two passes, wide and faint then thin and bright, look like a glow without any blur.
   bolts=bolts.filter(item=>{item.age+=dt;if(item.age>.24)return false;const o=(1-item.age/.24)*(Math.random()*.5+.5);c.strokeStyle=item.color;c.lineJoin='round';c.globalAlpha=o*.28;c.lineWidth=13;c.stroke(item.path);c.globalAlpha=o;c.lineWidth=2.6;c.stroke(item.path);return true;});
   const drag=1-2.3*dt;let alive=0;
   for(const b of bits){
    b.age+=dt;if(b.age>b.life||b.y>h+40)continue;
    if(b.kind<2&&!b.pull){b.vx*=drag;b.vy=b.vy*drag+260*dt;}
    b.x+=b.vx*dt;b.y+=b.vy*dt;c.globalAlpha=b.kind===2?1:1-b.age/b.life;c.fillStyle=b.color;
    if(b.kind===0){const s=b.r*1.8;c.fillRect(b.x-s/2,b.y-s/2,s,s);}
    else{b.spin+=b.vs*dt;const cos=Math.cos(b.spin),sin=Math.sin(b.spin),r=b.r;c.beginPath();
     if(b.kind===1){c.moveTo(b.x+sin*r,b.y-cos*r);c.lineTo(b.x+cos*r*.45-sin*r*.6,b.y+sin*r*.45+cos*r*.6);c.lineTo(b.x-cos*r*.5-sin*r*.35,b.y-sin*r*.5+cos*r*.35);}
     else{const t=Math.cos(b.spin*1.7)*r*.33,x=cos*r*.5,y=sin*r*.5,u=-sin*t,v=cos*t;c.moveTo(b.x-x-u,b.y-y-v);c.lineTo(b.x+x-u,b.y+y-v);c.lineTo(b.x+x+u,b.y+y+v);c.lineTo(b.x-x+u,b.y-y+v);}
     c.fill();}
    bits[alive++]=b;
   }
   bits.length=alive;c.globalAlpha=1;
  });
 },[level,seed]);
 return <canvas ref={ref} className="po-fx" aria-hidden="true"/>;
}
