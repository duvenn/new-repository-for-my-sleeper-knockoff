// The live court game: real-time basketball used by HardwoodVault, MyFranchise and Road to the Ring.
// Everything is in feet and seconds and nothing here touches the screen, so whole games can be played in a test.
// Positions are always seen from the team with the ball: x runs 0-50 across the floor and y runs from the baseline
// they attack (0) to the other one (94, or 47 in a half-court game). In a full-court game the whole floor turns around
// when the ball changes hands, so one set of basketball rules covers both baskets. worldOf turns it back for drawing.
import {SERIES,cardRating} from './myteamRules.js';

export const COURT={w:50,h:47},HOOP={x:25,y:5.3},ARC=23.75,SHOT_CLOCK=16,FULL=94;
let LEN=47;// how long the floor is in the game being worked on
const on=s=>{LEN=s.full?FULL:47;return s;};
const {hypot,min,max,abs}=Math,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,dist=(a,b)=>hypot(a.x-b.x,a.y-b.y);
export const fromHoop=p=>hypot(p.x-HOOP.x,p.y-HOOP.y);
export const isThree=p=>fromHoop(p)>=ARC||(p.y<14&&(p.x<=3.4||p.x>=46.6));
export const zoneOf=p=>fromHoop(p)<8?'rim':isThree(p)?'three':'mid';
export const MODS={bighead:{id:'bighead',name:'Big heads',text:'Everyone’s head is huge'},moon:{id:'moon',name:'Moon gravity',text:'Floaty shots and huge jumps'},turbo:{id:'turbo',name:'Turbo',text:'Everybody moves faster'},fourpoint:{id:'fourpoint',name:'Four-point line',text:'Shots from way out are worth 4'},hothand:{id:'hothand',name:'Hot hands',text:'Every shot is easier'},ice:{id:'ice',name:'Ice floor',text:'Nobody can stop or turn'},tiny:{id:'tiny',name:'Little league',text:'Everyone is tiny'},hurry:{id:'hurry',name:'Hurry up',text:'The shot clock is 10 seconds'}};

// ---- who can do what --------------------------------------------------------------------------
const KEYS=['finish','mid','three','handle','pass','steal','block','rebound','defense','speed'];
const SHAPE={PG:[0,1,4,6,6,3,-16,-12,0,5],SG:[1,3,5,3,1,3,-12,-9,1,4],SF:[2,2,1,0,0,1,-5,-2,2,1],PF:[4,1,-5,-6,-4,-3,4,5,1,-3],C:[7,-2,-12,-10,-6,-6,8,8,1,-7]};
const bucket=position=>SHAPE[position]?position:position==='G'?'SG':'SF';
export function skillsOf(card){
 if(card.skills)return card.skills;
 const base=cardRating(card),shape=SHAPE[bucket(card.player?.position)],stats=card.player?.stats||{},out={},near=(key,usual,scale,low=-5,high=7)=>Number.isFinite(Number(stats[key]))&&stats[key]!==null&&stats.ppg!==undefined?clamp((Number(stats[key])-usual)*scale,low,high):0;
 KEYS.forEach((key,i)=>{out[key]=base+shape[i];});
 const three=Number(stats.threePct);if(three>0&&three<1)out.three+=clamp((three-.35)*60,-8,6);
 out.pass+=near('apg',4,1.1);out.handle+=near('apg',4,.8);out.rebound+=near('rpg',6,1);out.steal+=near('spg',1,5);out.block+=near('bpg',.7,5);
 const boost=SERIES[card.series];
 if(stats.threes===null&&card.player?.season<1980)out.three-=6;
 if(boost){for(const [key,value] of Object.entries(boost.skill||{}))out[key]+=value;out.finish+=boost.boost.drive||0;out.mid+=boost.boost.mid||0;out.three+=boost.boost.three||0;out.defense+=boost.defense||0;}
 // What the card has earned: Court Time perks and Running Mates.
 if(card.boosts)for(const [key,value] of Object.entries(card.boosts)){const name=key==='drive'?'finish':key;if(name in out)out[name]+=value;}
 for(const key of KEYS)out[key]=clamp(out[key],35,108);
 return out;
}
// How the computer thinks. 0 is a beginner, 1 is as sharp as it gets. It never gets better cards.
export const brainOf=sharp=>({sharp,react:lerp(.5,.13,sharp),think:lerp(.62,.26,sharp),noise:lerp(.42,.07,sharp),help:lerp(.2,1,sharp),steal:lerp(.04,.16,sharp),jump:lerp(.3,.92,sharp),timing:lerp(.16,.62,sharp),bite:lerp(.75,.22,sharp)});

const SPOTS=[[25,30.5],[7.5,23.5],[42.5,23.5],[2.8,7],[47.2,7],[15.5,7],[34.5,7],[25,17.5]],BIG=new Set([5,6,7]);
const blank=()=>({pts:0,made:0,shots:0,threes:0,reb:0,ast:0,stl:0,blk:0,tov:0});
// `real` is for full 48 minute games: fewer gambles on defense, so the box score comes out like an NBA one.
export function createCourt({you,cpu,target=15,sharp=.5,mateSharp=.62,first=null,mods=[],lock=null,moment=false,random=Math.random,full=false,pvp=false,timed=null,bench=null,real=false}){
 const share=card=>card.share??.7,P=[...you.map((card,i)=>({card,side:'you',i})),...cpu.map((card,i)=>({card,side:'cpu',i}))].map((row,id)=>({...row,id,share:share(row.card),mins:row.card.mins||0,mine:false,x:25,y:30,vx:0,vy:0,fx:0,fy:-1,en:100,hot:0,sk:skillsOf(row.card),ovr:cardRating(row.card),air:0,airMax:0,stun:0,dash:0,cool:0,wait:0,sprint:false,shot:null,seen:{x:25,y:20},goal:null,cut:0}));
 const s={P,n:you.length,grab:real?.36:1,help:real?2.9:4.2,score:{you:0,cpu:0},target:timed?Infinity:target,side:first||(random()<.5?'you':'cpu'),phase:'check',pause:1.1,clock:SHOT_CLOCK,clear:false,t:0,ctrl:0,lock,moment,full,pvp,ctrl2:pvp?0:null,mods:new Set(mods),random,brains:{you:brainOf(mateSharp),cpu:brainOf(sharp)},stats:P.map(blank),events:[],ball:{s:'held',h:0,x:25,y:30,z:3},marks:{},over:null,last:null,called:false,poss:0,run:{side:null,pts:0},time:null,
  bench:Object.fromEntries(['you','cpu'].map(side=>[side,(bench?.[side]||[]).map(card=>({card,sk:skillsOf(card),ovr:cardRating(card),en:100,row:blank(),share:share(card),mins:card.mins||0}))]))};
 // Quarters. `rate` is how many seconds come off the clock for every real one, and the shot clock runs with it.
 if(timed){const of=timed.quarters||4,q=timed.q||1,length=timed.length||120;s.time={q,of,len:length,left:timed.left??length,ot:timed.ot||Math.round(length*5/12),rate:timed.rate||1,first:s.side,lines:{you:Array(max(of,q)).fill(0),cpu:Array(max(of,q)).fill(0)},outs:{you:timed.outs??3,cpu:timed.outs??3}};}
 if(timed)for(const side of ['you','cpu']){const raw=card=>Math.max(3,Number(card.use??card.player?.stats?.ppg)||cardRating(card)-68),team=[...teamOf(s,side),...s.bench[side]],mean=teamOf(s,side).reduce((sum,p)=>sum+raw(p.card),0)/you.length;for(const p of team)p.use=clamp(raw(p.card)/mean,.4,1.5);}
 on(s);if(full)turnFloor(s,s.side==='you');setUp(s);for(const p of s.P)if(p.goal){p.x=p.goal.x;p.y=p.goal.y;}const h=holder(s);s.ball.x=h.x;s.ball.y=h.y;return s;
}
// ---- which way the floor faces ----
const turned=p=>({x:50-p.x,y:FULL-p.y});
function turnFloor(s,skip){
 if(skip)return;for(const p of s.P){p.x=50-p.x;p.y=FULL-p.y;p.vx=-p.vx;p.vy=-p.vy;p.fx=-p.fx;p.fy=-p.fy;if(p.dx!==undefined){p.dx=-p.dx;p.dy=-p.dy;}p.seen=turned(p.seen);p.goal=null;p.cut=0;}
 const b=s.ball;b.x=50-b.x;b.y=FULL-b.y;for(const key of ['from','to'])if(b[key])b[key]={...b[key],...turned(b[key])};
}
// Gives the ball to the other team, turning the floor with it in a full-court game.
function swapSides(s,side){if(s.side===side)return;s.side=side;if(s.full)turnFloor(s);}
// Where something is on the real floor, where 'you' always attack y = 0. Pass 'cpu' for the other bench's view.
export const worldOf=(s,p,view='you')=>s.full&&(s.side!==view)?{x:50-p.x,y:FULL-p.y}:{x:p.x,y:p.y};
export const facing=(s,view='you')=>s.full&&s.side!==view?-1:1;
const other=side=>side==='you'?'cpu':'you';
const teamOf=(s,side)=>s.P.filter(p=>p.side===side);
const say=(s,kind,data={})=>{const event={id:s.events.length+1,at:s.t,kind,...data};s.events.push(event);return event;};
export const holder=s=>s.ball.s==='held'?s.P[s.ball.h]:null;
function matchUp(s){
 // Each defender takes the closest free man, best defenders choosing first around the ball.
 const D=teamOf(s,other(s.side)),free=new Set(teamOf(s,s.side).map(p=>p.id)),ball=s.ball.s==='held'?s.ball.h:null;s.marks={};
 const pairs=[];for(const d of D)for(const id of free)pairs.push([dist(d,s.P[id])-(id===ball?3:0)+abs(d.i-s.P[id].i)*1.2,d.id,id]);
 const used=new Set();for(const [,d,o] of pairs.sort((a,b)=>a[0]-b[0]))if(!used.has(d)&&free.has(o)){s.marks[d]=o;used.add(d);free.delete(o);}
}
function setUp(s){
 if(s.full&&s.poss>0){inbound(s);return;}
 const O=teamOf(s,s.side),D=teamOf(s,other(s.side)),lead=s.lock!==null&&s.moment&&s.side==='you'&&s.random()<.7?s.P[s.lock]:O.reduce((a,b)=>b.sk.handle>a.sk.handle?b:a);
 s.ball={s:'held',h:lead.id,x:25,y:30,z:3};s.phase='check';s.pause=1.05;s.clock=clockOf(s);s.clear=false;s.last=null;s.called=false;s.poss++;
 for(const p of s.P){p.shot=null;p.stun=0;p.dash=0;p.air=0;p.cool=0;p.wait=.2+s.random()*.3;p.cut=0;}
 place(s,lead);
 for(const d of D)s.marks[d.id]=O.find(p=>p.i===d.i)?.id??O[0].id;
 for(const d of D){const m=s.P[s.marks[d.id]],at=m.goal||m,k=m===lead?.2:.24;d.goal={x:lerp(at.x,HOOP.x,k),y:lerp(at.y,HOOP.y,k)};}
 s.ctrl=s.lock??(s.side==='you'?lead.id:D.find(d=>s.marks[d.id]===lead.id).id);if(s.pvp)s.ctrl2=s.side==='cpu'?lead.id:D.find(d=>s.marks[d.id]===lead.id).id;
 say(s,'check',{side:s.side});
}
const clockOf=s=>s.mods.has('hurry')?10:s.full?24:SHOT_CLOCK;
// How long there really is to get a shot off, in real seconds.
const hurry=s=>s.time?min(s.clock,s.time.left)/s.time.rate:s.clock;
// Full court after a basket or a dead ball: one man takes it out under his own rim and throws it to the ball handler,
// while everyone else runs. Nobody is moved by hand, so a team that jogs back gets beaten back.
function inbound(s){
 const O=teamOf(s,s.side),D=teamOf(s,other(s.side)),lead=O.reduce((a,b)=>b.sk.handle>a.sk.handle?b:a),thrower=O.filter(p=>p!==lead).sort((a,b)=>dist(a,{x:25,y:90})-dist(b,{x:25,y:90}))[0]||lead,left=lead.x<25;
 s.phase='inbound';s.pause=1.25;s.clock=clockOf(s);s.clear=false;s.last=null;s.called=false;s.poss++;for(const p of s.P){p.shot=null;p.stun=min(p.stun,.2);p.dash=0;p.cool=0;p.cut=0;p.wait=.2+s.random()*.3;}
 s.throwIn={from:thrower.id,to:lead.id};s.ball={s:'held',h:thrower.id,x:thrower.x,y:thrower.y,z:3};matchUp(s);place(s,lead);
 lead.goal={x:left?17:33,y:79};thrower.goal={x:left?21:29,y:92.4};
 s.ctrl=s.lock??(s.side==='you'?lead.id:guardOf(s,lead.id)??s.ctrl);if(s.pvp)s.ctrl2=s.side==='cpu'?lead.id:guardOf(s,lead.id)??s.ctrl2;
 say(s,'inbound',{side:s.side});
}
// Off-ball spacing: bigs near the rim, everyone else around the arc, nobody on top of the ball.
function place(s,ball){
 const O=teamOf(s,s.side).filter(p=>p!==ball),taken=new Set();if(s.phase==='check')ball.goal={x:25,y:s.full?46:29.5};
 const near=SPOTS.map(([x,y],i)=>[hypot(x-(ball.goal?.x??ball.x),y-(ball.goal?.y??ball.y)),i]).filter(([d])=>d<9).map(([,i])=>i);near.forEach(i=>taken.add(i));
 let bigs=0;
 for(const p of [...O].sort((a,b)=>b.sk.rebound-a.sk.rebound)){
  const big=p.sk.three<78&&p.sk.rebound>p.sk.handle&&bigs<(s.n>3?2:1);if(big)bigs++;
  let best=null;SPOTS.forEach(([x,y],i)=>{if(taken.has(i))return;const cost=hypot(x-p.x,y-p.y)*.5+(BIG.has(i)===big?0:16)+(big&&i===7&&bigs<2?5:0)+s.random()*7;if(!best||cost<best[0])best=[cost,i,x,y];});
  if(best){taken.add(best[1]);p.goal={x:best[2],y:best[3]};}
 }
}
// ---- shooting ------------------------------------------------------------------------------------
export const GRADES={perfect:.27,good:.1,ok:-.05,bad:-.22};
// 0 is wide open, 1 is a hand in the face. Being between the shooter and the rim matters most.
export function contestOn(s,p){
 let worst=0;const reach=s.mods.has('moon')?1.25:1;
 for(const d of s.P){if(d.side===p.side||d.stun>.25)continue;
  const gap=dist(d,p);if(gap>8*reach)continue;
  const ahead=((d.x-p.x)*(HOOP.x-p.x)+(d.y-p.y)*(HOOP.y-p.y))/max(.1,gap*max(.1,fromHoop(p))),close=clamp(1-(gap-2.2)/(4.3*reach),0,1);
  worst=max(worst,close*(.62+.38*max(0,ahead))*(d.air>0?1.2:.8)*(1+(d.sk.defense-80)*.008));
 }
 return clamp(worst,0,1.15);
}
export function makeChance(s,p,{timing='good',contest=contestOn(s,p),at=p}={}){
 const zone=zoneOf(at),d=fromHoop(at),skill=zone==='rim'?p.sk.finish:zone==='three'?p.sk.three:p.sk.mid;
 const base=zone==='rim'?.6-max(0,d-3)*.03:zone==='three'?.45-max(0,d-25)*.03:.56-max(0,d-12)*.006;
 const tired=p.en<55?(55-p.en)/55*.16:0,moving=zone==='rim'?0:clamp((hypot(p.vx,p.vy)-5)/9,0,1)*.08;
 return clamp(base+(skill-80)*.0085+GRADES[timing]-contest*(zone==='rim'?.42:.33)-tired-moving+min(3,p.hot)*.025+(s.mods.has('hothand')?.14:0),.03,timing==='perfect'&&contest<.35?.99:.95);
}
export const pointsAt=(s,at)=>s.mods.has('fourpoint')&&fromHoop(at)>=28?4:isThree(at)?3:2;
export const canShoot=s=>s.phase==='live'&&s.ball.s==='held'&&!s.clear;
export const METER=.8;
export const windowOf=(p,contest=0)=>clamp(.036+((zoneOf(p)==='three'?p.sk.three:p.sk.mid)-75)*.0014-contest*.018,.02,.075);
// What pressing shoot does from here, so a phone playing online can start its own meter without waiting for an answer.
const attackRim=p=>{const d=fromHoop(p),toward=(p.vx*(HOOP.x-p.x)+p.vy*(HOOP.y-p.y))/max(1,d);return {d,toward,rim:d<5.5||(d<10&&toward>5)};};
const jumperTime=p=>lerp(.92,.68,clamp((p.sk.mid-60)/40,0,1));
export const jumperFrom=(s,p)=>canShoot(s)&&s.ball.h===p.id&&!p.shot&&p.stun<=0&&!attackRim(p).rim?jumperTime(p):0;
export const topOf=(s,p)=>(12.4+(p.sk.speed-75)*.075)*(s.mods.has('turbo')?1.32:1)*(p.en<20?.86:1)*(holder(s)===p?.93:1);
// Picks a saved game back up with a dead ball for whoever had it.
export function resumeCourt(s){on(s);if(s.phase==='over')return s;for(const p of s.P){p.vx=p.vy=0;p.shot=null;p.goal=null;p.stun=p.air=p.dash=0;p.seen={x:p.x,y:p.y};}const b=s.ball;s.ball={s:'net',x:clamp(b.x,2,48),y:clamp(b.y,2,LEN-2),z:1,t:0};s.poss=max(1,s.poss);dead(s,.6);return s;}
function startShot(s,p,by){
 if(!canShoot(s)||s.ball.h!==p.id||p.shot||p.stun>0)return;
 const {d,toward,rim}=attackRim(p);
 if(rim){const lane=contestOn(s,p),dunk=p.sk.finish>=80&&d<9&&lane<.55&&(toward>4||p.sk.finish>90);p.shot={kind:dunk?'dunk':'layup',t:0,dur:dunk?.5:.44,by};}
 else p.shot={kind:'jump',t:0,dur:jumperTime(p),by,goal:null};
 p.air=p.airMax=p.shot.kind==='jump'?0:p.shot.dur+.15;
 if(by==='ai'&&p.shot.kind==='jump'){const b=s.brains[p.side],roll=s.random(),w=windowOf(p);p.shot.goal=METER+(s.random()<.5?-1:1)*(roll<b.timing*.45?w*.5:roll<b.timing+.25?.08:.15+s.random()*.08);}
 say(s,'gather',{p:p.id,shot:p.shot.kind});
}
export const gradeOf=(p,fill,contest=0)=>{const off=abs(fill-METER),w=windowOf(p,contest);return off<=w?'perfect':off<=.1+w*.4?'good':off<=.2?'ok':'bad';};
function release(s,p,timing){
 const contest=contestOn(s,p),at={x:p.x,y:p.y},zone=zoneOf(at),kind=p.shot.kind,pts=pointsAt(s,at),st=s.stats[p.id];p.shot=null;p.cool=.35;p.air=max(p.air,.3);p.airMax=max(p.airMax,.3);
 // A jumper in the way can get a hand on it.
 for(const d of s.P){if(d.side===p.side||d.air<=0||d.stun>0)continue;const gap=dist(d,p),ahead=fromHoop(d)<fromHoop(p)+1.2,reach=(zone==='rim'?4.6:3.6)*(s.mods.has('moon')?1.3:1);
  if(gap<reach&&ahead&&s.random()<clamp((zone==='rim'?.3:.17)+(d.sk.block-(zone==='rim'?p.sk.finish:86))*.009-(kind==='dunk'?.12:0),.02,.62)){
   st.shots++;p.hot=0;s.stats[d.id].blk++;s.ball={s:'loose',x:p.x,y:p.y,z:9,t:0,dur:.75,from:{x:p.x,y:p.y,z:9},to:clampSpot(p.x+(s.random()-.5)*16,p.y+(s.random()-.2)*14),shooter:p.id};
   say(s,'block',{p:p.id,by:d.id});return;}
 }
 const chance=makeChance(s,p,{timing,contest,at})+(kind==='dunk'?.16:0),far=fromHoop(at);
 st.shots++;s.ball={s:'shot',x:p.x,y:p.y,z:8,from:{x:p.x,y:p.y,z:kind==='dunk'?10:8},t:0,dur:(kind==='dunk'?.18:kind==='layup'?.42:.62+far*.018)*(s.mods.has('moon')?1.5:1),arc:kind==='dunk'?.5:(kind==='layup'?3:7+far*.16)*(s.mods.has('moon')?1.6:1),made:s.random()<chance,shooter:p.id,pts,zone,kind,timing,contest,chance};
 say(s,'shot',{p:p.id,zone,shot:kind,timing,contest,pts,chance,who:p.card.player?.name});
}
const clampSpot=(x,y)=>({x:clamp(x,2,48),y:clamp(y,2,LEN-3)});

function pass(s,p,to){
 if(!to||to===p||s.ball.s!=='held'||s.ball.h!==p.id||p.shot)return false;
 const lead={x:clamp(to.x+to.vx*.22,1.5,48.5),y:clamp(to.y+to.vy*.22,1.5,LEN-1.5)},far=max(1,hypot(lead.x-p.x,lead.y-p.y)),dur=far/46+.06;let pick=null;
 for(const d of s.P){if(d.side===p.side||d.stun>0)continue;
  const u=((d.x-p.x)*(lead.x-p.x)+(d.y-p.y)*(lead.y-p.y))/(far*far);if(u<.12||u>.96)continue;
  const off=hypot(p.x+(lead.x-p.x)*u-d.x,p.y+(lead.y-p.y)*u-d.y);if(off>2.6||d.id===guardOf(s,p.id)&&u<.3)continue;
  if(s.random()<clamp((.26*(1-off/2.6)+(d.sk.steal-p.sk.pass)*.005)*(s.brains[d.side].sharp*.5+.6),.01,.45)*s.grab&&(!pick||u<pick.u))pick={id:d.id,u};
 }
 s.ball={s:'pass',x:p.x,y:p.y,z:4,from:{x:p.x,y:p.y},to:lead,t:0,dur,target:to.id,by:p.id,pick};p.cool=.2;s.called=false;say(s,'pass',{p:p.id,to:to.id});return true;
}
function flip(s,winner,kind){
 // The other team got it live: they have to take it back past the arc before they can score.
 swapSides(s,winner.side);s.clear=!s.full&&fromHoop(winner)<ARC;s.clock=clockOf(s);s.last=null;s.called=false;s.poss++;give(s,winner);matchUp(s);s.P.forEach(p=>{p.cut=0;p.wait=.15+s.random()*.3;});place(s,winner);winner.goal=null;
 if(s.moment)end(s,kind);
}
function give(s,p){p.held=0;p.goal=p.goal?.drive?null:p.goal;s.ball={s:'held',h:p.id,x:p.x,y:p.y,z:3};p.wait=max(p.wait,.12);p.shot=null;if(s.lock===null)s.ctrl=p.side==='you'?p.id:guardOf(s,p.id)??s.ctrl;if(s.pvp)s.ctrl2=p.side==='cpu'?p.id:guardOf(s,p.id)??s.ctrl2;}
const guardOf=(s,id)=>{const d=Object.keys(s.marks).find(key=>s.marks[key]===id);return d===undefined?null:Number(d);};
function end(s,why){s.phase='over';s.over={why,...s.over};}
function dead(s,pause){s.phase='dead';s.pause=pause;}
function turnover(s,p,why){s.stats[p.id].tov++;say(s,'turnover',{p:p.id,why});swapSides(s,other(s.side));if(s.moment){end(s,'turnover');return;}dead(s,.9);}

// ---- the computer ------------------------------------------------------------------------------------
const openness=(s,p)=>{let gap=99;for(const d of s.P)if(d.side!==p.side)gap=min(gap,dist(d,p));return gap;};
const laneBlockers=(s,p)=>{let n=0;const far=max(1,fromHoop(p)),own=guardOf(s,p.id);for(const d of s.P){if(d.side===p.side||d.stun>.2)continue;const share=d.id===own?.28:1;const u=((d.x-p.x)*(HOOP.x-p.x)+(d.y-p.y)*(HOOP.y-p.y))/(far*far);if(u<.02||u>1.05)continue;const off=hypot(p.x+(HOOP.x-p.x)*u-d.x,p.y+(HOOP.y-p.y)*u-d.y);n+=clamp(1-off/4.6,0,1)*share;}return n;};
const worth=(s,p)=>{const c=contestOn(s,p);return makeChance(s,p,{timing:'good',contest:c})*pointsAt(s,p);};
// In a game with a clock, who is owed the ball: his usual share of the shots against what he has had so far.
function due(s,p){
 if(!s.time)return 0;const floor=teamOf(s,p.side),gone=max(60,(s.time.q>s.time.of?s.time.of*s.time.len:(s.time.q-1)*s.time.len)+s.time.len-s.time.left);let shots=0,uses=0;for(const q of floor){shots+=s.stats[q.id].shots;uses+=q.use||1;}for(const b of s.bench[p.side])shots+=b.row.shots;
 const fair=shots*min(1,p.mins/gone)*(p.use||1)/uses*1.02;return clamp((fair-s.stats[p.id].shots)/(1.4+fair*.22),-1.6,1.1);
}
function think(s,p){
 const b=s.brains[p.side],n=()=>(s.random()+s.random()-1)*b.noise,mates=teamOf(s,p.side).filter(q=>q!==p),d=fromHoop(p);
 p.wait=b.think*(.7+s.random()*.6);
 if(s.time&&s.time.left/s.time.rate<.95){startShot(s,p,'ai');return;}
 if(LEN>47&&p.y>38){
  // Bringing it up: throw it ahead if someone is alone, attack if nobody is back, otherwise walk into a set.
  const ahead=mates.filter(q=>q.y<p.y-16&&openness(s,q)>7&&dist(p,q)<48).sort((a,b)=>a.y-b.y)[0];if(ahead&&p.held>.25&&s.random()<.42&&pass(s,p,ahead))return;
  const back=s.P.filter(q=>q.side!==p.side&&q.stun<=0&&q.y<p.y-3&&q.y<48).length,clean=(back===0||back===1&&s.n>3&&s.random()<.3)&&laneBlockers(s,p)<.6;p.wait=.3;p.goal=clean?{x:HOOP.x+(p.x<25?-1.6:1.6),y:HOOP.y+1.2,drive:true}:{x:clamp(25+(p.x-25)*.75+n()*6,8,42),y:27.5,push:true};return;
 }
 if(s.clear){const far=d<ARC+.8;p.goal=far?outward(p):null;if(far){const free=mates.filter(q=>isThree(q)&&openness(s,q)>5)[0];if(free&&s.random()<.5&&openness(s,p)<5)pass(s,p,free);}return;}
 if(s.lock!==null&&p.side==='you'&&p.id!==s.lock&&s.called){const me=s.P[s.lock];if(openness(s,me)>3.2||s.random()<.4){if(pass(s,p,me))return;}}
 const want=due(s,p),late=clamp((5.5-hurry(s))/5.5,0,1),bar=lerp(1.12,.2,late)-(p.hot>1?.08:0)-want*.24*(1-late);
 const shoot=worth(s,p)+n()*.7,lane=laneBlockers(s,p),edge=(p.sk.speed+p.sk.handle-160)*.004,drive=d<9?0:clamp(1.12-lane*.4+edge,.1,1.3)*(1+(p.sk.finish-80)*.01)*(p.en>25?1:.7)+want*.2+n();
 let best=null;for(const q of mates){const value=worth(s,q)*(1-clamp(dist(p,q)-20,0,20)*.012)+(q.cut>0&&fromHoop(q)<11?.18:0)+(openness(s,q)-5)*.03+due(s,q)*.3+n()*.7;if(!best||value>best.value)best={q,value};}
 if(shoot>=bar&&shoot>=(best?.value??0)-.12&&shoot>=drive-.12){startShot(s,p,'ai');return;}
 if(late>.85){startShot(s,p,'ai');return;}
 if(best&&p.held>.5&&best.value>drive+.06&&best.value>shoot+.1&&best.value>.95&&pass(s,p,best.q))return;
 if(drive>.8||late>.4){const side=p.x<HOOP.x?-1:1;p.goal={x:HOOP.x+side*(1+s.random()*2.4),y:HOOP.y+1.4,drive:true};p.stall=0;p.wait=.55+s.random()*.4;const g=guardOf(s,p.id);if(g!==null&&dist(s.P[g],p)<4.6&&p.en>22&&p.cool<=0&&s.random()<.35+b.sharp*.4)crossover(s,p,HOOP);return;}
 // Nothing there yet: swing it, or probe for a better angle.
 if(best&&p.held>1&&s.random()<.3&&openness(s,best.q)>4.5&&pass(s,p,best.q))return;
 const a=Math.atan2(p.y-HOOP.y,p.x-HOOP.x)+(s.random()-.5)*.9,r=clamp(d+(s.random()-.5)*8,17,27);p.goal=clampSpot(HOOP.x+Math.cos(a)*r,HOOP.y+abs(Math.sin(a))*r);
}
// A drive is a commitment: keep going, slide around the man in front, and only rethink if help walls it off.
function drive(s,p,dt){
 const on=p.goal?.drive&&!s.clear;p.wait-=dt;
 if(!on){p.stall=0;if(p.wait<=0)think(s,p);return;}
 const d=fromHoop(p);if(d<6.2||(d<8&&s.random()<dt*7)){startShot(s,p,'ai');return;}
 if(d>9.5&&d<19&&!isThree(p)&&openness(s,p)>3.9&&s.random()<dt*clamp(.9+(p.sk.mid-p.sk.finish)*.09,.15,2.6)){startShot(s,p,'ai');return;}
 const v=hypot(p.vx,p.vy);p.stall=v<4.5&&p.dash<=0?(p.stall||0)+dt:0;
 if(LEN>47&&d>36&&laneBlockers(s,p)>1){p.goal=null;p.wait=0;return;}
 const man=s.P.filter(q=>q.side!==p.side&&q.stun<=0&&dist(q,p)<4.4&&fromHoop(q)<d).sort((a,b)=>dist(a,p)-dist(b,p))[0];
 if(man){const ux=(HOOP.x-p.x)/d,uy=(HOOP.y-p.y)/d,side=(man.x-p.x)*uy-(man.y-p.y)*ux>0?-1:1;p.goal={x:clamp(p.x+ux*6-uy*side*-5,2,48),y:clamp(p.y+uy*6+ux*side*-5,2,LEN-2),drive:true};
  if(p.cool<=0&&p.en>22&&dist(man,p)<3.7&&s.random()<dt*(1+s.brains[p.side].sharp*3))crossover(s,p,HOOP);}
 else p.goal={x:HOOP.x+(p.x<HOOP.x?-1.4:1.4),y:HOOP.y+1,drive:true};
 if(p.stall>.38||(p.wait<=0&&laneBlockers(s,p)>1.25)){p.stall=0;p.goal=null;p.held=1;
  const open=teamOf(s,p.side).filter(q=>q!==p&&openness(s,q)>5.2).sort((a,b)=>worth(s,b)-worth(s,a))[0];
  if(open&&s.random()<.35+s.brains[p.side].sharp*.55&&pass(s,p,open))return;
  if(d<19&&!isThree(p)&&worth(s,p)>.8){startShot(s,p,'ai');return;}
  p.wait=.15;}
}
const outward=p=>{const k=(ARC+2.4)/max(1,fromHoop(p)),up=p.y<16;return clampSpot(up?p.x+(p.x<25?-6:6):HOOP.x+(p.x-HOOP.x)*k,up?p.y+12:HOOP.y+(p.y-HOOP.y)*k);};
// A quick change of direction. A beaten defender freezes for a moment.
function crossover(s,p,toward,back=false){
 if(p.cool>0||p.stun>0||p.shot||p.en<10)return false;
 const a=hypot(toward.x-p.x,toward.y-p.y)||1;let dx=(toward.x-p.x)/a,dy=(toward.y-p.y)/a;
 const g=s.P.filter(d=>d.side!==p.side&&dist(d,p)<5.6).sort((x,y)=>dist(x,p)-dist(y,p))[0];
 if(g&&!back){const cross=(g.x-p.x)*dy-(g.y-p.y)*dx,turn=cross>0?-.62:.62,c=Math.cos(turn),q=Math.sin(turn);[dx,dy]=[dx*c-dy*q,dx*q+dy*c];
  const roll=clamp(.36+(p.sk.handle-g.sk.defense)*.011-(s.brains[g.side].sharp-.5)*.16+(p.en-60)*.002,.08,.8);
  if(s.random()<roll){g.stun=.42+s.random()*.35;if(roll>.4&&s.random()<.28){g.stun=1.15;say(s,'ankles',{p:p.id,by:g.id});}}}
 p.dash=back?.26:.34;p.dx=dx;p.dy=dy;p.cool=.85;p.en=max(0,p.en-11);say(s,'move',{p:p.id});return true;
}
// Left and right are the way you see them. Back is a step back from the rim, and anything else goes where you point.
const moveAim=(p,way)=>way==='left'?{x:p.x-10,y:p.y-2}:way==='right'?{x:p.x+10,y:p.y-2}:way==='back'?{x:p.x*2-HOOP.x,y:p.y*2-HOOP.y}:p.steer&&way!=='rim'?{x:p.x+p.steer.x*10,y:p.y+p.steer.y*10}:HOOP;
// Teammates in a fixed order, so pass buttons 1 to 4 always mean the same person while you have the ball.
export const matesOf=s=>{const h=holder(s);return h?teamOf(s,h.side).filter(p=>p!==h).sort((a,b)=>a.i-b.i).map(p=>p.id):[];};
function reach(s,d){
 if(d.cool>0||d.stun>0||d.air>0)return;const h=holder(s);d.cool=.8;d.en=max(0,d.en-4);
 if(!h||h.side===d.side||dist(h,d)>4.8||s.phase!=='live'){d.stun=.25;return;}
 const chance=clamp(.17+(d.sk.steal-h.sk.handle)*.008+(h.shot?.06:0)+(h.dash>0?-.08:.02)+(h.en<35?.07:0),.03,.5);
 if(s.random()<chance){s.stats[d.id].stl++;s.stats[h.id].tov++;h.stun=.35;say(s,'steal',{p:h.id,by:d.id});flip(s,d,'steal');}
 else{d.stun=.52;say(s,'reach',{p:d.id});}
}
const jump=(s,d)=>{if(d.air>0||d.stun>0||d.cool>0)return;d.air=d.airMax=s.mods.has('moon')?.85:.56;d.cool=.95;d.en=max(0,d.en-5);say(s,'jump',{p:d.id});};
function defend(s,d,dt){
 const b=s.brains[d.side],m=s.P[s.marks[d.id]]||teamOf(s,s.side)[0],h=holder(s),k=clamp(dt/b.react,0,1);
 d.seen.x+=(m.x+m.vx*.06-d.seen.x)*k;d.seen.y+=(m.y+m.vy*.06-d.seen.y)*k;
 const onBall=h===m,far=fromHoop(d.seen);let goal;
 if(onBall||(s.ball.s==='pass'&&s.ball.target===m.id)){
  const gap=s.clear?6:clamp(3.1+(80-m.sk.three)*.05,2.4,5.2)*(far<11?.72:1),u=clamp(gap/max(1,far),0,.9);goal={x:lerp(d.seen.x,HOOP.x,u),y:lerp(d.seen.y,HOOP.y,u)};
 }else{
  const u=s.clear?.3:BIGMAN(m)?.12:clamp(.14+(dist(m,s.ball)-14)*.012,.14,.36),bx=lerp(d.seen.x,HOOP.x,u),by=lerp(d.seen.y,HOOP.y,u);goal={x:lerp(bx,s.ball.x,.1),y:lerp(by,s.ball.y,.08)};
 }
 // Help: the closest free defender steps in front of a drive that has beaten its man.
 if(h&&!onBall&&!s.clear&&fromHoop(h)<18){const g=guardOf(s,h.id);const beat=g===null||s.P[g].stun>0||fromHoop(s.P[g])>fromHoop(h)-.4;
  if(beat){const helper=s.P.filter(q=>q.side===d.side&&q.id!==g&&q.stun<=0).sort((x,y)=>dist(x,HOOP)+dist(x,h)*.6-dist(y,HOOP)-dist(y,h)*.6)[0];if(helper===d&&(d.helping=d.helping??(s.random()<b.help)))goal={x:lerp(h.x,HOOP.x,.55),y:lerp(h.y,HOOP.y,.55)};}else d.helping=undefined;}
 else d.helping=undefined;
 // Open floor: get back first, then pick up your man. The one on the ball gives ground until half court.
 if(LEN>47&&h&&h.y>42){if(onBall)goal={x:lerp(m.x,HOOP.x,.3),y:clamp(m.y-13,21,58)};else{const at=m.goal||{x:m.x,y:min(m.y,28)};goal={x:lerp(at.x,HOOP.x,.32),y:min(d.y,lerp(at.y,HOOP.y,.34)+3)};}}
 else if(LEN>47&&!h&&s.ball.s==='pass'&&s.ball.y>50&&!onBall)goal={x:lerp(goal.x,HOOP.x,.3),y:min(goal.y,30)};
 d.goal=goal;
 const shooter=h?.shot?h:null;
 if(shooter&&dist(d,shooter)<(shooter.shot.kind==='jump'?7:8)){const left=shooter.shot.dur*(shooter.shot.kind==='jump'?METER:1)-shooter.shot.t;d.goal={x:lerp(shooter.x,HOOP.x,.12),y:lerp(shooter.y,HOOP.y,.12)};if(left<.2+.1*b.sharp&&dist(d,shooter)<5.4&&d.leapt!==shooter.shot){d.leapt=shooter.shot;if(s.random()<b.jump)jump(s,d);}}
 if(onBall&&!shooter&&dist(d,h)<4&&s.random()<b.steal*s.grab*dt*(1+(d.sk.steal-80)*.02))reach(s,d);
}
const BIGMAN=m=>m.sk.three<76&&fromHoop(m)<12;
function offBall(s,p,ball,dt){
 p.wait-=dt;if(p.cut>0){p.cut-=dt;if(p.cut<=0){p.goal=null;p.wait=0;}return;}
 if(p.wait>0&&p.goal)return;
 p.wait=1.1+s.random()*1.7;const g=guardOf(s,p.id),d=g===null?null:s.P[g];
 if(ball&&!s.clear&&fromHoop(p)>13&&d&&(d.stun>0||dist(d,p)<3.4&&s.random()<.34)&&laneBlockers(s,p)<1.3){p.cut=1.5;p.goal={x:HOOP.x+(p.x<25?-2.5:2.5),y:HOOP.y+2};return;}
 const taken=new Set(teamOf(s,p.side).filter(q=>q!==p&&q.goal).map(q=>SPOTS.findIndex(([x,y])=>x===q.goal.x&&y===q.goal.y))),big=p.sk.three<78&&p.sk.rebound>p.sk.handle,from=ball||s.ball;let best=null;
 SPOTS.forEach(([x,y],i)=>{if(taken.has(i)||hypot(x-from.x,y-from.y)<9)return;const cost=hypot(x-p.x,y-p.y)*.55+(BIG.has(i)===big?0:13)+s.random()*11;if(!best||cost<best[0])best=[cost,x,y];});
 if(best)p.goal={x:best[1],y:best[2]};
}

// ---- one tick ----------------------------------------------------------------------------------------------
// input: {x,y} stick, shoot and sprint (held), and one-shot taps: pass, passTo (player id + 1), move (true, or left, right, back, rim), steal, jump, swap.
// Null plays that side by computer. input runs 'you'; input2 is a second person running the other team.
// Your player only ever goes where you push the stick. Nothing walks him back on defense or into a spot on offense.
const TAPS=['pass','move','steal','jump','swap','passTo'],clearTaps=input=>{if(input)for(const key of TAPS)input[key]=false;};
export function stepCourt(s,dt,input=null,input2=null){
 on(s);if(s.phase==='over')return s;if(!s.pvp)input2=null;
 s.t+=dt;const users=[];for(const p of s.P)p.mine=false;if(input)users.push({in:input,side:'you',key:'ctrl',p:s.P[s.ctrl]});if(input2)users.push({in:input2,side:'cpu',key:'ctrl2',p:s.P[s.ctrl2]});
 for(const u of users){u.p.mine=true;u.p.cut=0;}
 for(const p of s.P){if(!p.mine){p.sprint=false;p.steer=null;}p.cool=max(0,p.cool-dt);p.stun=max(0,p.stun-dt);p.dash=max(0,p.dash-dt);p.air=max(0,p.air-dt);}
 // The stick is read from the seat you're sitting in, so it turns with the floor.
 const steer=u=>{const k=s.full&&s.side!==u.side?-1:1,x=(u.in.x||0)*k,y=(u.in.y||0)*k,stick=min(1,hypot(x,y)),me=u.p;me.steer=stick>.12?{x:x/max(1,hypot(x,y)),y:y/max(1,hypot(x,y)),k:stick}:null;me.sprint=Boolean(u.in.sprint&&me.steer&&me.stun<=0&&(me.sprint?me.en>1:me.en>14));};
 if(s.phase==='dead'){for(const u of users)steer(u);s.pause-=dt;coast(s,dt);flight(s,dt);if(s.phase!=='dead')return s;if(clockOut(s))return s;if(s.pause<=0){coach(s);setUp(s);}clearTaps(input);clearTaps(input2);return s;}
 if(s.phase==='check'){
  s.pause-=dt;for(const p of s.P){const g=p.goal||p,k=min(1,dt*7);p.vx=(g.x-p.x)*5;p.vy=(g.y-p.y)*5;p.x+=(g.x-p.x)*k;p.y+=(g.y-p.y)*k;p.en=min(100,p.en+dt*7);}
  const h=holder(s);s.ball.x=h.x;s.ball.y=h.y;if(s.pause<=0){s.phase='live';for(const p of s.P){p.vx=p.vy=0;p.seen={x:p.x,y:p.y};}s.P.forEach(p=>{const m=s.P[s.marks[p.id]];if(m)p.seen={x:m.x,y:m.y};});}
  clearTaps(input);clearTaps(input2);return s;
 }
 if(s.phase==='inbound'){
  for(const u of users)steer(u);s.pause-=dt;const {from,to}=s.throwIn,thrower=s.P[from],lead=s.P[to];
  for(const p of s.P){if(p.side!==s.side&&!p.mine){const m=s.P[s.marks[p.id]]||lead,at=m===lead?{x:lerp(lead.goal.x,25,.3),y:60}:m.goal||m;p.goal={x:lerp(at.x,HOOP.x,.3),y:m===lead?58:lerp(at.y,HOOP.y,.32)+3};}}
  move(s,dt);s.ball.x=thrower.x;s.ball.y=thrower.y;s.ball.z=4;clearTaps(input);clearTaps(input2);
  if(s.pause<=0&&(dist(thrower,thrower.goal||thrower)<9||s.pause<-1.2)){s.phase='live';thrower.goal=null;
   // It goes to you wherever you are, unless you ran the length of the floor. Then it goes to the closest man.
   const to=lead.mine&&dist(thrower,lead)>42?teamOf(s,s.side).filter(p=>p!==thrower&&p!==lead).sort((a,b)=>dist(a,thrower)-dist(b,thrower))[0]||lead:lead;pass(s,thrower,to);}
  return s;
 }
 const h=holder(s);
 // The people playing.
 for(const u of users){
  const me=u.p,input=u.in,offense=s.side===u.side,take=key=>{if(!input[key])return false;const value=input[key];input[key]=false;return value;};steer(u);
  if(h===me){
   if(input.shoot&&!me.shot&&!me.tapped){me.tapped=true;if(s.clear)say(s,'clearfirst');else startShot(s,me,u.side);}
   const way=take('move');if(way)crossover(s,me,moveAim(me,way),way==='back');
   const direct=take('passTo'),tap=take('pass'),to=direct?s.P[direct-1]:tap?bestPass(s,me):null;if(to&&to.side===me.side&&!me.shot)pass(s,me,to);
  }else if(offense){if(take('pass')&&s.lock!==null&&h){s.called=true;h.wait=min(h.wait,.25);say(s,'call',{p:me.id});}take('move');if(input.shoot&&s.ball.s==='loose')jump(s,me);}
  else{if(take('steal'))reach(s,me);if(take('jump'))jump(s,me);if(take('swap')&&(s.lock===null||u.side==='cpu')){const list=teamOf(s,u.side).filter(p=>p!==me).sort((a,b)=>dist(a,s.ball)-dist(b,s.ball));s[u.key]=list[0].id;}}
  if(!input.shoot)me.tapped=false;clearTaps(input);
 }
 // Everyone else. The player you control is never moved for you: let go of the stick and he stops.
 for(const p of s.P){
  const mine=p.mine;if(mine)p.goal=null;
  if(s.ball.s==='loose'){const list=teamOf(s,p.side).sort((a,b)=>dist(a,s.ball.to)-dist(b,s.ball.to));if(!mine)p.goal=list.indexOf(p)<2?s.ball.to:p.goal;continue;}
  if(p.side===s.side){
   if(p===h){p.held=(p.held||0)+dt;if(!mine&&!p.shot)drive(s,p,dt);}
   else if(!mine)offBall(s,p,h,dt);
  }else if(!mine)defend(s,p,dt);
 }
 // Shots in progress.
 for(const p of s.P)if(p.shot){
  const q=p.shot;q.t+=dt;
  if(q.kind==='jump'){const fill=q.t/q.dur;
   const held=users.find(u=>u.side===q.by);if(held){const seen=held.in.fill>=0?held.in.fill:fill;if(!held.in.shoot||fill>=(held.in.remote?1.75:1.28)){if(seen<.3){p.shot=null;p.cool=.25;say(s,'fake',{p:p.id});for(const d of s.P)if(d.side!==p.side&&!d.mine&&dist(d,p)<5.5&&s.random()<s.brains[d.side].bite){jump(s,d);d.stun=max(d.stun,.2);}}else release(s,p,gradeOf(p,min(seen,1.2),contestOn(s,p)));if(held.in.remote)held.in.fill=-1;}}
   else if(fill>=(q.goal??METER))release(s,p,gradeOf(p,fill,contestOn(s,p)));
  }else if(q.t>=q.dur)release(s,p,s.random()<.25+(p.sk.finish-75)*.012?'perfect':'good');
 }
 move(s,dt);
 if(s.ball.s==='held'){const p=s.P[s.ball.h];s.ball.x=p.x+p.fx*1.3;s.ball.y=p.y+p.fy*1.3;s.ball.z=p.shot?7+p.shot.t*4:2.4;
  if(s.clear&&fromHoop(p)>=ARC){s.clear=false;s.clock=clockOf(s)-2;say(s,'cleared',{side:s.side});place(s,p);}
  s.clock-=dt*(s.time?.rate||1);if(s.clock<=0&&!p.shot)turnover(s,p,'clock');}
 else if(s.ball.s==='pass')s.clock=max(.4,s.clock-dt*(s.time?.rate||1));
 if(s.time){const gone=min(s.time.left,dt*s.time.rate);s.time.left-=gone;for(const p of s.P)p.mins+=gone;for(const side of ['you','cpu'])for(const b of s.bench[side])b.en=min(100,b.en+dt*6);}
 flight(s,dt);clockOut(s);
 return s;
}
// ---- quarters, timeouts and substitutions ----
// The horn. A shot already in the air still counts.
function clockOut(s){
 const t=s.time;if(!t||t.left>0||s.ball.s==='shot'||s.phase==='over')return false;
 const last=t.q>=t.of&&s.score.you!==s.score.cpu;say(s,'quarter',{q:t.q,last});
 if(last){s.over={winner:s.score.you>s.score.cpu?'you':'cpu'};end(s,'time');return true;}
 const half=t.q===t.of/2;t.q++;t.left=t.q>t.of?t.ot:t.len;for(const side of ['you','cpu'])t.lines[side][t.q-1]??=0;
 for(const p of s.P){p.shot=null;p.hot=0;p.en=min(100,p.en+(half?70:40));}s.run={side:null,pts:0};
 const next=t.q>t.of?s.random()<.5?'you':'cpu':t.q===4?t.first:other(t.first);s.ball={s:'net',x:clamp(s.ball.x,2,48),y:clamp(s.ball.y,2,LEN-2),z:1,t:0};swapSides(s,next);dead(s,2.6);return true;
}
export const canTimeout=(s,side)=>Boolean(s.time&&s.time.outs[side]>0&&(s.phase==='dead'||s.phase==='inbound'||s.phase==='live'&&s.side===side&&s.ball.s==='held'&&!s.P[s.ball.h].shot));
// Your legs come back, the other team's run is over, and you get the ball in again.
export function callTimeout(s,side){
 on(s);if(!canTimeout(s,side))return false;s.time.outs[side]--;for(const p of s.P){p.en=min(100,p.en+(p.side===side?45:25));if(p.side!==side)p.hot=0;p.shot=null;}if(s.run.side!==side)s.run={side:null,pts:0};
 say(s,'timeout',{side});const b=s.ball;if(b.s!=='net')s.ball={s:'net',x:clamp(b.x,2,48),y:clamp(b.y,2,LEN-2),z:1,t:0};dead(s,2.2);return true;
}
const SLOT=['PG','SG','SF','PF','C'],placeOf=card=>{const i=SLOT.indexOf(card.player?.position);return i<0?card.player?.position==='G'?.5:2.5:i;};
export function substitute(s,p,k){
 const list=s.bench[p.side],b=list[k];if(!b)return;list[k]={card:p.card,sk:p.sk,ovr:p.ovr,en:p.en,row:s.stats[p.id],share:p.share,mins:p.mins,use:p.use};
 Object.assign(p,{card:b.card,sk:b.sk,ovr:b.ovr,en:b.en,share:b.share,mins:b.mins,use:b.use,hot:0,shot:null,held:0});s.stats[p.id]=b.row;say(s,'sub',{p:p.id,on:b.card.player.name,off:list[k].card.player.name});
}
// Every dead ball, each coach looks at who is owed minutes and who is out of breath. Close games end with the best five.
function coach(s){
 const t=s.time;if(!t)return;const played=t.q>t.of?t.of*t.len:(t.q-1)*t.len+t.len-t.left,close=t.q>=t.of&&t.left<t.len*.36&&abs(s.score.you-s.score.cpu)<13;
 for(const side of ['you','cpu']){
  if(s.run.side&&s.run.side!==side&&s.run.pts>=9&&t.outs[side]>(close?0:1)&&!s.P.some(p=>p.side===side&&p.mine)&&!s.human?.[side]){t.outs[side]--;say(s,'timeout',{side});for(const p of teamOf(s,side)){p.en=min(100,p.en+45);}for(const p of teamOf(s,other(side)))p.hot=0;s.run={side:null,pts:0};s.pause=max(s.pause,1.4);}
  const list=s.bench[side];if(!list.length)continue;let left=2;
  const owed=x=>close?x.ovr*30:x.share*played-x.mins-(x.en<40?(40-x.en)*t.len*.008:0);
  for(const p of teamOf(s,side).sort((a,b)=>owed(a)-owed(b))){if(!left)break;let best=-1,gain=close?45:t.len*.26;list.forEach((b,k)=>{if(abs(placeOf(b.card)-placeOf(p.card))>1.5)return;const g=owed(b)-owed(p);if(g>gain){gain=g;best=k;}});if(best>=0){substitute(s,p,best);left--;}}
 }
}
// Everyone who dressed, on the floor or not, with his line and his minutes.
export const everyLine=s=>['you','cpu'].flatMap(side=>[...teamOf(s,side).map(p=>({side,card:p.card,row:s.stats[p.id],mins:p.mins,on:true})),...s.bench[side].map(b=>({side,card:b.card,row:b.row,mins:b.mins,on:false}))]);
function bestPass(s,p){
 const mates=teamOf(s,p.side).filter(q=>q!==p),st=p.steer;let best=null;
 for(const q of mates){const d=dist(p,q)||1,dir=st?((q.x-p.x)*st.x+(q.y-p.y)*st.y)/d:0,value=(st?dir*3.2:0)+min(8,openness(s,q))*.16-d*.012+(q.cut>0?.4:0);if(!best||value>best[0])best=[value,q];}
 return best?.[1];
}
export const passTarget=(s,key='ctrl')=>{const h=holder(s);return h&&h.id===s[key]?bestPass(s,h)?.id:null;};
function coast(s,dt){for(const p of s.P){if(p.mine){const k=p.steer?topOf(s,p)*(p.sprint?1.17:1)*p.steer.k:0,ax=(p.steer?.x||0)*k-p.vx,ay=(p.steer?.y||0)*k-p.vy,a=hypot(ax,ay),lim=52*dt;p.vx+=a>lim?ax/a*lim:ax;p.vy+=a>lim?ay/a*lim:ay;const v=hypot(p.vx,p.vy);if(v>1.5){p.fx=p.vx/v;p.fy=p.vy/v;}p.x=clamp(p.x+p.vx*dt,1.4,48.6);p.y=clamp(p.y+p.vy*dt,1.6,LEN-1.4);continue;}p.vx*=.9;p.vy*=.9;p.x=clamp(p.x+p.vx*dt,1.4,48.6);p.y=clamp(p.y+p.vy*dt,1.6,LEN-1.4);}}
function move(s,dt){
 const h=holder(s);
 for(const p of s.P){
  let top=topOf(s,p),wx=0,wy=0,sharp=46;
  if(p.stun>0){top*=.12;}
  if(p.shot){if(p.shot.kind==='jump')top*=.16;else{const d=fromHoop(p)||1,k=d>2.4?1:0;wx=(HOOP.x-p.x)/d*k;wy=(HOOP.y-p.y)/d*k;top=max(top,15);sharp=90;}}
  else if(p.dash>0){wx=p.dx;wy=p.dy;top*=1.62;sharp=130;}
  else if(p.steer){wx=p.steer.x*p.steer.k;wy=p.steer.y*p.steer.k;if(p.sprint)top*=1.17;}
  else if(p.mine)sharp=58;
  else if(p.goal){const dx=p.goal.x-p.x,dy=p.goal.y-p.y,d=hypot(dx,dy);if(d>.5){const k=min(1,d/3.2);wx=dx/d*k;wy=dy/d*k;}if(p.side===s.side&&p!==h&&!p.cut&&p.y<36)top*=.78;}
  if(p.shot&&p.shot.kind==='jump'){wx=0;wy=0;}
  const ax=wx*top-p.vx,ay=wy*top-p.vy,a=hypot(ax,ay),lim=sharp*dt*(s.mods.has('ice')&&!p.shot?.3:1);p.vx+=a>lim?ax/a*lim:ax;p.vy+=a>lim?ay/a*lim:ay;
  const v=hypot(p.vx,p.vy);if(v>1.5){const k=min(1,dt*12);p.fx+=(p.vx/v-p.fx)*k;p.fy+=(p.vy/v-p.fy)*k;}
  p.en=clamp(p.en+dt*(p.sprint&&v>7?(p===h?-13:-9)*(LEN>47?.72:1):v>9?p===h?(LEN>47?-1.6:-3.4):(LEN>47?-.35:-.9):4.2),0,100);p.x+=p.vx*dt;p.y+=p.vy*dt;
 }
 // Bodies do not pass through each other, so a defender in the way has to be beaten.
 for(let i=0;i<s.P.length;i++)for(let j=i+1;j<s.P.length;j++){const a=s.P[i],b=s.P[j],dx=b.x-a.x,dy=b.y-a.y,d=hypot(dx,dy)||.01,need=a.side===b.side?2:2.5;if(d>=need)continue;
  const push=(need-d)/2,ux=dx/d,uy=dy/d,ka=a.stun>0?1.7:b.stun>0?.3:a===h?.62:s.pvp&&b===h?1.38:1,kb=2-ka;a.x-=ux*push*ka;a.y-=uy*push*ka;b.x+=ux*push*kb;b.y+=uy*push*kb;
  if(a.side!==b.side){for(const [p,q,sx,sy] of [[a,b,ux,uy],[b,a,-ux,-uy]]){const into=p.vx*sx+p.vy*sy;if(into>0&&q.stun<=0){const k=min(.8,dt*(p===h?7:11));p.vx-=sx*into*k;p.vy-=sy*into*k;}}}}
 for(const p of s.P){p.x=clamp(p.x,1.4,48.6);p.y=clamp(p.y,1.6,LEN-1.4);}
}
function flight(s,dt){
 const b=s.ball;
 if(b.s==='pass'){
  // The ball bends to where he is now, so a pass finds you wherever you ran and you are never pulled onto it.
  const man=s.P[b.target];b.t+=dt;const u=min(1,b.t/b.dur),k=min(1,dt*(3+9*u));b.to.x+=(man.x-b.to.x)*k;b.to.y+=(man.y-b.to.y)*k;b.x=lerp(b.from.x,b.to.x,u);b.y=lerp(b.from.y,b.to.y,u);b.z=4+Math.sin(u*Math.PI)*1.6;
  if(b.pick&&u>=b.pick.u){const d=s.P[b.pick.id];s.stats[d.id].stl++;s.stats[b.by].tov++;say(s,'steal',{p:b.by,by:d.id,pass:true});flip(s,d,'steal');return;}
  if(u>=1){const to=s.P[b.target];s.last={by:b.by,at:s.t};give(s,to);say(s,'catch',{p:to.id});}
 }else if(b.s==='shot'){
  b.t+=dt;const u=min(1,b.t/b.dur);b.x=lerp(b.from.x,HOOP.x,u);b.y=lerp(b.from.y,HOOP.y,u);b.z=lerp(b.from.z,10.3,u)+Math.sin(u*Math.PI)*b.arc;
  if(u<1)return;
  const p=s.P[b.shooter];
  if(b.made){
   s.score[p.side]+=b.pts;if(s.time)s.time.lines[p.side][s.time.q-1]+=b.pts;s.run=s.run.side===p.side?{side:p.side,pts:s.run.pts+b.pts}:{side:p.side,pts:b.pts};const st=s.stats[p.id];st.made++;st.pts+=b.pts;if(b.pts>=3)st.threes++;p.hot++;
   let helper=null;if(s.last&&s.t-s.last.at<s.help+b.dur&&s.last.by!==p.id&&s.P[s.last.by].side===p.side){helper=s.last.by;s.stats[helper].ast++;}
   say(s,'make',{p:p.id,pts:b.pts,shot:b.kind,zone:b.zone,timing:b.timing,helper});s.ball={s:'net',x:HOOP.x,y:HOOP.y,z:9,t:0};
   if(s.score[p.side]>=s.target){s.over={winner:p.side};end(s,'score');return;}
   if(s.moment){s.side=other(p.side);end(s,'make');return;}dead(s,s.full?.7:1.25);swapSides(s,other(p.side));
  }else{
   p.hot=0;say(s,'miss',{p:p.id,zone:b.zone,timing:b.timing,contest:b.contest});const far=hypot(b.from.x-HOOP.x,b.from.y-HOOP.y),a=Math.atan2(HOOP.y-b.from.y,HOOP.x-b.from.x)+Math.PI+(s.random()<.55?Math.PI:0)+(s.random()-.5)*1.9,r=3+s.random()*(3+far*.3);
   s.ball={s:'loose',x:HOOP.x,y:HOOP.y,z:10.6,t:0,dur:.72+s.random()*.25,from:{x:HOOP.x,y:HOOP.y,z:10.6},to:clampSpot(HOOP.x+Math.cos(a)*r,HOOP.y+abs(Math.sin(a))*r*.9+.6),shooter:p.id};
   for(const [side,key] of [['you','ctrl'],...(s.pvp?[['cpu','ctrl2']]:[])])if(side==='cpu'||s.lock===null)s[key]=teamOf(s,side).sort((x,y)=>dist(x,s.ball.to)-dist(y,s.ball.to))[0].id;
  }
 }else if(b.s==='loose'){
  b.t+=dt;const u=min(1,b.t/b.dur);b.x=lerp(b.from.x,b.to.x,u);b.y=lerp(b.from.y,b.to.y,u);b.z=max(1,lerp(b.from.z,1.2,u*u)+Math.sin(u*Math.PI)*3);
  if(u<.74)return;
  const reachy=s.P.filter(p=>p.stun<=0&&dist(p,b)<3.4+(p.air>0?1.2:0));if(!reachy.length)return;
  let total=0;const row=reachy.map(p=>{const w=max(.05,(p.sk.rebound-38)*.03*(1.2-dist(p,b)/6)*(p.air>0?1.35:1)*(p.side===s.side?.82:1));total+=w;return [p,w];});
  let roll=s.random()*total,got=row[0][0];for(const [p,w] of row){roll-=w;if(roll<=0){got=p;break;}}
  s.stats[got.id].reb++;say(s,'rebound',{p:got.id,offense:got.side===s.side});
  if(got.side===s.side){s.clock=max(s.clock,s.mods.has('hurry')?7:s.full?14:9);s.last=null;give(s,got);got.wait=.2;matchUp(s);}else flip(s,got,'rebound');
 }
}
// Plays the rest by computer: for Skip, for previews, and for tests.
export function simCourt(s,limit=s.time?9000:1500){const until=s.t+limit;while(s.phase!=='over'&&s.t<until)stepCourt(s,1/30,null);if(s.phase!=='over'){s.over={winner:s.score.you>=s.score.cpu?'you':'cpu'};end(s,'time');}return s;}

// Runs the clock out on this quarter and stops at the horn.
export function simQuarter(s){const q=s.time?.q;let guard=0;while(s.phase!=='over'&&s.time?.q===q&&guard++<60000)stepCourt(s,1/30,null);return s;}
