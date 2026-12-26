import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeSeasonStats,calculateNBAOverall,normalizeNBAPlayerRecord,potentialForPlayer
} from './playerRatings.js';

test('career-style totals are normalized into per-game averages',()=>{
 const stats=normalizeSeasonStats({gamesPlayed:100,statsAvailable:true,ppg:2400,rpg:800,apg:600,spg:120,bpg:80,topg:250,fppg:4800});
 assert.equal(stats.ppg,24);
 assert.equal(stats.rpg,8);
 assert.equal(stats.apg,6);
 assert.equal(stats.spg,1.2);
 assert.equal(stats.bpg,.8);
 assert.equal(stats.topg,2.5);
 assert.equal(stats.fppg,48);
 assert.equal(stats.statsAvailable,true);
});

test('explicitly valid bundled per-game stats stay valid without a gamesPlayed count',()=>{
 const stats=normalizeSeasonStats({statsAvailable:true,ppg:26.4,rpg:5.8,apg:6.2,spg:1.2,bpg:.5,topg:2.8});
 assert.equal(stats.statsAvailable,true);
 assert.equal(calculateNBAOverall(stats,'G')>=80,true);
});

test('known players with career totals fall back to the seeded current-performance profile',()=>{
 const player=normalizeNBAPlayerRecord({
  id:'nba-jokic',full_name:'Nikola Jokic',position:'C',nba_team:'DEN',overall:99,
  stats:{gamesPlayed:838,statsSeason:2027,statsAvailable:true,ppg:18661,rpg:9256,apg:6329,spg:1083,bpg:610,topg:2521}
 });
 assert.equal(player.stats.statsAvailable,true);
 assert.ok(player.overall>=80&&player.overall<=96);
 assert.equal(player.stats.ppg,26.4);
 assert.ok(player.age>=20&&player.age<=34);
});

test('season averages from a plausible number of games are retained',()=>{
 const player=normalizeNBAPlayerRecord({
  id:'new-player',full_name:'Example Rookie',position:'G',nba_team:'XXX',
  stats:{gamesPlayed:42,statsSeason:2027,statsAvailable:true,ppg:924,rpg:168,apg:210,spg:42,bpg:12,topg:84,minutes:31,fgPct:.46,threePct:.36,ftPct:.82}
 });
 assert.equal(player.stats.ppg,22);
 assert.equal(player.stats.rpg,4);
 assert.equal(player.stats.apg,5);
 assert.ok(player.overall>=55&&player.overall<=99);
});

test('potential reflects age-based development windows',()=>{
 assert.ok(potentialForPlayer(75,19)>potentialForPlayer(75,29));
 assert.equal(potentialForPlayer(92,19),99);
});
