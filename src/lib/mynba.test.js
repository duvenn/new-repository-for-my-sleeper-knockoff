import test from 'node:test';
import assert from 'node:assert/strict';
import {NBA_TEAMS,createUniverse,simulateNBAday,advanceUniverse} from './mynba.js';

test('one simulated NBA day produces 15 games and one result for every franchise',()=>{
 const result=simulateNBAday(createUniverse());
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
 assert.equal(seven.news[0].text,'Day 7 is in the books. All 15 NBA games have gone final.');
});

test('daily slate rotates through 29 unique opponent rounds',()=>{
 let state=createUniverse();
 const pairs=new Set();
 for(let day=1;day<=29;day++){
  state=simulateNBAday({...state,day});
  const daily=state.games.filter(game=>game.day===day);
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
