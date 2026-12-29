// Moves a franchise game onto the live court, from any moment of it, then turns what happened there back into the box
// score. The real clock, the real five on the floor, the real bench and the minutes the coach planned all come along.
import {dressed} from '../ownFace.js';
import {boxAt,pickStarters} from './game.js';
import {SKILLS,healthy,rate} from './people.js';
import {everyLine} from '../court.js';
const SHARP={rookie:.22,pro:.48,allstar:.7,hof:.9};
export const FRANCHISE_RATE=1.6;
export const card=(p,share=.6,mins=0)=>({id:p.id,ovr:p.overall,photo:p.headshotUrl,...(p.look?{look:dressed(p)}:{}),share,mins,use:rate(p,'use')*100,skills:Object.fromEntries(SKILLS.map((key,i)=>[key,p.skills[i]])),player:{id:p.id,name:p.name,position:p.position,team:p.team,number:p.number}});
export function takeoverSetup(state,game,index){
 const me=state.franchise,home=game.home===me||game.away!==me,box=boxAt(game,index),play=box.play,secs=play?Number(play.clock.slice(0,2))*60+Number(play.clock.slice(3)):720,q=play?.quarter||1,played=q>4?48*60+(q-5)*300+300-secs:(q-1)*720+720-secs,part=Math.min(1,played/(48*60));
 const side=key=>{const lines=(key==='home'?game.homePlayers:game.awayPlayers).filter(l=>l.minutes>0),plan=new Map(lines.map(l=>[l.id,l.minutes])),people=lines.map(l=>state.people[l.id]).filter(p=>p&&healthy(p)),ids=play?.five?.[key==='home'?1:0]||[],on=ids.map(id=>state.people[id]).filter(p=>p&&healthy(p)),five=on.length===5?[...on].sort((a,b)=>['PG','SG','SF','PF','C'].indexOf(a.position)-['PG','SG','SF','PF','C'].indexOf(b.position)):pickStarters(people),make=p=>card(p,Math.min(.88,(plan.get(p.id)||6)/48),(plan.get(p.id)||0)*part*60);return {five:five.map(make),bench:people.filter(p=>!five.includes(p)).map(make),tired:five.map(p=>Math.max(55,100-p.fatigue*.45))};};
 const mine=side(home?'home':'away'),theirs=side(home?'away':'home'),before=key=>{const out=Array(Math.max(4,q)).fill(0);for(const p of (game.playByPlay||[]).slice(0,index))if(p.team===key)out[p.quarter-1]+=p.points;return out;};
 return {me:home?game.home:game.away,foe:home?game.away:game.home,home:game.home,mineIsHome:home,index,score:{you:home?box.home:box.away,cpu:home?box.away:box.home},you:mine.five,cpu:theirs.five,bench:{you:mine.bench,cpu:theirs.bench},energy:[...mine.tired,...theirs.tired],sharp:SHARP[state.rules?.difficulty]??.48,
  timed:{quarters:4,length:720,ot:300,rate:FRANCHISE_RATE,q,left:Math.max(1,secs),outs:q>=4?3:6},lines:{you:before(home?'home':'away'),cpu:before(home?'away':'home')}};
}
// Puts the game where the sim left it.
export function startTakeover(court,setup){court.score={...setup.score};court.time.lines={you:[...setup.lines.you],cpu:[...setup.lines.cpu]};court.P.forEach((p,i)=>{p.en=setup.energy[i];});}
export function finishTakeover(game,setup,court){
 const {rows}=boxAt(game,setup.index),all=everyLine(court),extra=new Map(all.map(l=>[l.card.id,l])),tries=new Map(),names=new Map(all.map(l=>[l.card.player.name,l.card.id]));
 // Who was on the floor changes, so threes that missed are counted from each player's own misses.
 for(const e of court.events)if(e.kind==='shot'&&e.zone==='three'&&e.who&&!e.void)tries.set(names.get(e.who),(tries.get(names.get(e.who))||0)+1);
 const add=(out,x,id)=>{out.pts+=x.pts;out.fgm+=x.made;out.fga+=x.shots;out.threes+=x.threes;out.threeAtt+=Math.max(x.threes,tries.get(id)||0);out.reb+=x.reb;out.ast+=x.ast;out.stl+=x.stl;out.blk+=x.blk;out.tov+=x.tov;out.ftm+=x.ftm||0;out.fta+=x.fta||0;return out;},known=new Set([...game.homePlayers,...game.awayPlayers].map(p=>p.id));
 const line=l=>{const x=extra.get(l.id),out={...l,...rows.get(l.id)};if(x){add(out,x.row,l.id);out.minutes=Math.max(x.row.shots||x.mins>30?1:0,Math.round(x.mins/60));}return out;};
 const zero={fgm:0,fga:0,threes:0,threeAtt:0,ftm:0,fta:0,pts:0,reb:0,ast:0,stl:0,blk:0,tov:0,pm:0},late=all.filter(l=>!known.has(l.card.id)&&l.mins>0).map(l=>({home:l.card.player.team===game.home,line:add({id:l.card.id,name:l.card.player.name,position:l.card.player.position,overall:l.card.ovr,minutes:Math.max(1,Math.round(l.mins/60)),...zero},l.row,l.card.id)}));
 const mine=setup.mineIsHome?'home':'away',home=mine==='home'?'you':'cpu',away=home==='you'?'cpu':'you';
 return {...game,homeScore:court.score[home],awayScore:court.score[away],homePlayers:[...game.homePlayers.map(line),...late.filter(x=>x.home).map(x=>x.line)],awayPlayers:[...game.awayPlayers.map(line),...late.filter(x=>!x.home).map(x=>x.line)],quarterScores:{home:[...court.time.lines[home]],away:[...court.time.lines[away]]},playByPlay:game.playByPlay.slice(0,setup.index),takeover:true};
}
