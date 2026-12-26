import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS,buildOpponent,settleMatch,timingGrade} from '../src/lib/myteamGame.js';
import {POSITIONS} from '../src/lib/myteamRules.js';

let seed=1;const random=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
const pool=Array.from({length:530},(_,i)=>({id:'p'+i,name:'Player '+i,position:POSITIONS[i%5],overall:i<15?88-Math.floor(i/2):i<93?79-Math.floor((i-15)/8):Math.max(59,69-Math.floor((i-93)/40)),stats:{threePct:.36}}));

test('opponents match their level and fill five positions',()=>{
 for(const level of Object.values(LEVELS))for(let n=0;n<20;n++){
  const cpu=buildOpponent(pool,level.id,random);
  assert.equal(new Set(cpu.map(card=>card.player.id)).size,5);
  assert.ok(Math.abs(cpu.reduce((sum,card)=>sum+card.ovr,0)/5-level.rating)<=4,level.id);
 }
});
test('a clean release is graded perfect and a bad one is not',()=>{assert.deepEqual([0,.1,.3,.6].map(timingGrade),['perfect','good','ok','bad']);});
test('rewards grow with streaks and every fifth win adds a pack',()=>{
 const first=settleMatch(null,'pro',true);assert.equal(first.credits,300);assert.equal(first.record.streak,1);
 assert.equal(settleMatch({wins:3,losses:0,streak:3,best:3},'pro',true).credits,390);
 assert.equal(settleMatch({wins:4,losses:1,streak:0,best:2},'pro',true).pack,'primetime');
 const loss=settleMatch({wins:4,losses:1,streak:4,best:4},'pro',false);assert.deepEqual([loss.record.streak,loss.record.best,loss.credits],[0,4,60]);
});
