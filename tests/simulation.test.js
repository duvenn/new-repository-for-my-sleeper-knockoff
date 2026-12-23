import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateWeek,scheduleMatchups} from '../src/lib/simulation.js';

const profile={ppg:20,rpg:7,apg:5,spg:1,bpg:.5,topg:2,fppg:38,overall:82,usage:.24,trueShooting:.57,minutes:34,baseInjuryRisk:.02};
test('weekly simulation returns player game logs and finite fantasy scores',()=>{
 const entries=[{ownerId:'manager-a',slot:'PG',player:{id:'test-p1',name:'Test Guard',position:'PG',stats:profile}},{ownerId:'manager-b',slot:'C',player:{id:'test-p2',name:'Test Big',position:'C',stats:profile}}];
 const r=simulateWeek(entries,{pts:1,reb:1.2,ast:1.5,stl:3,blk:3,tov:-1},'points',{});
 assert.ok(Array.isArray(r.logs));
 assert.ok(r.logs.length>=2);
 for(const log of r.logs){assert.equal(typeof log.fantasyPoints,'number');assert.ok(Number.isFinite(log.fantasyPoints));}
});
test('round-robin pairing does not pair a manager with themselves',()=>{
 const ids=['a','b','c','d','e','f','g','h'];
 for(let week=1;week<=8;week++){
  const pairs=scheduleMatchups(ids,week);
  for(const pair of pairs){assert.notEqual(pair.home,pair.away);}
 }
});
