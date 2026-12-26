import test from 'node:test';import assert from 'node:assert/strict';
import * as R from '../src/lib/myteamRules.js';import * as G from '../src/lib/myteamGame.js';import {LEGENDS} from '../src/data/legends.js';
const seeded=(a=7)=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const pool=Array.from({length:530},(_,i)=>({id:'p'+i,name:'Player '+String.fromCharCode(65+i%26)+String.fromCharCode(65+Math.floor(i/26)),position:R.POSITIONS[i%5],team:'BOS',overall:Math.max(55,88-Math.floor(i/14)),stats:{}}));
const card=(id,ovr,position,extra={})=>({id,ovr,rarity:R.rarityOf(ovr),player:{id:'x'+id,name:'N '+id,position,stats:{}},...extra});
test('every pack has odds that add to 100 and a known group',()=>{
 for(const pack of Object.values(R.PACK_TYPES)){
  for(const set of [pack.odds,pack.guarantee.odds])assert.equal(Object.values(set).reduce((a,b)=>a+b,0),100,pack.id);
  assert.ok(R.PACK_GROUPS.some(([id])=>id===pack.group),pack.id);
  assert.ok(Object.entries(pack.guarantee.odds).every(([tier,odds])=>!odds||R.RARITY_ORDER.indexOf(tier)>=R.RARITY_ORDER.indexOf(pack.guarantee.min)),pack.id);
 }
});
test('legends are unique, high rated, and only come from legend packs',()=>{
 assert.equal(LEGENDS.length,51);assert.equal(new Set(LEGENDS.map(p=>p.id)).size,51);assert.ok(LEGENDS.every(p=>p.overall>=90&&R.POSITIONS.includes(p.position)));
 const random=seeded();
 for(let i=0;i<200;i++){assert.ok(R.openVaultPack(pool,LEGENDS,'legends',{random}).every(c=>c.series==='legend'&&['DIAMOND','GALAXY'].includes(c.rarity)));assert.ok(R.openVaultPack(pool,LEGENDS,'elite',{random}).every(c=>c.series!=='legend'));}
 let hits=0;for(let i=0;i<4000;i++)hits+=R.openVaultPack(pool,LEGENDS,'legendchance',{random})[0].series==='legend';assert.ok(Math.abs(hits/4000-.3)<.03,String(hits/4000));
});
test('promised series cards always arrive',()=>{
 const random=seeded(3);
 for(let i=0;i<300;i++){assert.equal(R.openVaultPack(pool,LEGENDS,'frostbite',{random})[0].series,'frostbite');assert.equal(R.openVaultPack(pool,LEGENDS,'sharpshooter',{random})[0].series,'deeprange');assert.ok(['rimrattler','clamps'].includes(R.openVaultPack(pool,LEGENDS,'rimrattlers',{random})[0].series));}
 assert.ok(R.openVaultPack(pool,LEGENDS,'scouting',{random}).filter(c=>['BRONZE','SILVER'].includes(c.rarity)).every(c=>!c.series));
});
test('series boosts change shots and defense',()=>{
 const base=card('a',85,'SG'),cpu=[card('d',85,'SG')];
 assert.equal(G.shotSkill({...base,series:'deeprange'},'three')-G.shotSkill(base,'three'),7);
 const m=(you,them)=>G.shotChance(G.createMatch([you],[them],'pro',()=>0),'you',0,'drive');
 assert.ok(m(base,{...cpu[0],series:'clamps'})<m(base,cpu[0]));
});
test('auto-pick finds the best legal five and never repeats a player',()=>{
 const cards=[card('pg',80,'PG'),card('g2',95,'PG'),card('sg',70,'SG'),card('sf',75,'SF'),card('pf',90,'PF'),card('c',85,'C')];
 const twin={...card('twin',99,'PF'),player:{...cards[4].player}};
 const lineup=R.bestLineup([...cards,twin]),used=Object.values(lineup);
 assert.equal(used.length,5);assert.equal(new Set(used).size,5);assert.ok(used.includes('twin')&&!used.includes('pf'));assert.ok(used.includes('g2')&&used.includes('pg'),'an extra point guard can play shooting guard');
 for(const [slot,id] of Object.entries(lineup))assert.ok(R.fitsPosition([...cards,twin].find(c=>c.id===id).player,slot));
 assert.deepEqual(R.bestLineup([]),{});
});
test('auto-sell never takes lineup, locked, special or Gold cards',()=>{
 const cards=[card('a',60,'PG'),card('b',60,'PG'),card('c',75,'SG'),card('d',85,'SF'),{...card('e',72,'C'),series:'clamps'}];
 assert.deepEqual(R.autoSellList(cards,{PG:'a'},['c']).map(c=>c.id),['b']);
 assert.deepEqual(R.autoSellList(cards,{},[],{tiers:['GOLD','GALAXY']}),[]);
 const twins=[card('t1',60,'PG'),{...card('t2',60,'PG'),player:card('t1',60,'PG').player},card('z',60,'C')];
 assert.equal(R.autoSellList(twins,{},[],{duplicatesOnly:true}).length,1,'one copy is always kept');
});
test('the gallery lists every standard card and every legend once',()=>{
 const rows=R.buildGallery(pool,LEGENDS);assert.equal(new Set(rows.map(r=>r.id)).size,rows.length);assert.equal(rows.filter(r=>r.series==='legend').length,51);assert.ok(rows.length>700,String(rows.length));
});
test('climb, triples and the three-point contest',()=>{
 let run=G.emptyClimb();for(let i=0;i<9;i++)run=G.settleClimb(run,true).climb;assert.equal(run.floor,10);
 const top=G.settleClimb(run,true);assert.equal(top.pack,'galaxy');assert.equal(top.climb.floor,1);assert.equal(top.climb.clears,1);
 let lost=G.emptyClimb();lost=G.settleClimb({...lost,floor:4},false);assert.equal(lost.climb.floor,4);assert.equal(lost.climb.lives,2);assert.equal(G.settleClimb({floor:4,lives:1,best:3},false).climb.floor,1);
 const random=seeded(5),slots=['PG','SF','C'],five=G.buildOpponent(pool,'pro',random,slots).map((c,i)=>({...c,id:'y'+i}));
 const done=G.finishMatch(G.createMatch(five,G.buildOpponent(pool,G.FLOORS[2],random,slots),G.FLOORS[2],random,11),random);assert.ok(done.over&&Math.max(done.score.you,done.score.cpu)>=11&&Math.max(done.score.you,done.score.cpu)<=13);
 let max=0;for(let b=0;b<25;b++)max+=G.ballValue(b);assert.equal(max,30);
 assert.ok(G.contestRivals(pool,random).every(r=>r.score>=0&&r.score<=30));assert.ok(G.contestChance(five[0],'perfect')>G.contestChance(five[0],'bad'));
});
