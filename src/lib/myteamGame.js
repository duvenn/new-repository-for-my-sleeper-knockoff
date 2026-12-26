// HardwoodVault: opponents, rewards, The Climb and the three-point contest.
// The basketball itself is in court.js.
import {buildEditionPool,cardRating,fitsPosition,POSITIONS,RARITY_ORDER,SERIES} from './myteamRules.js';

export const TARGET=15;
export const LEVELS={
 rookie:{id:'rookie',name:'Rookie',rating:74,sharp:.08,reward:150},
 pro:{id:'pro',name:'Pro',rating:82,sharp:.38,reward:300},
 allstar:{id:'allstar',name:'All-Star',rating:88,sharp:.66,reward:600},
 legend:{id:'legend',name:'Legend',rating:95,sharp:.92,reward:1200},
};
// A level is either one of the names above or its own { name, rating, sharp, reward }.
export const levelOf=level=>typeof level==='string'?LEVELS[level]:level;
const FIT={PG:{drive:0,mid:1,three:4},SG:{drive:0,mid:3,three:5},SF:{drive:2,mid:2,three:1},PF:{drive:4,mid:1,three:-5},C:{drive:7,mid:-2,three:-12}};
const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
const bucket=position=>FIT[position]?position:position==='G'?'SG':position==='F'?'SF':'SF';

// Card rating, shifted by position and by the player's real three-point percentage.
export function shotSkill(card,shot){
 const stats=card.player.stats||{},three=Number(stats.threePct);
 const touch=shot==='three'&&three>0&&three<1?clamp((three-.35)*60,-8,6):0;
 return cardRating(card)+FIT[bucket(card.player.position)][shot]+touch+(SERIES[card.series]?.boost[shot]||0);
}
export const timingGrade=distance=>distance<=.05?'perfect':distance<=.16?'good':distance<=.34?'ok':'bad';
export function buildOpponent(pool,level,random=Math.random,slots=POSITIONS){
 const target=levelOf(level).rating,editions=buildEditionPool(pool),rows=[],used=new Set();
 for(const rarity of RARITY_ORDER)for(const row of editions[rarity])rows.push({...row,rarity});
 return slots.map(slot=>{
  const wanted=target+Math.round((random()-.5)*5);
  const fit=rows.filter(row=>!used.has(String(row.player.id))&&fitsPosition(row.player,slot)).sort((a,b)=>Math.abs(a.ovr-wanted)-Math.abs(b.ovr-wanted)).slice(0,8);
  const list=fit.length?fit:rows.filter(row=>!used.has(String(row.player.id)));
  const row=list[Math.min(list.length-1,Math.floor(random()*list.length))];
  used.add(String(row.player.id));
  return {id:'cpu-'+slot,player:row.player,ovr:row.ovr,rarity:row.rarity};
 });
}
export const emptyRecord=()=>({wins:0,losses:0,streak:0,best:0});
export function settleMatch(record,level,won){
 const old={...emptyRecord(),...(record||{})},reward=levelOf(level).reward;
 if(!won)return {record:{...old,losses:old.losses+1,streak:0},credits:Math.round(reward*.2),pack:null};
 const wins=old.wins+1,streak=old.streak+1;
 return {record:{...old,wins,streak,best:Math.max(old.best,streak)},credits:Math.round(reward*(1+Math.min(5,streak-1)*.1)),pack:wins%5===0?'primetime':null};
}

// The Climb: ten floors, three lives, and a reward for every floor cleared.
export const FLOORS=Array.from({length:10},(_,i)=>({floor:i+1,name:'Floor '+(i+1),rating:[70,74,78,82,85,88,91,94,96,98][i],sharp:.06+i*.1,reward:120+i*70,pack:i===4?'elite':i===9?'galaxy':null}));
export const emptyClimb=()=>({floor:1,lives:3,best:0,clears:0});
export function settleClimb(climb,won){
 const now={...emptyClimb(),...(climb||{})},floor=FLOORS[now.floor-1];
 if(!won){const lives=now.lives-1;return {climb:lives>0?{...now,lives}:{...now,floor:1,lives:3},credits:0,pack:null,over:lives<=0};}
 const top=now.floor===FLOORS.length;
 return {climb:{...now,floor:top?1:now.floor+1,lives:top?3:now.lives,best:Math.max(now.best,now.floor),clears:now.clears+(top?1:0)},credits:floor.reward,pack:floor.pack,over:top};
}

// Three-point contest: five racks of five. The last ball on each rack is worth two.
export const RACKS=5,BALLS=5;
export const ballValue=ball=>ball%BALLS===BALLS-1?2:1;
export function contestChance(card,timing){
 const skill=shotSkill(card,'three');
 return clamp(.42+(skill-80)*.008+({perfect:.38,good:.17,ok:-.06,bad:-.3})[timing],.05,.98);
}
export function contestRivals(pool,random=Math.random){
 const rows=buildEditionPool(pool).DIAMOND.concat(buildEditionPool(pool).GOLD),used=new Set();
 return Array.from({length:3},()=>{let row;do{row=rows[Math.floor(random()*rows.length)];}while(used.has(row.player.id)&&used.size<rows.length);used.add(row.player.id);
  let score=0;for(let ball=0;ball<RACKS*BALLS;ball++){const roll=random(),timing=roll<.12?'perfect':roll<.5?'good':roll<.85?'ok':'bad';if(random()<contestChance({player:row.player,ovr:row.ovr},timing))score+=ballValue(ball);}
  return {player:row.player,ovr:row.ovr,score};});
}
export const contestCredits=(score,place)=>score*8+(place===1?250:place===2?100:0);
