import test from 'node:test';import assert from 'node:assert/strict';
import * as C from '../src/lib/court.js';
const seeded=(a=7)=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const five=(ovr,n=5)=>['PG','SG','SF','PF','C'].filter((_,i)=>n===5||i%2===0).map((position,i)=>({id:position+i+ovr,ovr,player:{id:position,name:position,position,stats:{}}}));
const play=(a,b,extra={})=>C.simCourt(C.createCourt({you:five(a,extra.n),cpu:five(b,extra.n),sharp:.6,mateSharp:.6,...extra}));
test('every game finishes at the target and the box score adds up',()=>{
 const random=seeded(11);
 for(const options of [{},{n:3,target:11},{mods:['moon','turbo','fourpoint','hothand','bighead']}])for(let i=0;i<14;i++){
  const s=play(85,85,{...options,random}),target=options.target||15,best=Math.max(s.score.you,s.score.cpu);
  assert.equal(s.phase,'over');assert.notEqual(s.over.why,'time','no game gets stuck');assert.ok(best>=target&&best<=target+3,String(best));
  for(const side of ['you','cpu'])assert.equal(s.P.reduce((sum,p,k)=>sum+(p.side===side?s.stats[k].pts:0),0),s.score[side]);
  assert.ok(s.stats.every(row=>row.made<=row.shots));
 }
});
test('better cards and a duller CPU both win more',()=>{
 const random=seeded(5),rate=(a,b,extra)=>{let wins=0;for(let i=0;i<40;i++)wins+=play(a,b,{...extra,random}).over.winner==='you';return wins/40;};
 assert.ok(rate(92,82)>.7);assert.ok(rate(82,92)<.3);assert.ok(rate(85,85,{sharp:.1})>rate(85,85,{sharp:.95})+.3);
});
test('nobody leaves the floor or turns into NaN',()=>{
 const s=C.createCourt({you:five(85),cpu:five(85),random:seeded(3)});let steps=0;
 while(s.phase!=='over'&&steps++<12000){C.stepCourt(s,1/60,{x:Math.sin(steps/40),y:Math.cos(steps/55),shoot:steps%90<30,pass:steps%130===0,move:steps%170===0,steal:steps%60===0,jump:steps%75===0,swap:steps%200===0});for(const p of s.P)assert.ok(p.x>=-1&&p.x<=51&&p.y>=-1&&p.y<=48,`${p.x},${p.y}`);}
 assert.ok(s.events.some(event=>event.kind==='shot'));
});
test('timing and a hand in your face change the shot',()=>{
 const s=C.createCourt({you:five(85),cpu:five(85),random:seeded(2)}),p=s.P[0],at={x:25,y:22};
 const chance=(timing,contest)=>C.makeChance(s,p,{timing,contest,at});
 assert.ok(chance('perfect',0)>chance('good',0)&&chance('good',0)>chance('ok',0)&&chance('ok',0)>chance('bad',0));assert.ok(chance('good',0)>chance('good',1));
 assert.equal(C.gradeOf(p,C.METER),'perfect');assert.equal(C.gradeOf(p,.3),'bad');
});
test('online, the server decides whether the shot goes in',()=>{
 for(const made of [true,false]){
  const s=C.createCourt({you:five(85),cpu:five(60),first:'you',moment:true,resolve:true,random:seeded(9)});let told=false;
  for(let i=0;i<4000&&s.phase!=='over';i++){C.stepCourt(s,1/60,{x:0,y:0,shoot:i>70&&i<118});if(!told&&s.events.some(event=>event.kind==='shot')){told=true;C.setResult(s,made);}}
  assert.ok(told);assert.equal(s.score.you>0,made);
 }
});
