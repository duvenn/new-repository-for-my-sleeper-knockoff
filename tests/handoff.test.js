import test from 'node:test';import assert from 'node:assert/strict';
import * as M from '../src/lib/mynba.js';import * as W from '../src/lib/wager.js';import * as P from '../src/lib/createdPlayers.js';
import * as R from '../src/lib/road.js';import {createCourt,simCourt} from '../src/lib/court.js';
test('each player trains once a week, and Sim Week comes back the next week',()=>{
 const pool=[{id:'a',name:'A',team:'BOS',position:'PG',overall:75,stats:{}},{id:'b',name:'B',team:'BOS',position:'C',overall:72,stats:{}}];
 const start={...M.createUniverse(),franchise:'BOS',day:3},one=M.trainPlayer(start,'a','Shooting',pool);
 assert.equal(one.playerDevelopment.a.trainingSessions,1);assert.ok(M.trainedThisWeek(one,'a')&&M.anyTrainedThisWeek(one)&&!M.trainedThisWeek(one,'b'));
 assert.equal(M.trainPlayer(one,'a','Defense',pool),one,'a second session that week does nothing');
 assert.equal(M.trainPlayer(one,'b','Defense',pool).playerDevelopment.b.trainingSessions,1,'a teammate can still train');
 const late={...one,day:7};assert.ok(M.anyTrainedThisWeek(late));const next={...one,day:8};assert.ok(!M.anyTrainedThisWeek(next));
 assert.equal(M.trainPlayer(next,'a','Shooting',pool).playerDevelopment.a.trainingSessions,2);
 assert.ok(!M.anyTrainedThisWeek(start),'old saves without the field are not locked');
});
test('created players are kept inside limits and only join the save they are added to',()=>{
 const p=P.makeCreated({name:'  Kev   Duvenn ',overall:400,number:-4,position:'QB',type:'nope',age:3,id:'../x'});
 assert.deepEqual([p.name,p.overall,p.number,p.position,p.type,p.age],['Kev Duvenn',90,0,'PG','scorer',19]);assert.match(p.id,/^created-/);assert.equal(p.stats.statsAvailable,false,'made-up numbers are never shown as real NBA stats');
 let save={...M.createUniverse(),franchise:'LAL'};const before=JSON.stringify(save);const after=P.addToFranchise(save,p);
 assert.equal(JSON.stringify(save),before);assert.equal(after.createdPlayers[0].team,'LAL');assert.equal(P.addToFranchise(after,p),after,'the same player is not added twice');
 for(let i=0;i<5;i++)save=P.addToFranchise(save,P.makeCreated({name:'P'+i,overall:70}));assert.equal(save.createdPlayers.length,P.MAX_IN_SAVE);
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
test('a whole Road game played live keeps score, saves between moments and finishes',()=>{
 const pool=Array.from({length:60},(_,i)=>({id:'p'+i,name:'Player '+i,team:'BOS',position:['PG','SG','SF','PF','C'][i%5],overall:62+i%12,stats:{}}));
 const save=R.startCareer({name:'Kev Duvenn',position:'SF'});
 let game=R.createGame(save);const fives=R.fivesFor(save,game,pool);assert.equal(fives.you.length,5);assert.equal(fives.cpu.length,5);assert.equal(fives.you[fives.me].player.name,'Kev Duvenn');assert.equal(new Set([...fives.you,...fives.cpu].map(c=>c.id)).size,10);
 while(!game.over){const moment=game.moments[game.at],court=simCourt(createCourt({...fives,target:999,first:moment.kind==='offense'?'you':'cpu',lock:fives.me,moment:true,sharp:.5}));const out=R.momentOutcome(court,fives.me,moment);assert.ok(out.text&&!/undefined|NaN/.test(out.text));const next=R.playCourtMoment(save,JSON.parse(JSON.stringify(game)),out);assert.ok(next.at===game.at+1);assert.ok(next.you>=game.you&&next.them>=game.them);game=next;}
 assert.notEqual(game.you,game.them);assert.equal(typeof game.won,'boolean');
});
