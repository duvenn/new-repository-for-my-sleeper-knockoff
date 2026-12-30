import test from 'node:test';import assert from 'node:assert/strict';
import {createCourt,stepCourt,worldOf} from '../src/lib/court.js';
import {hostGame,joinGame,pack} from '../src/lib/netplay.js';
const men=(n,ovr,tag)=>['PG','SF','C','SG','PF'].slice(0,n).map((position,i)=>({id:tag+i,ovr,player:{id:tag+i,name:position,position,stats:{}}}));
const make=(n=3,target=11,full=true)=>createCourt({you:men(n,85,'a'),cpu:men(n,85,'b'),target,sharp:.6,mateSharp:.6,full,crew:true});
// One device runs it, the others each have one player. The network is pretend, with a real delay.
function room(seats,{n=3,target=11,ping=.09,full=true}={}){
 const wire=[],R={now:0,down:new Set(),sim:make(n,target,full),seats,inputs:new Map(),games:new Map(),links:new Map()};
 const push=(from,m)=>{const text=JSON.stringify(m);for(const to of seats)if(to!==from&&!R.down.has(to)&&!R.down.has(from))wire.push({to,at:R.now+ping/2,text});};
 for(const id of seats){const game=make(n,target,full);R.games.set(id,game);R.inputs.set(id,{x:0,y:0});R.links.set(id,id===seats[0]?hostGame({sim:R.sim,game,crew:{me:id,seats},send:m=>push(id,m)}):joinGame({game,seat:R.sim.P[id].side,you:id,send:m=>push(id,m)}));}
 R.watch=make(n,target,full);R.watcher=joinGame({game:R.watch,watch:true,delay:.4,send(){}});
 R.run=(seconds,each)=>{for(const end=R.now+seconds;R.now<end;){R.now+=1/60;while(wire.length&&wire[0].at<=R.now){const {to,text}=wire.shift(),m=JSON.parse(text);R.links.get(to).receive(m);if(to===seats[1])R.watcher.receive(m);}each?.(R);for(const id of seats)if(!R.down.has(id)||id===seats[0])R.links.get(id).step(1/60,R.inputs.get(id));R.watcher.step(1/60,{});}return R;};return R;
}
const play=R=>{for(const id of R.seats){const s=R.games.get(id),me=s.P[id],i=R.inputs.get(id),ball=s.phase==='live'&&s.ball.s==='held'&&s.ball.h===id;i.x=0;i.y=ball?s.clear?1:-1:0;i.shoot=ball&&!s.clear&&(me.shot?.kind==='jump'?me.shot.t<me.shot.dur*.8:worldOf(s,me,me.side).y<20);
 // Nobody else is going to get it for him.
 if(s.ball.s==='loose'){const to=s.ball.to||s.ball,b=worldOf(s,to,me.side),m=worldOf(s,me,me.side),d=Math.hypot(b.x-m.x,b.y-m.y)||1;i.x=(b.x-m.x)/d;i.y=(b.y-m.y)/d;}}};
test('four people and two CPUs finish one game and agree on it',()=>{
 const R=room([0,2,3,5]);R.run(420,r=>{if(r.sim.phase!=='over')play(r);});assert.equal(R.sim.phase,'over');
 for(const s of [...R.games.values(),R.watch]){assert.equal(s.phase,'over');assert.deepEqual(s.score,R.sim.score);assert.deepEqual(s.stats.map(q=>q.pts),R.sim.stats.map(q=>q.pts));}
});
test('everybody moves his own player and nobody else’s',()=>{
 const R=room([0,1,3,4]);R.run(6);for(const id of R.seats){const mine=()=>worldOf(R.sim,R.sim.P[id],R.sim.P[id].side);let moved=false;for(let k=0;k<8&&!moved;k++){const a=mine(),way=a.x<25?1:-1;R.inputs.get(id).x=way;R.run(.7);const b=mine();moved=Math.sign(b.x-a.x)===way&&Math.abs(b.x-a.x)>2;R.inputs.get(id).x=0;R.run(.4);}assert.ok(moved,'seat '+id);assert.equal(R.games.get(id)[R.sim.P[id].side==='you'?'ctrl':'ctrl2'],id);}
});
test('when somebody drops, the CPU has his man until he comes back',()=>{
 const R=room([0,1,4],{target:99});R.run(7);assert.equal(R.links.get(0).status.kind,'live');R.down.add(4);R.run(5);assert.deepEqual(R.links.get(0).present,[0,1]);assert.equal(R.links.get(0).status.kind,'live');const p=R.sim.P[4],from={x:p.x,y:p.y};let far=0;R.run(6,()=>{far=Math.max(far,Math.hypot(p.x-from.x,p.y-from.y));});assert.ok(far>3,'he keeps playing');
 R.down.delete(4);R.run(3);assert.deepEqual(R.links.get(0).present,[0,1,4]);assert.equal(R.links.get(4).status.kind,'live');
});
test('a game with somebody who never shows up still starts',()=>{const R=room([0,1,3]);R.down.add(3);R.run(7);assert.equal(R.links.get(0).status.kind,'wait');assert.deepEqual(R.links.get(0).status.missing,[3]);R.run(8);assert.equal(R.links.get(0).status.kind,'live');});
test('alone it starts right away, and one basket works too',()=>{const R=room([0],{n:1,target:5,full:false});R.watcher.step=()=>{};R.run(5);assert.equal(R.links.get(0).status.kind,'live');R.run(400,r=>{if(r.sim.phase!=='over')play(r);});assert.equal(R.sim.phase,'over');assert.deepEqual(R.games.get(0).score,R.sim.score);});
test('one on one on half a court looks the same from both sides',()=>{const R=room([0,1],{n:1,target:7,full:false});R.run(300,r=>{if(r.sim.phase!=='over')play(r);if(r.now>8&&r.sim.phase==='live'&&Math.random()<.02)for(const p of R.games.get(1).P)assert.ok(p.y<60,'nobody is on a half that isn’t there');});assert.equal(R.sim.phase,'over');assert.deepEqual(R.games.get(1).score,R.sim.score);});
test('ten people’s picture is still small',()=>{const s=make(5);for(let i=0;i<600;i++)stepCourt(s,1/60,[]);assert.ok(JSON.stringify(pack(s)).length<2300);});
