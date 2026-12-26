// The league itself: divisions, money, the calendar and the schedule.
import {BASE_ROUNDS,SLOTS} from '../../data/baseSchedule.js';
import {EAST_TEAMS,NBA_TEAMS,teamInfo} from '../mynba.js';

export const DIVISIONS={Atlantic:['BOS','BKN','NYK','PHI','TOR'],Central:['CHI','CLE','DET','IND','MIL'],Southeast:['ATL','CHA','MIA','ORL','WAS'],Northwest:['DEN','MIN','OKC','POR','UTA'],Pacific:['GSW','LAC','LAL','PHX','SAC'],Southwest:['DAL','HOU','MEM','NOP','SAS']};
export const CODES=NBA_TEAMS.map(row=>row[0]);
export const confOf=code=>EAST_TEAMS.includes(code)?'East':'West';
export const divisionOf=code=>Object.keys(DIVISIONS).find(name=>DIVISIONS[name].includes(code));
const LONG={'Portland Trail Blazers':'Trail Blazers'};
export const nick=code=>{const name=teamInfo(code)[1];return LONG[name]||name.split(' ').pop();};

// Seeded randomness keeps a schedule or draft class the same every time it is opened.
export function seeded(seed){let a=0;for(const char of String(seed))a=Math.imul(a^char.charCodeAt(0),2654435761)>>>0;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}
export const shuffle=(list,random)=>{const out=[...list];for(let i=out.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;};

// ---- money ------------------------------------------------------------------------------------------
// The league's real 2026-27 numbers, growing 7% a year after that.
const MONEY={cap:164.961,floor:148.465,tax:200.428,apron:209.015,apron2:221.686};
export function capFor(season){const k=1.07**Math.max(0,season-2026),out={};for(const key in MONEY)out[key]=Math.round(MONEY[key]*k*1e6);return {...out,min:Math.round(1.4e6*k),k};}
export const money=n=>{const v=Math.abs(n)/1e6;return (n<0?'-':'')+'$'+(v>=100?Math.round(v):v.toFixed(1))+'M';};

// ---- calendar ---------------------------------------------------------------------------------------
export const ROUNDS=82,ALL_STAR_AFTER=54;
// Every round of 15 games takes two days, so each team plays once and nobody ever plays twice in a day.
const BREAK=6;
export const roundStart=round=>1+(round-1)*2+(round>ALL_STAR_AFTER?BREAK:0);
export const LAST_DAY=roundStart(ROUNDS)+1,DEADLINE_DAY=roundStart(51)-1,ALL_STAR_DAY=roundStart(ALL_STAR_AFTER)+4;
export const PLAYIN_DAY=LAST_DAY+3,PLAYOFF_DAY=PLAYIN_DAY+4;
export const roundOf=day=>{for(let r=ROUNDS;r>0;r--)if(day>=roundStart(r))return r;return 1;};
export const dateOf=(season,day)=>new Date(Date.UTC(season,9,20+day-1));
export const dayLabel=(season,day,options={weekday:'short',month:'short',day:'numeric'})=>dateOf(season,day).toLocaleDateString('en-US',{...options,timeZone:'UTC'});
export const seasonLabel=season=>season+'-'+String(season+1).slice(-2);
export const weekOf=day=>Math.ceil(day/7);

const cache=new Map();
export function scheduleFor(seed,season){
 const key=seed+':'+season;if(cache.has(key))return cache.get(key);
 const random=seeded('schedule'+key),slots={};let i=0;
 for(const east of [true,false])for(const name of shuffle(Object.keys(DIVISIONS).filter(d=>EAST_TEAMS.includes(DIVISIONS[d][0])===east),random))for(const code of shuffle(DIVISIONS[name],random))slots[SLOTS[i++]]=code;
 const swap=random()<.5,rounds=shuffle(BASE_ROUNDS,random),lastDay={},games=[];
 rounds.forEach((text,index)=>{
  const round=index+1,start=roundStart(round),pairs=[];for(let k=0;k<text.length;k+=2){const a=slots[text[k]],b=slots[text[k+1]];pairs.push(swap?[b,a]:[a,b]);}
  // Teams that played yesterday go on the second day when there is room.
  const tired=([h,a])=>(lastDay[h]===start-1?1:0)+(lastDay[a]===start-1?1:0),order=pairs.map(pair=>[tired(pair)+random()*.5,pair]).sort((x,y)=>x[0]-y[0]);
  order.forEach(([,[home,away]],n)=>{const day=n<7?start:start+1;lastDay[home]=lastDay[away]=day;games.push({id:season+'-'+round+'-'+home+away,day,round,home,away});});
 });
 games.sort((x,y)=>x.day-y.day);
 const byDay=new Map(),byTeam=new Map(CODES.map(code=>[code,[]]));
 for(const game of games){byDay.set(game.day,[...(byDay.get(game.day)||[]),game]);byTeam.get(game.home).push(game);byTeam.get(game.away).push(game);}
 const out={games,byDay,byTeam};cache.set(key,out);if(cache.size>6)cache.delete(cache.keys().next().value);return out;
}

// ---- standings ----------------------------------------------------------------------------------------
export function standings(state,conf){
 const rows=CODES.filter(code=>!conf||confOf(code)===conf).map(team=>{const wins=state.wins[team]||0,losses=state.losses[team]||0,games=wins+losses,form=state.form?.[team]||[];let streak=0;for(const won of form){if(!streak)streak=won?1:-1;else if(won===(streak>0))streak+=won?1:-1;else break;}
  return {team,wins,losses,games,pct:games?wins/games:0,diff:games?((state.pointsFor[team]||0)-(state.pointsAgainst[team]||0))/games:0,streak,last:form.slice(0,10),conf:state.confWins?.[team]||0};});
 rows.sort((a,b)=>b.pct-a.pct||b.conf-a.conf||b.diff-a.diff||a.team.localeCompare(b.team));
 const top=rows[0];return rows.map((row,i)=>({...row,seed:i+1,back:((top.wins-row.wins)+(row.losses-top.losses))/2}));
}
