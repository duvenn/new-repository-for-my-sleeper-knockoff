import test from 'node:test';
import assert from 'node:assert/strict';
import {simulateMatchup1000} from '../src/lib/simulation.js';

test('matchup probability runs exactly 1,000 simulations and returns valid percentages',()=>{
 const strong=[{playerId:'a1',position:'PG',player:{name:'High scorer',stats:{ppg:30,rpg:6,apg:8,spg:1,bpg:.5,topg:2,minutes:35,overall:95}}}];
 const weak=[{playerId:'b1',position:'PG',player:{name:'Low scorer',stats:{ppg:8,rpg:2,apg:2,spg:.5,bpg:.1,topg:2,minutes:20,overall:55}}}];
 const result=simulateMatchup1000(strong,weak,{},1000);
 assert.equal(result.runs,1000);
 assert.ok(result.teamAWinProbability>=0&&result.teamAWinProbability<=100);
 assert.ok(Math.abs(result.teamAWinProbability+result.teamBWinProbability+result.tieProbability-100)<0.001);
 assert.ok(result.averageTeamA>result.averageTeamB);
});
