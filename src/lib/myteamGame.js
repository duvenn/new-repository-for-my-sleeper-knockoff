// MyTeam: five-on-five against the CPU, one possession at a time, first to 15.
// All rules live here so they can be tested without the screen.
import {buildEditionPool,cardRating,fitsPosition,POSITIONS,RARITY_ORDER,SERIES} from './myteamRules.js';

export const TARGET=15;
export const LEVELS={
 rookie:{id:'rookie',name:'Rookie',rating:74,sharp:.1,reward:150},
 pro:{id:'pro',name:'Pro',rating:82,sharp:.4,reward:300},
 allstar:{id:'allstar',name:'All-Star',rating:88,sharp:.6,reward:600},
 legend:{id:'legend',name:'Legend',rating:95,sharp:.75,reward:1200},
};
// A level is either one of the names above or its own { name, rating, sharp, reward }.
export const levelOf=level=>typeof level==='string'?LEVELS[level]:level;
export const SHOTS={
 drive:{id:'drive',name:'Drive',points:2,base:.5},
 mid:{id:'mid',name:'Mid-range',points:2,base:.45},
 three:{id:'three',name:'Three',points:3,base:.32},
};
export const DEFENSES={drive:'Protect the rim',mid:'Contest the jumper',three:'Run them off the line'};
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
const TIMING={perfect:.3,good:.12,ok:-.02,bad:-.2};
export function shotChance(match,side,index,shot,timing='ok',guessed=null){
 const shooter=match[side][index],defender=match[side==='you'?'cpu':'you'][index];
 const rating=(shotSkill(shooter,shot)-cardRating(defender)-(SERIES[defender.series]?.defense||0))*.011;
 const tired=Math.max(0,55-match.stamina[shooter.id])/55*.24,hot=Math.min(3,match.hot[shooter.id]||0)*.03;
 const defense=guessed===null?0:guessed?-.2:.05;
 return clamp(SHOTS[shot].base+rating+TIMING[timing]+hot-tired+defense,.04,.97);
}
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
const blank=()=>({pts:0,made:0,shots:0,reb:0,stl:0,blk:0});
export function createMatch(you,cpu,level,random=Math.random,target=TARGET){
 const cards=[...you,...cpu];
 return {level,target,you,cpu,score:{you:0,cpu:0},ball:random()<.5?'you':'cpu',turn:0,over:null,
  stamina:Object.fromEntries(cards.map(card=>[card.id,100])),hot:Object.fromEntries(cards.map(card=>[card.id,0])),
  stats:Object.fromEntries(cards.map(card=>[card.id,blank()])),log:[]};
}
const weighted=(items,weight,random)=>{let roll=random()*items.reduce((sum,item)=>sum+weight(item),0);for(const item of items){roll-=weight(item);if(roll<=0)return item;}return items[items.length-1];};
// The CPU commits to a plan before you pick a defense, so the tell you see is honest.
export function planCpu(match,random=Math.random){
 const index=weighted(match.cpu.map((_,i)=>i),i=>Math.max(1,cardRating(match.cpu[i])-55)*Math.max(.15,match.stamina[match.cpu[i].id]/100),random);
 const tell={};let total=0;
 for(const shot of Object.keys(SHOTS)){tell[shot]=Math.pow(shotChance(match,'cpu',index,shot)*SHOTS[shot].points,2);total+=tell[shot];}
 for(const shot of Object.keys(tell))tell[shot]=Math.round(tell[shot]/total*100);
 return {index,tell,timing:random()<levelOf(match.level).sharp?'good':'ok',shot:weighted(Object.keys(SHOTS),shot=>tell[shot],random)};
}
export function playPossession(match,{index,shot,timing='ok',defense=null},random=Math.random){
 if(match.over)return match;
 const side=match.ball,other=side==='you'?'cpu':'you',shooter=match[side][index],defender=match[other][index];
 const guessed=side==='cpu'?defense===shot:null;
 const chance=shotChance(match,side,index,shot,timing,guessed);
 const next={...match,turn:match.turn+1,score:{...match.score},stamina:{...match.stamina},hot:{...match.hot},stats:{...match.stats}};
 const add=(card,changes)=>{const row={...next.stats[card.id]};for(const [key,value] of Object.entries(changes))row[key]+=value;next.stats[card.id]=row;};
 for(const card of [...match.you,...match.cpu])next.stamina[card.id]=Math.min(100,next.stamina[card.id]+4);
 next.stamina[shooter.id]=Math.max(0,match.stamina[shooter.id]-16);
 const event={id:next.turn,side,index,cardId:shooter.id,shot,timing,chance,points:0,kind:'miss',helper:null};
 if(random()<chance){
  event.kind='make';event.points=SHOTS[shot].points;next.score[side]+=event.points;
  next.hot[shooter.id]=(next.hot[shooter.id]||0)+1;add(shooter,{pts:event.points,made:1,shots:1});next.ball=other;
 }else{
  next.hot[shooter.id]=0;add(shooter,{shots:1});
  const swing=random();
  if(swing<(guessed?.4:.12)){event.kind=shot==='drive'?'block':'steal';event.helper=defender.id;add(defender,event.kind==='block'?{blk:1}:{stl:1});next.ball=other;}
  else{
   const own=random()<.24,team=match[own?side:other];
   const board=weighted(team,card=>({C:5,PF:4,SF:2.5}[bucket(card.player.position)]||1.5),random);
   event.kind=own?'second':'miss';event.helper=board.id;add(board,{reb:1});next.ball=own?side:other;
  }
 }
 if(next.score[side]>=(match.target||TARGET))next.over=side;
 event.score={...next.score};next.log=[...match.log,event].slice(-80);
 return next;
}
// Plays the rest with average timing and unread defense, for the Skip button.
export function finishMatch(match,random=Math.random){
 let next=match;
 while(!next.over){
  if(next.ball==='cpu'){const plan=planCpu(next,random);next=playPossession(next,{...plan,defense:weighted(Object.keys(SHOTS),shot=>plan.tell[shot],random)},random);}
  else{
   let best=null;
   for(let index=0;index<next.you.length;index++)for(const shot of Object.keys(SHOTS)){const value=shotChance(next,'you',index,shot)*SHOTS[shot].points;if(!best||value>best.value)best={index,shot,value};}
   next=playPossession(next,{...best,timing:random()<.5?'good':'ok'},random);
  }
 }
 return next;
}
export const emptyRecord=()=>({wins:0,losses:0,streak:0,best:0});
export function settleMatch(record,level,won){
 const old={...emptyRecord(),...(record||{})},reward=levelOf(level).reward;
 if(!won)return {record:{...old,losses:old.losses+1,streak:0},credits:Math.round(reward*.2),pack:null};
 const wins=old.wins+1,streak=old.streak+1;
 return {record:{...old,wins,streak,best:Math.max(old.best,streak)},credits:Math.round(reward*(1+Math.min(5,streak-1)*.1)),pack:wins%5===0?'primetime':null};
}

// The Climb: ten floors, three lives, and a reward for every floor cleared.
export const FLOORS=Array.from({length:10},(_,i)=>({floor:i+1,name:'Floor '+(i+1),rating:[70,74,78,82,85,88,91,94,96,98][i],sharp:.1+i*.07,reward:120+i*70,pack:i===4?'elite':i===9?'galaxy':null}));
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
