import test from 'node:test';import assert from 'node:assert/strict';
import {createCourt,worldOf} from '../src/lib/court.js';
import {hostGame,joinGame,pack} from '../src/lib/netplay.js';
const five=ovr=>['PG','SG','SF','PF','C'].map((position,i)=>({id:position+i,ovr,player:{id:position,name:position,position,stats:{}}}));
const make=(target=15)=>createCourt({you:five(85),cpu:five(85),target,sharp:.6,mateSharp:.6,full:true,pvp:true});
// Two devices joined by a pretend network.
function table({ping=.09,drop=0,target=15}={}){
 const wire=[],net={now:0,cut:false};const send=to=>m=>{if(!net.cut&&Math.random()>=drop)wire.push({to,at:net.now+ping/2,text:JSON.stringify(m)});};
 const T={net,wire,sim:make(target),a:make(target),b:make(target),ia:{x:0,y:0},ib:{x:0,y:0}};
 T.host=hostGame({sim:T.sim,game:T.a,send:send('guest')});T.guest=joinGame({game:T.b,send:send('host')});
 T.run=(seconds,each)=>{for(const end=net.now+seconds;net.now<end;){net.now+=1/60;while(wire.length&&wire[0].at<=net.now){const {to,text}=wire.shift();T[to].receive(JSON.parse(text));}each?.(T);T.host.step(1/60,T.ia);T.guest.step(1/60,T.ib);}return T;};
 T.send=send;return T;
}
const drive=T=>{for(const [s,input,seat,key] of [[T.a,T.ia,'you','ctrl'],[T.b,T.ib,'cpu','ctrl2']]){const me=s.P[s[key]],mine=s.phase==='live'&&s.ball.s==='held'&&s.ball.h===me.id;input.x=0;input.y=mine?-1:0;input.shoot=mine&&(me.shot?.kind==='jump'?me.shot.t<me.shot.dur*.8:me.y<20);}};
test('both devices play one game and end with the same score',()=>{
 for(const options of [{},{ping:.2},{drop:.05}]){const T=table({...options,target:9});T.run(400,t=>{if(t.sim.phase!=='over')drive(t);});
  assert.equal(T.sim.phase,'over');assert.equal(T.b.phase,'over');for(const s of [T.a,T.b]){assert.deepEqual(s.score,T.sim.score);assert.equal(s.over.winner,T.sim.over.winner);assert.deepEqual(s.stats.map(row=>row.pts),T.sim.stats.map(row=>row.pts));}
  assert.ok(T.sim.events.some(event=>event.kind==='shot'&&T.sim.P[event.p].side==='cpu')&&T.sim.events.some(event=>event.kind==='shot'&&T.sim.P[event.p].side==='you'),'both sides took shots');}
});
test('the second player really moves their own player',()=>{
 const T=table();T.run(6);const id=T.sim.ctrl2,seen=()=>worldOf(T.sim,T.sim.P[id],'cpu');let moved=0;for(let i=0;i<6&&!moved;i++){const from=seen();T.ib.x=from.x<25?1:-1;T.run(.8);if(T.sim.ctrl2===id&&Math.sign(seen().x-from.x)===T.ib.x&&Math.abs(seen().x-from.x)>2)moved=1;}assert.ok(moved);
});
test('nothing starts until both are there, and it freezes when one drops out',()=>{
 const T=table();T.net.cut=true;T.run(5);assert.equal(T.host.status.kind,'wait');assert.equal(T.sim.t,0);
 T.net.cut=false;T.run(1);assert.equal(T.host.status.kind,'count');T.run(4);assert.equal(T.host.status.kind,'live');assert.equal(T.guest.status.kind,'live');
 T.net.cut=true;T.run(4);const at=T.sim.t;T.run(3);assert.equal(T.sim.t,at);assert.equal(T.guest.status.kind,'wait');assert.ok(T.guest.status.seconds>5);
 T.net.cut=false;T.run(4);assert.ok(T.sim.t>at);
});
test('if the device running the game reloads, the other one hands the game back',()=>{
 const T=table({target:99});T.run(90,drive);
 // A basket in the very last instant hasn't reached the other device yet, and nobody could hand that one back.
 for(let was='';was!==JSON.stringify(T.sim.score);){was=JSON.stringify(T.sim.score);T.run(.5);}const score={...T.sim.score},side=T.sim.side;assert.ok(score.you+score.cpu>0);
 T.sim=make(99);T.a=make(99);T.host=hostGame({sim:T.sim,game:T.a,send:T.send('guest')});T.wire.length=0;T.run(4);
 assert.ok(T.sim.score.you>=score.you&&T.sim.score.cpu>=score.cpu,'score kept');T.run(3);assert.equal(T.host.status.kind,'live');assert.ok(['you','cpu'].includes(side));assert.deepEqual(T.a.score,T.b.score);
});
test('strange messages are ignored and pictures stay small',()=>{
 const T=table();T.run(6);for(const junk of [null,{},{f0:'guest',k:'i',x:'9e9',a:'nope'},{f0:'host',k:'s'},{f0:'host',k:'s',p:[1]},{f0:'guest',k:'i',a:[['score',99],['constructor',1]]}]){T.host.receive(junk);T.guest.receive(junk);}T.run(1);
 assert.ok(T.sim.P.every(p=>Number.isFinite(p.x+p.y+p.vx+p.vy)));assert.ok(JSON.stringify(pack(T.sim)).length<2200);
});

test('online, letting go of the stick stops you: your player does not slide back',()=>{
 for(const who of ['guest','host']){let total=0,n=0,react=0;for(let run=0;run<4;run++){const mk=()=>createCourt({you:five(85),cpu:five(85),target:50,sharp:.62,mateSharp:.62,full:true,pvp:true}),A=mk(),B=mk(),V=mk(),wire=[];let now=0;const push=(to,m)=>wire.push({to,at:now+.05,j:JSON.stringify(m)}),H=hostGame({sim:A,game:V,send:m=>push('B',m)}),G=joinGame({game:B,send:m=>push('A',m)}),ia={x:0,y:0},ib={x:0,y:0},I=who==='guest'?ib:ia,S=who==='guest'?B:V,L=who==='guest'?G:H,seat=who==='guest'?'cpu':'you',key=who==='guest'?'ctrl2':'ctrl';
   let t=0,mode=0,id=null,start=0,low=0,high=0;while(now<30){now+=1/60;for(let i=0;i<wire.length;)if(wire[i].at<=now){const {to,j}=wire.splice(i,1)[0];(to==='A'?H:G).receive(JSON.parse(j));}else i++;H.step(1/60,ia);G.step(1/60,ib);if(now<6)continue;
    const p=S.P[S[key]],x=worldOf(S,p,seat).x+L.lead.x;t+=1/60;if(mode===0){I.x=0;if(t>.8){mode=1;t=0;id=p.id;start=x;I.x=x<25?1:-1;}}else if(mode===1){if(p.id!==id){mode=0;t=0;}else if(t>.6){mode=2;t=0;I.x=0;react+=Math.abs(x-start)>2;}}else{if(p.id!==id||S.phase!=='live'){mode=0;t=0;continue;}if(t<.3){low=high=x;}else{low=Math.min(low,x);high=Math.max(high,x);}if(t>1.1){total+=high-low;n++;mode=0;t=0;}}}}
  assert.ok(n>8,'enough stops '+n);assert.ok(total/n<.9,who+' drifts '+(total/n).toFixed(2));assert.ok(react>=n*.7,'and he answers right away');}
});
