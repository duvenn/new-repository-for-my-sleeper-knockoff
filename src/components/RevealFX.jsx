import React,{useEffect,useRef} from 'react';
import {drawGlow,isCalm,runCanvas} from '../lib/motion.js';

const TAU=Math.PI*2;
// What flies when the card turns over. Bigger as the rarity goes up, and never the same twice: grinder sparks, a steel
// ring, confetti, cut stones, water, embers, crystal, neon, ice, petals, sky light, a corona, glass, and then all of it.
const LEVELS=[
 {colors:['#b98d6d','#ffd9bd'],sparks:22,rings:1,power:.42},
 {colors:['#c5cedb','#ffffff'],sparks:16,rings:3,power:.55},
 {colors:['#e8b84c','#fff3c4','#ff9d2e'],sparks:70,rings:1,power:.75,confetti:50,glow:.35},
 {colors:['#3fdc8d','#d8ffe9','#1b8a55'],sparks:50,rings:1,power:.8,stones:48,glow:.4},
 {colors:['#5a97ff','#dcebff','#2f6bff'],sparks:30,rings:6,power:.9,drops:130,glow:.42},
 {colors:['#ff4d6a','#ffb14a','#fff0b0'],sparks:100,rings:1,power:.95,rise:80,glow:.5},
 {colors:['#b48cff','#efe4ff','#7a4fd0'],sparks:70,rings:2,power:1,shards:80,glow:.55},
 {colors:['#8ea6ff','#ff6fae','#ffd35c','#ffffff'],sparks:80,rings:2,power:1,bolts:9,glow:.55},
 {colors:['#62dfe8','#ffffff','#2f8bff'],sparks:110,rings:3,power:1.1,shards:95,bolts:2,glow:.6},
 {colors:['#ff8fb9','#ffd6e6','#ff4d8d'],sparks:50,rings:2,power:1.05,petals:120,glow:.65,again:[.7]},
 {colors:['#7dffc8','#c79bff','#38f0ff','#ffffff'],sparks:120,rings:3,power:1.2,rise:140,warp:70,glow:.75},
 {colors:['#ffa53a','#fff0c0','#ff5a1e'],sparks:240,rings:7,power:1.3,rise:70,bolts:3,glow:.85,again:[.6]},
 {colors:['#ff4a3d','#ffffff','#ffd0c9'],sparks:220,rings:4,power:1.4,shards:150,confetti:60,glow:.85,again:[.6,1.2]},
 {colors:['#fff1c9','#ffd35c','#ffffff'],sparks:200,rings:5,power:1.45,confetti:190,warp:60,glow:.9,again:[.5,1,1.6]},
 {colors:['#ff6be8','#66e7ff','#ffffff','#a06bff'],sparks:280,rings:6,power:1.6,bolts:12,warp:190,shards:40,glow:1,again:[.45,.9,1.4,2]},
 {colors:['#ffd54a','#fff6d8','#ff9d2e','#ffffff'],sparks:300,rings:8,power:1.75,confetti:240,rise:90,bolts:5,warp:150,glow:1,again:[.4,.8,1.3,1.9,2.6,3.4]},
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
    for(let i=0;i<(cfg.stones||0)*scale;i++){const a=Math.random()*TAU,v=(.25+Math.random())*unit*.95;bits.push({kind:3,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-unit*.25,life:1.1+Math.random(),age:0,r:7+Math.random()*13,spin:Math.random()*TAU,vs:(Math.random()-.5)*7,color:pick()});}
    for(let i=0;i<(cfg.drops||0)*scale;i++){const a=-Math.PI/2+(Math.random()-.5)*2.3,v=(.5+Math.random())*unit*1.25;bits.push({kind:4,x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:1.4+Math.random()*.6,age:0,r:1.4+Math.random()*3,color:pick()});}
    for(let i=0;i<(cfg.confetti||0)*scale;i++)bits.push({kind:2,x:Math.random()*w,y:-20-Math.random()*h*.4,vx:(Math.random()-.5)*70,vy:130+Math.random()*190,life:4,age:0,r:4+Math.random()*6,spin:Math.random()*TAU,vs:(Math.random()-.5)*10,color:pick()});
    for(let i=0;i<(cfg.petals||0)*scale;i++)bits.push({kind:6,x:Math.random()*w,y:-20-Math.random()*h*.5,vx:(Math.random()-.5)*60,vy:70+Math.random()*110,life:5,age:0,r:6+Math.random()*9,spin:Math.random()*TAU,vs:(Math.random()-.5)*5,color:pick()});
    for(let i=0;i<Math.max(1,cfg.rings*scale);i++)rings.push({x,y,age:-i*.11,color:cfg.colors[i%cfg.colors.length]});
    const room=Math.round(620*share);if(bits.length>room)bits=bits.slice(-room);
   };
   const bolt=()=>{const side=Math.random()*TAU,far=Math.max(w,h)*.7,tx=Math.cos(side)*far,ty=Math.sin(side)*far,path=new Path2D();path.moveTo(w/2,cy);for(let i=1;i<=8;i++)path.lineTo(w/2+tx*i/8+(Math.random()-.5)*56,cy+ty*i/8+(Math.random()-.5)*56);bolts.push({path,age:0,color:pick()});};
   c.globalAlpha=1;c.globalCompositeOperation='source-over';c.clearRect(0,0,w,h);c.globalCompositeOperation='lighter';
   if(phaseRef.current==='charge'){
    charge+=dt;
    if(level>=2)for(let i=0;i<level*share;i++){const a=Math.random()*TAU,r=unit*(.55+Math.random()*.3);bits.push({kind:0,pull:1,x:w/2+Math.cos(a)*r,y:cy+Math.sin(a)*r,vx:-Math.cos(a)*r*1.9,vy:-Math.sin(a)*r*1.9,life:.5,age:0,r:1.2+Math.random()*2,color:pick()});}
    if(cfg.bolts&&Math.random()<dt*(1.5+charge*2.4)*share)bolt();
   }else if(phaseRef.current==='burst'){
    if(!burstAt){burstAt=now;burst();for(let i=0;i<(cfg.bolts||0);i++)bolt();}
    if(cfg.rise&&now-burstAt<2600&&Math.random()<cfg.rise*dt*share)bits.push({kind:5,x:Math.random()*w,y:h+8,vx:(Math.random()-.5)*50,vy:-(.35+Math.random()*.7)*h*.7,life:1.6+Math.random(),age:0,r:1.6+Math.random()*3.4,color:pick()});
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
    if((b.kind<2||b.kind===3)&&!b.pull){b.vx*=drag;b.vy=b.vy*drag+260*dt;}else if(b.kind===4){b.vx*=1-.7*dt;b.vy+=980*dt;}else if(b.kind===5)b.vx+=Math.sin(b.age*5+b.r*9)*60*dt;else if(b.kind===6)b.vx+=Math.sin(b.age*2.4+b.r)*90*dt;
    b.x+=b.vx*dt;b.y+=b.vy*dt;c.globalAlpha=b.kind===2||b.kind===6?1:1-b.age/b.life;c.fillStyle=b.color;
    if(b.kind===0||b.kind===5){const s=b.r*1.8;c.fillRect(b.x-s/2,b.y-s/2,s,s);}
    else if(b.kind===4){const s=b.r;c.beginPath();c.moveTo(b.x-b.vx*.028,b.y-b.vy*.028);c.lineTo(b.x-s,b.y);c.arc(b.x,b.y,s,Math.PI,0,true);c.fill();}
    else if(b.kind===6){b.spin+=b.vs*dt;c.save();c.translate(b.x,b.y);c.rotate(b.spin);c.scale(1,.35+.6*Math.abs(Math.sin(b.spin*1.3)));c.beginPath();c.moveTo(0,-b.r);c.bezierCurveTo(b.r*1.1,-b.r*.7,b.r*.8,b.r*.7,0,b.r);c.bezierCurveTo(-b.r*.8,b.r*.7,-b.r*1.1,-b.r*.7,0,-b.r);c.fill();c.restore();}
    else if(b.kind===3){b.spin+=b.vs*dt;const cos=Math.cos(b.spin),sin=Math.sin(b.spin),r=b.r,q=r*.62,k=r*.3,at=(x,y)=>[b.x+x*cos-y*sin,b.y+x*sin+y*cos],pts=[[-q+k,-r],[q-k,-r],[q,-r+k],[q,r-k],[q-k,r],[-q+k,r],[-q,r-k],[-q,-r+k]];c.beginPath();pts.forEach(([x,y],i)=>i?c.lineTo(...at(x,y)):c.moveTo(...at(x,y)));c.fill();c.globalAlpha*=.8;c.strokeStyle='#fff';c.lineWidth=1.2;c.stroke();}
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
