// Hands the end of a simulated game to the live court, then folds what happened back into the box score.
import {boxAt,pickStarters} from './game.js';
import {SKILLS,healthy} from './people.js';
const SHARP={rookie:.22,pro:.48,allstar:.7,hof:.9};
const card=p=>({id:p.id,ovr:p.overall,photo:p.headshotUrl,skills:Object.fromEntries(SKILLS.map((key,i)=>[key,p.skills[i]])),player:{id:p.id,name:p.name,position:p.position,team:p.team,number:p.number}});
export function takeoverSetup(state,game,index){
 const me=state.franchise,home=game.home===me,box=boxAt(game,index),play=box.play,secs=play?Number(play.clock.slice(0,2))*60+Number(play.clock.slice(3)):720,five=side=>{const ids=play?.five?.[side==='home'?1:0]||[],code=side==='home'?game.home:game.away,list=ids.map(id=>state.people[id]).filter(p=>p&&healthy(p));return list.length===5?pickStarters(list):pickStarters(Object.values(state.people).filter(p=>p.team===code&&healthy(p)));};
 const mine=five(home?'home':'away'),theirs=five(home?'away':'home'),score={you:home?box.home:box.away,cpu:home?box.away:box.home};
 return {me,foe:home?game.away:game.home,home:game.home,mineIsHome:home,index,score,target:Math.max(score.you,score.cpu)+Math.max(5,Math.min(13,Math.round(secs/60)+4)),you:mine.map(card),cpu:theirs.map(card),energy:[...mine,...theirs].map(p=>Math.max(55,100-p.fatigue*.45)),sharp:SHARP[state.rules?.difficulty]??.48,left:play?(4-Math.min(4,play.quarter))*12+secs/60:12};
}
export function finishTakeover(game,setup,court){
 const {rows}=boxAt(game,setup.index),made=[...setup.you,...setup.cpu],extra=new Map(made.map((c,i)=>[c.id,court.stats[i]])),tries=new Map();for(const e of court.events)if(e.kind==='shot'&&e.zone==='three')tries.set(made[e.p].id,(tries.get(made[e.p].id)||0)+1);
 const share=Math.max(0,1-setup.left/48),known=new Set([...game.homePlayers,...game.awayPlayers].map(p=>p.id));
 const line=l=>{const b=rows.get(l.id),x=extra.get(l.id),out={...l,...b,minutes:Math.max(x?1:0,Math.round(l.minutes*share+(x?setup.left:0)))};if(x){out.pts+=x.pts;out.fgm+=x.made;out.fga+=x.shots;out.threes+=x.threes;out.threeAtt+=Math.max(x.threes,tries.get(l.id)||0);out.reb+=x.reb;out.ast+=x.ast;out.stl+=x.stl;out.blk+=x.blk;out.tov+=x.tov;}return out;};
 const late=made.filter(c=>!known.has(c.id)).map(c=>({home:(c.player.team===game.home),line:{id:c.id,name:c.player.name,position:c.player.position,overall:c.ovr,minutes:Math.max(1,Math.round(setup.left)),pts:extra.get(c.id).pts,fgm:extra.get(c.id).made,fga:extra.get(c.id).shots,threes:extra.get(c.id).threes,threeAtt:tries.get(c.id)||extra.get(c.id).threes,ftm:0,fta:0,reb:extra.get(c.id).reb,ast:extra.get(c.id).ast,stl:extra.get(c.id).stl,blk:extra.get(c.id).blk,tov:extra.get(c.id).tov,pm:0}}));
 const homePlayers=[...game.homePlayers.map(line),...late.filter(x=>x.home).map(x=>x.line)],awayPlayers=[...game.awayPlayers.map(line),...late.filter(x=>!x.home).map(x=>x.line)],homeScore=setup.mineIsHome?court.score.you:court.score.cpu,awayScore=setup.mineIsHome?court.score.cpu:court.score.you;
 const quarters=side=>{const q=[0,0,0,0];for(const p of game.playByPlay.slice(0,setup.index))if(p.team===side)q[Math.min(3,p.quarter-1)]+=p.points;const total=side==='home'?homeScore:awayScore;q[3]=total-q[0]-q[1]-q[2];return q;};
 return {...game,homeScore,awayScore,homePlayers,awayPlayers,quarterScores:{home:quarters('home'),away:quarters('away')},playByPlay:game.playByPlay.slice(0,setup.index),takeover:true};
}
