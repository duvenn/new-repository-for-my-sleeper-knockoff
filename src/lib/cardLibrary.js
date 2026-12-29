// Every version of each player in the library. One card is one season: who he was, who he played for and how good he was that year.
// The numbers live in data/cards.json, packed tight, and are unpacked here once.
import {PAST_TEAMS} from '../data/pastTeams.js';
import {teamInfo,NBA_TEAMS} from './mynba.js';
import {rarityOf} from './rarity.js';
import {NIGHTS} from '../data/nights.js';
const CODES=new Set(NBA_TEAMS.map(row=>row[0])),POS=['PG','SG','SF','PF','C'];
export const TYPES={NIGHT:['ONE NIGHT','One real game, on a card of its own'],MVP:['MVP','Won MVP that season'],CURRENT:['CURRENT','How he’s playing right now'],PRIME:['PRIME','The best season of his career'],ROOKIE:['ROOKIE','His first season'],DEFENSE:['BEST DEFENDER','Defensive Player of the Year'],SIXTH:['SIXTH MAN','Sixth Man of the Year'],ALLNBA:['ALL-NBA','Made an All-NBA team'],ALLSTAR:['ALL-STAR','Made the All-Star team'],LOCKDOWN:['LOCKDOWN','Made an All-Defensive team'],BREAKOUT:['BREAKOUT','The year he took off'],VETERAN:['VETERAN','35 or older'],SEASON:['SEASON','A regular season']};
export const seasonLabel=season=>(season-1)+'–'+String(season%100).padStart(2,'0');
export const cleanName=name=>String(name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
export const teamCode=(code,season)=>code==='CHA'&&season<=2014?'CHB':code;
export const teamName=code=>PAST_TEAMS[code]?.[0]||(CODES.has(code)?teamInfo(code)[1].split(' ').slice(code==='POR'?-2:-1).join(' '):code);
export const franchiseOf=code=>PAST_TEAMS[code]?PAST_TEAMS[code][1]:code;
export const faceOf=id=>!id?null:id<0?'https://a.espncdn.com/i/headshots/nba/players/full/'+-id+'.png':'https://cdn.nba.com/headshots/nba/latest/1040x760/'+id+'.png';
export function unpackLibrary(raw){
 const list=[],byId=new Map(),people=new Map(),prime=new Set(raw.pr),[pts,reb,ast,stl,blk,p3,m3]=raw.st,tenth=v=>v<0?null:v/10;let at=0;
 raw.players.forEach(([name,face],index)=>{
  let key=cleanName(name);if(people.has(key))key+=index;const headshotUrl=faceOf(face),mine=[];
  for(let n=raw.p[index];n>0;n--,at++){
   const season=raw.s[at],team=teamCode(raw.teams[raw.t[at]],season),id=key+'-'+season,ovr=raw.o[at],type=raw.types[raw.y[at]];
   const card={id,v:id,ovr,rarity:rarityOf(ovr),type,prime:prime.has(at),player:{id:'p-'+key,name,position:POS[raw.pos[at]],team,season,type,headshotUrl,stats:{ppg:pts[at]/10,rpg:reb[at]/10,apg:ast[at]/10,spg:tenth(stl[at]),bpg:tenth(blk[at]),threePct:p3[at]<0?null:p3[at]/1000,threes:tenth(m3[at])}}};
   list.push(card);byId.set(id,card);mine.push(card);
  }
  // There is one photo per player, so on a card from another team he'd be in the wrong jersey. Those cards cover it.
  // Players still going are photographed with their latest team. For anyone retired it could be any of his teams.
  const clubs=mine.map(card=>franchiseOf(card.player.team)),now=raw.s[at-1]>=raw.now-1;if(new Set(clubs).size>1)mine.forEach((card,i)=>{if(!now||clubs[i]!==clubs.at(-1))card.player.otherJersey=true;});
  people.set(key,mine);
 });
 // One Night cards sit on top of the season they happened in.
 for(const [key,season,ovr,title,text,date,boost] of NIGHTS){const base=byId.get(key+'-'+season);if(!base)continue;const id=key+'-'+season+'-night',card={...base,id,v:id,ovr,rarity:rarityOf(ovr),type:'NIGHT',prime:false,night:{title,text,date,boost},player:{...base.player,type:'NIGHT'}};list.push(card);byId.set(id,card);people.get(key).push(card);}
 return {now:raw.now,list,byId,people,active:new Set(list.filter(card=>card.player.season===raw.now).map(card=>card.player.id))};
}
// Everyone's versions, best first, for the "every version" strip on a card.
export const versionsOf=(library,card)=>(library?.people.get(String(card.player.id).slice(2))||[]).slice().sort((a,b)=>b.ovr-a.ovr||b.player.season-a.player.season);
// Which player on a card has stopped playing.
export const isRetired=(library,card)=>Boolean(library)&&!library.active.has(card.player.id)&&card.player.season<library.now-1;
