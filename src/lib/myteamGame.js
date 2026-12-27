// HardwoodVault: opponents, rewards, The Climb and the three-point contest.
// The basketball itself is in court.js.
import {cardRating,fitsPosition,POSITIONS,SERIES} from './myteamRules.js';
import {franchiseOf} from './cardLibrary.js';
import {NBA_TEAMS} from './mynba.js';
import {fameOf,pickKnown} from './fame.js';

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
 return cardRating(card)+FIT[bucket(card.player.position)][shot]+touch+(SERIES[card.series]?.boost[shot]||0)+(card.boosts?.[shot]||0);
}
export const timingGrade=distance=>distance<=.05?'perfect':distance<=.16?'good':distance<=.34?'ok':'bad';
// A CPU team is a real idea and not five random cards: one franchise's history, one decade, or a pickup five.
const THEMES=[...NBA_TEAMS.map(([code,name])=>['All-time '+name.split(' ').pop(),card=>franchiseOf(card.player.team)===code]),['The seventies',c=>c.player.season<=1979&&c.player.season>=1970],['The eighties',c=>c.player.season>=1980&&c.player.season<=1989],['The nineties',c=>c.player.season>=1990&&c.player.season<=1999],['The two thousands',c=>c.player.season>=2000&&c.player.season<=2009],['The twenty-tens',c=>c.player.season>=2010&&c.player.season<=2019],['Today’s stars',c=>c.type==='CURRENT'],['Rookies',c=>c.type==='ROOKIE']];
export function buildOpponent(library,level,random=Math.random,slots=POSITIONS){
 const target=levelOf(level).rating,near=library.list.filter(card=>Math.abs(card.ovr-target)<=7),pick=list=>list[Math.min(list.length-1,Math.floor(random()*list.length))];
 const build=(list,strict)=>{const used=new Set(),out=[];for(const slot of slots){const wanted=target+Math.round((random()-.5)*5),fit=list.filter(card=>!used.has(card.player.id)&&fitsPosition(card.player,slot)).sort((a,b)=>Math.abs(a.ovr-wanted)-Math.abs(b.ovr-wanted));if(!fit.length||strict&&Math.abs(fit[0].ovr-wanted)>3)return null;const close=fit.filter(c=>Math.abs(c.ovr-wanted)<=3),faces=new Map((close.length?close:fit.slice(0,2)).map(c=>[c.player.id,c])),card=faces.get(pickKnown(library,[...faces.keys()],faces,random()));used.add(card.player.id);out.push({...card,id:'cpu-'+slot});}return out;};
 for(let i=0;i<5&&random()<.85;i++){const [label,only]=pick(THEMES),cards=build(near.filter(only),true);if(cards)return Object.assign(cards,{label,code:label.startsWith('All-time')?franchiseOf(cards[0].player.team):undefined});}
 return Object.assign(build(near)||build(library.list),{label:'Pickup five'});
}
export const emptyRecord=()=>({wins:0,losses:0,streak:0,best:0});
export function settleMatch(record,level,won){
 const old={...emptyRecord(),...(record||{})},reward=levelOf(level).reward;
 if(!won)return {record:{...old,losses:old.losses+1,streak:0},credits:Math.round(reward*.2),pack:null};
 const wins=old.wins+1,streak=old.streak+1;
 return {record:{...old,wins,streak,best:Math.max(old.best,streak)},credits:Math.round(reward*(1+Math.min(5,streak-1)*.1)),pack:wins%5===0?'primes':null};
}

// The Climb: ten floors, three lives, and a reward for every floor cleared.
export const FLOORS=Array.from({length:10},(_,i)=>({floor:i+1,name:'Floor '+(i+1),rating:[70,74,78,82,85,88,91,94,96,98][i],sharp:.06+i*.1,reward:120+i*70,pack:i===4?'rubyrush':i===9?'galaxychase':null}));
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
export function contestRivals(library,random=Math.random){
 const rows=library.list.filter(card=>card.ovr>=80&&card.player.stats.threes>=1.8&&card.player.stats.threePct>=.37&&fameOf(library,card)>=.3),used=new Set();
 return Array.from({length:3},()=>{let row;do{row=rows[Math.floor(random()*rows.length)];}while(used.has(row.player.id)&&used.size<rows.length);used.add(row.player.id);
  let score=0;for(let ball=0;ball<RACKS*BALLS;ball++){const roll=random(),timing=roll<.12?'perfect':roll<.5?'good':roll<.85?'ok':'bad';if(random()<contestChance(row,timing))score+=ballValue(ball);}
  return {...row,score};});
}
export const contestCredits=(score,place)=>score*8+(place===1?250:place===2?100:0);
