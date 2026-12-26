import test from 'node:test';import assert from 'node:assert/strict';
import {LEVELS,buildOpponent,settleMatch,timingGrade} from '../src/lib/myteamGame.js';import {PACK_TYPES} from '../src/lib/myteamRules.js';import {library,seeded} from './library.js';
test('opponents match their level, fill five positions and never repeat a player',()=>{
 const random=seeded(3);for(const level of Object.values(LEVELS))for(let n=0;n<25;n++){const cpu=buildOpponent(library,level.id,random);assert.equal(cpu.length,5);assert.equal(new Set(cpu.map(c=>c.player.id)).size,5);assert.ok(cpu.label);assert.ok(Math.abs(cpu.reduce((sum,c)=>sum+c.ovr,0)/5-level.rating)<=4,level.id);}
});
test('a clean release is graded perfect and a bad one is not',()=>{assert.deepEqual([0,.1,.3,.6].map(timingGrade),['perfect','good','ok','bad']);});
test('rewards grow with streaks and every fifth win adds a pack that exists',()=>{
 const first=settleMatch(null,'pro',true);assert.equal(first.credits,300);assert.equal(first.record.streak,1);assert.equal(settleMatch({wins:3,losses:0,streak:3,best:3},'pro',true).credits,390);
 const fifth=settleMatch({wins:4,losses:1,streak:0,best:2},'pro',true);assert.ok(PACK_TYPES[fifth.pack]);const loss=settleMatch({wins:4,losses:1,streak:4,best:4},'pro',false);assert.deepEqual([loss.record.streak,loss.record.best,loss.credits],[0,4,60]);
});
