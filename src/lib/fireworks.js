// Fireworks on a canvas. Rockets climb, burst in one of a few shapes, and fall. With a camera they go off in the sky
// behind the park; without one they fill the screen.
import {isCalm} from './motion.js';
const {random,sin,cos,PI,min,max}=Math,TAU=PI*2,COLORS=['#ffd35c','#ff5f7a','#7ad7ff','#b98bff','#7dffb2','#ffffff','#ff9a4d'];
export function createSparks(canvas,{rate=.9,big=1,sound=null}={}){
 if(!canvas)return null;const c=canvas.getContext('2d'),rockets=[],bits=[],calm=isCalm();let w=0,h=0,wait=.4,time=0;
 const size=()=>{const r=canvas.getBoundingClientRect(),d=min(1.5,globalThis.devicePixelRatio||1);if(!r.width)return;w=r.width;h=r.height;canvas.width=w*d;canvas.height=h*d;c.setTransform(d,0,0,d,0,0);};size();
 const burst=(x,y,k,color=COLORS[Math.floor(random()*COLORS.length)])=>{const kind=Math.floor(random()*5),n=kind===3?46:kind===1?60:74,second=COLORS[Math.floor(random()*COLORS.length)];if(bits.length>620)return;
  for(let i=0;i<n;i++){const a=i/n*TAU,r=kind===0?.7+random()*.3:kind===1?i%2?1:.55:kind===2?.35+random()*.75:kind===4?.5+.5*Math.abs(sin(a*2.5)):.9,v=150*k*r*big;bits.push({x,y,vx:cos(a)*v+(random()-.5)*12,vy:sin(a)*v+(random()-.5)*12,t:0,life:(kind===2?1.9:1.35)*(.75+random()*.5),color:kind===1&&i%2?second:color,r:(kind===2?1.5:2)*k,fall:kind===2?70:46,twinkle:kind===2});}bits.push({x,y,vx:0,vy:0,t:0,life:.22,color:'#fff',r:26*k,fall:0,flash:true});sound?.('burst',k);};
 return {size,burst,get busy(){return bits.length+rockets.length>0;},
  launch(x=w*(.15+random()*.7),top=h*(.12+random()*.3),k=1){rockets.push({x,y:h*1.02,to:top,vy:-(h*1.02-top)/.85,k,sway:(random()-.5)*26});sound?.('up',k);},
  // Call every frame. `cam` puts them in the sky of a 3D scene.
  step(dt,cam=null,on=true){
   if(!w)return;time+=dt;c.clearRect(0,0,w,h);if(on&&!calm&&(wait-=dt)<=0){wait=(.35+random()*1.1)/rate;if(cam){const a=(random()-.5)*2.2,p=cam.to(25+sin(a)*260,40-cos(a)*260,75+random()*75);if(!p.behind&&p.x>-60&&p.x<w+60&&p.y>-40&&p.y<h*.6)burst(p.x,p.y,.34+random()*.22);}else this.launch();}
   for(let i=rockets.length-1;i>=0;i--){const q=rockets[i];q.y+=q.vy*dt;q.x+=sin(time*9)*q.sway*dt;c.fillStyle='#ffe9b8';c.globalAlpha=.9;c.fillRect(q.x-1,q.y,2,12);if(q.y<=q.to){rockets.splice(i,1);burst(q.x,q.y,q.k);}}
   c.globalCompositeOperation='lighter';for(let i=bits.length-1;i>=0;i--){const q=bits[i];q.t+=dt;if(q.t>q.life){bits.splice(i,1);continue;}const drag=Math.exp(-dt*1.9);q.vx*=drag;q.vy=q.vy*drag+q.fall*dt;const px=q.x,py=q.y;q.x+=q.vx*dt;q.y+=q.vy*dt;const a=1-q.t/q.life;c.globalAlpha=q.flash?a*.5:max(0,q.twinkle&&random()<.3?a*.3:a);c.fillStyle=c.strokeStyle=q.color;if(q.flash){c.beginPath();c.arc(q.x,q.y,q.r*(1.6-a),0,TAU);c.fill();}else{c.lineWidth=q.r;c.beginPath();c.moveTo(px-q.vx*.018,py-q.vy*.018);c.lineTo(q.x,q.y);c.stroke();}}
   c.globalCompositeOperation='source-over';c.globalAlpha=1;},
  close(){bits.length=rockets.length=0;c.clearRect(0,0,w,h);}};
}
