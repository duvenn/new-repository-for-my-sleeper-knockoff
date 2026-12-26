import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateGame,simulateWeek,simulateMatchupOdds} from './simulation.js';

const scoring={pts:1,reb:1.2,oreb:0,dreb:0,ast:1.5,stl:3,blk:3,tov:-1,doubleDouble:0,tripleDouble:0,tech:-1,flagrant:0,pf:0,fgm:0,fga:0,fgmiss:0,ftm:0,ftmiss:0,fta:0,three:0,threeAtt:0,threeMiss:0};
const player=(id,overrides={})=>({id,name:id,position:'G',stats:{ppg:22,rpg:5,apg:6,spg:1.1,bpg:.4,topg:2.5,minutes:34,usage:.27,trueShooting:.59,threes:2.4,threeAtt:6.5,fgm:8,fga:18,ftm:3.6,fta:4.5},...overrides});

test('players marked OUT never receive an active simulated box score',()=>{
 const result=simulateGame([{ownerId:'team-a',playerId:'out-player',player:player('out-player',{injuryStatus:'OUT'})}],scoring);
 assert.equal(result.logs.length,1);
 assert.equal(result.logs[0].played,false);
 assert.equal(result.logs[0].fantasyPoints,0);
});

test('players without verified season stats do not receive generated box scores',()=>{
 const noStats=player('no-stats',{stats:{ppg:0,rpg:0,apg:0,spg:0,bpg:0,topg:0,minutes:0,statsAvailable:false}});
 const result=simulateGame([{ownerId:'team-a',playerId:'no-stats',player:noStats}],scoring);
 assert.equal(result.logs.length,1);
 assert.equal(result.logs[0].played,false);
 assert.equal(result.logs[0].fantasyPoints,0);
 assert.equal(result.logs[0].injury.status,'NO SEASON STATS');
});

test('simulated shooting box scores remain mathematically consistent',()=>{
 const entries=Array.from({length:30},(_,i)=>({ownerId:'team-a',playerId:'p'+i,player:player('p'+i)}));
 const result=simulateGame(entries,scoring);
 for(const log of result.logs){
  assert.ok(log.fga>=log.threeAtt);
  assert.ok(log.fga>=log.fgm);
  assert.ok(log.threeAtt>=log.threes);
  assert.ok(log.fta>=log.ftm);
  assert.equal(log.fgmiss,log.fga-log.fgm);
  assert.equal(log.threeMiss,log.threeAtt-log.threes);
  assert.equal(log.ftmiss,log.fta-log.ftm);
  assert.equal(log.pts,2*(log.fgm-log.threes)+3*log.threes+log.ftm);
 }
});

test('weekly simulation produces three or four game slots per healthy player',()=>{
 const result=simulateWeek([{ownerId:'team-a',playerId:'p1',player:player('p1')}],scoring);
 assert.ok([3,4].includes(result.logs.length));
 assert.ok(result.logs.every((log,index)=>log.gameNumber===index+1));
});

test('matchup win probabilities total 100 percent',()=>{
 const a=[{ownerId:'a',playerId:'a1',player:player('a1')}];
 const b=[{ownerId:'b',playerId:'b1',player:player('b1',{stats:{ppg:12,rpg:3,apg:2,minutes:24,usage:.16,trueShooting:.52}})}];
 const result=simulateMatchupOdds(a,b,scoring,80,'points');
 const total=result.teamAWinProbability+result.teamBWinProbability+result.tieProbability;
 assert.ok(Math.abs(total-100)<1e-8);
 assert.equal(result.runs,80);
});

test('all-draw matchup simulations allocate probability only to the draw segment',()=>{
 const result=simulateMatchupOdds([],[],scoring,40,'points');
 assert.equal(result.teamAWinProbability,0);
 assert.equal(result.teamBWinProbability,0);
 assert.equal(result.tieProbability,100);
 assert.equal(result.teamAWinProbability+result.teamBWinProbability+result.tieProbability,100);
});

test('an already locked Lock-In result stays fixed in matchup projections',()=>{
 const a=[{ownerId:'a',playerId:'a1',player:player('a1')}];
 const b=[{ownerId:'b',playerId:'b1',player:player('b1')}];
 const current=[{ownerId:'a',playerId:'a1',gameNumber:2,played:true,fantasyPoints:41.5}];
 const result=simulateMatchupOdds(a,b,scoring,60,'lock_in',{a1:2},{},{},{},current);
 assert.equal(result.averageTeamA,41.5);
});