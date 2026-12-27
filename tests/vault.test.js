import test from 'node:test';import assert from 'node:assert/strict';
import * as R from '../src/lib/myteamRules.js';import * as G from '../src/lib/myteamGame.js';import {library} from './library.js';import {skillsOf} from '../src/lib/court.js';
const seeded=(a=7)=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const card=(id,ovr,position,extra={})=>({id,ovr,rarity:R.rarityOf(ovr),player:{id:'x'+id,name:'N '+id,position,stats:{}},...extra});
test('every pack has odds that add to 100 and a known group',()=>{
 for(const pack of Object.values(R.PACK_TYPES)){
  for(const set of [pack.odds,pack.guarantee.odds])assert.ok(Math.abs(Object.values(set).reduce((a,b)=>a+b,0)-100)<1e-6,pack.id);
  assert.ok(R.PACK_GROUPS.some(([id])=>id===pack.group),pack.id);
  assert.ok(Object.entries(pack.guarantee.odds).every(([tier,odds])=>!odds||R.RARITY_ORDER.indexOf(tier)>=R.RARITY_ORDER.indexOf(pack.guarantee.min)),pack.id);
 }
});
test('series boosts change shots and defense',()=>{
 const base=card('a',85,'SG'),plain=skillsOf(base);
 assert.equal(G.shotSkill({...base,series:'deeprange'},'three')-G.shotSkill(base,'three'),7);
 assert.ok(skillsOf({...base,series:'deeprange'}).three>plain.three);
 const clamps=skillsOf({...base,series:'clamps'});assert.ok(Object.keys(plain).some(key=>clamps[key]>plain[key]),'Clamps helps on defense');
});
test('auto-pick finds the best legal five and never repeats a player',()=>{
 const cards=[card('pg',80,'PG'),card('g2',95,'PG'),card('sg',70,'SG'),card('sf',75,'SF'),card('pf',90,'PF'),card('c',85,'C')];
 const twin={...card('twin',99,'PF'),player:{...cards[4].player}};
 const lineup=R.bestLineup([...cards,twin]),used=Object.values(lineup);
 assert.equal(used.length,5);assert.equal(new Set(used).size,5);assert.ok(used.includes('twin')&&!used.includes('pf'));assert.ok(used.includes('g2')&&used.includes('pg'),'an extra point guard can play shooting guard');
 for(const [slot,id] of Object.entries(lineup))assert.ok(R.fitsPosition([...cards,twin].find(c=>c.id===id).player,slot));
 assert.deepEqual(R.bestLineup([]),{});
});
test('auto-sell never takes lineup, locked, foil or Emerald cards',()=>{
 const cards=[card('a',60,'PG'),card('b',60,'PG'),card('c',75,'SG'),card('d',85,'SF'),{...card('e',72,'C'),series:'clamps'}];
 assert.deepEqual(R.autoSellList(cards,{PG:'a'},['c']).map(c=>c.id),['b']);
 assert.deepEqual(R.autoSellList(cards,{},[],{tiers:['EMERALD','GALAXY']}),[]);
 const twins=[card('t1',60,'PG',{v:'same'}),card('t2',60,'PG',{v:'same'}),card('z',60,'C',{v:'other'})];
 assert.equal(R.autoSellList(twins,{},[],{duplicatesOnly:true}).length,1,'one copy is always kept');
});
test('climb, triples and the three-point contest',()=>{
 let run=G.emptyClimb();for(let i=0;i<9;i++)run=G.settleClimb(run,true).climb;assert.equal(run.floor,10);
 const top=G.settleClimb(run,true);assert.ok(R.PACK_TYPES[top.pack]);assert.equal(top.climb.floor,1);assert.equal(top.climb.clears,1);
 let lost=G.emptyClimb();lost=G.settleClimb({...lost,floor:4},false);assert.equal(lost.climb.floor,4);assert.equal(lost.climb.lives,2);assert.equal(G.settleClimb({floor:4,lives:1,best:3},false).climb.floor,1);
 const random=seeded(5),slots=['PG','SF','C'],five=G.buildOpponent(library,'pro',random,slots).map((c,i)=>({...c,id:'y'+i}));
 assert.equal(five.length,3);assert.equal(G.buildOpponent(library,G.FLOORS[2],random,slots).length,3);
 let max=0;for(let b=0;b<25;b++)max+=G.ballValue(b);assert.equal(max,30);
 assert.ok(G.contestRivals(library,random).every(r=>r.score>=0&&r.score<=30));assert.ok(G.contestChance(five[0],'perfect')>G.contestChance(five[0],'bad'));
});
