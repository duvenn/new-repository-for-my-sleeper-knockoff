import test from 'node:test';
import assert from 'node:assert/strict';
import {NBA_TEAMS,createUniverse,advanceUniverse,prepareLiveSimulation} from './mynba.js';

test('one simulated NBA day produces 15 games and one result for every franchise',()=>{
 const result=advanceUniverse(createUniverse(),1);
 assert.equal(result.games.length,15);
 const appearances=result.games.flatMap(g=>[g.home,g.away]);
 assert.equal(new Set(appearances).size,30);
 assert.equal(appearances.length,30);
 assert.equal(Object.values(result.wins).reduce((a,b)=>a+b,0)+Object.values(result.losses).reduce((a,b)=>a+b,0),30);
});

test('fast-forward advances exactly the requested number of days',()=>{
 const start=createUniverse();
 const seven=advanceUniverse(start,7);
 assert.equal(seven.day,8);
 assert.equal(seven.games.length,105);
 assert.equal(seven.gamesSimulated,105);
 assert.equal(seven.news[0].text,'Day 7 is final. All 15 games are in the books.');
});

test('daily slate rotates through 29 unique opponent rounds',()=>{
 let state=createUniverse();
 const pairs=new Set();
 for(let day=1;day<=29;day++){
  state=advanceUniverse(state,1);
  const daily=state.games.slice(0,15);
  assert.equal(daily.length,15);
  for(const game of daily){
   const pair=[game.home,game.away].sort().join('-');
   assert.equal(pairs.has(pair),false,'opponent pairing repeated on day '+day+': '+pair);
   pairs.add(pair);
  }
 }
 assert.equal(pairs.size,435);
});

test('82 simulated days roll into a saved new season without losing season history',()=>{
 const result=advanceUniverse(createUniverse(),83);
 assert.equal(result.season,2027);
 assert.equal(result.day,2);
 assert.equal(result.seasonHistory.length,1);
 assert.equal(result.seasonHistory[0].season,2026);
 assert.equal(result.seasonHistory[0].gamesSimulated,1230);
 assert.equal(result.gamesSimulated,15);
 assert.equal(result.games.length,15);
});

test('franchise universe has 30 NBA teams',()=>assert.equal(NBA_TEAMS.length,30));

test('Live Sim stages the franchise day without mutating the saved universe',()=>{
 const start=createUniverse();
 const {nextState,game}=prepareLiveSimulation(start);
 assert.equal(start.day,1);
 assert.equal(start.games.length,0);
 assert.equal(start.gamesSimulated,0);
 assert.equal(nextState.day,2);
 assert.equal(nextState.gamesSimulated,15);
 assert.ok(game.home===start.franchise||game.away===start.franchise);
 assert.equal(game.final,true);
});

test('Live Sim provides 32 clocked play-by-play events and ends at the final score',()=>{
 const {game}=prepareLiveSimulation(createUniverse());
 assert.equal(game.playByPlay.length,32);
 assert.equal(game.playByPlay[0].clock,'11:00');
 assert.equal(game.playByPlay[7].clock,'00:44');
 assert.equal(game.playByPlay[8].clock,'11:00');
 const last=game.playByPlay.at(-1);
 assert.equal(last.homeScore,game.homeScore);
 assert.equal(last.awayScore,game.awayScore);
 assert.ok(game.playByPlay.every(p=>/^\d{2}:\d{2}$/.test(p.clock)));
});
