import test from 'node:test';import assert from 'node:assert/strict';
import * as R from '../src/lib/myteamRules.js';
import {library,seeded} from './library.js';
const total=odds=>Object.values(odds).reduce((a,b)=>a+b,0),rank=R.rarityRank;
test('there are packs for every team, era and theme, and none left over from before',()=>{
 const packs=Object.values(R.PACK_TYPES);assert.ok(packs.length>=55);assert.equal(packs.filter(p=>p.group==='teams').length,30);for(const [id] of R.PACK_GROUPS)assert.ok(packs.some(p=>p.group===id),id);
 for(const old of ['pro','elite','scouting','legends','legendchance','perfect99','primetime','galaxy','newyears','christmas','christmascheer','sharpshooter','rimrattlers'])assert.equal(R.PACK_TYPES[old],undefined,old);
 assert.equal(new Set(packs.map(p=>p.name)).size,packs.length);
});
test('every pack’s odds add up to 100, guarantee what they say, and only show what can really come out',()=>{
 for(const pack of Object.values(R.PACK_TYPES))for(const boost of [1,2,5]){
  for(const which of ['odds','guarantee']){const real=R.realOdds(library,pack.id,which,boost);assert.ok(Math.abs(total(real)-100)<.05,pack.id+' '+which+' '+total(real));const shelf=R.shelfOf(library,pack.id);for(const [name,value] of Object.entries(real))if(value)assert.ok(shelf[name].length,pack.id+' '+name);}
  const sure=R.realOdds(library,pack.id,'guarantee',boost);for(const [name,value] of Object.entries(sure))if(value)assert.ok(rank(name)>=rank(pack.guarantee.min),pack.id);
 }
});
test('packs keep their promises: size, guarantee, theme, and no player twice',()=>{
 const random=seeded(11);for(const pack of Object.values(R.PACK_TYPES))for(let n=0;n<40;n++){
  const cards=R.openVaultPack(library,pack.id,{random});assert.equal(cards.length,pack.count,pack.id);assert.ok(rank(cards[0].rarity)>=rank(pack.guarantee.min),pack.id);assert.equal(new Set(cards.map(c=>c.player.id)).size,cards.length);
  for(const card of cards){if(pack.only)assert.ok(pack.only(card,library),pack.id+' '+card.id);if(pack.positions)assert.ok(pack.positions.includes(card.player.position));if(card.series){assert.ok(rank(card.rarity)>=2);if(pack.series)assert.ok(pack.series.ids.includes(card.series));}}
  if(pack.series?.first)assert.ok(cards[0].series,pack.id);if(pack.slots)assert.deepEqual(cards.map(c=>c.player.position),pack.slots);
 }
});
test('what comes out matches the odds on the screen',()=>{
 const random=seeded(5),seen={};let n=0;for(let i=0;i<5000;i++)for(const card of R.openVaultPack(library,'tipoff',{random}).slice(1)){seen[card.rarity]=(seen[card.rarity]||0)+1;n++;}
 for(const [name,value] of Object.entries(R.realOdds(library,'tipoff')))assert.ok(Math.abs((seen[name]||0)/n*100-value)<1.2,name);
});
test('no pack is a money machine, and none is a robbery',()=>{
 const random=seeded(9);for(const pack of Object.values(R.PACK_TYPES)){let back=0;const N=250;for(let i=0;i<N;i++)for(const card of R.openVaultPack(library,pack.id,{random}))back+=R.sellCardValue(card.ovr);const share=back/N/pack.cost;assert.ok(share<.92&&share>.08,pack.id+' '+share.toFixed(2));}
});
test('boosted odds raise the top tiers and still add up to 100',()=>{
 for(const pack of Object.values(R.PACK_TYPES))for(const boost of [1,1.5,3,5,99])for(const odds of [pack.odds,pack.guarantee.odds]){const next=R.boostOdds(odds,boost);assert.ok(Math.abs(total(next)-100)<.02,pack.id+' x'+boost);assert.ok(Object.values(next).every(v=>v>=0));for(const name of R.RARITY_ORDER.slice(R.rarityRank('GLACIER')))assert.ok(next[name]>=odds[name]-1e-9);}
});
test('duplicates are the same season and the same foil, not just the same player',()=>{
 const first=R.openVaultPack(library,'tipoff',{random:()=>.4}),owned=new Set(first.map(R.cardKey));assert.ok(R.openVaultPack(library,'tipoff',{random:()=>.4,owned}).every(c=>c.isDuplicate));
 const jordan=library.people.get('michaeljordan');assert.notEqual(R.cardKey(jordan[0]),R.cardKey(jordan[1]));assert.notEqual(R.cardKey(jordan[0]),R.cardKey({...jordan[0],series:'clamps'}));
});
test('lineups only take players who fit, and never the same man twice',()=>{
 assert.equal(R.fitsPosition({position:'PG'},'PG'),true);assert.equal(R.fitsPosition({position:'C'},'PG'),false);const next=R.assignCardToLineup({PG:'a',SG:'b',SF:null},'a','SG');assert.deepEqual([next.PG,next.SG],[null,'a']);assert.equal(R.canSellCard('a',next),false);assert.equal(R.canSellCard('b',next),true);
 const [x,y]=library.people.get('kobebryant').map((c,i)=>({...c,id:'k'+i}));assert.equal(R.clashIn({SG:'k0'},[x,y],y,'SF'),true);assert.equal(R.clashIn({SG:'k0'},[x,y],y,'SG'),false);
});
test('packs are free for testers and developers during the beta',()=>{for(const [id,pack] of Object.entries(R.PACK_TYPES)){assert.equal(R.packCostFor(id,'tester'),0);assert.equal(R.packCostFor(id,'developer'),0);assert.equal(R.packCostFor(id,'public'),pack.cost);}});
