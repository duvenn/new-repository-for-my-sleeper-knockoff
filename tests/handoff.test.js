import test from 'node:test';import assert from 'node:assert/strict';
import * as W from '../src/lib/wager.js';import * as P from '../src/lib/createdPlayers.js';
import * as R from '../src/lib/road.js';import {createCourt,simCourt} from '../src/lib/court.js';
test('created players are kept inside limits',()=>{
 const p=P.makeCreated({name:'  Kev   Duvenn ',overall:400,number:-4,position:'QB',type:'nope',age:3,id:'../x'});
 assert.deepEqual([p.name,p.overall,p.number,p.position,p.type,p.age],['Kev Duvenn',90,0,'PG','scorer',19]);assert.match(p.id,/^created-/);assert.equal(p.stats.statsAvailable,false,'made-up numbers are never shown as real NBA stats');
});
const game=(extra)=>({id:'1',starts_at:new Date(Date.now()+36e5).toISOString(),state:'pre',home:'BOS',away:'LAL',home_score:null,away_score:null,home_record:'20-8',away_record:'9-20',...extra});
test('wager picks use the real schedule and settle only on a real final',()=>{
 assert.ok(W.homeChance(game())>.6&&W.homeChance(game())<=.94);assert.ok(W.homeChance(game({home_record:null,away_record:null}))>.5,'home court only');
 assert.ok(W.canPick(game()));assert.ok(!W.canPick(game({state:'in'})));assert.ok(!W.canPick(game({starts_at:new Date(Date.now()-1e3).toISOString()})));
 const slip={id:'s',real:true,gameId:'1',startsAt:game().starts_at,team:'BOS',stake:100,potential:140,status:'open',payout:0},data={credits:900,slips:[slip]};
 assert.equal(W.settleWager(data,[game()]),data);assert.equal(W.settleWager(data,[game({state:'in',home_score:80,away_score:60})]),data);
 const won=W.settleWager(data,[game({state:'post',home_score:110,away_score:99})]);assert.deepEqual([won.credits,won.slips[0].status],[1040,'won']);assert.equal(W.settleWager(won,[game({state:'post',home_score:110,away_score:99})]),won,'paid once');
 const lost=W.settleWager(data,[game({state:'post',home_score:90,away_score:99})]);assert.deepEqual([lost.credits,lost.slips[0].status],[900,'lost']);
});
test('old wager slips and credits survive the change',()=>{
 const old=W.loadWager({credits:640,slips:[{id:'x',status:'won',stake:50,payout:80},{id:'y',status:'open',stake:60}]}),now=W.settleWager(old,[]);
 assert.equal(now.credits,700);assert.equal(now.slips[0].status,'won');assert.equal(now.slips[1].status,'refunded');assert.equal(W.loadWager(null).credits,1000);
});
test('a whole Road game played live keeps score, saves between quarters and finishes',()=>{
 const pool=Array.from({length:60},(_,i)=>({id:'p'+i,name:'Player '+i,team:'BOS',position:['PG','SG','SF','PF','C'][i%5],overall:62+i%12,stats:{}}));
 const save=R.startCareer({name:'Kev Duvenn',position:'SF'});
 let game=R.createGame(save);const fives=R.fivesFor(save,game,pool);assert.equal(fives.you.length,5);assert.equal(fives.cpu.length,5);assert.equal(fives.you[fives.me].player.name,'Kev Duvenn');assert.equal(new Set([...fives.you,...fives.cpu].map(c=>c.id)).size,10);
 let quarter=0;while(!game.over){
  const open=R.openStretch(save,game),q=R.stretchOf(open);assert.equal(q,++quarter);assert.ok(open.you>game.you&&open.them>game.them,'the rest of the quarter was played');assert.equal(R.openStretch(save,open),open,'and only once');
  const court=createCourt({you:fives.you,cpu:fives.cpu,lock:fives.me,full:true,sharp:.5,timed:{quarters:4,length:R.STRETCH.length,q,left:R.STRETCH.left[q-1],stop:q<4?q:0,ot:60}});court.score={you:open.you,cpu:open.them};simCourt(court);
  assert.equal(court.phase,'over');if(q<4)assert.equal(court.time.q,q,'it stops at the horn');assert.equal(court.P.length,10);
  const next=R.closeStretch(save,JSON.parse(JSON.stringify(open)),court,fives.me);assert.ok(next.you>=open.you&&next.them>=open.them);assert.ok(next.at>game.at||next.over);assert.equal(next.log.length,quarter);game=next;}
 assert.equal(quarter,4);assert.notEqual(game.you,game.them);assert.equal(typeof game.won,'boolean');assert.ok(!/NaN|undefined/.test(JSON.stringify(game)));
 const half=R.openStretch(save,R.createGame(save)),rest=R.simRest(save,half);assert.ok(rest.over&&rest.you>half.you,'you can walk away in the middle');
});
