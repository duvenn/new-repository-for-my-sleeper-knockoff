import test from 'node:test';
import assert from 'node:assert/strict';
import {
  NBA_TEAMS,EAST_TEAMS,WEST_TEAMS,createUniverse,advanceUniverse,
  prepareLiveSimulation,tradePackage,getTeamRoster,getSeasonAverage,getMyNBAPlayerAge
} from './mynba.js';

test('one regular-season day runs 15 games and every team plays once',()=>{
 const result=advanceUniverse(createUniverse(),1);
 assert.equal(result.games.length,15);
 const appearances=result.games.flatMap(g=>[g.home,g.away]);
 assert.equal(new Set(appearances).size,30);
 assert.equal(appearances.length,30);
 assert.equal(Object.values(result.wins).reduce((a,b)=>a+b,0),15);
 assert.equal(Object.values(result.losses).reduce((a,b)=>a+b,0),15);
 assert.equal(result.phase,'regular');
});

test('schedule rotates through all 435 NBA opponent pairings',()=>{
 let state=createUniverse();
 const pairs=new Set();
 for(let day=1;day<=29;day++){
  state=advanceUniverse(state,1);
  const daily=state.games.slice(0,15);
  for(const game of daily)pairs.add([game.home,game.away].sort().join('-'));
 }
 assert.equal(pairs.size,435);
});

test('regular-season simulation creates a real box score and detailed 160-event play-by-play',()=>{
 const state=advanceUniverse(createUniverse(),1);
 const game=state.games[0];
 assert.equal((game.playByPlay.length-160)%16,0,'160 events, plus 16 per overtime');
 assert.ok(game.quarterScores.home.length>=4,"four quarters, plus any overtime");
 assert.ok(game.quarterScores.away.length>=4,"four quarters, plus any overtime");
 assert.equal(game.homePlayers.reduce((sum,p)=>sum+p.pts,0),game.homeScore);
 assert.equal(game.awayPlayers.reduce((sum,p)=>sum+p.pts,0),game.awayScore);
 assert.equal(game.homePlayers.reduce((sum,p)=>sum+p.minutes,0),240);
 assert.equal(game.awayPlayers.reduce((sum,p)=>sum+p.minutes,0),240);
 assert.equal(game.playByPlay[0].clock,'11:42');
 assert.equal(game.playByPlay[39].clock,'00:00');
 assert.equal(game.playByPlay[40].quarter,2);
});

test('franchise reaches an eight-team-per-conference playoff bracket after day 82',()=>{
 const start={...createUniverse(),day:82};
 const result=advanceUniverse(start,1);
 assert.equal(result.season,2026);
 assert.equal(result.phase,'playoffs');
 assert.equal(result.day,83);
 assert.equal(result.playoffs.rounds[0].name,'First Round');
 assert.equal(result.playoffs.rounds[0].series.length,8);
 assert.equal(result.playoffs.eastSeeds.length,15);
 assert.equal(result.playoffs.westSeeds.length,15);
 assert.equal(result.playoffs.rounds[0].series.every(s=>s.status==='ready'),true);
 assert.equal(EAST_TEAMS.length,15);
 assert.equal(WEST_TEAMS.length,15);
});

test('playoff games advance best-of-seven series and use normal game logs',()=>{
 const state={...createUniverse(),phase:'playoffs',day:83,wins:{},losses:{},pointsFor:{},pointsAgainst:{},
  playoffs:{status:'active',roundIndex:0,bestOf:7,rounds:[{name:'First Round',series:[{
   id:'series',homeTeam:'BOS',awayTeam:'ATL',homeSeed:1,awaySeed:8,homeWins:3,awayWins:0,
   games:[],winner:null,status:'ready'
  }]}],champion:null}
 };
 const result=advanceUniverse(state,1);
 const series=result.playoffs.rounds[0].series[0];
 assert.equal(series.games.length,1);
 assert.equal((series.games[0].playByPlay.length-160)%16,0,'160 events, plus 16 per overtime');
 assert.ok(series.homeWins===4||series.awayWins===1);
 assert.equal(result.phase,'playoffs');
});

test('offseason ages players and updates potential-based development',()=>{
 const player={id:'young-star',name:'Young Star',team:'OKC',position:'G',age:21,potential:94,overall:78,stats:{ppg:20,rpg:4,apg:5,spg:1,bpg:.3,topg:2}};
 const veteran={id:'veteran-star',name:'Veteran Star',team:'BOS',position:'F',age:35,potential:88,overall:86,stats:{ppg:18,rpg:6,apg:3,spg:1,bpg:.5,topg:2}};
 const state={...createUniverse(),season:2026,phase:'offseason',playerDevelopment:{}};
 const result=advanceUniverse(state,1,NBA_TEAMS,[player,veteran]);
 assert.equal(result.season,2027);
 assert.equal(result.phase,'regular');
 assert.equal(getMyNBAPlayerAge(player,result.playerDevelopment['young-star']),22);
 assert.ok(result.playerDevelopment['young-star'].overallBoost>0);
 assert.equal(getMyNBAPlayerAge(veteran,result.playerDevelopment['veteran-star']),36);
 assert.ok(result.playerDevelopment['veteran-star'].overallBoost<0);
});

test('balanced multi-player trades update player teams, history and league news',()=>{
 const sent={id:'trade-test',name:'Trade Test',team:'BOS',position:'G',age:25,potential:85,overall:80,stats:{ppg:15,rpg:3,apg:5,spg:1,bpg:.2,topg:2}};
 const received={id:'return-test',name:'Return Test',team:'LAL',position:'F',age:26,potential:84,overall:80,stats:{ppg:14,rpg:5,apg:3,spg:.8,bpg:.7,topg:1.5}};
 const state=createUniverse();
 const result=tradePackage(state,'BOS','LAL',['trade-test'],['return-test'],[sent,received]);
 assert.equal(getTeamRoster('BOS',{},[sent,received],result.playerTransactions).length,1);
 assert.equal(getTeamRoster('LAL',{},[sent,received],result.playerTransactions).length,1);
 assert.equal(result.playerTransactions['trade-test'].team,'LAL');
 assert.equal(result.playerTransactions['return-test'].team,'BOS');
 assert.equal(result.transactions.length,1);
 assert.match(result.news[0].text,/complete a 1-for-1 trade/);
});

test('Live Sim stages a regular-season day and provides 160 watchable events',()=>{
 const start=createUniverse();
 const {nextState,game}=prepareLiveSimulation(start);
 assert.equal(start.day,1);
 assert.equal(start.games.length,0);
 assert.equal(start.gamesSimulated,0);
 assert.equal(nextState.day,2);
 assert.equal(nextState.gamesSimulated,15);
 assert.ok(game.home===start.franchise||game.away===start.franchise);
 assert.equal((game.playByPlay.length-160)%16,0,'160 events, plus 16 per overtime');
 assert.equal(game.final,true);
});

test('Live Sim can be used to spectate a playoff game when the franchise is eliminated',()=>{
 const start={...createUniverse(),phase:'playoffs',day:83,playoffs:{status:'active',roundIndex:0,lastSlate:[],rounds:[{name:'First Round',series:[{id:'other',homeTeam:'BOS',awayTeam:'ATL',homeWins:0,awayWins:0,games:[],winner:null,status:'ready'}]}]}};
 const {nextState,game}=prepareLiveSimulation(start);
 assert.ok(game);
 assert.equal(game.phase,'playoffs');
 assert.ok(nextState.playoffs.lastSlate.length);
});

test('per-game season averages are calculated from accumulated box-score totals',()=>{
 assert.equal(getSeasonAverage({gp:10,pts:245},'pts'),24.5);
 assert.equal(getSeasonAverage({gp:0,pts:0},'pts'),0);
});

test('franchise supports thirty NBA teams',()=>assert.equal(NBA_TEAMS.length,30));
