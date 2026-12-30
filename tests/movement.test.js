import test from 'node:test';
import assert from 'node:assert/strict';
import {createActor,moveActor,perform,styleActor} from '../src/lib/actors.js';
import {DUNKS,LAYUPS,dunk,layup} from '../src/lib/actions.js';
import {lay,newPose,whereIs} from '../src/lib/skeleton.js';
import {FIELDS,gaitOf} from '../src/lib/gait.js';
import {createInbetween} from '../src/lib/inbetween.js';

const rim={x:25,y:5.3},still=o=>({x:0,y:0,vx:0,vy:0,size:1,hoop:rim,look:rim,ball:false,shot:null,air:0,airMax:0,stun:0,guard:0,...o});
const between=(a,b,j)=>{const k=j*4;return 2*Math.acos(Math.min(1,Math.abs(a[k]*b[k]+a[k+1]*b[k+1]+a[k+2]*b[k+2]+a[k+3]*b[k+3])));};
// Runs somebody through a possession: stand, sprint, stop, cross over, cut back, spin, finish, defend, trip.
function possession(fps,name='Test Guy',extra={}){
 const dt=1/fps,a=styleActor(createActor(0,-1),{id:'p1',player:{id:'p1',name,position:'SF'},...extra});Object.assign(a,{phase:.3,bounce:.2,hand:1,breath:1});
 let x=25,y=60,vx=0,vy=0;const poses=[],feet=[];
 const go=(sec,f)=>{const n=Math.round(sec*fps);for(let i=0;i<n;i++){const w=f(i/n)||{},ax=(w.tx||0)-vx,ay=(w.ty||0)-vy,l=Math.hypot(ax,ay),lim=46*dt;vx+=l>lim?ax/l*lim:ax;vy+=l>lim?ay/l*lim:ay;x+=vx*dt;y+=vy*dt;moveActor(a,still({x,y,vx,vy,...w}),dt);poses.push(Float32Array.from(a.pose));feet.push(a.plant.map((p,k)=>({on:p.on&&!p.step,x:a.feet[k]?.[0],y:a.feet[k]?.[1]})));}};
 const once=(kind,time,more)=>perform(a,kind,time,more);
 go(.6,()=>({ball:true}));go(1.2,()=>({ty:-17,ball:true}));go(.5,()=>({ball:true}));once('cross',.4,{way:'front'});go(.7,()=>({tx:9,ty:-6,ball:true}));go(.9,()=>({tx:-14,ty:-9,ball:true}));once('spin',.45,{way:1});go(.7,()=>({ty:-12,ball:true}));go(.45,u=>({ty:-14,ball:true,shot:{kind:'layup',t:u*.44,dur:.44}}));go(.9,()=>({ty:-3}));go(1.3,()=>({guard:.8,tx:9,look:{x:x+3,y:y+6}}));go(1.1,()=>({guard:.8,tx:-9,look:{x:x-3,y:y+6}}));once('stumble',.7);go(.9,()=>({ty:-4}));
 return {poses,feet,x,y};
}
test('no joint ever snaps to a new place, whatever interrupts whatever',()=>{
 const {poses}=possession(60);let worst=0;for(let i=1;i<poses.length;i++)for(let j=0;j<21;j++)worst=Math.max(worst,between(poses[i-1],poses[i],j));
 // A shoulder in a hard throw tops out around 30 radians a second, which is half a radian a picture.
 assert.ok(worst<.66,'a joint turned '+worst.toFixed(2)+' radians in one picture');
});
test('on the way to the rim no hand goes through its own shoulder and no arm flips over',()=>{
 const rim=[0,2.6,10],shots=[...LAYUPS.map(way=>['layup',way]),['floater','floater'],['step','step'],['euro','euro']].map(([kind,way])=>[kind+' '+way,(o,f)=>layup(o,kind,way,f,rim,1)]).concat(DUNKS.map(([id])=>['dunk '+id,(o,f)=>dunk(o,id,f,rim,1)]));
 for(const [name,at] of shots){let prev=null;for(let i=0;i<=60;i++){const o=newPose();at(o,i/60);lay(o);for(const s of ['L','R']){const a=whereIs('arm'+s),h=whereIs('hand'+s);assert.ok(Math.hypot(a[0]-h[0],a[1]-h[1],a[2]-h[2])>.7,name+' at '+(i/60).toFixed(2));}// Between the legs it changes hands, and the player's own weight carries that across.
  if(prev&&name!=='dunk legs')for(const j of [6,10])assert.ok(between(prev,o,j)<.7,name+' shoulder at '+(i/60).toFixed(2));prev=Float32Array.from(o);}}
});
test('a slow screen and a fast one show the same movement',()=>{
 const slow=possession(30),fast=possession(120);assert.ok(Math.hypot(slow.x-fast.x,slow.y-fast.y)<1.2);
 let sum=0,n=0;for(let i=1;i<slow.poses.length&&i*4<fast.poses.length;i++){for(let j=0;j<21;j++)sum+=between(slow.poses[i],fast.poses[i*4+3]||fast.poses[i*4],j);n+=21;}
 assert.ok(sum/n*57.3<11,'joints are '+(sum/n*57.3).toFixed(1)+' degrees apart on average');
});
test('a foot on the floor stays where it landed',()=>{
 const {feet}=possession(60);let slid=0,n=0;for(let i=1;i<feet.length;i++)for(let k=0;k<2;k++){const a=feet[i-1][k],b=feet[i][k];if(a.on&&b.on&&a.x!==undefined){slid+=Math.hypot(a.x-b.x,a.y-b.y);n++;}}
 assert.ok(n>120,'feet touch the floor');assert.ok(slid/n<.05,'they slide '+(slid/n).toFixed(3)+' feet a picture');
});
test('players move like themselves, and always the same way',()=>{
 const curry=gaitOf({name:'Stephen Curry'}),jokic=gaitOf({name:'Nikola Jokić'});assert.deepEqual(gaitOf({name:'Stephen Curry'}),curry);
 assert.ok(curry.bob>jokic.bob+.3&&curry.snap>jokic.snap+.2);assert.ok(gaitOf({name:'Shaquille O\'Neal'}).sway>gaitOf({name:'Michael Jordan'}).sway);
 const names=Array.from({length:60},(_,i)=>'Player '+String.fromCharCode(65+i%26)+'abc'[i%3]),all=names.map(name=>gaitOf({name,size:.93+i(name)*.002,speed:78}));function i(name){return name.length*7%60;}
 for(const g of all)for(const k of FIELDS)assert.ok(Number.isFinite(g[k])&&Math.abs(g[k])<1.7);assert.ok(new Set(all.map(g=>JSON.stringify(g))).size>55);
 const a=possession(60,'Stephen Curry').poses,b=possession(60,'Nikola Jokić').poses;let sum=0,n=0;for(let f=40;f<100;f++)for(let j=0;j<21;j++){sum+=between(a[f],b[f],j);n++;}assert.ok(sum/n*57.3>2,'their runs are '+(sum/n*57.3).toFixed(1)+' degrees apart');
});
test('pictures between two steps carry on instead of stuttering',()=>{
 const s={side:'you',P:[{x:10,y:40}],ball:{s:'pass',x:10,y:40,z:6,t:0,dur:1}},mid=createInbetween(s),at=[];let acc=0;
 for(let f=0;f<144;f++){acc+=1/144;while(acc>=1/60){mid.mark();s.P[0].x+=.25;s.ball.x+=.6;s.ball.t+=1/60;acc-=1/60;}mid.set(acc*60);at.push([mid.of(s.P[0]).x,mid.ball().x]);}
 const steps=k=>at.slice(12).map((v,i)=>v[k]-at[i+11][k]);for(const [k,want] of [[0,.25*60/144],[1,.6*60/144]])for(const d of steps(k))assert.ok(Math.abs(d-want)<want*.02,'every picture moves him the same amount');
 // Being put somewhere, or the ball changing hands, is never carried on.
 mid.mark();s.P[0].x+=20;s.ball={s:'held',h:0,x:30,y:10,z:3};mid.set(.5);assert.equal(mid.of(s.P[0]).x,s.P[0].x);assert.equal(mid.ball(),s.ball);
 mid.mark();s.side='cpu';s.P[0].x+=.3;mid.set(.5);assert.equal(mid.of(s.P[0]).x,s.P[0].x);
});
