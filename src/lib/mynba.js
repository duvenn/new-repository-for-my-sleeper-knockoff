import { seedPlayers } from '../data/players.js';

export const NBA_TEAMS = [
 ['ATL','Atlanta Hawks',80],['BOS','Boston Celtics',91],['BKN','Brooklyn Nets',77],['CHA','Charlotte Hornets',76],['CHI','Chicago Bulls',78],['CLE','Cleveland Cavaliers',88],['DAL','Dallas Mavericks',86],['DEN','Denver Nuggets',91],['DET','Detroit Pistons',80],['GSW','Golden State Warriors',84],['HOU','Houston Rockets',87],['IND','Indiana Pacers',83],['LAC','LA Clippers',83],['LAL','Los Angeles Lakers',88],['MEM','Memphis Grizzlies',83],['MIA','Miami Heat',83],['MIL','Milwaukee Bucks',85],['MIN','Minnesota Timberwolves',90],['NOP','New Orleans Pelicans',80],['NYK','New York Knicks',90],['OKC','Oklahoma City Thunder',95],['ORL','Orlando Magic',86],['PHI','Philadelphia 76ers',84],['PHX','Phoenix Suns',85],['POR','Portland Trail Blazers',77],['SAC','Sacramento Kings',82],['SAS','San Antonio Spurs',87],['TOR','Toronto Raptors',79],['UTA','Utah Jazz',75],['WAS','Washington Wizards',74]
];
export const teamLogo = abbr => {
 const codes={ATL:'atl',BOS:'bos',BKN:'bkn',CHA:'cha',CHI:'chi',CLE:'cle',DAL:'dal',DEN:'den',DET:'det',GSW:'gs',HOU:'hou',IND:'ind',LAC:'lac',LAL:'lal',MEM:'mem',MIA:'mia',MIL:'mil',MIN:'min',NOP:'no',NYK:'ny',OKC:'okc',ORL:'orl',PHI:'phi',PHX:'phx',POR:'por',SAC:'sac',SAS:'sa',TOR:'tor',UTA:'utah',WAS:'wsh'};
 return 'https://a.espncdn.com/i/teamlogos/nba/500/'+(codes[abbr]||String(abbr||'nba').toLowerCase())+'.png';
};
export const teamInfo = abbr => NBA_TEAMS.find(t=>t[0]===abbr) || NBA_TEAMS[0];
const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const rand=(min,max)=>min+Math.random()*(max-min);
export const getPlayerRating = (player,development={}) => {const source=Number(player?.overall??player?.stats?.overall);const base=Number.isFinite(source)&&source>=55&&source<=99?source:70;return clamp(Math.round(base+Number(development?.overallBoost||0)),55,99);};
export function getTeamRoster(abbr,development={},players=seedPlayers) {
 return players.filter(p=>(p.team||p.nba_team||'').toUpperCase()===abbr)
  .map(p=>{const dev=development[p.id]||{},focus=dev.focus||{},base=p.stats||{};const stats={...base,ppg:Number(base.ppg||10)+(focus.Shooting||0)*.35,rpg:Number(base.rpg||4)+(focus.Rebounding||0)*.22,apg:Number(base.apg||2)+(focus.Playmaking||0)*.2,spg:Number(base.spg||.7)+(focus.Defense||0)*.08,bpg:Number(base.bpg||.4)+(focus.Defense||0)*.04,minutes:Number(base.minutes||30)+(focus.Athleticism||0)*.2};return {...p,position:p.position||p.pos||'G',stats,overall:getPlayerRating(p,dev)};})
  .sort((a,b)=>b.overall-a.overall || String(a.name).localeCompare(String(b.name))).slice(0,15);
}
export function getTeamStrength(abbr,development={},players=seedPlayers) {
 const roster=getTeamRoster(abbr,development,players);
 if(!roster.length)return teamInfo(abbr)[2];
 const top=roster.slice(0,8);
 return Math.round(top.reduce((sum,p)=>sum+p.overall,0)/top.length);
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
export function getUpcomingMatchup(state,teams=NBA_TEAMS) {
 const slate=makeSlate(Math.max(1,Number(state.day)||1),teams);
 return slate.find(g=>g.home===state.franchise||g.away===state.franchise)||slate[0];
}
function generatePlayerBox(abbr,score,development={},players=seedPlayers) {
 const roster=getTeamRoster(abbr,development,players).slice(0,10);
 if(!roster.length)return [];
 const raw=roster.map((p,i)=>{
  const s=p.stats||{},minutes=i<5?rand(25,37):rand(7,22);
  const ppg=Number(s.ppg||10),reb=Number(s.rpg||4),ast=Number(s.apg||2);
  return {id:p.id,name:p.name,position:p.position,overall:p.overall,minutes:Number(minutes.toFixed(1)),pts:Math.max(0,Math.round(ppg*(minutes/32)*rand(.62,1.42))),reb:Math.max(0,Math.round(reb*(minutes/32)*rand(.55,1.45))),ast:Math.max(0,Math.round(ast*(minutes/32)*rand(.5,1.5))),stl:Math.max(0,Math.round(Number(s.spg||.7)*(minutes/32)*rand(.3,1.8))),blk:Math.max(0,Math.round(Number(s.bpg||.4)*(minutes/32)*rand(.2,1.9))),tov:Math.max(0,Math.round(Number(s.topg||1.5)*(minutes/32)*rand(.4,1.6)))};
 });
 const sum=raw.reduce((n,p)=>n+p.pts,0)||1,leading=raw.slice().sort((a,b)=>b.pts-a.pts)[0];
 raw.forEach(p=>p.pts=Math.max(0,Math.round(p.pts*score/sum)));
 const diff=score-raw.reduce((n,p)=>n+p.pts,0);leading.pts+=diff;
 return raw;
}
function splitQuarter(total) {
 const weights=[rand(.22,.28),rand(.22,.28),rand(.22,.28),0];weights[3]=1-weights[0]-weights[1]-weights[2];
 const values=weights.map(w=>Math.round(total*w));
 values[3]+=total-values.reduce((a,b)=>a+b,0);
 return values;
}
function makePlayByPlay(home,away,homeScore,awayScore,homePlayers,awayPlayers) {
 const hq=splitQuarter(homeScore),aq=splitQuarter(awayScore),plays=[];
 let hs=0,as=0;
 for(let q=0;q<4;q++){
  const events=Array.from({length:8},(_,i)=>({team:i%2===0?'home':'away',points:0}));
  let hLeft=hq[q],aLeft=aq[q];
  for(let i=0;i<events.length;i++){
   const event=events[i],left=event.team==='home'?hLeft:aLeft;
   const pts=left<=0?0:left===1?1:left===2?2:([0,1,2,3].includes(i%4)?2:3);
   event.points=Math.min(left,pts);
   if(event.team==='home')hLeft-=event.points;else aLeft-=event.points;
  }
  if(hLeft>0){events[6].team='home';events[6].points+=hLeft;}
  if(aLeft>0){events[7].team='away';events[7].points+=aLeft;}
  events.forEach((event,i)=>{
   if(event.team==='home')hs+=event.points;else as+=event.points;
   const roster=event.team==='home'?homePlayers:awayPlayers;
   const player=roster[Math.floor(Math.random()*Math.max(1,Math.min(roster.length,5)))];
   const descriptions=event.points===3?['knocks down a three','hits from deep','buries the corner three']:event.points===2?['finishes at the rim','pulls up and hits','gets the bucket in transition']:event.points===1?['splits the free throws','converts at the line']:['forces a turnover','gets a defensive stop','misses the contested jumper'];
   const seconds=Math.max(0,11*60-i*88),clock=String(Math.floor(seconds/60)).padStart(2,'0')+':'+String(seconds%60).padStart(2,'0');
   plays.push({id:'q'+(q+1)+'p'+i,quarter:q+1,clock,team:event.team,player:player?.name||'Team offense',text:event.points?((player?.name||'The offense')+' '+descriptions[Math.floor(Math.random()*descriptions.length)]):((player?.name||'The defense')+' '+descriptions[Math.floor(Math.random()*descriptions.length)]),points:event.points,homeScore:hs,awayScore:as});
  });
 }
 if(hs!==homeScore||as!==awayScore){const last=plays[plays.length-1];last.homeScore=homeScore;last.awayScore=awayScore;}
 return plays;
}
function createGame(state,home,away,day,players=seedPlayers) {
 const homeStrength=getTeamStrength(home,state.playerDevelopment,players),awayStrength=getTeamStrength(away,state.playerDevelopment,players);
 const homeScore=clamp(Math.round(108+(homeStrength-82)*.62+(Math.random()-.5)*25),78,145);
 const awayScore=clamp(Math.round(106+(awayStrength-82)*.62+(Math.random()-.5)*25),78,145);
 const homePlayers=generatePlayerBox(home,homeScore,state.playerDevelopment,players),awayPlayers=generatePlayerBox(away,awayScore,state.playerDevelopment,players);
 return {id:state.season+'-'+day+'-'+home+'-'+away,season:state.season,day,home,away,homeScore,awayScore,homeStrength,awayStrength,homePlayers,awayPlayers,quarterScores:{home:splitQuarter(homeScore),away:splitQuarter(awayScore)},playByPlay:makePlayByPlay(home,away,homeScore,awayScore,homePlayers,awayPlayers),final:true};
}
function nextSeason(state) {
 const standings=NBA_TEAMS.map(t=>({team:t[0],wins:state.wins[t[0]]||0,losses:state.losses[t[0]]||0})).sort((a,b)=>b.wins-a.wins||a.losses-b.losses);
 const summary={season:state.season,champion:null,regularSeasonLeader:standings[0]?.team||null,gamesSimulated:state.gamesSimulated||0,standings};
 return {...state,season:state.season+1,day:1,week:1,wins:{},losses:{},gamesSimulated:0,games:[],playerSeasonStats:{},seasonHistory:[summary,...(state.seasonHistory||[])].slice(0,25),gmTrust:clamp((state.gmTrust||75)+Math.round((standings.find(x=>x.team===state.franchise)?.wins||0)/82*10)-4,45,99),news:[{id:'season-'+(state.season+1),text:'Season '+state.season+' finished. A new NBA campaign is underway.'},...state.news].slice(0,40)};
}
export function createUniverse() {
 return {season:2026,day:1,week:1,paused:false,franchise:'CHA',wins:{},losses:{},gamesSimulated:0,games:[],seasonHistory:[],playerSeasonStats:{},playerDevelopment:{},gmTrust:78,chemistry:76,news:[{id:'welcome',text:'Welcome to your new NBA universe. The front office is yours.'}],introSeen:false};
}
export function advanceUniverse(state,requestedDays=1,teams=NBA_TEAMS,players=seedPlayers) {
 const days=Math.max(1,Math.min(820,Math.floor(Number(requestedDays)||1)));
 let next={...createUniverse(),...state,wins:{...(state.wins||{})},losses:{...(state.losses||{})},games:[...(state.games||[])],news:[...(state.news||[])],seasonHistory:[...(state.seasonHistory||[])],playerSeasonStats:{...(state.playerSeasonStats||{})},playerDevelopment:{...(state.playerDevelopment||{})}};
 for(let index=0;index<days;index++){
  if(next.day>82)next=nextSeason(next);
  const slate=makeSlate(next.day,teams),games=slate.map(g=>createGame(next,g.home,g.away,next.day,players));
  games.forEach(g=>{
   const winner=g.homeScore>g.awayScore?g.home:g.away,loser=winner===g.home?g.away:g.home;
   next.wins[winner]=(next.wins[winner]||0)+1;next.losses[loser]=(next.losses[loser]||0)+1;
   [...g.homePlayers,...g.awayPlayers].forEach(p=>{
    const row=next.playerSeasonStats[p.id]||{id:p.id,name:p.name,team:g.homePlayers.some(x=>x.id===p.id)?g.home:g.away,gp:0,pts:0,reb:0,ast:0,stl:0,blk:0,tov:0,minutes:0};
    row.gp++;row.pts+=p.pts;row.reb+=p.reb;row.ast+=p.ast;row.stl+=p.stl;row.blk+=p.blk;row.tov+=p.tov;row.minutes+=p.minutes;
    next.playerSeasonStats[p.id]=row;
   });
  });
  next.gamesSimulated+=games.length;next.games=[...games,...next.games].slice(0,150);next.day++;
  const teamRecord=(next.wins[next.franchise]||0)-(next.losses[next.franchise]||0);
  next.gmTrust=clamp(78+Math.round(teamRecord*.45),45,99);
  next.news=[{id:next.season+'-day-'+(next.day-1),text:'Day '+(next.day-1)+' is final. All 15 games are in the books.'},...next.news].slice(0,40);
 }
 next.week=Math.min(12,Math.max(1,Math.ceil(Math.min(82,next.day)/7)));next.paused=false;
 return next;
}
export function prepareLiveSimulation(state,teams=NBA_TEAMS,players=seedPlayers) {
 const franchise=state.franchise||'CHA';
 const nextState=advanceUniverse(state,1,teams,players);
 const game=nextState.games.find(item=>item.day===state.day&&item.season===state.season&&(item.home===franchise||item.away===franchise));
 if(!game)throw new Error('Could not generate the franchise game for this day.');
 return {nextState,game};
}

export function trainPlayer(state,playerId,focus,players=seedPlayers) {
 const player=players.find(p=>p.id===playerId);if(!player)return state;
 const old=state.playerDevelopment?.[playerId]||{overallBoost:0,trainingSessions:0,focus:{}};
 if(old.trainingSessions>=15||getPlayerRating(player,old)>=99)return state;
 return {...state,playerDevelopment:{...(state.playerDevelopment||{}),[playerId]:{...old,overallBoost:Math.min(99-getPlayerRating(player,{}),(old.overallBoost||0)+1),trainingSessions:(old.trainingSessions||0)+1,focus:{...(old.focus||{}),[focus]:((old.focus||{})[focus]||0)+1}}},news:[{id:'train-'+playerId+'-'+Date.now(),text:player.name+' completed a '+focus+' development session.'},...(state.news||[])].slice(0,40)};
}
export function getSeasonLeaders(state,category='pts') {
 return Object.values(state.playerSeasonStats||{}).filter(p=>p.gp>0).map(p=>({...p,avg:Number((p[category]/p.gp).toFixed(1))})).sort((a,b)=>b.avg-a.avg).slice(0,20);
}
