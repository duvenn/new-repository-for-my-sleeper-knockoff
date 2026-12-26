import test from 'node:test';import assert from 'node:assert/strict';
import * as E from '../supabase/functions/_shared/espn.ts';import {calculateNBAOverall,normalizeNBAPlayerRecord} from '../src/lib/playerRatings.js';
const names=[{name:'general',names:['gamesPlayed','avgMinutes','avgFouls','flagrantFouls','technicalFouls','ejections','doubleDouble','tripleDouble','minutes','rebounds','fouls','avgRebounds']},{name:'offensive',names:['avgPoints','avgFieldGoalsMade','avgFieldGoalsAttempted','fieldGoalPct','avgThreePointFieldGoalsMade','avgThreePointFieldGoalsAttempted','threePointFieldGoalPct','avgFreeThrowsMade','avgFreeThrowsAttempted','freeThrowPct','avgAssists','avgTurnovers','points']},{name:'defensive',names:['avgSteals','avgBlocks','steals','blocks']}];
const athlete=(id,gp)=>({athlete:{id},categories:[{name:'general',values:[gp,36.47619,3,0,5,0,8,2,766,137,63,6.5]},{name:'offensive',values:[35.857143,11.476191,25.285715,45.386,4.571429,13,35.16,8.3,9.7,85.6,7.8,4.9,753]},{name:'defensive',values:[1.9047619,.5714286,40,12]}]});
const page=(athletes,year=2027)=>({pagination:{pages:10},requestedSeason:{year},categories:names,athletes});
test('season averages are read from the season, never from a career row',()=>{
 const {pages,players}=E.readStatsPage(page([athlete('1',21),athlete('2',838)]),2027),s=players.get('1');
 assert.equal(pages,10);assert.deepEqual([s.gamesPlayed,s.minutes,s.ppg,s.rpg,s.apg,s.spg,s.bpg,s.topg,s.fgPct,s.threePct,s.statsSeason],[21,36.48,35.86,6.5,7.8,1.9,.57,4.9,.4539,.3516,2027]);
 assert.equal(players.has('2'),false);
 assert.throws(()=>E.readStatsPage(page([],2026),2027),/season 2026/);assert.throws(()=>E.readStatsPage({athletes:[]},2027),/format/);
});
test('last season is only used for players with almost no games, and says so',()=>{
 const now={gamesPlayed:20,statsSeason:2027},few={gamesPlayed:3,statsSeason:2027},old={gamesPlayed:70,statsSeason:2026};
 assert.equal(E.chooseSeason(now,old),now);assert.deepEqual(E.chooseSeason(few,old),{gamesPlayed:70,statsSeason:2026,currentGames:3,fromLastSeason:true});assert.equal(E.chooseSeason(few,undefined),few);assert.equal(E.chooseSeason(undefined,undefined),null);
});
test('the stored rating matches the rating the app shows',()=>{
 const s=E.readStatsPage(page([athlete('1',21)]),2027).players.get('1');
 for(const position of ['PG','SG','SF','PF','C','G','F'])assert.equal(E.overallFor(s,position),calculateNBAOverall(s,position),position);
 const shown=normalizeNBAPlayerRecord({id:'x',full_name:'Real Person',position:'G',nba_team:'LAL',stats:s});assert.equal(shown.stats.statsAvailable,true);assert.equal(shown.stats.ppg,35.86);
});
test('injuries are matched by the id inside the player links',()=>{
 const item=(id,status,date='2026-12-20')=>({status,date,shortComment:'Out a while.',athlete:{displayName:'A B',links:[{href:'https://www.espn.com/nba/player/_/id/'+id+'/a-b'}]},details:{type:'Foot',returnDate:'2027-01-07'}});
 const report=E.readInjuries({status:'success',injuries:[{injuries:[item('4397183','Out'),item('4397183','Day-To-Day','2026-12-24'),item('5','Out')]}]});
 assert.equal(report.size,2);assert.equal(report.get('4397183').status,'DAY-TO-DAY');assert.equal(report.get('5').returnDate,'2027-01-07');
 assert.throws(()=>E.readInjuries({status:'success',injuries:[]}));
});
test('scores, rosters and teams use Courtside team codes and refuse broken feeds',()=>{
 const side=(homeAway,abbreviation,score,summary)=>({homeAway,score,team:{abbreviation},records:[{name:'overall',type:'total',summary}]}),game=state=>({id:'9',date:'2026-12-25T17:00Z',season:{year:2027,type:2},status:{type:{state,shortDetail:'Final'}},competitions:[{competitors:[side('home','NY','101','15-15'),side('away','SA','99','26-6')]}]});
 const [post]=E.readGames({events:[game('post')]}),[pre]=E.readGames({events:[game('pre')]});assert.deepEqual([post.home,post.away,post.home_score,post.away_record],['NYK','SAS',101,'26-6']);assert.equal(pre.home_score,null,'an unplayed game has no score');
 assert.throws(()=>E.readTeams({sports:[{leagues:[{teams:[{team:{id:1,abbreviation:'BOS'}}]}]}]}),/30/);
 const roster=E.readRoster({athletes:Array.from({length:12},(_,i)=>({id:i+1,displayName:'P'+i,position:{abbreviation:'G'},age:25,jersey:String(i)}))},'UTAH');assert.equal(roster.length,12);assert.equal(roster[0].team,'UTA');assert.throws(()=>E.readRoster({athletes:[]},'BOS'));
 const paid=E.readRoster({athletes:Array.from({length:12},(_,i)=>({id:i+1,displayName:'P'+i,position:{abbreviation:'G'},...(i?{contract:{salary:-5,yearsRemaining:40}}:{contract:{salary:48728845,yearsRemaining:3},experience:{years:7}})}))},'BOS');assert.deepEqual([paid[0].salary,paid[0].contractYears,paid[0].experience],[48728845,3,7]);assert.deepEqual([paid[1].salary,paid[1].contractYears,paid[1].experience],[null,null,null],'nonsense pay is left out');
 assert.equal(E.seasonEndYear(new Date('2026-12-26')),2027);assert.equal(E.seasonEndYear(new Date('2027-04-01')),2027);
});
