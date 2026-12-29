// The Courtside Cup, a tournament inside the season. Regular games from the third week through the sixth also count as
// its first round. The best four in each conference go on, and from there you lose once and you're out.
import {CODES,confOf,nick,scheduleFor} from './league.js';
export const CUP_FROM=15,CUP_TO=42,CUP_ROUNDS={Q:'Quarterfinal',S:'Semifinal',F:'Final'},CUP_PRIZE={Q:1.5e6,S:3e6,F:12e6};
export const newCup=season=>({season,table:{},games:[],champion:null});
const now=state=>state.cup&&state.cup.season===state.season?state.cup:null;
export const cupOn=(state,day=state.day)=>Boolean(now(state)&&!state.cup.games.length&&day>=CUP_FROM&&day<=CUP_TO);
export function cupResult(cup,game){for(const [code,own,other] of [[game.home,game.homeScore,game.awayScore],[game.away,game.awayScore,game.homeScore]]){const r=cup.table[code]||{w:0,l:0,d:0};cup.table[code]={w:r.w+(own>other?1:0),l:r.l+(own>other?0:1),d:r.d+own-other};}}
const part=r=>r.w+r.l?r.w/(r.w+r.l):0;
export const cupTable=(state,conf)=>CODES.filter(code=>confOf(code)===conf).map(team=>({team,w:0,l:0,d:0,...now(state)?.table[team]})).sort((a,b)=>part(b)-part(a)||b.d-a.d||a.team.localeCompare(b.team)).map((r,i)=>({...r,seed:i+1}));
// Cup games go on a night when neither team is already playing.
function openNight(state,a,b,from){const {byTeam}=scheduleFor(state.seed,state.season),busy=new Set([...byTeam.get(a),...byTeam.get(b)].map(g=>g.day));for(let day=from;day<from+60;day++)if(!busy.has(day))return day;return from;}
const seedOf=(state,code)=>cupTable(state,confOf(code)).find(r=>r.team===code);
const better=(state,a,b)=>{const x=seedOf(state,a),y=seedOf(state,b);return part(x)-part(y)||x.d-y.d;};
function match(state,slot,a,b,from){const [home,away]=better(state,a,b)>=0?[a,b]:[b,a];return {id:'cup-'+state.season+'-'+slot,slot,home,away,day:openNight(state,a,b,from),winner:null};}
export const cupGames=(state,day)=>(now(state)?.games||[]).filter(g=>!g.winner&&(day===undefined||g.day===day));
// Runs at the end of every regular-season day: draws the bracket, then the next round, then crowns someone.
export function runCup(state,say){
 const cup=now(state);if(!cup||cup.champion)return;
 if(!cup.games.length){if(state.day!==CUP_TO)return;let n=1;for(const conf of ['East','West']){const [a,b,c,d]=cupTable(state,conf).map(r=>r.team);cup.games.push(match(state,'Q'+n++,a,d,CUP_TO+2),match(state,'Q'+n++,b,c,CUP_TO+2));}
  const mine=cup.games.find(g=>[g.home,g.away].includes(state.franchise));say(mine?'You’re in the Courtside Cup quarterfinals against the '+nick(mine.home===state.franchise?mine.away:mine.home)+'.':'The last eight in the Courtside Cup are set. You’re not one of them.',Boolean(mine));return;}
 const last=cup.games[cup.games.length-1].slot[0],round=cup.games.filter(g=>g.slot[0]===last);if(round.some(g=>!g.winner))return;const w=round.map(g=>g.winner);
 if(last==='Q')cup.games.push(match(state,'S1',w[0],w[1],state.day+2),match(state,'S2',w[2],w[3],state.day+2));
 else if(last==='S')cup.games.push(match(state,'F1',w[0],w[1],state.day+3));
 else{cup.champion=w[0];say('The '+nick(w[0])+' win the Courtside Cup.',w[0]===state.franchise);}
}
export const cupLabel=game=>game?.slot?'Courtside Cup '+CUP_ROUNDS[game.slot[0]].toLowerCase():'';
