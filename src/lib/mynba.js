export const NBA_TEAMS=[
['ATL','Atlanta Hawks',79],['BOS','Boston Celtics',91],['BKN','Brooklyn Nets',76],['CHA','Charlotte Hornets',75],['CHI','Chicago Bulls',78],['CLE','Cleveland Cavaliers',88],['DAL','Dallas Mavericks',85],['DEN','Denver Nuggets',91],['DET','Detroit Pistons',79],['GSW','Golden State Warriors',84],['HOU','Houston Rockets',86],['IND','Indiana Pacers',82],['LAC','LA Clippers',84],['LAL','Los Angeles Lakers',87],['MEM','Memphis Grizzlies',82],['MIA','Miami Heat',83],['MIL','Milwaukee Bucks',86],['MIN','Minnesota Timberwolves',89],['NOP','New Orleans Pelicans',80],['NYK','New York Knicks',89],['OKC','Oklahoma City Thunder',94],['ORL','Orlando Magic',85],['PHI','Philadelphia 76ers',83],['PHX','Phoenix Suns',84],['POR','Portland Trail Blazers',76],['SAC','Sacramento Kings',82],['SAS','San Antonio Spurs',86],['TOR','Toronto Raptors',78],['UTA','Utah Jazz',75],['WAS','Washington Wizards',73]
];
export function createUniverse(){
 return {season:2026,day:1,week:1,paused:false,franchise:'CHA',wins:{},losses:{},gamesSimulated:0,games:[],seasonHistory:[],news:[{id:'welcome',text:'Welcome to your new NBA universe. The league is ready for opening night.'}]};
}
const clamp=n=>Math.max(68,Math.min(132,Math.round(n)));
function nextSeason(state){
 const standings=NBA_TEAMS.map(t=>({team:t[0],wins:state.wins[t[0]]||0,losses:state.losses[t[0]]||0})).sort((a,b)=>b.wins-a.wins||a.losses-b.losses);
 const summary={season:state.season,regularSeasonLeader:standings[0]?.team||null,gamesSimulated:state.gamesSimulated||0,standings};
 return {...state,season:state.season+1,day:1,week:1,wins:{},losses:{},gamesSimulated:0,games:[],seasonHistory:[summary,...(state.seasonHistory||[])].slice(0,20),news:[{id:'season-'+(state.season+1),text:'A new NBA season has begun. Last season’s results are saved in league history.'},...state.news].slice(0,30)};
}
export function simulateNBAday(state,teams=NBA_TEAMS){
 if(teams.length!==30)throw new Error('The NBA universe requires exactly 30 teams.');
 const day=Math.max(1,Number(state.day)||1);
 // Rotate the slate by two teams each day so the universe does not repeat
 // the same fixed set of matchups after every fast-forward.
 const round=(day-1)%29;
 const rotating=teams.slice(1);
 const offset=round%rotating.length;
 const order=[teams[0],...rotating.slice(offset),...rotating.slice(0,offset)];
 const games=[];
 for(let i=0;i<15;i++){
  const first=order[i],second=order[teams.length-1-i];
  const home=(day+i)%2===0?first:second,away=home===first?second:first;
  const homeScore=clamp(103+(home[2]-80)*.48+(Math.random()-.5)*25);
  const awayScore=clamp(101+(away[2]-80)*.48+(Math.random()-.5)*25);
  games.push({id:state.season+'-'+day+'-'+i,day,season:state.season,home:home[0],away:away[0],homeScore,awayScore,final:true});
 }
 const wins={...state.wins},losses={...state.losses};
 games.forEach(g=>{const winner=g.homeScore>g.awayScore?g.home:g.away,loser=winner===g.home?g.away:g.home;wins[winner]=(wins[winner]||0)+1;losses[loser]=(losses[loser]||0)+1;});
 return {...state,wins,losses,gamesSimulated:(state.gamesSimulated||0)+games.length,games:[...games,...state.games].slice(0,150),news:[{id:state.season+'-day-'+day,text:'Day '+day+' is in the books. All 15 NBA games have gone final.'},...state.news].slice(0,30)};
}
export function advanceUniverse(state,requestedDays=1,teams=NBA_TEAMS){
 const days=Math.max(1,Math.min(820,Math.floor(Number(requestedDays)||1)));
 let next={...state,wins:{...state.wins},losses:{...state.losses},games:[...(state.games||[])],news:[...(state.news||[])],seasonHistory:[...(state.seasonHistory||[])]};
 for(let index=0;index<days;index++){
  if(next.day>82)next=nextSeason(next);
  next=simulateNBAday(next,teams);
  next.day+=1;
 }
 // day points to the next playable date, while the scoreboard just completed
 // remains attached to the previous calendar day.
 next.week=Math.min(12,Math.max(1,Math.ceil(Math.min(82,next.day)/7)));
 next.paused=false;
 return next;
}
