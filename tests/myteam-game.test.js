import test from 'node:test';
import assert from 'node:assert/strict';
import {LEVELS,SHOTS,TARGET,buildOpponent,createMatch,finishMatch,planCpu,playPossession,settleMatch,shotChance,timingGrade} from '../src/lib/myteamGame.js';
import {POSITIONS} from '../src/lib/myteamRules.js';

let seed=1;const random=()=>{seed=(seed*1664525+1013904223)%4294967296;return seed/4294967296;};
const pool=Array.from({length:530},(_,i)=>({id:'p'+i,name:'Player '+i,position:POSITIONS[i%5],overall:i<15?88-Math.floor(i/2):i<93?79-Math.floor((i-15)/8):Math.max(59,69-Math.floor((i-93)/40)),stats:{threePct:.36}}));
const team=ovr=>POSITIONS.map(slot=>({id:'you-'+slot,ovr,rarity:'GOLD',player:{id:'y'+slot,name:'You '+slot,position:slot,stats:{}}}));
const rate=(ovr,level,n=500)=>{let wins=0;for(let i=0;i<n;i++)if(finishMatch(createMatch(team(ovr),buildOpponent(pool,level,random),level,random),random).over==='you')wins++;return wins/n;};

test('opponents match their level and fill five positions',()=>{
 for(const level of Object.values(LEVELS))for(let n=0;n<20;n++){
  const cpu=buildOpponent(pool,level.id,random);
  assert.equal(new Set(cpu.map(card=>card.player.id)).size,5);
  assert.ok(Math.abs(cpu.reduce((sum,card)=>sum+card.ovr,0)/5-level.rating)<=4,level.id);
 }
});
test('a game always ends, and points match the box score',()=>{
 for(let n=0;n<200;n++){
  const end=finishMatch(createMatch(team(85),buildOpponent(pool,'pro',random),'pro',random),random);
  assert.ok(end.score[end.over]>=TARGET);assert.ok(end.score[end.over]<=TARGET+2);
  for(const side of ['you','cpu'])assert.equal(end[side].reduce((sum,card)=>sum+end.stats[card.id].pts,0),end.score[side]);
 }
});
test('better cards win more and harder levels are harder',()=>{
 assert.ok(rate(95,'pro')>rate(85,'pro')&&rate(85,'pro')>rate(74,'pro'));
 assert.ok(rate(85,'rookie')>rate(85,'legend')+.2);
});
test('timing, tired legs and reading the defense all change the shot',()=>{
 const match=createMatch(team(85),buildOpponent(pool,'pro',random),'pro',random);
 const chance=(timing,m=match)=>shotChance(m,'you',0,'mid',timing);
 assert.ok(chance('perfect')>chance('good')&&chance('good')>chance('ok')&&chance('ok')>chance('bad'));
 assert.ok(chance('ok',{...match,stamina:{...match.stamina,'you-PG':5}})<chance('ok'));
 assert.ok(shotChance(match,'cpu',0,'mid','ok',true)<shotChance(match,'cpu',0,'mid','ok',false));
 assert.deepEqual([0,.1,.3,.6].map(timingGrade),['perfect','good','ok','bad']);
});
test('the CPU tell is honest and a finished game cannot continue',()=>{
 const match=createMatch(team(85),buildOpponent(pool,'pro',random),'pro',random);
 for(let n=0;n<50;n++){const plan=planCpu(match,random);assert.ok(SHOTS[plan.shot]);assert.ok(Math.abs(Object.values(plan.tell).reduce((a,b)=>a+b,0)-100)<=2);}
 const done={...match,over:'you'};assert.equal(playPossession(done,{index:0,shot:'mid'},random),done);
});
test('rewards grow with streaks and every fifth win adds a pack',()=>{
 const first=settleMatch(null,'pro',true);assert.equal(first.credits,300);assert.equal(first.record.streak,1);
 assert.equal(settleMatch({wins:3,losses:0,streak:3,best:3},'pro',true).credits,390);
 assert.equal(settleMatch({wins:4,losses:1,streak:0,best:2},'pro',true).pack,'primetime');
 const loss=settleMatch({wins:4,losses:1,streak:4,best:4},'pro',false);assert.deepEqual([loss.record.streak,loss.record.best,loss.credits],[0,4,60]);
});
test('print win rates',()=>{for(const level of Object.keys(LEVELS))console.log(level,[76,84,90,96].map(ovr=>ovr+':'+Math.round(rate(ovr,level,300)*100)+'%').join('  '));});
