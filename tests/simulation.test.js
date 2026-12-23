import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateWeek,calculateLockInScores,scoreGamePick,scheduleMatchups} from '../src/lib/simulation.js';
import {seedPlayers} from '../src/data/players.js';

const profile={ppg:20,rpg:7,apg:5,spg:1,bpg:.5,topg:2,threes:2,minutes:34,usage:.24,trueShooting:.57,overall:82,baseInjuryRisk:.02};

test('weekly simulation returns finite player-game logs and injury records',()=>{
 const entries=[
  {ownerId:'manager-a',slot:'PG',playerId:'test-p1',player:{id:'test-p1',name:'Test Guard',position:'PG',stats:profile}},
  {ownerId:'manager-b',slot:'C',playerId:'test-p2',player:{id:'test-p2',name:'Test Big',position:'C',stats:profile}}
 ];
 const r=simulateWeek(entries,{pts:1,reb:1.2,ast:1.5,stl:3,blk:3,tov:-1},'points',{});
 assert.ok(Array.isArray(r.logs));
 assert.ok(r.logs.length>=6);
 for(const log of r.logs){
  assert.equal(typeof log.fantasyPoints,'number');
  assert.ok(Number.isFinite(log.fantasyPoints));
  assert.ok(log.minutes>=0);
  assert.ok(log.pts>=0&&log.reb>=0&&log.ast>=0);
 }
 assert.ok(Array.isArray(r.injuries));
});

test('Lock-In counts only the selected played performance for a player',()=>{
 const result={logs:[
  {ownerId:'a',playerId:'p1',gameNumber:1,played:true,fantasyPoints:18},
  {ownerId:'a',playerId:'p1',gameNumber:2,played:true,fantasyPoints:31},
  {ownerId:'a',playerId:'p2',gameNumber:1,played:true,fantasyPoints:14}
 ]};
 assert.deepEqual(calculateLockInScores(result,{p1:2,p2:1}),{a:45});
});

test('Game Pick counts only the selected game for each player',()=>{
 const result={logs:[
  {ownerId:'a',playerId:'p1',gameNumber:1,played:true,fantasyPoints:18},
  {ownerId:'a',playerId:'p1',gameNumber:2,played:true,fantasyPoints:31},
  {ownerId:'a',playerId:'p2',gameNumber:1,played:false,fantasyPoints:0},
  {ownerId:'a',playerId:'p2',gameNumber:2,played:true,fantasyPoints:22}
 ]};
 assert.deepEqual(scoreGamePick(result,{p1:1,p2:2}),{a:40});
});

test('round robin schedule never creates self-matchups or repeats a team in a week',()=>{
 const ids=['a','b','c','d','e','f','g','h'];
 for(let week=1;week<=14;week++){
  const pairs=scheduleMatchups(ids,week);
  const flat=pairs.flatMap(p=>[p.home,p.away]);
  assert.equal(flat.length,ids.length);
  assert.equal(new Set(flat).size,ids.length);
  for(const pair of pairs)assert.notEqual(pair.home,pair.away);
 }
});

test('illustrative draft pool has enough unique players for a full multi-manager draft',()=>{
 assert.ok(seedPlayers.length>=120);
 const ids=seedPlayers.map(p=>p.id);
 assert.equal(new Set(ids).size,ids.length);
 const names=seedPlayers.map(p=>p.name.toLowerCase());
 assert.equal(new Set(names).size,names.length);
});
