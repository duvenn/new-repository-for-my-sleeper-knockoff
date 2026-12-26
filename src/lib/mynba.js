import { seedPlayers } from '../data/players.js';
import { moraleAfterGame, moraleEdge, moraleAfterTrade, moraleForNewSeason } from './morale.js';
import { calculateNBAOverall, potentialForPlayer } from './playerRatings.js';

export const NBA_TEAMS = [
 ['ATL','Atlanta Hawks',80],['BOS','Boston Celtics',91],['BKN','Brooklyn Nets',77],['CHA','Charlotte Hornets',76],['CHI','Chicago Bulls',78],['CLE','Cleveland Cavaliers',88],['DAL','Dallas Mavericks',86],['DEN','Denver Nuggets',91],['DET','Detroit Pistons',80],['GSW','Golden State Warriors',84],['HOU','Houston Rockets',87],['IND','Indiana Pacers',83],['LAC','LA Clippers',83],['LAL','Los Angeles Lakers',88],['MEM','Memphis Grizzlies',83],['MIA','Miami Heat',83],['MIL','Milwaukee Bucks',85],['MIN','Minnesota Timberwolves',90],['NOP','New Orleans Pelicans',80],['NYK','New York Knicks',90],['OKC','Oklahoma City Thunder',95],['ORL','Orlando Magic',86],['PHI','Philadelphia 76ers',84],['PHX','Phoenix Suns',85],['POR','Portland Trail Blazers',77],['SAC','Sacramento Kings',82],['SAS','San Antonio Spurs',87],['TOR','Toronto Raptors',79],['UTA','Utah Jazz',75],['WAS','Washington Wizards',74]
];
export const EAST_TEAMS = ['ATL','BOS','BKN','CHA','CHI','CLE','DET','IND','MIA','MIL','NYK','ORL','PHI','TOR','WAS'];
export const WEST_TEAMS = ['DAL','DEN','GSW','HOU','LAC','LAL','MEM','MIN','NOP','OKC','PHX','POR','SAC','SAS','UTA'];
export const teamLogo = abbr => {
 const codes={ATL:'atl',BOS:'bos',BKN:'bkn',CHA:'cha',CHI:'chi',CLE:'cle',DAL:'dal',DEN:'den',DET:'det',GSW:'gs',HOU:'hou',IND:'ind',LAC:'lac',LAL:'lal',MEM:'mem',MIA:'mia',MIL:'mil',MIN:'min',NOP:'no',NYK:'ny',OKC:'okc',ORL:'orl',PHI:'phi',PHX:'phx',POR:'por',SAC:'sac',SAS:'sa',TOR:'tor',UTA:'utah',WAS:'wsh'};
 return 'https://a.espncdn.com/i/teamlogos/nba/500/'+(codes[abbr]||String(abbr||'nba').toLowerCase())+'.png';
};
export const teamInfo = abbr => NBA_TEAMS.find(t=>t[0]===abbr) || NBA_TEAMS[0];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const rand=(min,max)=>min+Math.random()*(max-min);
const playerTeam=(p,transactions={})=>transactions?.[p.id]?.team || p.team || p.nba_team || '';
const validAge=value=>Number.isFinite(Number(value))&&Number(value)>=18&&Number(value)<=50?Number(value):null;

export const getPlayerRating = (player,development={}) => {
 const stats=player?.stats||{};
 const base=stats.statsAvailable===true
  ? calculateNBAOverall(stats,player?.position)
  : clamp(Math.round(Number(player?.overall??stats.overall??65)||65),55,96);
 const boost=Number(development?.overallBoost||0);
 return clamp(Math.round(base+boost),55,99);
};
export function getTeamRoster(abbr,development={},players=seedPlayers,transactions={}) {
 return players.filter(p=>String(playerTeam(p,transactions)).toUpperCase()===abbr)
  .map(p=>{
   const dev=development[p.id]||{},focus=dev.focus||{},base=p.stats||{};
   const add=(key,focusKey,scale=0)=>Number(base[key]||0)+Number(focus[focusKey]||0)*scale;
   const age=validAge(dev.age??p.age??base.age);
   const overall=getPlayerRating(p,dev);
   const potential=clamp(Number(dev.potential??p.potential??base.potential??potentialForPlayer(overall,age)),overall,99);
   const stats={...base,
    ppg:add('ppg','Shooting',.12),rpg:add('rpg','Rebounding',.10),
    apg:add('apg','Playmaking',.10),spg:add('spg','Defense',.03),
    bpg:add('bpg','Defense',.02),minutes:add('minutes','Athleticism',.1),
   };
   return {...p,position:p.position||p.pos||'G',age,potential,overall,stats};
  })
  .sort((a,b)=>b.overall-a.overall||String(a.name).localeCompare(String(b.name))).slice(0,15);
}
export function getTeamStrength(abbr,development={},players=seedPlayers,transactions={}) {
 const roster=getTeamRoster(abbr,development,players,transactions);
 if(!roster.length)return teamInfo(abbr)[2];
 const top=roster.slice(0,8);
 const average=top.reduce((sum,p)=>sum+p.overall,0)/top.length;
 return Math.round(average*.88+teamInfo(abbr)[2]*.12);
}
function makeSlate(day,teams=NBA_TEAMS) {
 const round=(day-1)%29,rotating=teams.slice(1),offset=round%rotating.length;
 const order=[teams[0],...rotating.slice(offset),...rotating.slice(0,offset)];
 const games=[];
 for(let i=0;i<15;i++){
  const first=order[i],second=order[teams.length-1-i];
  const home=(day+i)%2===0?first:second,away=home===first?second:first;
  games.push({home:home[0],away:away[0]});
 }
 return games;
}
function regularOpponent(state,teams=NBA_TEAMS) {
 const slate=makeSlate(Math.max(1,Number(state.day)||1),teams);
 return slate.find(g=>g.home===state.franchise||g.away===state.franchise)||slate[0];
}
export function getUpcomingMatchup(state,teams=NBA_TEAMS) {
 if(state.phase==='playoffs'&&state.playoffs){
  const active=state.playoffs.rounds?.[state.playoffs.roundIndex]?.series||[];
  const series=active.find(item=>item.status==='ready'&&(item.homeTeam===state.franchise||item.awayTeam===state.franchise))||active.find(item=>item.status==='ready');
  if(series)return {home:series.homeTeam,away:series.awayTeam,playoff:true,spectating:series.homeTeam!==state.franchise&&series.awayTeam!==state.franchise,series};
 }
 return regularOpponent(state,teams);
}
function choosePlayer(roster) {
 if(!roster.length)return null;
 const weights=roster.map(p=>Math.max(1,Number(p.stats?.ppg||0)*1.7+Number(p.overall||65)*.2));
 const total=weights.reduce((a,b)=>a+b,0);
 let roll=Math.random()*total;
 for(let i=0;i<roster.length;i++){roll-=weights[i];if(roll<=0)return roster[i];}
 return roster[0];
}
function pickRandom(roster) {return roster.length?roster[Math.floor(Math.random()*roster.length)]:null;}
function lineFor(player) {
 return {id:player?.id||'team',name:player?.name||'Team offense',team:player?.team||player?.nba_team||'NBA',position:player?.position||'G',overall:player?.overall||65,minutes:0,pts:0,reb:0,ast:0,stl:0,blk:0,tov:0,fgm:0,fga:0,threes:0,ftm:0,fta:0};
}
function formatClock(seconds) {
 const value=Math.max(0,Math.floor(seconds));
 return String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0');
}
function createGame(state,home,away,day,players=seedPlayers,options={}) {
 const homeStrength=getTeamStrength(home,state.playerDevelopment,players,state.playerTransactions),awayStrength=getTeamStrength(away,state.playerDevelopment,players,state.playerTransactions);
 const homeRoster=getTeamRoster(home,state.playerDevelopment,players,state.playerTransactions).slice(0,10);
 const awayRoster=getTeamRoster(away,state.playerDevelopment,players,state.playerTransactions).slice(0,10);
 const makeFallback=(abbr,strength)=>{
  const fallback=players.filter(p=>String(playerTeam(p,state.playerTransactions)).toUpperCase()===abbr).slice(0,10);
  if(fallback.length)return fallback;
  return [{id:'team-'+abbr,name:teamInfo(abbr)[1]+' Rotation',team:abbr,position:'G',overall:strength,stats:{ppg:12,rpg:4,apg:3}}];
 };
 const hRoster=homeRoster.length?homeRoster:makeFallback(home,homeStrength);
 const aRoster=awayRoster.length?awayRoster:makeFallback(away,awayStrength);
 const hLines=new Map(hRoster.map(p=>[p.id,lineFor(p)]));
 const aLines=new Map(aRoster.map(p=>[p.id,lineFor(p)]));
 const setMinutes=roster=>{
  const lines=roster===hRoster?hLines:aLines;
  const starters=Math.min(5,roster.length),bench=roster.length-starters;
  const starterMinutes=bench?170/starters:240/starters;
  const benchMinutes=bench?70/bench:0;
  let assigned=0;
  roster.forEach((player,index)=>{
   const line=lines.get(player.id);
   const value=index<starters?starterMinutes:benchMinutes;
   line.minutes=index===roster.length-1?Number((240-assigned).toFixed(1)):Number(value.toFixed(1));
   assigned+=line.minutes;
  });
 };
 setMinutes(hRoster);setMinutes(aRoster);
 let homeScore=0,awayScore=0;
 const quarterScores={home:[],away:[]},playByPlay=[];
 const quarterCount={regular:4,playoff:4};
 // Morale moves how often the user's team finishes a possession. Neutral at 70.
 const edgeFor=code=>code===state.franchise?moraleEdge(state,code===home?hRoster:aRoster):0;
 const missBelow={home:.45-edgeFor(home),away:.45-edgeFor(away)};
 const playPeriod=(period,secondsPerPeriod,possessionsPerTeam)=>{
  let hs=0,as=0;
  const total=possessionsPerTeam*2;
  for(let i=0;i<total;i++){
   const side=i%2===0?'home':'away';
   const offense=side==='home'?hRoster:aRoster;
   const defense=side==='home'?aRoster:hRoster;
   const offLines=side==='home'?hLines:aLines;
   const defLines=side==='home'?aLines:hLines;
   const shooter=choosePlayer(offense)||offense[0];
   const shooterLine=offLines.get(shooter.id);
   const roll=Math.random();
   let points=0,description='';
   if(roll<.15){
    shooterLine.tov++;description=shooter.name+' loses the handle and turns it over.';
    const defender=pickRandom(defense);if(defender&&Math.random()<.42)defLines.get(defender.id).stl++;
   }else if(roll<missBelow[side]){
    shooterLine.fga++;description=shooter.name+' misses the jumper.';
    const defender=pickRandom(defense);
    if(defender&&Math.random()<.10){defLines.get(defender.id).blk++;description=defender.name+' meets the shot at the rim.';}
    const reboundTeam=Math.random()<.78?defense:offense;
    const reboundLines=reboundTeam===defense?defLines:offLines;
    const rebounder=pickRandom(reboundTeam);
    if(rebounder)reboundLines.get(rebounder.id).reb++;
    if(rebounder&&reboundTeam===defense)description+=' '+rebounder.name+' grabs the defensive board.';
   }else if(roll<.75){
    points=2;shooterLine.fga++;shooterLine.fgm++;description=shooter.name+' finishes inside for two.';
   }else if(roll<.95){
    points=3;shooterLine.fga++;shooterLine.fgm++;shooterLine.threes++;description=shooter.name+' knocks down a three.';
   }else{
    points=2;shooterLine.fta+=2;shooterLine.ftm+=2;description=shooter.name+' gets to the line and converts both free throws.';
   }
   if(points>0){
    shooterLine.pts+=points;
    if(points>=2&&Math.random()<.58){
     const helper=pickRandom(offense.filter(p=>p.id!==shooter.id));
     if(helper)offLines.get(helper.id).ast++;
    }
    if(side==='home'){homeScore+=points;hs+=points;}else{awayScore+=points;as+=points;}
   }
   const clockSeconds=secondsPerPeriod-Math.ceil((i+1)*(secondsPerPeriod/total));
   playByPlay.push({
    id:'p'+period+'-'+i,quarter:period,clock:formatClock(clockSeconds),
    team:side,player:shooter.name,playerId:shooter.id,text:description,points,
    homeScore,awayScore,
   });
  }
  return {home:hs,away:as};
 };
 for(let quarter=1;quarter<=4;quarter++){
  const result=playPeriod(quarter,12*60,20);
  quarterScores.home.push(result.home);quarterScores.away.push(result.away);
 }
 let overtime=0;
 while(homeScore===awayScore&&overtime<3){
  overtime++;
  const result=playPeriod(4+overtime,5*60,8);
  quarterScores.home.push(result.home);quarterScores.away.push(result.away);
 }
 if(homeScore===awayScore){
  const shooter=choosePlayer(hRoster),line=shooter?hLines.get(shooter.id):null;
  if(line){line.fta+=1;line.ftm+=1;line.pts+=1;}
  homeScore+=1;
  const last=playByPlay[playByPlay.length-1];
  if(last){last.homeScore=homeScore;last.text+=' '+(shooter?.name||'Home')+' wins the game with a final free throw.';last.points+=1;}
  if(quarterScores.home.length)quarterScores.home[quarterScores.home.length-1]+=1;
 }
 const homePlayers=[...hLines.values()],awayPlayers=[...aLines.values()];
 const id=options.id||state.season+'-'+day+'-'+home+'-'+away;
 return {
  id,season:state.season,day,home,away,homeScore,awayScore,homeStrength,awayStrength,
  homePlayers,awayPlayers,quarterScores,playByPlay,final:true,phase:options.phase||'regular',
  createdAt:new Date().toISOString(),attendance:Math.round(16000+Math.random()*4000),
 };
}
function addGameToSeasonStats(state,game) {
 [...game.homePlayers,...game.awayPlayers].forEach(player=>{
  const team=game.homePlayers.some(p=>p.id===player.id)?game.home:game.away;
  const row=state.playerSeasonStats[player.id]||{id:player.id,name:player.name,team,gp:0,pts:0,reb:0,ast:0,stl:0,blk:0,tov:0,minutes:0};
  row.name=player.name;row.team=team;row.gp++;
  for(const key of ['pts','reb','ast','stl','blk','tov','minutes'])row[key]+=Number(player[key]||0);
  state.playerSeasonStats[player.id]=row;
 });
}
function buildNewsForGame(game,teams=NBA_TEAMS) {
 const favorite=game.homeStrength>=game.awayStrength?game.home:game.away;
 const underdog=favorite===game.home?game.away:game.home;
 const favoriteScore=favorite===game.home?game.homeScore:game.awayScore;
 const underdogScore=underdog===game.home?game.homeScore:game.awayScore;
 const top=[...game.homePlayers,...game.awayPlayers].sort((a,b)=>b.pts-a.pts)[0];
 const winner=game.homeScore>game.awayScore?game.home:game.away;
 const loser=winner===game.home?game.away:game.home;
 const winnerScore=winner===game.home?game.homeScore:game.awayScore;
 const loserScore=loser===game.home?game.homeScore:game.awayScore;
 const items=[];
 if((favoriteScore<underdogScore)&&Math.max(game.homeStrength,game.awayStrength)-Math.min(game.homeStrength,game.awayStrength)>=5){
  items.push({id:'upset-'+game.id,type:'upset',text:'UPSET: '+teamInfo(underdog)[1]+' take down '+teamInfo(favorite)[1]+' '+underdogScore+'-'+favoriteScore+'.'});
 }
 if(top&&top.pts>=35)items.push({id:'star-'+game.id,type:'player',text:top.name+' erupts for '+top.pts+' points in the '+teamInfo(top.team||game.home)+' matchup.'});
 if(!items.length)items.push({id:'game-'+game.id,type:'game',text:teamInfo(winner)[1]+' defeat '+teamInfo(loser)[1]+' '+winnerScore+'-'+loserScore+'.'});
 return items;
}
function cloneState(state) {
 return {
  ...createUniverse(),...state,wins:{...(state.wins||{})},losses:{...(state.losses||{})},
  pointsFor:{...(state.pointsFor||{})},pointsAgainst:{...(state.pointsAgainst||{})},
  games:[...(state.games||[])],news:[...(state.news||[])],seasonHistory:[...(state.seasonHistory||[])],
  playerSeasonStats:{...(state.playerSeasonStats||{})},playerDevelopment:{...(state.playerDevelopment||{})},
  playerTransactions:{...(state.playerTransactions||{})},transactions:[...(state.transactions||[])],
 };
}
function updateTeamRecords(state,game) {
 state.pointsFor[game.home]=(state.pointsFor[game.home]||0)+game.homeScore;
 state.pointsAgainst[game.home]=(state.pointsAgainst[game.home]||0)+game.awayScore;
 state.pointsFor[game.away]=(state.pointsFor[game.away]||0)+game.awayScore;
 state.pointsAgainst[game.away]=(state.pointsAgainst[game.away]||0)+game.homeScore;
 if(game.homeScore>game.awayScore){state.wins[game.home]=(state.wins[game.home]||0)+1;state.losses[game.away]=(state.losses[game.away]||0)+1;}
 else{state.wins[game.away]=(state.wins[game.away]||0)+1;state.losses[game.home]=(state.losses[game.home]||0)+1;}
}
function standingsForConference(state,codes,development={},players=seedPlayers,transactions={}) {
 return codes.map(code=>{
  const wins=state.wins[code]||0,losses=state.losses[code]||0,games=wins+losses;
  const differential=(state.pointsFor[code]||0)-(state.pointsAgainst[code]||0);
  return {team:code,wins,losses,winPct:games?wins/games:0,pointDiff:differential,ovr:getTeamStrength(code,development,players,transactions)};
 }).sort((a,b)=>b.winPct-a.winPct||b.pointDiff-a.pointDiff||b.wins-a.wins||b.ovr-a.ovr);
}
function makeSeries(homeTeam,awayTeam,homeSeed,awaySeed,roundName) {
 return {id:roundName.toLowerCase().replace(/\s+/g,'-')+'-'+homeTeam+'-'+awayTeam,homeTeam,awayTeam,homeSeed,awaySeed,homeWins:0,awayWins:0,games:[],winner:null,status:'ready'};
}
function beginPlayoffs(state,teams=NBA_TEAMS,players=seedPlayers) {
 const east=standingsForConference(state,EAST_TEAMS,state.playerDevelopment,players,state.playerTransactions);
 const west=standingsForConference(state,WEST_TEAMS,state.playerDevelopment,players,state.playerTransactions);
 const pairs=[];
 [east,west].forEach(conference=>{
  pairs.push(makeSeries(conference[0].team,conference[7].team,1,8,'First Round'));
  pairs.push(makeSeries(conference[3].team,conference[4].team,4,5,'First Round'));
  pairs.push(makeSeries(conference[1].team,conference[6].team,2,7,'First Round'));
  pairs.push(makeSeries(conference[2].team,conference[5].team,3,6,'First Round'));
 });
 state.phase='playoffs';
 state.day=83;
 state.playoffs={status:'active',roundIndex:0,rounds:[{name:'First Round',series:pairs}],eastSeeds:east,westSeeds:west,champion:null,bestOf:7};
 state.news=[{id:'playoffs-start-'+state.season,type:'playoffs',text:'THE PLAYOFFS ARE HERE. Sixteen teams begin the chase for the championship.'},...state.news].slice(0,80);
 return state;
}
function appendPlayoffRound(state) {
 const playoffs=state.playoffs,completed=playoffs.rounds[playoffs.roundIndex];
 const winners=completed.series.map(series=>series.winner);
 let nextSeries=[],name='';
 if(playoffs.roundIndex===0){
  name='Conference Semifinals';
  for(let i=0;i<8;i+=2)nextSeries.push(makeSeries(winners[i],winners[i+1],0,0,name));
 }else if(playoffs.roundIndex===1){
  name='Conference Finals';
  nextSeries=[makeSeries(winners[0],winners[1],0,0,name),makeSeries(winners[2],winners[3],0,0,name)];
 }else if(playoffs.roundIndex===2){
  name='NBA Finals';
  nextSeries=[makeSeries(winners[0],winners[1],0,0,name)];
 }else{
  playoffs.status='complete';playoffs.champion=winners[0];state.phase='offseason';
  const summary=state.seasonHistory.find(item=>item.season===state.season);
  if(summary)summary.champion=winners[0];
  state.news=[{id:'champion-'+state.season,type:'champion',text:teamInfo(winners[0])[1]+' are your NBA champions. The dynasty conversation starts now.'},...state.news].slice(0,80);
  return;
 }
 playoffs.roundIndex++;
 playoffs.rounds.push({name,series:nextSeries});
 state.news=[{id:'round-'+state.season+'-'+playoffs.roundIndex,type:'playoffs',text:name+' begin. The bracket has advanced to the next round.'},...state.news].slice(0,80);
}
function simulatePlayoffDay(state,teams=NBA_TEAMS,players=seedPlayers) {
 const playoffs=state.playoffs;
 const round=playoffs.rounds[playoffs.roundIndex];
 if(!round)return state;
 const dayGames=[];
 for(const series of round.series.filter(item=>item.status==='ready')){
  const gameNumber=series.games.length+1;
  const homeOnThisGame=[1,2,5,7].includes(gameNumber);
  const home=homeOnThisGame?series.homeTeam:series.awayTeam;
  const away=homeOnThisGame?series.awayTeam:series.homeTeam;
  const game=createGame(state,home,away,state.day,players,{phase:'playoffs',id:'PO-'+state.season+'-'+playoffs.roundIndex+'-'+series.id+'-'+gameNumber});
  game.seriesId=series.id;game.seriesGame=gameNumber;
  series.games.push(game);
  dayGames.push(game);
  if(game.homeScore>game.awayScore){
   if(home===series.homeTeam)series.homeWins++;else series.awayWins++;
  }else{
   if(away===series.homeTeam)series.homeWins++;else series.awayWins++;
  }
  if(series.homeWins>=4){series.winner=series.homeTeam;series.status='complete';}
  if(series.awayWins>=4){series.winner=series.awayTeam;series.status='complete';}
  addGameToSeasonStats(state,game);
  state.games=[game,...state.games].slice(0,300);
  state.news=[{id:'po-game-'+game.id,type:'playoffs',text:teamInfo(game.home)[1]+' '+game.homeScore+', '+teamInfo(game.away)[1]+' '+game.awayScore+'. '+series.homeTeam+' lead '+series.homeWins+'-'+series.awayWins+'.'},...state.news];
 }
 if(dayGames.length)state.gamesSimulated+=dayGames.length;
 state.playoffs.lastSlate=dayGames.map(game=>game.id);
 state.day++;
 if(round.series.every(item=>item.status==='complete'))appendPlayoffRound(state);
 state.news=state.news.slice(0,80);
 return state;
}
function agePlayersForOffseason(state,players=seedPlayers) {
 const development={...(state.playerDevelopment||{})},stories=[];
 for(const player of players){
  const old=development[player.id]||{};
  const currentAge=validAge(old.age??player.age??player.stats?.age);
  if(currentAge===null)continue;
  const age=currentAge+1;
  const currentRating=getPlayerRating(player,old);
  const potential=clamp(Number(old.potential??player.potential??player.stats?.potential??potentialForPlayer(currentRating,currentAge)),currentRating,99);
  let boost=Number(old.overallBoost||0),change=0;
  if(age<=22&&currentRating<potential){change=Math.min(2,potential-currentRating);boost+=change;}
  else if(age<=25&&currentRating<potential){change=Math.min(1,potential-currentRating);boost+=change;}
  else if(age>=30&&age<=32){change=-1;boost+=change;}
  else if(age>=33&&age<=35){change=-2;boost+=change;}
  else if(age>=36){change=-3;boost+=change;}
  development[player.id]={...old,age,potential,overallBoost:clamp(boost,-20,35),lastOffseasonSeason:state.season};
  if(change>=2)stories.push(player.name+' improved to '+(currentRating+change)+' OVR at age '+age+'.');
  else if(change<=-2)stories.push(player.name+' begins to regress at age '+age+'.');
 }
 state.playerDevelopment=development;
 return stories;
}
function nextSeason(state,players=seedPlayers) {
 const standings=NBA_TEAMS.map(t=>({team:t[0],wins:state.wins[t[0]]||0,losses:state.losses[t[0]]||0,pointDiff:(state.pointsFor[t[0]]||0)-(state.pointsAgainst[t[0]]||0)})).sort((a,b)=>b.wins-a.wins||b.pointDiff-a.pointDiff);
 const summary=state.seasonHistory.find(item=>item.season===state.season)||{
  season:state.season,champion:state.playoffs?.champion||null,regularSeasonLeader:standings[0]?.team||null,
  gamesSimulated:state.gamesSimulated||0,standings,playerLeaders:getSeasonLeaders(state,'pts').slice(0,5),
 };
 summary.champion=state.playoffs?.champion||summary.champion||null;
 const ageStories=agePlayersForOffseason(state,players);
 const franchiseWins=state.wins[state.franchise]||0;
 const franchiseLosses=state.losses[state.franchise]||0;
 return {
  ...state,season:state.season+1,day:1,week:1,phase:'regular',paused:false,
  wins:{},losses:{},pointsFor:{},pointsAgainst:{},gamesSimulated:0,games:[],
  playerSeasonStats:{},playoffs:null,seasonHistory:[summary,...(state.seasonHistory||[]).filter(item=>item.season!==summary.season)].slice(0,25),
  gmTrust:clamp((state.gmTrust||75)+Math.round((franchiseWins-franchiseLosses)*.12)-4,45,99),
  news:[...ageStories.slice(0,5).map((text,i)=>({id:'aging-'+state.season+'-'+i,type:'development',text})),{id:'season-'+(state.season+1),type:'season',text:'Season '+(state.season+1)+' is underway. Rosters, player ages and ratings have advanced.'},...state.news].slice(0,80),
 };
}
export function createUniverse() {
 return {
  season:2026,day:1,week:1,phase:'regular',paused:false,franchise:'CHA',
  wins:{},losses:{},pointsFor:{},pointsAgainst:{},gamesSimulated:0,games:[],
  seasonHistory:[],playerSeasonStats:{},playerDevelopment:{},playerTransactions:{},transactions:[],
  playoffs:null,gmTrust:78,chemistry:76,
  news:[{id:'welcome',type:'league',text:'Welcome to your new NBA universe. The front office is yours.'}],introSeen:false,
 };
}
function simulateRegularDay(state,teams=NBA_TEAMS,players=seedPlayers) {
 const slate=makeSlate(state.day,teams),games=slate.map(item=>createGame(state,item.home,item.away,state.day,players));
 games.forEach(game=>{
  updateTeamRecords(state,game);addGameToSeasonStats(state,game);
  const top=[...game.homePlayers,...game.awayPlayers].sort((a,b)=>b.pts-a.pts)[0];
  const news=buildNewsForGame(game,teams);
  state.news=[...news,...state.news];
  if(top&&top.pts>=35)state.news.unshift({id:'player-'+game.id,type:'player',text:top.name+' drops '+top.pts+' points in tonight\'s game.'});
 });
 state.gamesSimulated+=games.length;
 state.games=[...games,...state.games].slice(0,300);
 const franchise=state.franchise;
 const record=(state.wins[franchise]||0)+'-'+(state.losses[franchise]||0);
 state.gmTrust=clamp(72+Math.round(((state.wins[franchise]||0)-(state.losses[franchise]||0))*.35),45,99);
 state.news=[{id:'day-'+state.season+'-'+state.day,type:'league',text:'Regular-season day '+state.day+' is final. '+record+' is your franchise record.'},...state.news].slice(0,80);
 state.day++;
 state.week=Math.min(12,Math.max(1,Math.ceil(Math.min(82,state.day)/7)));
 if(state.day>82){
  const east=standingsForConference(state,EAST_TEAMS,state.playerDevelopment,players,state.playerTransactions);
  const west=standingsForConference(state,WEST_TEAMS,state.playerDevelopment,players,state.playerTransactions);
  const standings=[...east.map((team,index)=>({...team,conference:'East',conferenceSeed:index+1})),...west.map((team,index)=>({...team,conference:'West',conferenceSeed:index+1}))];
  state.seasonHistory=[{season:state.season,champion:null,regularSeasonLeader:standings.slice().sort((a,b)=>b.winPct-a.winPct||b.pointDiff-a.pointDiff)[0]?.team||null,gamesSimulated:state.gamesSimulated,standings,playerLeaders:getSeasonLeaders(state,'pts').slice(0,10)},...(state.seasonHistory||[])].slice(0,25);
  beginPlayoffs(state,teams,players);
 }
 return state;
}
export function advanceUniverse(state,requestedDays=1,teams=NBA_TEAMS,players=seedPlayers) {
 const days=Math.max(1,Math.min(820,Math.floor(Number(requestedDays)||1)));
 let next=cloneState(state);
 for(let index=0;index<days;index++){
  if(next.phase==='offseason'){next=moraleForNewSeason(nextSeason(next,players));continue;}
  const day=next.day,season=next.season;
  next=next.phase==='playoffs'?simulatePlayoffDay(next,teams,players):simulateRegularDay(next,teams,players);
  const played=next.games.find(game=>game.season===season&&game.day===day&&(game.home===next.franchise||game.away===next.franchise));
  if(played)next=moraleAfterGame(next,played,getTeamRoster(next.franchise,next.playerDevelopment,players,next.playerTransactions));
 }
 next.paused=false;
 return next;
}
export function prepareLiveSimulation(state,teams=NBA_TEAMS,players=seedPlayers) {
 let nextState,game;
 if(state.phase==='playoffs'){
  nextState=advanceUniverse(state,1,teams,players);
  const ids=nextState.playoffs?.lastSlate||[];
  game=nextState.games.find(item=>ids.includes(item.id)&&(item.home===state.franchise||item.away===state.franchise))
    || nextState.games.find(item=>ids.includes(item.id));
 }else{
  nextState=advanceUniverse(state,1,teams,players);
  game=nextState.games.find(item=>item.day===state.day&&item.season===state.season&&(item.home===state.franchise||item.away===state.franchise));
 }
 if(!game)throw new Error('No franchise game was found for the current league date.');
 return {nextState,game};
}
export function getTradeAssetValue(player,development={}) {
 const rating=getPlayerRating(player,development);
 const age=validAge(development?.age??player?.age??player?.stats?.age)??27;
 const potential=clamp(Number(development?.potential??player?.potential??player?.stats?.potential??rating),rating,99);
 const youthBonus=age<=22?8:age<=25?5:age<=28?2:age>=34?-8:age>=31?-4:0;
 const upside=Math.max(0,potential-rating)*.28;
 return Math.max(10,Math.round(rating*1.15+potential*.42+upside+youthBonus));
}
export function tradePackage(state,fromTeam,toTeam,sendIds=[],receiveIds=[],players=seedPlayers) {
 const source=String(fromTeam||'').toUpperCase(),target=String(toTeam||'').toUpperCase();
 const outgoing=[...new Set(sendIds.map(String))],incoming=[...new Set(receiveIds.map(String))];
 if(!NBA_TEAMS.some(team=>team[0]===source)||!NBA_TEAMS.some(team=>team[0]===target)||source===target)throw new Error('Choose two different NBA teams.');
 if(!outgoing.length||!incoming.length)throw new Error('A trade needs at least one player going in each direction.');
 if(outgoing.length>3||incoming.length>3)throw new Error('Trade packages are limited to three players per team.');
 const sourceRoster=getTeamRoster(source,state.playerDevelopment,players,state.playerTransactions);
 const targetRoster=getTeamRoster(target,state.playerDevelopment,players,state.playerTransactions);
 const sendPlayers=sourceRoster.filter(player=>outgoing.includes(String(player.id)));
 const receivePlayers=targetRoster.filter(player=>incoming.includes(String(player.id)));
 if(sendPlayers.length!==outgoing.length)throw new Error('One or more outgoing players are no longer on your roster.');
 if(receivePlayers.length!==incoming.length)throw new Error('One or more incoming players are no longer on the other roster.');
 const newSourceSize=sourceRoster.length-sendPlayers.length+receivePlayers.length;
 const newTargetSize=targetRoster.length-receivePlayers.length+sendPlayers.length;
 if(newSourceSize>15||newTargetSize>15)throw new Error('The proposed trade would leave a team over the 15-player roster limit.');
 const outgoingValue=sendPlayers.reduce((sum,player)=>sum+getTradeAssetValue(player,state.playerDevelopment[player.id]),0);
 const incomingValue=receivePlayers.reduce((sum,player)=>sum+getTradeAssetValue(player,state.playerDevelopment[player.id]),0);
 const valueRatio=outgoingValue?incomingValue/outgoingValue:1;
 if(valueRatio<.82)throw new Error(teamInfo(target)[1]+' reject the offer. They value the incoming package at '+Math.round(valueRatio*100)+'% of what they are sending.');
 const createdAt=new Date().toISOString(),id='trade-'+state.season+'-'+state.day+'-'+Date.now();
 const playerTransactions={...(state.playerTransactions||{})};
 const transactionPlayers=[];
 sendPlayers.forEach(player=>{
  playerTransactions[player.id]={...(playerTransactions[player.id]||{}),team:target,previousTeam:source,acquiredAt:createdAt};
  transactionPlayers.push({id:player.id,name:player.name,fromTeam:source,toTeam:target});
 });
 receivePlayers.forEach(player=>{
  playerTransactions[player.id]={...(playerTransactions[player.id]||{}),team:source,previousTeam:target,acquiredAt:createdAt};
  transactionPlayers.push({id:player.id,name:player.name,fromTeam:target,toTeam:source});
 });
 const transaction={id,type:'trade',fromTeam:source,toTeam:target,players:transactionPlayers,
  sent:sendPlayers.map(player=>player.name),received:receivePlayers.map(player=>player.name),
  outgoingValue,incomingValue,valueRatio,season:state.season,day:state.day,createdAt};
 const description=teamInfo(source)[1]+' and '+teamInfo(target)[1]+' complete a '+sendPlayers.length+'-for-'+receivePlayers.length+' trade: '+sendPlayers.map(p=>p.name).join(', ')+' for '+receivePlayers.map(p=>p.name).join(', ')+'.';
 return moraleAfterTrade({
  ...state,playerTransactions,
  transactions:[transaction,...(state.transactions||[])].slice(0,200),
  news:[{id,type:'trade',text:description},...(state.news||[])].slice(0,80),
 },source,target,sourceRoster,targetRoster,sendPlayers,receivePlayers);
}
export function tradePlayer(state,playerId,targetTeam,players=seedPlayers) {
 const player=players.find(item=>String(item.id)===String(playerId));
 if(!player)throw new Error('Player is not in the player pool.');
 const fromTeam=String(playerTeam(player,state.playerTransactions)).toUpperCase();
 const toTeam=String(targetTeam||'').toUpperCase();
 const targetRoster=getTeamRoster(toTeam,state.playerDevelopment,players,state.playerTransactions);
 if(!targetRoster.length)throw new Error('The destination team has no eligible players for a trade return.');
 const outgoingValue=getTradeAssetValue(player,state.playerDevelopment[playerId]);
 const returnPlayer=targetRoster
  .filter(candidate=>getTradeAssetValue(candidate,state.playerDevelopment[candidate.id])>=outgoingValue*.82)
  .sort((a,b)=>getTradeAssetValue(a,state.playerDevelopment[a.id])-getTradeAssetValue(b,state.playerDevelopment[b.id]))[0];
 if(!returnPlayer)throw new Error(teamInfo(toTeam)[1]+' do not have a player they would exchange for this offer.');
 return tradePackage(state,fromTeam,toTeam,[playerId],[returnPlayer.id],players);
}
// Training is once a week for each player, and a week with training in it is played day by day.
export const trainingWeek=state=>state.season+'-'+state.phase+'-'+Math.ceil(Math.min(82,state.day||1)/7);
export const trainedThisWeek=(state,playerId)=>state.playerDevelopment?.[playerId]?.trainedWeek===trainingWeek(state);
export const anyTrainedThisWeek=state=>state.phase==='regular'&&Object.values(state.playerDevelopment||{}).some(row=>row?.trainedWeek===trainingWeek(state));
export function trainPlayer(state,playerId,focus,players=seedPlayers) {
 const player=players.find(p=>p.id===playerId);if(!player)return state;
 const old=state.playerDevelopment?.[playerId]||{overallBoost:0,trainingSessions:0,focus:{}};
 if(old.trainingSessions>=15||trainedThisWeek(state,playerId)||getPlayerRating(player,old)>=99)return state;
 return {...state,playerDevelopment:{...(state.playerDevelopment||{}),[playerId]:{...old,overallBoost:Math.min(99-getPlayerRating(player,{}),(old.overallBoost||0)+1),trainingSessions:(old.trainingSessions||0)+1,trainedWeek:trainingWeek(state),focus:{...(old.focus||{}),[focus]:((old.focus||{})[focus]||0)+1}}},news:[{id:'train-'+playerId+'-'+Date.now(),type:'development',text:player.name+' completed a '+focus+' development session.'},...(state.news||[])].slice(0,80)};
}
export function getSeasonLeaders(state,category='pts') {
 return Object.values(state.playerSeasonStats||{}).filter(player=>player.gp>0)
  .map(player=>({...player,avg:Number((player[category]/player.gp).toFixed(1))}))
  .sort((a,b)=>b.avg-a.avg).slice(0,20);
}
export function getSeasonAverage(player,category='pts') {
 const gp=Number(player?.gp||0);
 return gp>0?Number((Number(player?.[category]||0)/gp).toFixed(1)):0;
}
export function getMyNBAPlayerAge(player,development={}) {
 return validAge(development?.age??player?.age??player?.stats?.age);
}
