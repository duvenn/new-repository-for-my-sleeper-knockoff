// The live court game: real-time basketball used by HardwoodVault, MyFranchise and Road to the Ring.
// Everything is in feet and seconds and nothing here touches the screen, so whole games can be played in a test.
// Positions are always seen from the team with the ball: x runs 0-50 across the floor and y runs from the baseline
// they attack (0) to the other one (94, or 47 in a half-court game). In a full-court game the whole floor turns around
// when the ball changes hands, so one set of basketball rules covers both baskets. worldOf turns it back for drawing.
import {MODS} from './mods.js';
import {SERIES,cardRating} from './myteamRules.js';

export const COURT={w:50,h:47},HOOP={x:25,y:5.3},ARC=23.75,SHOT_CLOCK=16,FULL=94;
let LEN=47;// how long the floor is in the game being worked on
const on=s=>{LEN=s.full?FULL:47;return s;};
// ---- the rules ----
// What gets called. 'full' is a real game. 'street' is the park: the lines, the shot clock and a hand on a ball that's
// coming down, and nothing else.
const RULES={full:new Set(['out','back','eight','three','travel','charge','goaltend','pass','lost']),street:new Set(['out','goaltend','pass','lost'])};
export const VIOLATIONS={clock:'Shot clock violation',out:'Out of bounds',back:'Backcourt violation',eight:'8 seconds',three:'3 in the key',travel:'Traveling',charge:'Offensive foul',goaltend:'Goaltending',pass:'Threw it away',lost:'Lost it out of bounds'};
const calls=(s,kind)=>Boolean(!s.drill&&!s.moment&&RULES[s.rules]?.has(kind));
const {hypot,min,max,abs}=Math,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,dist=(a,b)=>hypot(a.x-b.x,a.y-b.y);
export const fromHoop=p=>hypot(p.x-HOOP.x,p.y-HOOP.y);
export const isThree=p=>fromHoop(p)>=ARC||(p.y<14&&(p.x<=3.4||p.x>=46.6));
export const zoneOf=p=>fromHoop(p)<8?'rim':isThree(p)?'three':'mid';
export {MODS};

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
 if(card.night?.boost)for(const [key,value] of Object.entries(card.night.boost))if(key in out)out[key]+=value;
 if(card.boosts)for(const [key,value] of Object.entries(card.boosts)){const name=key==='drive'?'finish':key;if(name in out)out[name]+=value;}
 for(const key of KEYS)out[key]=clamp(out[key],35,112);
 return out;
}
// How the computer thinks. 0 is a beginner, 1 is as sharp as it gets. It never gets better cards.
export const brainOf=sharp=>({sharp,react:lerp(.5,.13,sharp),think:lerp(.62,.26,sharp),noise:lerp(.42,.07,sharp),help:lerp(.2,1,sharp),steal:lerp(.03,.12,sharp),jump:lerp(.3,.92,sharp),timing:lerp(.16,.62,sharp),bite:lerp(.75,.22,sharp)});

const SPOTS=[[25,30.5],[7.5,23.5],[42.5,23.5],[2.8,7],[47.2,7],[15.5,7],[34.5,7],[31.5,17]],BIG=new Set([5,6,7]);
const blank=()=>({pts:0,made:0,shots:0,threes:0,ftm:0,fta:0,reb:0,ast:0,stl:0,blk:0,tov:0,pf:0});
// `real` is for full 48 minute games: fewer gambles on defense, so the box score comes out like an NBA one.
// Dials for the developer sandbox. A normal game never touches them.
export const DIALS={speed:1,make:0,green:1,steal:1,block:1,foul:1};
export function createCourt({you,cpu,target=15,sharp=.5,mateSharp=.62,first=null,mods=[],lock=null,moment=false,random=Math.random,full=false,pvp=false,timed=null,bench=null,real=false,fouls=!moment,tip=false,tune=null,feature=0,rules=moment?null:fouls?'full':'street',crew=false}){
 const share=card=>card.share??.7,P=[...you.map((card,i)=>({card,side:'you',i})),...cpu.map((card,i)=>({card,side:'cpu',i}))].map((row,id)=>({...row,id,share:share(row.card),mins:row.card.mins||0,mine:false,x:25,y:30,vx:0,vy:0,fx:0,fy:-1,en:100,wind:100,hot:0,heat:0,fire:0,sk:skillsOf(row.card),ovr:cardRating(row.card),air:0,airMax:0,stun:0,dash:0,cool:0,wait:0,sprint:false,shot:null,seen:{x:25,y:20},goal:null,cut:0}));
 const s={P,n:you.length,grab:real?.4:.86,help:real?2.9:4.2,real,fouls:fouls?{you:0,cpu:0}:null,rules,front:false,eight:0,ft:null,tune:{...DIALS,...tune},score:{you:0,cpu:0},target:timed?Infinity:target,side:first||(random()<.5?'you':'cpu'),phase:'check',pause:1.1,clock:SHOT_CLOCK,clear:false,t:0,ctrl:0,lock,feature,moment,full,pvp:pvp||crew,crew,ctrl2:pvp?0:null,mods:new Set(mods),random,brains:{you:brainOf(mateSharp),cpu:brainOf(sharp)},stats:P.map(blank),events:[],ball:{s:'held',h:0,x:25,y:30,z:3},marks:{},over:null,last:null,called:false,poss:0,run:{side:null,pts:0},time:null,
  bench:Object.fromEntries(['you','cpu'].map(side=>[side,(bench?.[side]||[]).map(card=>({card,sk:skillsOf(card),ovr:cardRating(card),en:100,wind:100,row:blank(),share:share(card),mins:card.mins||0}))]))};
 // Quarters. `rate` is how many seconds come off the clock for every real one, and the shot clock runs with it.
 if(timed){const of=timed.quarters||4,q=timed.q||1,length=timed.length||120;s.time={q,of,len:length,left:timed.left??length,ot:timed.ot||Math.round(length*5/12),stop:timed.stop||0,rate:timed.rate||1,first:s.side,lines:{you:Array(max(of,q)).fill(0),cpu:Array(max(of,q)).fill(0)},outs:{you:timed.outs??3,cpu:timed.outs??3}};}
 if(timed)for(const side of ['you','cpu']){const raw=card=>Math.max(3,Number(card.use??card.player?.stats?.ppg)||cardRating(card)-68),team=[...teamOf(s,side),...s.bench[side]],mean=teamOf(s,side).reduce((sum,p)=>sum+raw(p.card),0)/you.length;for(const p of team)p.use=clamp(raw(p.card)/mean,.45,1.3);}
 for(const p of s.P)p.wide=s.tune.green;
 on(s);if(full)turnFloor(s,s.side==='you');setUp(s);if(tip&&full&&!first)tipOff(s);for(const p of s.P)if(p.goal){p.x=p.goal.x;p.y=p.goal.y;}const h=holder(s);if(h){s.ball.x=h.x;s.ball.y=h.y;}return s;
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
 const top=s.top;s.top=false;if(s.full&&s.poss>0&&!(top&&s.drill!==undefined)){inbound(s,top);return;}
 const O=teamOf(s,s.side),D=teamOf(s,other(s.side)),lead=s.lock!==null&&s.moment&&s.side==='you'&&s.random()<.7?s.P[s.lock]:O.reduce((a,b)=>b.sk.handle>a.sk.handle?b:a);
 s.ball={s:'held',h:lead.id,x:25,y:30,z:3};s.phase='check';s.pause=1.05;s.clock=top?max(s.clock,s.mods.has('hurry')?7:14):clockOf(s);s.clear=false;s.last=null;s.called=false;s.poss++;
 for(const p of s.P){p.shot=null;p.stun=0;p.dash=0;p.air=0;p.cool=0;p.wait=.2+s.random()*.3;p.cut=0;p.pick=null;p.lob=false;p.post=null;p.away=null;}
 place(s,lead);if(top)lead.goal={x:25,y:31};
 for(const d of D)s.marks[d.id]=O.find(p=>p.i===d.i)?.id??O[0].id;
 for(const d of D){const m=s.P[s.marks[d.id]],at=m.goal||m,k=m===lead?.2:.24;d.goal={x:lerp(at.x,HOOP.x,k),y:lerp(at.y,HOOP.y,k)};}
 s.ctrl=s.lock??(s.side==='you'?lead.id:D.find(d=>s.marks[d.id]===lead.id).id);if(s.pvp)s.ctrl2=s.side==='cpu'?lead.id:D.find(d=>s.marks[d.id]===lead.id).id;
 say(s,'check',{side:s.side});
}
// The practice court. Puts the ball in one side's hands up top, whatever was going on. `drill` is what the other team
// does: 'open' stands back and lets you work, 'soft' plays a little, null is a real game.
export function giveBall(s,side,drill=s.drill){on(s);s.over=null;s.ft=null;s.drill=drill??null;swapSides(s,side);for(const p of s.P){p.vx=p.vy=0;p.en=p.wind=100;}s.run={side:null,pts:0};s.top=true;s.clock=30;setUp(s);s.clock=30;return s;}
// The opening tip: the two best jumpers in the circle and the ball in the air. Press jump as it comes down.
function tipOff(s){
 s.phase='tip';s.pause=2.1;s.tip={t:0,at:{you:null,cpu:null}};s.ball={s:'toss',x:25,y:47,z:6,t:0};const seat={};
 for(const side of ['you','cpu']){const team=[...teamOf(s,side)].sort((a,b)=>b.sk.rebound+b.sk.block-a.sk.rebound-a.sk.block),k=side===s.side?1:-1;seat[side]=team[0].id;team[0].goal={x:25,y:47+k*1.5};team.slice(1).forEach((p,i)=>{const a=(k>0?.35:-2.79)+i*(2.44/max(1,team.length-2));p.goal={x:25+Math.cos(a)*8.4,y:47+Math.sin(a)*8.4};});}
 s.tip.men=seat;if(s.lock===null)s.ctrl=seat.you;if(s.pvp)s.ctrl2=seat.cpu;say(s,'tip');
}
function tipping(s,dt,users){
 const t=s.tip;t.t+=dt;s.pause-=dt;const rise=clamp((t.t-.75)/1.35,0,1);s.ball.z=6+Math.sin(rise*Math.PI*.78)*8.6;
 for(const p of s.P){const g=p.goal||p,k=min(1,dt*6);p.vx=(g.x-p.x)*4;p.vy=(g.y-p.y)*4;p.x+=(g.x-p.x)*k;p.y+=(g.y-p.y)*k;}
 for(const u of users)if((u.in.jump||u.in.shoot)&&t.at[u.side]===null&&t.t>.5&&(!s.crew||u.p.id===t.men[u.side])){t.at[u.side]=t.t;jump(s,s.P[t.men[u.side]]);}
 for(const side of ['you','cpu'])if(t.at[side]===null&&!users.some(u=>u.side===side&&(!s.crew||u.p.id===t.men[side]))&&t.t>=(t.aim??={you:1.62+(s.random()-.5)*.34,cpu:1.62+(s.random()-.5)*.34})[side]){t.at[side]=t.t;jump(s,s.P[t.men[side]]);}
 if(t.t<2)return;
 // Closest to the top of the toss wins, with a little help from being good at it.
 const score=side=>{const p=s.P[t.men[side]],off=t.at[side]===null?.6:abs(t.at[side]-1.62);return -off*2.2+(p.sk.rebound+p.sk.block-160)*.006+s.random()*.16;},won=score('you')>=score('cpu')?'you':'cpu',from=s.P[t.men[won]];
 swapSides(s,won);const guard=teamOf(s,won).filter(p=>p!==from).reduce((a,b)=>b.sk.handle>a.sk.handle?b:a);if(s.time)s.time.first=won;s.phase='live';s.clock=clockOf(s);s.poss=1;matchUp(s);say(s,'tipwon',{p:from.id,side:won});
 s.ball={s:'pass',x:25,y:47,z:11,from:{x:25,y:47},to:{x:guard.x,y:guard.y},t:0,dur:.5,target:guard.id,by:from.id,pick:null};for(const p of s.P){p.goal=null;p.wait=.2;}place(s,guard);
}
const clockOf=s=>s.mods.has('hurry')?10:s.full?24:SHOT_CLOCK;
// How long there really is to get a shot off, in real seconds.
const hurry=s=>s.time?min(s.clock,s.time.left)/s.time.rate:s.clock;
// Full court after a basket or a dead ball: one man takes it out under his own rim and throws it to the ball handler,
// while everyone else runs. Nobody is moved by hand, so a team that jogs back gets beaten back.
// After a whistle it comes in from the side instead, near where it happened. `kept` means the same team still has it.
function inbound(s,kept=false){
 const spot=s.spotIn;s.spotIn=null;const side=Boolean(spot),line=side?{x:spot.x<25?-1:51,y:clamp(spot.y,6,88)}:{x:25,y:90};
 const O=teamOf(s,s.side),D=teamOf(s,other(s.side)),star=s.lock!==null&&s.side==='you'&&s.P[s.lock].sk.handle>=62&&s.random()<.3+s.feature*.45?s.P[s.lock]:null,lead=star||O.reduce((a,b)=>b.sk.handle>a.sk.handle?b:a),thrower=O.filter(p=>p!==lead&&!(side&&p.mine&&O.length>2)).sort((a,b)=>dist(a,line)-dist(b,line))[0]||lead,left=lead.x<25;
 s.phase='inbound';s.pause=side?.9:1.25;s.clock=kept?max(s.clock,s.mods.has('hurry')?7:14):clockOf(s);s.front=false;s.eight=0;s.clear=false;s.last=null;s.called=false;s.poss++;for(const p of s.P){p.shot=null;p.stun=min(p.stun,.2);p.dash=0;p.cool=0;p.cut=0;p.post=null;p.away=null;p.wait=.2+s.random()*.3;}
 s.throwIn={from:thrower.id,to:lead.id,side};s.ball={s:'held',h:thrower.id,x:thrower.x,y:thrower.y,z:3};matchUp(s);place(s,lead);
 if(side){thrower.goal=line;lead.goal={x:line.x<25?12.5:37.5,y:clamp(line.y<47?line.y+6:line.y-3,20,84)};if(line.y<47)for(const p of O)if(p!==lead&&p!==thrower&&p.goal&&dist(p.goal,line)<9)p.goal={x:50-p.goal.x,y:p.goal.y};}
 else{lead.goal={x:left?17:33,y:79};thrower.goal={x:left?21:29,y:95.2};}
 s.ctrl=s.lock??(s.side==='you'?lead.id:guardOf(s,lead.id)??s.ctrl);if(s.pvp)s.ctrl2=s.side==='cpu'?lead.id:guardOf(s,lead.id)??s.ctrl2;
 say(s,'inbound',{side:s.side,...(side?{line:true}:{})});
}
// Walking to a spot like a person would: no faster than a jog, slowing down as he gets there.
function walkTo(p,g,dt,top=14){const dx=g.x-p.x,dy=g.y-p.y,d=hypot(dx,dy),v=min(top,d*4.2),k=min(1,dt*9);p.vx+=((d>.05?dx/d*v:0)-p.vx)*k;p.vy+=((d>.05?dy/d*v:0)-p.vy)*k;p.x+=p.vx*dt;p.y+=p.vy*dt;if(d>1.2){p.fx=dx/d;p.fy=dy/d;}return d;}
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
 let worst=0;const reach=s.mods.has('moon')?1.25:1,out=fromHoop(p)>9;
 for(const d of s.P){if(d.side===p.side||d.stun>.25)continue;
  const gap=dist(d,p);if(gap>8*reach)continue;
  const ahead=((d.x-p.x)*(HOOP.x-p.x)+(d.y-p.y)*(HOOP.y-p.y))/max(.1,gap*max(.1,fromHoop(p))),close=clamp(1-(gap-2.2)/((out?3.5:4.3)*reach),0,1);
  worst=max(worst,close*(.62+.38*max(0,ahead))*(d.air>0?out?1.06:1.2:d.sliding?.92:out?.72:.8)*(1+(d.sk.defense-80)*.008)*(lit(d,'wall')?1.22:1));
 }
 return clamp(worst*(lit(p,'sniper')||lit(p,'slasher')?.7:1),0,1.15);
}
// Who is bothering him most and from where, for the arc under a shooter's feet and the word after the shot.
export function contestBy(s,p){let best=null;for(const d of s.P){if(d.side===p.side||d.stun>.25)continue;const gap=dist(d,p);if(gap<8&&(!best||gap<best.gap))best={id:d.id,gap};}return best;}
export const COVERAGE=[[.05,'Wide open'],[.14,'Open'],[.26,'Light'],[.4,'Some pressure'],[.54,'Contested'],[.7,'Tight'],[.88,'Heavy'],[9,'Smothered']];
export const coverOf=contest=>COVERAGE.findIndex(([most])=>contest<=most);
export const TIMINGS=['Very early','Early','Slightly early','Perfect','Slightly late','Late','Very late'];
// `off` is how far from the perfect release it was, `win` is how wide the green was.
export const timingOf=(off,win)=>{const a=abs(off);return a<=win?3:off<0?a<=.1+win*.4?2:a<=.2?1:0:a<=.1+win*.4?4:a<=.2?5:6;};
export const TEMPOS=['Very fast','Fast','Perfect','Slow','Very slow'];
export const tempoOf=t=>t<-.6?0:t<-.22?1:t<=.22?2:t<=.8?3:4;
// How each kind of shot changes the math: [how much of the contest counts, what it costs].
const KIND={euro:[.62,.015],floater:[.55,.05],fade:[.6,.055],hook:[.42,.01],turn:[.5,.04],step:[.5,0]},HOOK=p=>p.sk.finish*.62+p.sk.mid*.38;
export function makeChance(s,p,{timing='good',contest=contestOn(s,p),at=p,kind=null}={}){
 const zone=kind==='floater'?'float':kind==='hook'?'hook':zoneOf(at),d=fromHoop(at),skill=zone==='hook'?HOOK(p):zone==='float'?(p.sk.finish+p.sk.mid)/2:zone==='rim'?p.sk.finish:zone==='three'?p.sk.three:p.sk.mid,[much,cost]=KIND[kind]||[1,0];contest*=much;
 const base=zone==='hook'?.55-max(0,d-5)*.019:zone==='float'?.53-max(0,d-7)*.012:zone==='rim'?.58-max(0,d-3)*.03:zone==='three'?.45-max(0,d-25)*.03:.545-max(0,d-12)*.006;
 const tired=p.en<55?(55-p.en)/55*.16:0,moving=zone==='rim'?0:clamp((hypot(p.vx,p.vy)-5)/9,0,1)*.08;
 const gift=(zone==='rim'||zone==='float'||zone==='hook'?lit(p,'slasher')?.13:0:lit(p,'sniper')?.1:0)+(s.last&&s.t-s.last.at<3&&s.last.by!==p.id&&lit(s.P[s.last.by],'maestro')?.09:0);
 const nerve=p.card.nerve&&(s.time?s.time.q>=s.time.of:max(s.score.you,s.score.cpu)>=s.target*.7)?p.card.nerve*.02:0;
 return clamp(base-cost+gift+nerve+(skill-80)*.0085+GRADES[timing]-contest*(zone==='rim'?.42:.33)-tired-moving+min(3,p.hot)*.025+(s.mods.has('hothand')?.14:0)+s.tune.make,.03,timing==='perfect'&&contest<.35?.99:.95);
}
export const pointsAt=(s,at)=>s.mods.has('fourpoint')&&fromHoop(at)>=28?4:isThree(at)?3:2;
export const canShoot=s=>s.phase==='live'&&s.ball.s==='held'&&!s.clear;
const atLine=(s,p)=>s.phase==='ft'&&s.ft?.p===p.id&&s.ft.wait<=0&&s.ball.s==='held';
export const METER=.8;
export const windowOf=(p,contest=0)=>p.shot?.kind==='free'?clamp(.045+(freeOf(p)-.75)*.12,.025,.07):clamp(.036+((p.shot?.kind==='hook'?HOOK(p):zoneOf(p)==='three'?p.sk.three:p.sk.mid)-75)*.0014-contest*.018,.02,.075)*(p.shot?.rhythm?p.shot.tempo===undefined?1.15:lerp(1.6,.6,min(1,abs(p.shot.tempo)/.9)):1)*(lit(p,'sniper')?1.55:1)*(p.wide||1);
// Free throws follow a player's touch from midrange.
export const freeOf=p=>clamp(.775+(p.sk.mid-80)*.0068,.45,.94);
// What pressing shoot does from here, so a phone playing online can start its own meter without waiting for an answer.
const attackRim=p=>{const d=fromHoop(p),toward=(p.vx*(HOOP.x-p.x)+p.vy*(HOOP.y-p.y))/max(1,d);return {d,toward,rim:d<5.5||(d<10&&toward>5)};};
// A catch-and-shoot jumper is already halfway up when the ball gets there.
const jumperTime=p=>lerp(.92,.68,clamp((p.sk.mid-60)/40,0,1))*(p.mine||(p.held??9)>.4?1:.84);
export const jumperFrom=(s,p)=>atLine(s,p)&&!p.shot?.9:canShoot(s)&&s.ball.h===p.id&&!p.shot&&p.stun<=0&&!attackRim(p).rim?jumperTime(p):0;
export const topOf=(s,p)=>(12.4+(p.sk.speed-75)*.075)*(s.mods.has('turbo')?1.32:1)*s.tune.speed*(p.en<20?.86:1)*(holder(s)===p?.93:1)*(p.fire>0?1.05:1);
// The same for a shot out of the post. `stick` is as the player holds it, `face` turns it to the floor's directions.
export const postShot=(s,p,stick,face=1)=>{if(!p.post||!canPost(s,p))return null;const d=max(1,fromHoop(p)),into=((stick.x||0)*face*(HOOP.x-p.x)+(stick.y||0)*face*(HOOP.y-p.y))/d,kind=d<12.5&&into>-.2?'hook':'turn';return {kind,dur:kind==='hook'?.62:jumperTime(p)*1.04};};
// Picks a saved game back up with a dead ball for whoever had it.
export function resumeCourt(s){on(s);if(s.phase==='over')return s;for(const p of s.P){p.vx=p.vy=0;p.shot=null;p.goal=null;p.pick=null;p.post=null;p.away=null;p.lob=false;p.stun=p.air=p.dash=0;p.seen={x:p.x,y:p.y};}const b=s.ball;s.ball={s:'net',x:clamp(b.x,2,48),y:clamp(b.y,2,LEN-2),z:1,t:0};s.poss=max(1,s.poss);s.ft=null;dead(s,.6);return s;}
function startShot(s,p,by){
 if(atLine(s,p)){if(!p.shot)p.shot={kind:'free',t:0,dur:.9,by,goal:null};return;}
 if(!canShoot(s)||s.ball.h!==p.id||p.shot||p.stun>0)return;
 const {d,toward,rim}=attackRim(p),post=p.post;
 if(post&&!post.beat&&d>2.6){
  // With his back to the basket the stick picks the shot: toward the rim is a hook, anything else is a turnaround.
  const sx=p.steer?.x||0,sy=p.steer?.y||0,into=(sx*(HOOP.x-p.x)+sy*(HOOP.y-p.y))/max(1,d),g=guardOf(s,p.id),up=g!==null&&(s.P[g].air>0||s.P[g].stun>0),kind=up&&d<9?'step':post.want||(d<12.5&&into>-.2?'hook':'turn');
  p.shot={kind,t:0,dur:kind==='hook'?.62:kind==='step'?.5:jumperTime(p)*1.04,by,goal:null,turn:post.side};p.post=null;if(kind==='step')p.air=p.airMax=.65;if(by==='ai'&&kind!=='step')aiRelease(s,p);say(s,'gather',{p:p.id,shot:kind});return;
 }
 p.post=null;
 if(rim){
  // What he does at the rim depends on who is there, how fast he is going and which way you're holding the stick.
  const lane=contestOn(s,p),hot=lit(p,'slasher'),ux=(HOOP.x-p.x)/max(1,d),uy=(HOOP.y-p.y)/max(1,d),aside=p.steer?abs(p.steer.x*uy-p.steer.y*ux):by==='ai'&&lane>.5?s.random():0;
  const eager=by==='ai'?s.random()<clamp(.2+(p.sk.finish-82)*.05,.06,.8):p.sprint||p.sk.finish>90,clean=eager&&p.sk.finish>=(hot?72:80)&&d<9&&lane<(hot?.8:.5)&&(toward>4||p.sk.finish>90),poster=!clean&&p.sk.finish>=(hot?80:88)&&d<8&&toward>6.5&&lane<1.02&&s.random()<(hot?.6:.34);
  const kind=clean||poster?'dunk':d>6.2&&lane>.55?'floater':aside>.72&&lane>.35?'euro':'layup';p.shot={kind,t:0,dur:{dunk:.5,layup:.44,euro:.58,floater:.42}[kind],by,...(poster?{poster:true}:{})};
 }else p.shot={kind:p.back>0||toward<-4.5?'fade':'jump',t:0,dur:jumperTime(p),by,goal:null};
 const held=['jump','fade'].includes(p.shot.kind);p.air=p.airMax=held?0:p.shot.dur+.15;
 if(by==='ai'&&held)aiRelease(s,p);
 say(s,'gather',{p:p.id,shot:p.shot.kind});
}
function aiRelease(s,p){const b=s.brains[p.side],roll=s.random(),w=windowOf(p);p.shot.goal=METER+(s.random()<.5?-1:1)*(roll<b.timing*.45?w*.5:roll<b.timing+.25?.08:.15+s.random()*.08);}
export const gradeOf=(p,fill,contest=0)=>{const off=abs(fill-METER),w=windowOf(p,contest);return off<=w?'perfect':off<=.1+w*.4?'good':off<=.2?'ok':'bad';};
function release(s,p,timing,fill=null){
 const contest=contestOn(s,p),at={x:p.x,y:p.y},zone=zoneOf(at),early=p.shot.t/p.shot.dur<METER,{kind,poster,oop,hit,rhythm,tempo,bump}=p.shot,pts=pointsAt(s,at),st=s.stats[p.id],held=METERED.has(kind),win=held?windowOf(p,kind==='free'?0:contest):0;
 const read={cover:coverOf(contest),far:Math.round(fromHoop(at)),...(held?{when:timingOf((fill??METER)-METER,win)}:{}),...(rhythm&&tempo!==undefined?{tempo:tempoOf(tempo)}:{})};p.shot=null;
 if(kind==='free'){freeShot(s,p,timing,read);return;}p.cool=.35;p.air=max(p.air,.3);p.airMax=max(p.airMax,.3);
 // A jumper in the way can get a hand on it.
 for(const d of s.P){if(d.side===p.side||d.air<=0||d.stun>0)continue;const gap=dist(d,p),ahead=fromHoop(d)<fromHoop(p)+1.2,reach=(zone==='rim'?4.6:3.6)*(s.mods.has('moon')?1.3:1);
  if(gap<reach&&ahead&&s.random()<clamp((zone==='rim'?.3:.17)+(d.sk.block-(zone==='rim'?p.sk.finish:86))*.009-(kind==='dunk'?poster?.17:.12:0)-(oop?.1:0)-(kind==='floater'||kind==='fade'||kind==='turn'?.09:kind==='hook'?.11:kind==='euro'||kind==='step'?.07:0)+(lit(d,'wall')||lit(d,'glass')?.1:0),.02,.62)*s.tune.block){
   st.shots++;p.hot=0;warm(p,-8);warm(d,17);s.stats[d.id].blk++;s.ball={s:'loose',x:p.x,y:p.y,z:9,t:0,dur:.75,from:{x:p.x,y:p.y,z:9},to:clampSpot(p.x+(s.random()-.5)*16,p.y+(s.random()-.2)*14),shooter:p.id};
   say(s,'block',{p:p.id,by:d.id});return;}
 }
 const foul=hit!==undefined?s.P[hit]:fouledBy(s,p,zone,kind,bump),chance=makeChance(s,p,{timing,contest,at,kind})-(bump&&!poster?lerp(.13,.035,bump.power):0)+(kind==='dunk'?oop?.2:.16:kind==='step'?.1:0)-(foul?.13:0)-(rhythm&&timing!=='perfect'?.12:0),far=fromHoop(at),slam=kind==='dunk',soft=slam?.18:zone==='rim'&&kind!=='fade'&&kind!=='turn'?kind==='floater'||kind==='hook'?.56:.42:0;
 st.shots++;s.ball={s:'shot',x:p.x,y:p.y,z:8,from:{x:p.x,y:p.y,z:slam?10:8.6},t:0,dur:(soft||.62+far*.018)*(s.mods.has('moon')?1.5:1),arc:slam?.5:(kind==='floater'?6.5:kind==='hook'?5.6:soft?3:7+far*.16)*(s.mods.has('moon')?1.6:1),made:s.random()<chance,shooter:p.id,pts,zone,kind,timing,contest,chance,...(foul?{foul:foul.id}:{}),...(poster?{poster}:{}),...(oop?{oop}:{})};
 const said=say(s,'shot',{p:p.id,zone,shot:kind,timing,contest,pts,chance,early,read,who:p.card.player?.name,...(poster?{poster}:{}),...(oop?{oop}:{})});if(foul){s.ball.said=said.id;whistle(s,foul,p,'shot');}
}
// ---- fouls and free throws ----
// Two bodies meeting at the rim isn't a foul by itself. A defender who was there first and goes straight up can take all of
// it. The whistle is for the one who comes in late, from the side, or swings.
function fouledBy(s,p,zone,kind,bump=null){
 if(!s.fouls)return null;const rate=(s.real?1.3:.52)*s.tune.foul;
 for(const d of s.P){if(d.side===p.side||d.stun>.3)continue;const gap=dist(d,p);if(gap>(zone==='rim'?3.7:3))continue;
  const risk=(zone==='rim'?d.air>0?.21:d.sliding?.05:.075:d.air>0?gap<2.5?.12:.045:.008)*(lit(p,'slasher')?1.5:1)*(kind==='fade'||kind==='floater'||kind==='turn'||kind==='hook'?.6:1)*(1-(d.sk.defense-80)*.012)*(zone!=='rim'?1:bump?.by===d.id?bump.set?.45:1.25:.62);if(s.random()<clamp(risk*rate,0,.4*max(1,s.tune.foul)))return d;}
 return null;
}
// Bodies on the way to the rim. Whoever is stronger or faster moves the other one, and nobody has to blow a whistle for it.
function rimContact(s,p){
 const q=p.shot;if(METERED.has(q.kind)||q.bump||q.t<q.dur*.16)return;const far=max(.5,fromHoop(p)),ux=(HOOP.x-p.x)/far,uy=(HOOP.y-p.y)/far;
 for(const d of s.P){
  if(d.side===p.side||d.stun>.3)continue;const dx=d.x-p.x,dy=d.y-p.y,gap=hypot(dx,dy);if(gap>3.15||dx*ux+dy*uy<-.7)continue;
  const edge=strong(p)-strong(d),set=(d.sliding||hypot(d.vx,d.vy)<3.4)&&dx*ux+dy*uy>.9,power=clamp(.40+hypot(p.vx,p.vy)*.018+edge*.012-(set?.08:0)+(q.poster?.3:0),.15,1),side=dy*ux-dx*uy>0?1:-1;
  q.bump={by:d.id,power,side,set};d.vx+=ux*power*6-uy*side*2;d.vy+=uy*power*6+ux*side*2;d.stun=max(d.stun,q.poster?.95:.06+power*.2);p.en=max(0,p.en-2);d.en=max(0,d.en-3);
  say(s,'contact',{p:p.id,by:d.id,power:Math.round(power*100)/100,side,shot:q.kind,...(q.poster?{poster:true}:{}),...(d.air>0?{air:true}:{})});return;
 }
}
function whistle(s,d,p,why){s.stats[d.id].pf++;s.fouls[d.side]++;say(s,'foul',{p:p.id,by:d.id,why,n:s.fouls[d.side]});}
const LANE=[[16.2,8.6],[33.8,8.6],[16.2,12.2],[33.8,12.2],[16.2,15.8],[33.8,15.8],[13,29],[37,29],[25,34]];
function toTheLine(s,p,n){
 s.phase='ft';s.ft={p:p.id,left:n,of:n,wait:1.25,t:0};s.ball={s:'held',h:p.id,x:p.x,y:p.y,z:3};s.clear=false;s.called=false;s.last=null;p.goal={x:25,y:19.6};
 const foes=teamOf(s,other(p.side)).sort((a,b)=>b.sk.rebound-a.sk.rebound),mates=teamOf(s,p.side).filter(q=>q!==p).sort((a,b)=>b.sk.rebound-a.sk.rebound),line=[foes[0],foes[1],mates[0],mates[1],foes[2],mates[2],foes[3],mates[3],foes[4]].filter(Boolean);
 line.forEach((q,i)=>{q.goal={x:LANE[i][0],y:LANE[i][1]};});for(const q of s.P){q.shot=null;q.stun=q.dash=0;q.air=0;q.cut=0;q.pick=q.post=q.away=null;rest(q,8,1);}
 if(s.lock===null){s.ctrl=p.side==='you'?p.id:foes[0].side==='you'?foes[0].id:s.ctrl;if(s.pvp)s.ctrl2=p.side==='cpu'?p.id:foes[0].id;}say(s,'line',{p:p.id,n});
}
function freeShot(s,p,timing,read){
 const f=s.ft,pct=freeOf(p),chance=clamp(({perfect:.985,good:pct+.09,ok:pct-.16,bad:pct-.42})[timing],.05,.99);s.stats[p.id].fta++;p.cool=.3;f.left--;
 s.ball={s:'shot',free:true,x:p.x,y:p.y,z:8.6,from:{x:p.x,y:p.y,z:8.6},t:0,dur:.82,arc:7,made:s.random()<chance,shooter:p.id,pts:1,zone:'free',kind:'free',timing,contest:0,chance};say(s,'shot',{p:p.id,zone:'free',shot:'free',timing,contest:0,pts:1,chance,read:{...read,pct:Math.round(pct*100)}});
}
function freeStep(s,dt,users){
 const f=s.ft,p=s.P[f.p],u=users.find(q=>q.side===p.side&&q.p===p);f.wait-=dt;f.t+=dt;
 let off=0;for(const q of s.P){const d=walkTo(q,q.goal||q,dt,f.t>2.6?22:15);if(q===p)off=d;}if(off>.7&&f.t<5)f.wait=max(f.wait,.45);if(p.shot||s.ball.s==='shot')p.vx=p.vy=0;
 if(s.ball.s!=='held'&&s.ball.s!=='shot'&&!p.shot)s.ball={s:'held',h:p.id,x:p.x,y:p.y,z:3};// The ball is his until he's done.
 if(s.ball.s==='held'){s.ball.x=p.x;s.ball.y=p.y;if(f.wait<=0&&!p.shot){if(u?.in.shoot)startShot(s,p,p.side);else if(!u||f.wait<-6)startShot(s,p,'ai');if(p.shot&&p.shot.by==='ai'){const roll=s.random(),w=windowOf(p);p.shot.goal=METER+(s.random()<.5?-1:1)*(roll<.3?w*.5:roll<.86?w+.03:.14);}}}
 if(p.shot)meter(s,p,users,dt);else if(s.ball.s==='shot')flight(s,dt);
}
// ---- heat ----
// Good plays warm a player up. At 100 he can catch fire for 22 seconds, doing more of whatever he does best.
export const FIRE={sniper:{name:'Sniper',text:'Deep green window and easier jumpers'},slasher:{name:'Slasher',text:'Dunks through traffic and draws fouls'},maestro:{name:'Maestro',text:'Handles freeze people and his passes turn into points'},wall:{name:'Wall',text:'Steals, blocks and tougher contests'},glass:{name:'Glass',text:'Owns every rebound'}},FIRE_TIME=22;
export function fireOf(p){if(p.blaze&&p.blazeOf===p.sk)return p.blaze;const k=p.sk,list=[['sniper',max(k.three,k.mid-2)],['slasher',k.finish],['maestro',(k.pass+k.handle)/2],['wall',(k.defense+k.steal)/2+1],['glass',(k.rebound+k.block)/2-1]];p.blazeOf=k;return p.blaze=list.reduce((a,b)=>b[1]>a[1]?b:a)[0];}
function lit(p,kind){return p.fire>0&&fireOf(p)===kind;}
function warm(p,n){if(p.fire<=0)p.heat=clamp(p.heat+n*(n>0?1.05:1),0,100);}
export const canIgnite=p=>p.heat>=100&&p.fire<=0;
function ignite(s,p){if(!canIgnite(p))return false;p.heat=0;p.fire=FIRE_TIME;p.en=min(p.wind=min(100,p.wind+12),p.en+45);say(s,'fire',{p:p.id,style:fireOf(p)});return true;}
// ---- screens ----
// Brings the best big man over to stand in your defender's way. After contact he rolls to the rim, or steps out if he can shoot.
export function callScreen(s,p){
 if(s.phase!=='live'||holder(s)!==p||s.clear||fromHoop(p)>38||fromHoop(p)<10||s.P.some(q=>q.side===p.side&&q.pick))return false;
 const q=teamOf(s,p.side).filter(m=>m!==p&&!m.mine).sort((a,b)=>(b.sk.rebound+b.sk.block-dist(b,p)*1.6)-(a.sk.rebound+a.sk.block-dist(a,p)*1.6))[0];if(!q)return false;q.pick={t:0,for:p.id,set:0};q.cut=0;q.away=q.pop=null;p.picks=p.pickedAt===s.poss?(p.picks||0)+1:1;p.pickedAt=s.poss;say(s,'pick',{p:p.id,by:q.id});return true;
}
function screening(s,q,dt){
 const k=q.pick,p=s.P[k.for],g=guardOf(s,p.id),d=g===null?null:s.P[g];k.t+=dt;
 const roll=()=>{q.pick=null;q.rolled=s.t;const pop=q.sk.three>=82&&s.random()<.55;if(pop){const a=p.x<q.x?1:-1;q.goal=clampSpot(q.x+a*9,24);q.wait=1.4;q.cut=0;}else{q.cut=2.3;q.goal={x:HOOP.x+(q.x<25?-2:2),y:HOOP.y+2.2};}};
 if(holder(s)!==p||!d||k.t>4||p.shot){roll();return;}
 if(!k.set){const ux=(HOOP.x-d.x)/max(1,fromHoop(d)),uy=(HOOP.y-d.y)/max(1,fromHoop(d)),side=k.side??=(q.x-d.x)*-uy+(q.y-d.y)*ux>0?1:-1;q.goal={x:clamp(d.x-uy*side*2.5+ux*.3,2,48),y:clamp(d.y+ux*side*2.5+uy*.3,3,LEN-3)};if(dist(q,q.goal)<1.1||k.t>2.4&&dist(q,d)<4){k.set=.01;q.goal={x:q.x,y:q.y};say(s,'set',{p:q.id});}return;}
 k.set+=dt;q.goal={x:q.x,y:q.y};q.vx*=.7;q.vy*=.7;
 if(dist(d,q)<3.15&&hypot(p.vx,p.vy)>4.5&&d.stun<=0){d.stun=clamp(.5+(q.sk.rebound-d.sk.defense)*.006,.32,.85);say(s,'screened',{p:p.id,by:d.id});const m=Object.keys(s.marks).find(key=>s.marks[key]===q.id);if(m!==undefined&&s.random()<.2+s.brains[d.side].sharp*.5){s.marks[m]=p.id;s.marks[d.id]=q.id;}roll();}
 else if(k.set>2.1||dist(p,q)>11)roll();
}
// Whether a pass to him right now would be a lob to the rim.
export function canLob(s,q){const p=holder(s);return Boolean(p&&q!==p&&q.side===p.side&&s.phase==='live'&&!s.clear&&q.cut>0&&fromHoop(q)<15&&fromHoop(p)>8.5&&fromHoop(p)<34&&q.sk.finish>=72&&laneBlockers(s,q)<1.25);}
const clampSpot=(x,y)=>({x:clamp(x,2,48),y:clamp(y,2,LEN-3)});

function pass(s,p,to){
 if(!to||to===p||s.phase!=='live'||s.ball.s!=='held'||s.ball.h!==p.id||p.shot)return false;
 const lob=canLob(s,to),lead=lob?{x:HOOP.x+(to.x<25?-1.4:1.4),y:HOOP.y+1.9}:{x:clamp(to.x+to.vx*.22,1.5,48.5),y:clamp(to.y+to.vy*.22,1.5,LEN-1.5)},far=max(1,hypot(lead.x-p.x,lead.y-p.y)),skip=!lob&&far>27,dur=lob?max(.66,far/36):skip?far/43+.08:far/46+.06;let pick=null;
 // Every so often the computer just throws one away.
 if(!p.mine&&!lob&&s.phase==='live'&&calls(s,'pass')&&s.random()<clamp(.0045+(82-p.sk.pass)*.0005+(openness(s,p)<3.5?.006:0)+(skip?.004:0),.001,.03)){const dx=(lead.x-p.x)/far,dy=(lead.y-p.y)/far,go=far+14;s.ball={s:'pass',wild:true,x:p.x,y:p.y,z:4,from:{x:p.x,y:p.y},to:{x:p.x+dx*go,y:p.y+dy*go},t:0,dur:go/44,target:to.id,by:p.id,pick:null};p.cool=.2;p.post=null;say(s,'pass',{p:p.id,to:to.id,wild:true});return true;}
 for(const d of s.P){if(d.side===p.side||d.stun>0)continue;
  const u=((d.x-p.x)*(lead.x-p.x)+(d.y-p.y)*(lead.y-p.y))/(far*far);if(u<.12||u>.96)continue;
  const off=hypot(p.x+(lead.x-p.x)*u-d.x,p.y+(lead.y-p.y)*u-d.y);if(off>2.6||d.id===guardOf(s,p.id)&&u<.3||lob&&u<.72)continue;
  if(s.random()<clamp(((lit(p,'maestro')?.13:.26)*(1-off/2.6)+(d.sk.steal-p.sk.pass)*.005)*(s.brains[d.side].sharp*.5+.6),.01,.45)*s.grab*(skip&&u<.78?.3:1)&&(!pick||u<pick.u))pick={id:d.id,u};
 }
 s.ball={s:'pass',x:p.x,y:p.y,z:4,from:{x:p.x,y:p.y},to:lead,t:0,dur,target:to.id,by:p.id,pick,...(lob?{lob:true}:{}),...(skip?{skip:true}:{})};if(lob){to.lob=true;to.goal={...lead};to.cut=max(to.cut,dur+.3);}p.cool=.2;p.post=null;s.called=false;
 // Give and go: whoever threw it doesn't stand there and watch.
 if(!p.mine&&s.phase==='live'&&!s.clear&&!lob){p.goal=null;p.wait=.15;if(fromHoop(p)>12&&fromHoop(p)<34&&s.random()<.36&&laneBlockers(s,p)<1.35){p.cut=1.35;p.goal={x:HOOP.x+(p.x<25?-2.2:2.2),y:HOOP.y+2};}}
 say(s,'pass',{p:p.id,to:to.id,...(lob?{lob}:{}),...(skip?{skip}:{})});return true;
}
// Nobody goes on with a shot once the ball is somebody else's: not in his hands, not on the meter and not at the rim. A
// button that was already down when the ball changed hands has to come up before it means anything again.
function drop(s){for(const p of s.P){if(p.shot&&p.shot.kind!=='free')p.lost={t:s.t,kind:p.shot.kind,far:min(1,p.shot.t/p.shot.dur)};p.shot=null;p.post=null;p.tapped=true;}}
function flip(s,winner,kind){
 drop(s);
 // The other team got it live: they have to take it back past the arc before they can score.
 swapSides(s,winner.side);s.front=false;s.eight=0;s.clear=!s.full&&fromHoop(winner)<ARC;s.clock=clockOf(s);s.last=null;s.called=false;s.poss++;give(s,winner);matchUp(s);s.P.forEach(p=>{p.cut=0;p.pick=p.post=p.away=p.pop=null;p.lob=false;p.wait=.15+s.random()*.3;});place(s,winner);winner.goal=null;
 if(s.moment)end(s,kind);
}
function give(s,p){p.held=0;p.goal=p.goal?.drive?null:p.goal;s.ball={s:'held',h:p.id,x:p.x,y:p.y,z:3};p.wait=max(p.wait,.12);p.shot=null;if(s.lock===null)s.ctrl=p.side==='you'?p.id:guardOf(s,p.id)??s.ctrl;if(s.pvp)s.ctrl2=p.side==='cpu'?p.id:guardOf(s,p.id)??s.ctrl2;}
const guardOf=(s,id)=>{const d=Object.keys(s.marks).find(key=>s.marks[key]===id);return d===undefined?null:Number(d);};
function end(s,why){s.phase='over';s.over={why,...s.over};}
function dead(s,pause){s.phase='dead';s.pause=pause;}
function turnover(s,p,why,at=p,extra=null){
 s.stats[p.id].tov++;warm(p,-12);drop(s);say(s,'turnover',{p:p.id,why,...extra});const spot={x:at.x,y:at.y};if(s.ball.s!=='held'||why==='out'||why==='lost')s.ball={s:'net',x:clamp(spot.x,-2,52),y:clamp(spot.y,-2,LEN+2),z:.5,t:0};
 swapSides(s,other(s.side));if(s.moment){end(s,'turnover');return;}s.spotIn=s.full?turned(spot):null;dead(s,why==='clock'?1:1.25);
}

// ---- the computer ------------------------------------------------------------------------------------
const openness=(s,p)=>{let gap=99;for(const d of s.P)if(d.side!==p.side)gap=min(gap,dist(d,p));return gap;};
const laneBlockers=(s,p)=>{let n=0;const far=max(1,fromHoop(p)),own=guardOf(s,p.id);for(const d of s.P){if(d.side===p.side||d.stun>.2)continue;const share=d.id===own?.28:1;const u=((d.x-p.x)*(HOOP.x-p.x)+(d.y-p.y)*(HOOP.y-p.y))/(far*far);if(u<.02||u>1.05)continue;const off=hypot(p.x+(HOOP.x-p.x)*u-d.x,p.y+(HOOP.y-p.y)*u-d.y);n+=clamp(1-off/4.6,0,1)*share;}return n;};
// What a shot from here is worth by the time he gets it off: whoever is close will be closer.
const worth=(s,p)=>{const far=fromHoop(p);let c=contestOn(s,p);if(far>9)for(const d of s.P)if(d.side!==p.side&&d.stun<=0){const gap=dist(d,p)-3.4;if(gap<4&&fromHoop(d)<far+3)c=max(c,clamp(1-(gap-2)/4,0,1)*.78);}return makeChance(s,p,{timing:'good',contest:c})*pointsAt(s,p);};
// In a game with a clock, who is owed the ball: his usual share of the shots against what he has had so far.
function due(s,p){
 if(!s.time)return 0;const floor=teamOf(s,p.side),gone=max(60,(s.time.q>s.time.of?s.time.of*s.time.len:(s.time.q-1)*s.time.len)+s.time.len-s.time.left);let shots=0,uses=0;for(const q of floor){shots+=s.stats[q.id].shots;uses+=q.use||1;}for(const b of s.bench[p.side])shots+=b.row.shots;
 const fair=shots*min(1,p.mins/gone)*(p.use||1)/uses*1.02;return clamp((fair-s.stats[p.id].shots)/(1.4+fair*.22),-1.6,1.1);
}
// A big man with position on the block is worth a look.
const feed=(s,q)=>{if(fromHoop(q)>13||q.sk.finish<79||q.sk.rebound<q.sk.handle)return 0;const g=guardOf(s,q.id);if(g===null)return 0;const heft=strong(q)-strong(s.P[g]);return heft>-3&&fromHoop(s.P[g])<fromHoop(q)+1?clamp(.24+heft*.02,.1,.5):0;};
// Across half court there is no going back, so nobody back there is worth a look.
const behind=(s,q)=>Boolean(s.full&&s.front&&q.y>45);
// Somebody left his man to stop the drive. This finds the man he left: rolling to the rim, or waiting in the corner.
function dish(s,p){
 let best=null;for(const q of teamOf(s,p.side)){
  if(q===p||behind(s,q))continue;const open=openness(s,q),far=dist(p,q);if(far<5||far>46)continue;
  const v=fromHoop(q)<9?open>3.1?1.2+(q.sk.finish-80)*.012+(s.t-(q.rolled??-9)<2.4?.12:0):0:isThree(q)?open>6.2?.98+(q.sk.three-80)*.022+min(6,open-6.2)*.02:0:open>6&&q.sk.mid>80?.8:0;if(v&&(!best||v>best.v))best={q,v:v+(canLob(s,q)?.2:0)};
 }
 return best;
}
function think(s,p){
 const b=s.brains[p.side],n=()=>(s.random()+s.random()-1)*b.noise,mates=teamOf(s,p.side).filter(q=>q!==p&&!behind(s,q)),d=fromHoop(p);
 p.wait=b.think*(.7+s.random()*.6);
 if(s.time&&s.time.left/s.time.rate<.95){startShot(s,p,'ai');return;}
 if(LEN>47&&p.y>38){
  // Bringing it up: throw it ahead if someone is alone, attack if nobody is back, otherwise walk into a set.
  const ahead=mates.filter(q=>q.y<p.y-16&&openness(s,q)>7&&dist(p,q)<48).sort((a,b)=>a.y-b.y)[0];if(ahead&&p.held>.25&&s.random()<.42&&pass(s,p,ahead))return;
  const back=s.P.filter(q=>q.side!==p.side&&q.stun<=0&&q.y<p.y-3&&q.y<48).length,clean=(back===0||back===1&&s.n>3&&s.random()<.3)&&laneBlockers(s,p)<.6;p.wait=.3;p.goal=clean?{x:HOOP.x+(p.x<25?-1.6:1.6),y:HOOP.y+1.2,drive:true}:{x:clamp(25+(p.x-25)*.75+n()*6,8,42),y:27.5,push:true};return;
 }
 if(s.clear){const far=d<ARC+.8;p.goal=far?outward(p):null;if(far){const free=mates.filter(q=>isThree(q)&&openness(s,q)>5)[0];if(free&&s.random()<.5&&openness(s,p)<5)pass(s,p,free);}return;}
 const caller=s.crew?s.caller:s.lock;if(caller!==null&&caller!==undefined&&s.called&&p.id!==caller&&s.P[caller].side===p.side){const me=s.P[caller];if(openness(s,me)>3.2||s.random()<.4){if(pass(s,p,me))return;}}
 const pick=mates.find(q=>q.pick?.for===p.id);
 if(pick&&hurry(s)<6)pick.pick.t=9;
 else if(pick){if(!pick.pick.set){if(openness(s,p)<6.5&&pick.pick.t<1.7){p.wait=.2;p.goal=null;return;}}else{const side=pick.pick.side||1,ux=(HOOP.x-p.x)/max(1,d),uy=(HOOP.y-p.y)/max(1,d);p.goal={x:clamp(pick.x-uy*side*3.2+ux*5,3,47),y:clamp(pick.y+ux*side*3.2+uy*5,3,LEN-3),drive:true};p.wait=.6;p.stall=0;return;}}
 else if(d>17&&d<35&&s.clock>8&&p.held>.3&&(p.pickedAt!==s.poss||(p.picks||0)<2)&&s.random()<(s.real?.13:.2)+b.sharp*(s.real?.15:.26)&&callScreen(s,p)){p.wait=.5;p.goal=null;return;}
 const foe=guardOf(s,p.id),man=foe===null?null:s.P[foe],heft=man?strong(p)-strong(man):0;
 if(man&&d<17.5&&d>4.5&&hurry(s)>4&&!isThree(p)&&dist(man,p)<6&&heft>-7&&p.sk.finish>=77&&p.sk.rebound>=p.sk.handle-3&&s.random()<clamp(.34+heft*.022,.08,.8)){p.goal={x:HOOP.x,y:HOOP.y,post:true,until:.9+s.random()*1.6};p.wait=.2;return;}
 const want=due(s,p),late=clamp((5.5-hurry(s))/5.5,0,1),bar=lerp(s.clock>(s.full?15:9)?1.13:1.03,.2,late)-(p.hot>1?.08:0)-want*.24*(1-late);
 const free3=q=>isThree(q)&&q.sk.three>=74&&openness(s,q)>4.6?.26+(q.sk.three-80)*.008:0,shoot=worth(s,p)+free3(p)+n()*.7,lane=laneBlockers(s,p),edge=(p.sk.speed+p.sk.handle-160)*.004,drive=d<9?0:clamp(1-lane*.42+edge,.1,1.25)*(1+(p.sk.finish-80)*.01)*(p.en>25?1:.7)+want*.2+n();
 let best=null;for(const q of mates){const value=worth(s,q)*(1-clamp(dist(p,q)-24,0,22)*clamp(.011-(p.sk.pass-74)*.0004,.002,.013))+(q.cut>0&&fromHoop(q)<11?.18:0)+(canLob(s,q)?.22+(q.sk.finish-80)*.012:0)+(openness(s,q)-5)*.03+due(s,q)*.3+free3(q)+feed(s,q)+(q.id===s.lock?.05+s.feature*.16:0)+n()*.7;if(!best||value>best.value)best={q,value};}
 if(shoot>=bar&&shoot>=(best?.value??0)-.12&&shoot>=drive-.12){startShot(s,p,'ai');return;}
 if(late>.85){startShot(s,p,'ai');return;}
 if(best&&p.held>.45&&hurry(s)>1.6&&best.value>drive+.02&&best.value>shoot+.1&&best.value>.98&&pass(s,p,best.q))return;
 if(drive>.74||late>.4){const side=p.x<HOOP.x?-1:1;p.goal={x:HOOP.x+side*(1+s.random()*2.4),y:HOOP.y+1.4,drive:true};p.stall=0;p.wait=.55+s.random()*.4;const g=guardOf(s,p.id);if(g!==null&&dist(s.P[g],p)<4.6&&p.en>22&&p.cool<=0&&s.random()<.35+b.sharp*.4)crossover(s,p,HOOP);return;}
 // Nothing there yet: size him up, swing it, or probe for a better angle.
 if(man&&dist(man,p)<6.5&&p.cool<=0&&s.random()<.34){say(s,'size',{p:p.id});p.wait=.5+s.random()*.35;p.goal=clampSpot(p.x+(s.random()-.5)*4,p.y+(s.random()-.5)*3);return;}
 if(best&&p.held>1&&s.random()<.3&&openness(s,best.q)>4.5&&pass(s,p,best.q))return;
 const a=Math.atan2(p.y-HOOP.y,p.x-HOOP.x)+(s.random()-.5)*.9,r=clamp(d+(s.random()-.5)*8,17,27);p.goal=clampSpot(HOOP.x+Math.cos(a)*r,HOOP.y+abs(Math.sin(a))*r);
}
// A drive is a commitment: keep going, slide around the man in front, and only rethink if help walls it off.
function drive(s,p,dt){
 if(!s.clear&&hurry(s)<.95&&fromHoop(p)<34){startShot(s,p,'ai');return;}
 if(p.goal?.post){aiPost(s,p,dt);return;}if(p.post)p.post=null;
 const on=p.goal?.drive&&!s.clear;p.wait-=dt;
 if(!on){p.stall=0;if(p.wait<=0)think(s,p);return;}
 const d=fromHoop(p);if(d<6.2||(d<8&&s.random()<dt*7)){startShot(s,p,'ai');return;}
 if(d>9.5&&d<19&&!isThree(p)&&openness(s,p)>3.9&&s.random()<dt*clamp(1.7+(p.sk.mid-p.sk.finish)*.11,.3,3.4)){startShot(s,p,'ai');return;}
 // His man went under the screen: that's a three. Help came: that's a pass.
 if(isThree(p)&&d<30&&p.sk.three>=79&&openness(s,p)>5.6&&hurry(s)<20&&s.random()<dt*clamp(1.2+(p.sk.three-80)*.16,.6,4)){startShot(s,p,'ai');return;}
 const own=guardOf(s,p.id),help=d<26&&s.P.find(q=>q.side!==p.side&&q.id!==own&&q.stun<=0&&dist(q,p)<6.4&&fromHoop(q)<d+1);
 if(help&&p.held>.3&&s.random()<dt*(2+s.brains[p.side].sharp*4.5)){const to=dish(s,p);if(to&&to.v>worth(s,p)*.96&&pass(s,p,to.q))return;}
 // Even good ones lose the handle once in a while.
 if(!p.mine&&calls(s,'lost')){const risk=dt*clamp(.010+(82-p.sk.handle)*.0008+(help?.010:0),.003,.04);if(s.random()<risk){if(calls(s,'travel')&&s.random()<.55)turnover(s,p,'travel');else turnover(s,p,'lost',{x:p.x<25?-.5:50.5,y:p.y});return;}}
 const v=hypot(p.vx,p.vy);p.stall=v<4.5&&p.dash<=0?(p.stall||0)+dt:0;
 if(LEN>47&&d>36&&laneBlockers(s,p)>1){p.goal=null;p.wait=0;return;}
 const man=s.P.filter(q=>q.side!==p.side&&q.stun<=0&&dist(q,p)<4.4&&fromHoop(q)<d).sort((a,b)=>dist(a,p)-dist(b,p))[0];
 if(man){const ux=(HOOP.x-p.x)/d,uy=(HOOP.y-p.y)/d,side=(man.x-p.x)*uy-(man.y-p.y)*ux>0?-1:1;p.goal={x:clamp(p.x+ux*6-uy*side*-5,2,48),y:clamp(p.y+uy*6+ux*side*-5,2,LEN-2),drive:true};
  if(p.cool<=0&&p.en>22&&dist(man,p)<3.7&&s.random()<dt*(1+s.brains[p.side].sharp*3))crossover(s,p,HOOP);}
 else p.goal={x:HOOP.x+(p.x<HOOP.x?-1.4:1.4),y:HOOP.y+1,drive:true};
 if(p.stall>.38||(p.wait<=0&&laneBlockers(s,p)>1.25)){p.stall=0;p.goal=null;p.held=1;
  const open=teamOf(s,p.side).filter(q=>q!==p&&!behind(s,q)&&openness(s,q)>5.2).sort((a,b)=>worth(s,b)-worth(s,a))[0];
  if(open&&s.random()<.35+s.brains[p.side].sharp*.55&&pass(s,p,open))return;
  if(d<19&&!isThree(p)&&worth(s,p)>.8){startShot(s,p,'ai');return;}
  p.wait=.15;}
}
const outward=p=>{const k=(ARC+2.4)/max(1,fromHoop(p)),up=p.y<16;return clampSpot(up?p.x+(p.x<25?-6:6):HOOP.x+(p.x-HOOP.x)*k,up?p.y+12:HOOP.y+(p.y-HOOP.y)*k);};
// A quick change of direction. A beaten defender freezes for a moment.
function crossover(s,p,toward,back=false,way=null){
 if(p.post)return postMove(s,p,back?'back':way);if(p.cool>0||p.stun>0||p.shot||p.en<10)return false;const spin=!back&&way!=='rim'&&fromHoop(p)<17&&hypot(p.vx,p.vy)>9;
 const a=hypot(toward.x-p.x,toward.y-p.y)||1;let dx=(toward.x-p.x)/a,dy=(toward.y-p.y)/a;
 const g=s.P.filter(d=>d.side!==p.side&&dist(d,p)<5.6).sort((x,y)=>dist(x,p)-dist(y,p))[0];
 if(g&&!back){const cross=(g.x-p.x)*dy-(g.y-p.y)*dx,turn=cross>0?-.62:.62,c=Math.cos(turn),q=Math.sin(turn);[dx,dy]=[dx*c-dy*q,dx*q+dy*c];
  const roll=clamp(.36+(p.sk.handle-g.sk.defense)*.011-(s.brains[g.side].sharp-.5)*.16+(p.en-60)*.002+(lit(p,'maestro')?.2:0)-(g.sliding?.07:0),.08,.86);
  if(s.random()<roll){g.stun=.42+s.random()*.35;if(roll>.4&&s.random()<.28){g.stun=1.15;warm(p,14);say(s,'ankles',{p:p.id,by:g.id});}}}
 p.dash=back?.26:spin?.4:.34;p.dx=dx;p.dy=dy;p.cool=.85;p.en=max(0,p.en-11);if(back)p.back=.95;say(s,'move',{p:p.id,way:back?'back':spin?'spin':way==='rim'?'burst':'cross',turn:dx*(HOOP.y-p.y)-dy*(HOOP.x-p.x)>0?1:-1});return true;
}
// Left and right are the way you see them. Back is a step back from the rim, and anything else goes where you point.
const moveAim=(p,way)=>way==='left'?{x:p.x-10,y:p.y-2}:way==='right'?{x:p.x+10,y:p.y-2}:way==='back'?{x:p.x*2-HOOP.x,y:p.y*2-HOOP.y}:p.steer&&way!=='rim'?{x:p.x+p.steer.x*10,y:p.y+p.steer.y*10}:HOOP;
// Teammates in a fixed order, so pass buttons 1 to 4 always mean the same person while you have the ball.
export const matesOf=s=>{const h=holder(s);return h?teamOf(s,h.side).filter(p=>p!==h).sort((a,b)=>a.i-b.i).map(p=>p.id):[];};
function reach(s,d){
 if(d.cool>0||d.stun>0||d.air>0)return;const h=holder(s);d.cool=.8;d.en=max(0,d.en-4);
 if(!h||h.side===d.side||dist(h,d)>4.8||s.phase!=='live'){d.stun=.25;return;}
 const chance=clamp(.17+(d.sk.steal-h.sk.handle)*.008+(h.shot?.06:0)+(h.dash>0?-.08:.02)+(h.en<35?.07:0)+(lit(d,'wall')?.13:0)-(lit(h,'maestro')?.12:0),.03,.55)*s.tune.steal;
 if(s.random()<chance){s.stats[d.id].stl++;s.stats[h.id].tov++;h.stun=.35;warm(d,16);warm(h,-12);say(s,'steal',{p:h.id,by:d.id});flip(s,d,'steal');}
 else{d.stun=.52;say(s,'reach',{p:d.id});
  if(s.fouls&&dist(h,d)<4&&s.random()<clamp((h.shot?.34:.16)-(d.sk.steal-80)*.005,.04,.4)*(s.real?1.5:.8)){if(h.shot){if(!METERED.has(h.shot.kind))h.shot.hit=d.id;return;}handCheck(s,d,h);}}
}
// A foul away from a shot. Enough of them in a quarter and it's two free throws, otherwise the ball comes back to the top.
export const bonusOn=(s,side)=>Boolean(s.fouls&&s.fouls[other(side)]>=(s.time?5:7));
function handCheck(s,d,h){whistle(s,d,h,'reach');if(bonusOn(s,h.side)){toTheLine(s,h,2);return;}s.ball={s:'net',x:h.x,y:h.y,z:1,t:0};s.top=true;s.spotIn=s.full?{x:h.x,y:min(h.y,80)}:null;h.shot=null;dead(s,1.15);}
const jump=(s,d)=>{if(d.air>0||d.stun>0||d.cool>0)return;d.air=d.airMax=s.mods.has('moon')?.85:.56;d.cool=.95;d.en=max(0,d.en-5);say(s,'jump',{p:d.id});};
function defend(s,d,dt){
 if(s.drill==='open'&&d.side==='cpu'){const spot=[[7,14],[43,14],[25,8],[9,6],[41,6]][d.i%5];d.goal={x:spot[0],y:spot[1]};return;}
 const b=s.brains[d.side],m=s.P[s.marks[d.id]]||teamOf(s,s.side)[0],h=holder(s),k=clamp(dt/b.react,0,1);
 d.seen.x+=(m.x+m.vx*.06-d.seen.x)*k;d.seen.y+=(m.y+m.vy*.06-d.seen.y)*k;
 const onBall=h===m,far=fromHoop(d.seen);let goal;d.close=false;
 if(onBall||(s.ball.s==='pass'&&s.ball.target===m.id)){
  // Close out hard on a man who just caught it, body up in the post, otherwise give him what his jumper deserves.
  d.close=dist(d,m)>6.5&&far<30;const gap=s.clear?6:m.post?1.9:clamp(3.1+(80-m.sk.three)*.05,2.4,5.2)*(far<11?.72:1),u=clamp(gap/max(1,far),0,.9);goal={x:lerp(d.seen.x,HOOP.x,u),y:lerp(d.seen.y,HOOP.y,u)};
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
 if(shooter&&dist(d,shooter)<(METERED.has(shooter.shot.kind)?7:8)){const left=shooter.shot.dur*(METERED.has(shooter.shot.kind)?METER:1)-shooter.shot.t;d.goal={x:lerp(shooter.x,HOOP.x,.12),y:lerp(shooter.y,HOOP.y,.12)};if(left<.2+.1*b.sharp&&dist(d,shooter)<5.4&&d.leapt!==shooter.shot){d.leapt=shooter.shot;if(s.random()<b.jump)jump(s,d);}}
 if(onBall&&!shooter&&dist(d,h)<4&&s.random()<b.steal*s.grab*dt*(1+(d.sk.steal-80)*.02))reach(s,d);
}
const BIGMAN=m=>m.sk.three<76&&fromHoop(m)<12;
function offBall(s,p,ball,dt){
 if(p.pick){screening(s,p,dt);return;}if(p.lob){if(s.ball.s==='pass'&&s.ball.target===p.id)return;p.lob=false;}
 // When the ball goes to the rim, shooters slide to wherever nobody is.
 if(ball&&!s.clear&&fromHoop(ball)<15&&p.sk.three>=77&&p.cut<=0&&p.wait>.55&&openness(s,p)<6&&s.random()<dt*1.7)p.wait=0;
 p.wait-=dt;if(p.cut>0){p.cut-=dt;if(p.cut<=0){p.goal=null;p.wait=0;}return;}
 if(p.away){pinDown(s,p,dt);return;}if(p.wait>0&&p.goal)return;
 if(p.pop){p.goal=p.pop;p.pop=null;p.run=1;p.wait=.9+s.random()*.8;return;}
 p.wait=.7+s.random()*1.2;const g=guardOf(s,p.id),d=g===null?null:s.P[g];
 if(ball&&!s.clear&&fromHoop(p)>13&&d&&(d.stun>0||dist(d,p)<3.8&&s.random()<.3)&&laneBlockers(s,p)<1.3){p.cut=1.5;p.goal={x:HOOP.x+(p.x<25?-2.5:2.5),y:HOOP.y+2};return;}
 const taken=new Set(teamOf(s,p.side).filter(q=>q!==p&&q.goal).map(q=>SPOTS.findIndex(([x,y])=>x===q.goal.x&&y===q.goal.y))),big=p.sk.three<78&&p.sk.rebound>p.sk.handle,from=ball||s.ball;let best=null;
 SPOTS.forEach(([x,y],i)=>{if(taken.has(i)||hypot(x-from.x,y-from.y)<9)return;const cost=hypot(x-p.x,y-p.y)*.55+(BIG.has(i)===big?0:13)+s.random()*11;if(!best||cost<best[0])best=[cost,x,y];});
 if(!best)return;const to={x:best[1]+(s.random()-.5)*2.4,y:best[2]+(s.random()-.5)*2.4};
 if(ball&&!s.clear&&d&&s.phase==='live'){
  // A screen away from the ball for the best shooter, or a hard step at the rim before popping out to the spot.
  if(p.sk.rebound>p.sk.handle-8&&s.random()<.22&&setAway(s,p,ball))return;
  if(dist(d,p)<7&&s.random()<.5){p.pop=to;p.goal={x:lerp(p.x,HOOP.x,.28),y:lerp(p.y,HOOP.y,.28)};p.wait=.34+s.random()*.22;return;}
 }
 p.goal=to;
}
// A screen away from the ball. The shooter runs off it to wherever the ball can find him.
function setAway(s,q,ball){
 if(s.P.some(o=>o.side===q.side&&(o.away||o.pick)))return false;const m=teamOf(s,q.side).filter(o=>o!==q&&o!==ball&&!o.mine&&!(o.cut>0)&&dist(o,q)<24&&dist(o,q)>4).sort((a,b)=>b.sk.three-a.sk.three)[0];if(!m||m.sk.three<74)return false;
 const spot=SPOTS.slice(0,5).filter(([x,y])=>hypot(x-ball.x,y-ball.y)>10&&hypot(x-m.x,y-m.y)>9&&!teamOf(s,q.side).some(o=>o!==m&&o!==q&&hypot(o.x-x,o.y-y)<6)).sort((a,b)=>hypot(a[0]-ball.x,a[1]-ball.y)-hypot(b[0]-ball.x,b[1]-ball.y))[0];if(!spot)return false;
 q.away={t:0,for:m.id,to:{x:spot[0],y:spot[1]},set:0};return true;
}
function pinDown(s,q,dt){
 const k=q.away,m=s.P[k.for],g=guardOf(s,m.id),d=g===null?null:s.P[g],ball=holder(s);k.t+=dt;const quit=()=>{q.away=null;q.wait=.15;if(s.random()<.4&&laneBlockers(s,q)<1.2){q.cut=1.3;q.goal={x:HOOP.x+(q.x<25?-2:2),y:HOOP.y+2};}};
 if(!d||!ball||ball===m||ball===q||s.clear||m.mine||k.t>3.8){quit();return;}
 if(!k.set){const far=max(1,hypot(k.to.x-d.x,k.to.y-d.y));q.goal={x:clamp(d.x+(k.to.x-d.x)/far*2.7,2,48),y:clamp(d.y+(k.to.y-d.y)/far*2.7,3,LEN-3)};q.run=.2;if(dist(q,q.goal)<1.3||k.t>1.9){k.set=.01;m.pop=null;m.cut=0;m.goal=k.to;m.run=1.8;m.wait=1.9;say(s,'away',{p:m.id,by:q.id});}return;}
 k.set+=dt;q.goal={x:q.x,y:q.y};q.vx*=.7;q.vy*=.7;if(dist(d,q)<3.1&&d.stun<=0){d.stun=clamp(.38+(q.sk.rebound-d.sk.defense)*.006,.22,.62);quit();}else if(k.set>1.3)quit();
}
// A shot is up. Defenders find their man first, the best two rebounders on offense go get it, everyone else gets back.
function crash(s,p){
 const b=s.ball;if(b.free)return;
 if(p.side!==s.side){const m=s.P[s.marks[p.id]];if(!m)return;const far=max(1,fromHoop(m)),k=clamp(2.7/far,0,.7);p.goal=far<5.5?{x:lerp(m.x,HOOP.x,.3),y:lerp(m.y,HOOP.y,.3)+1.6}:{x:lerp(m.x,HOOP.x,far<17?k:.42),y:lerp(m.y,HOOP.y,far<17?k:.42)};return;}
 const list=teamOf(s,p.side).filter(q=>q.id!==b.shooter).sort((x,y)=>(y.sk.rebound-fromHoop(y)*1.5)-(x.sk.rebound-fromHoop(x)*1.5)),i=list.indexOf(p),from=b.from||p;
 if(i>=0&&i<2&&fromHoop(p)<23){const side=from.x<25?1:-1;p.goal={x:HOOP.x+side*(i?-3.6:4.6),y:HOOP.y+(i?4.6:3.4)};p.cut=0;}else if(LEN>47)p.goal={x:lerp(p.x,25,.2),y:max(p.y,31)};
}

// Holding guard: you stay between your man and the rim. The stick still leans you wherever you push it.
function slide(s,d,dt){
 const m=s.P[s.marks[d.id]];if(!m||d.stun>0||d.air>0||s.ball.s==='loose')return;const far=fromHoop(m),gap=holder(s)===m?clamp(3+(80-m.sk.three)*.04,2.5,4.6)*(far<11?.75:1):5.5,u=clamp(gap/max(1,far),0,.85),x=lerp(m.x+m.vx*.12,HOOP.x,u)-d.x,y=lerp(m.y+m.vy*.12,HOOP.y,u)-d.y,l=hypot(x,y),k=clamp(l/2,0,1),lean=d.steer,ax=x/max(.01,l)*k+(lean?lean.x*lean.k*.55:0),ay=y/max(.01,l)*k+(lean?lean.y*lean.k*.55:0),size=hypot(ax,ay);
 d.sliding=true;d.en=max(0,d.en-dt*3.4);d.steer=size>.08?{x:ax/size,y:ay/size,k:min(1,size)}:null;
}
// ---- one tick ----------------------------------------------------------------------------------------------
// input: {x,y} stick, shoot and sprint (held), and one-shot taps: pass, passTo (player id + 1), move (true, or left, right, back, rim), steal, jump, swap,
// screen and heat. `guard` is held on defense: you slide with your man for as long as you hold it.
// Null plays that side by computer. input runs 'you'; input2 is a second person running the other team.
// Moves a shot along, and lets it go when the button does.
function meter(s,p,users,dt){
 const q=p.shot;q.t+=dt;if(!METERED.has(q.kind)){if(q.t>=q.dur)release(s,p,s.random()<.25+(p.sk.finish-75)*.012?'perfect':'good');return;}
 const fill=q.t/q.dur,held=q.by==='ai'?null:users.find(u=>s.crew?u.p===p:u.side===q.by),free=q.kind==='free',hand=free?0:contestOn(s,p);if(!held){if(fill>=(q.goal??METER))release(s,p,gradeOf(p,fill,hand),fill);return;}
 const seen=held.in.fill>=0?held.in.fill:fill;if(held.in.rhythm&&!free)q.rhythm=true;const strict=!free&&calls(s,'travel'),most=held.in.remote?1.75:strict?1.5:1.28;if(held.in.shoot&&fill<most)return;
 // Up with the ball and down with the ball.
 if(held.in.shoot&&strict&&!held.in.remote){turnover(s,p,'travel');return;}
 if(seen<.3){p.shot=null;p.cool=.25;if(!free){say(s,'fake',{p:p.id});for(const d of s.P)if(d.side!==p.side&&!d.mine&&dist(d,p)<5.5&&s.random()<s.brains[d.side].bite){jump(s,d);d.stun=max(d.stun,.2);}if(q.turn){p.post={t:0,side:q.turn,faked:true};}}}else{if(q.rhythm&&Number.isFinite(held.in.flick)&&held.in.flick>0)q.tempo=clamp(held.in.flick/idealTempo(p)-1,-1,2);release(s,p,gradeOf(p,min(seen,1.2),hand),min(seen,1.2));}
 if(held.in.remote)held.in.fill=-1;
}
// Your player only ever goes where you push the stick. Nothing walks him back on defense or into a spot on offense.
// Rhythm shooting: how long the push up on the stick should take for him.
export const idealTempo=p=>jumperTime(p)*.2;
const TAPS=['pass','move','steal','jump','swap','passTo','screen','heat'],METERED=new Set(['jump','fade','free','hook','turn']),clearTaps=input=>{if(input)for(const key of TAPS)input[key]=false;};
export function stepCourt(s,dt,input=null,input2=null){
 on(s);if(s.phase==='over')return s;if(!s.pvp)input2=null;
 s.t+=dt;const users=[];for(const p of s.P)p.mine=false;
 // A crew game has up to ten people in it, and each of them is one player from start to finish: [{id, in}, ...].
 if(s.crew){for(const seat of input||[])if(s.P[seat.id])users.push({in:seat.in,side:s.P[seat.id].side,key:null,p:s.P[seat.id]});}
 else{if(input)users.push({in:input,side:'you',key:'ctrl',p:s.P[s.ctrl]});if(input2)users.push({in:input2,side:'cpu',key:'ctrl2',p:s.P[s.ctrl2]});}const wipe=()=>{for(const u of users)clearTaps(u.in);};
 for(const u of users){u.p.mine=true;u.p.cut=0;}
 for(const p of s.P){if(!p.mine){p.sprint=false;p.steer=null;}p.cool=max(0,p.cool-dt);p.stun=max(0,p.stun-dt);p.dash=max(0,p.dash-dt);p.air=max(0,p.air-dt);p.back=max(0,(p.back||0)-dt);p.sliding=false;if(p.fire>0&&s.phase==='live'){p.fire=max(0,p.fire-dt);if(!p.fire)say(s,'cold',{p:p.id});}}
 // The stick is read from the seat you're sitting in, so it turns with the floor.
 const steer=u=>{const k=s.full&&s.side!==u.side?-1:1,x=(u.in.x||0)*k,y=(u.in.y||0)*k,stick=min(1,hypot(x,y)),me=u.p;me.steer=stick>.12?{x:x/max(1,hypot(x,y)),y:y/max(1,hypot(x,y)),k:stick}:null;me.sprint=Boolean(u.in.sprint&&me.steer&&me.stun<=0&&(me.sprint?me.en>1:me.en>14));};
 if(s.phase==='dead'){for(const u of users)steer(u);s.pause-=dt;coast(s,dt);flight(s,dt);if(s.phase!=='dead')return s;if(clockOut(s))return s;if(s.pause<=0){coach(s);setUp(s);}wipe();return s;}
 if(s.phase==='tip'){tipping(s,dt,users);wipe();return s;}
 if(s.phase==='ft'){freeStep(s,dt,users);wipe();return s;}
 if(s.phase==='check'){
  s.pause-=dt;let far=0;for(const p of s.P){far=max(far,walkTo(p,p.goal||p,dt,17));p.en=min(p.wind,p.en+dt*9);}
  const h=holder(s);s.ball.x=h.x;s.ball.y=h.y;if(s.pause<=0&&(far<3||s.pause<-2)){s.phase='live';for(const p of s.P){p.vx=p.vy=0;p.seen={x:p.x,y:p.y};}s.P.forEach(p=>{const m=s.P[s.marks[p.id]];if(m)p.seen={x:m.x,y:m.y};});}
  wipe();return s;
 }
 if(s.phase==='inbound'){
  for(const u of users)steer(u);s.pause-=dt;const {from,to}=s.throwIn,thrower=s.P[from],lead=s.P[to];
  for(const p of s.P){if(p.side!==s.side&&!p.mine){const m=s.P[s.marks[p.id]]||lead,onIt=m===lead,near=s.throwIn.side,at=onIt?near?lead.goal:{x:lerp(lead.goal.x,25,.3),y:60}:m.goal||m;p.goal=near?{x:lerp(clamp(at.x,3,47),HOOP.x,.2),y:lerp(at.y,HOOP.y,.2)}:{x:lerp(at.x,HOOP.x,.3),y:onIt?58:lerp(at.y,HOOP.y,.32)+3};}}
  move(s,dt);s.ball.x=thrower.x;s.ball.y=thrower.y;s.ball.z=4;wipe();
  if(s.pause<=0&&(dist(thrower,thrower.goal||thrower)<(s.throwIn.side?1.8:3)||s.pause<(s.throwIn.side?-3:-1.7))){s.phase='live';thrower.goal=null;
   // It goes to you wherever you are, unless you ran the length of the floor. Then it goes to the closest man.
   const to=lead.mine&&dist(thrower,lead)>42?teamOf(s,s.side).filter(p=>p!==thrower&&p!==lead).sort((a,b)=>dist(a,thrower)-dist(b,thrower))[0]||lead:lead;pass(s,thrower,to);}
  return s;
 }
 const h=holder(s);
 // The people playing. A whistle stops everybody right there: nobody throws a pass after he's been sent to the line.
 for(const u of users){
  if(s.phase!=='live'){clearTaps(u.in);continue;}
  const me=u.p,input=u.in,offense=s.side===u.side,take=key=>{if(!input[key])return false;const value=input[key];input[key]=false;return value;};steer(u);if(take('heat'))ignite(s,me);
  if(h===me){
   if(input.shoot&&!me.shot&&!me.tapped){me.tapped=true;if(s.clear)say(s,'clearfirst');else startShot(s,me,u.side);}
   if(input.post&&!me.post&&me.dash<=0&&canPost(s,me))backIn(s,me);else if(!input.post&&me.post)me.post=null;
   const way=take('move');if(way)crossover(s,me,moveAim(me,way),way==='back',way);if(take('screen'))callScreen(s,me);
   const direct=take('passTo'),tap=take('pass'),to=direct?s.P[direct-1]:tap?bestPass(s,me):null;if(to&&to.side===me.side&&!me.shot)pass(s,me,to);
  }else if(offense){if(take('pass')&&(s.lock!==null||s.crew)&&h){s.called=true;s.caller=me.id;h.wait=min(h.wait,.25);say(s,'call',{p:me.id});}take('move');if(input.shoot&&s.ball.s==='loose')jump(s,me);}
  else{if(take('steal'))reach(s,me);if(take('jump'))jump(s,me);if(input.guard)slide(s,me,dt);if(take('swap')&&!s.crew&&(s.lock===null||u.side==='cpu')){const list=teamOf(s,u.side).filter(p=>p!==me).sort((a,b)=>dist(a,s.ball)-dist(b,s.ball));s[u.key]=list[0].id;}}
  if(!input.shoot)me.tapped=false;clearTaps(input);
 }
 // Everyone else. The player you control is never moved for you: let go of the stick and he stops.
 for(const p of s.P){
  if(s.phase!=='live')break;const mine=p.mine;if(mine)p.goal=null;
  if(s.ball.s==='loose'){const list=teamOf(s,p.side).sort((a,b)=>dist(a,s.ball.to)-dist(b,s.ball.to));if(!mine)p.goal=list.indexOf(p)<2?s.ball.to:p.goal;continue;}
  if(s.ball.s==='shot'){if(!mine)crash(s,p);continue;}
  if(p.side===s.side){
   if(p===h){p.held=(p.held||0)+dt;if(!mine&&!p.shot)drive(s,p,dt);
    // Your big man doesn't wait to be asked every time.
    else if(mine&&!p.shot&&!p.post&&s.drill===undefined&&p.held>2.2&&p.y<38&&s.clock>7&&p.pickedAt!==s.poss&&s.random()<dt*.42)callScreen(s,p);}
   else if(!mine)offBall(s,p,h,dt);
  }else if(!mine)defend(s,p,dt);
 }
 // Shots in progress.
 for(const p of s.P)if(p.shot){if(s.ball.s!=='held'||s.ball.h!==p.id){p.shot=null;continue;}rimContact(s,p);if(p.shot)meter(s,p,users,dt);}
 if(s.phase!=='live')return s;
 paint(s,h,dt);if(s.phase!=='live')return s;
 for(const p of s.P){if(p.heat<100||p.fire>0||s.phase!=='live'){p.ripe=0;continue;}p.ripe=(p.ripe||0)+dt;const style=fireOf(p);if(p.mine?p.ripe>12:(p===h||style==='wall'||style==='glass')&&s.random()<dt*1.4)ignite(s,p);}
 move(s,dt);
 if(s.ball.s==='held'){const p=s.P[s.ball.h];s.ball.x=p.x+p.fx*1.3;s.ball.y=p.y+p.fy*1.3;s.ball.z=p.shot?7+p.shot.t*4:2.4;
  if(s.clear&&fromHoop(p)>=ARC){s.clear=false;s.clock=clockOf(s)-2;say(s,'cleared',{side:s.side});place(s,p);}
  if(!s.drill)s.clock-=dt*(s.time?.rate||1);if(s.clock<=0&&!p.shot)turnover(s,p,'clock');}
 else if(s.ball.s==='pass')s.clock=max(.4,s.clock-dt*(s.time?.rate||1));
 if(s.phase==='live')lines(s,dt);if(s.phase!=='live')return s;
 if(s.time){const gone=min(s.time.left,dt*s.time.rate);s.time.left-=gone;for(const p of s.P)p.mins+=gone;for(const side of ['you','cpu'])for(const b of s.bench[side])rest(b,dt*12,gone/s.time.len*70);}
 flight(s,dt);clockOut(s);
 return s;
}
// Where the man with the ball is standing, and whether he's allowed to be there.
function lines(s,dt){
 const p=holder(s);if(!p||p.shot)return;
 if((p.x<.2||p.x>49.8||p.y<.2||s.full&&p.y>FULL-.2)&&calls(s,'out')){turnover(s,p,'out');return;}
 if(!s.full||s.drill)return;if(p.y<46)s.front=true;
 if(!s.front){s.eight+=dt;if(s.eight>=8&&calls(s,'eight'))turnover(s,p,'eight');}
 else if(p.y>47.7&&calls(s,'back'))turnover(s,p,'back');
}
// Three seconds in the lane without the ball. The computer knows to get out in time, mostly.
function paint(s,h,dt){
 if(!calls(s,'three')||!h||h.shot||s.clear||s.full&&!s.front){for(const p of s.P)p.key=0;return;}
 for(const p of s.P){
  if(p.side!==s.side||p===h||abs(p.x-25)>7.8||p.y>18.6){p.key=0;continue;}p.key=(p.key||0)+dt;
  if(!p.mine&&p.key>2.1&&!(p.key>2.5&&p.slow)){p.slow=s.random()<.02;p.goal={x:p.x<25?14.6:35.4,y:clamp(p.y,5,15)};p.wait=.9;p.cut=0;p.pop=null;}
  if(p.key>3.3){turnover(s,p,'three');return;}
 }
}
// ---- quarters, timeouts and substitutions ----
// The horn. A shot already in the air still counts.
function clockOut(s){
 const t=s.time;if(!t||t.left>0||s.ball.s==='shot'||s.phase==='over'||s.phase==='ft'||s.phase==='tip')return false;
 const last=t.q>=t.of&&s.score.you!==s.score.cpu,cut=!last&&t.stop===t.q;say(s,'quarter',{q:t.q,last,...(cut?{cut:true}:{})});
 // Some modes only play part of a game: this horn is where they get off.
 if(cut){s.over={cut:true,winner:s.score.you>=s.score.cpu?'you':'cpu'};end(s,'time');return true;}
 if(last){s.over={winner:s.score.you>s.score.cpu?'you':'cpu'};end(s,'time');return true;}
 const half=t.q===t.of/2;t.q++;t.left=t.q>t.of?t.ot:t.len;for(const side of ['you','cpu'])t.lines[side][t.q-1]??=0;
 for(const p of s.P){p.shot=null;p.hot=0;rest(p,half?70:45,half?45:20);}for(const side of ['you','cpu'])for(const b of s.bench[side])rest(b,60,half?45:25);s.run={side:null,pts:0};if(s.fouls)s.fouls={you:0,cpu:0};s.ft=null;s.top=false;
 const next=t.q>t.of?s.random()<.5?'you':'cpu':t.q===4?t.first:other(t.first);s.ball={s:'net',x:clamp(s.ball.x,2,48),y:clamp(s.ball.y,2,LEN-2),z:1,t:0};swapSides(s,next);dead(s,2.6);return true;
}
export const canTimeout=(s,side)=>Boolean(s.time&&s.time.outs[side]>0&&(s.phase==='dead'||s.phase==='inbound'||s.phase==='live'&&s.side===side&&s.ball.s==='held'&&!s.P[s.ball.h].shot));
// Your legs come back, the other team's run is over, and you get the ball in again.
export function callTimeout(s,side){
 on(s);if(!canTimeout(s,side))return false;s.time.outs[side]--;for(const p of s.P){rest(p,p.side===side?50:28,p.side===side?16:8);if(p.side!==side)p.hot=0;p.shot=null;}if(s.run.side!==side)s.run={side:null,pts:0};
 say(s,'timeout',{side});const b=s.ball;if(b.s!=='net')s.ball={s:'net',x:clamp(b.x,2,48),y:clamp(b.y,2,LEN-2),z:1,t:0};dead(s,2.2);s.ft=null;return true;
}
const SLOT=['PG','SG','SF','PF','C'],placeOf=card=>{const i=SLOT.indexOf(card.player?.position);return i<0?card.player?.position==='G'?.5:2.5:i;};
export function substitute(s,p,k){
 const list=s.bench[p.side],b=list[k];if(!b)return;list[k]={card:p.card,sk:p.sk,ovr:p.ovr,en:p.en,wind:p.wind,row:s.stats[p.id],share:p.share,mins:p.mins,use:p.use,heat:p.heat};
 Object.assign(p,{card:b.card,sk:b.sk,ovr:b.ovr,en:b.en,wind:b.wind??100,share:b.share,mins:b.mins,use:b.use,hot:0,heat:b.heat||0,fire:0,shot:null,held:0});s.stats[p.id]=b.row;say(s,'sub',{p:p.id,on:b.card.player.name,off:list[k].card.player.name});
}
// Every dead ball, each coach looks at who is owed minutes and who is out of breath. Close games end with the best five.
function coach(s){
 const t=s.time;if(!t)return;const played=t.q>t.of?t.of*t.len:(t.q-1)*t.len+t.len-t.left,close=t.q>=t.of&&t.left<t.len*.36&&abs(s.score.you-s.score.cpu)<13;
 for(const side of ['you','cpu']){
  if(s.run.side&&s.run.side!==side&&s.run.pts>=9&&t.outs[side]>(close?0:1)&&!s.P.some(p=>p.side===side&&p.mine)&&!s.human?.[side]){t.outs[side]--;say(s,'timeout',{side});for(const p of teamOf(s,side))rest(p,50,16);for(const p of teamOf(s,other(side)))p.hot=0;s.run={side:null,pts:0};s.pause=max(s.pause,1.4);}
  const list=s.bench[side];if(!list.length)continue;let left=2;
  // Six fouls and you're done.
  for(const p of teamOf(s,side))if(s.stats[p.id].pf>=6&&list.some(b=>!b.out)){let k=-1;list.forEach((b,i)=>{if(!b.out&&(k<0||b.ovr-abs(placeOf(b.card)-placeOf(p.card))*3>list[k].ovr-abs(placeOf(list[k].card)-placeOf(p.card))*3))k=i;});substitute(s,p,k);list[k].out=true;say(s,'fouledout',{p:p.id,who:list[k].card.player.name});}
  const owed=x=>close?x.ovr*30:x.share*played-x.mins-(x.wind<74?(74-x.wind)*t.len*.009:0);
  for(const p of teamOf(s,side).sort((a,b)=>owed(a)-owed(b))){if(!left)break;let best=-1,gain=close?45:t.len*.26;list.forEach((b,k)=>{if(b.out||abs(placeOf(b.card)-placeOf(p.card))>1.5)return;const g=owed(b)-owed(p);if(g>gain){gain=g;best=k;}});if(best>=0){substitute(s,p,best);left--;}}
 }
}
// Everyone who dressed, on the floor or not, with his line and his minutes.
export const everyLine=s=>['you','cpu'].flatMap(side=>[...teamOf(s,side).map(p=>({side,card:p.card,row:s.stats[p.id],mins:p.mins,on:true})),...s.bench[side].map(b=>({side,card:b.card,row:b.row,mins:b.mins,on:false}))]);
function bestPass(s,p){
 const all=teamOf(s,p.side).filter(q=>q!==p),near=all.filter(q=>!behind(s,q)),mates=near.length?near:all,st=p.steer;let best=null;
 for(const q of mates){const d=dist(p,q)||1,dir=st?((q.x-p.x)*st.x+(q.y-p.y)*st.y)/d:0,value=(st?dir*3.2:0)+min(8,openness(s,q))*.16-d*.012+(q.cut>0?.4:0);if(!best||value>best[0])best=[value,q];}
 return best?.[1];
}
export const passTarget=(s,key='ctrl')=>{const h=holder(s);return h&&h.id===s[key]?bestPass(s,h)?.id:null;};
function coast(s,dt){for(const p of s.P){if(p.mine){const k=p.steer?topOf(s,p)*(p.sprint?1.17:1)*p.steer.k:0,ax=(p.steer?.x||0)*k-p.vx,ay=(p.steer?.y||0)*k-p.vy,a=hypot(ax,ay),lim=52*dt;p.vx+=a>lim?ax/a*lim:ax;p.vy+=a>lim?ay/a*lim:ay;const v=hypot(p.vx,p.vy);if(v>1.5){p.fx=p.vx/v;p.fy=p.vy/v;}p.x+=p.vx*dt;p.y+=p.vy*dt;stayIn(s,p,dt);continue;}p.vx*=.9;p.vy*=.9;p.x+=p.vx*dt;p.y+=p.vy*dt;stayIn(s,p,dt);}}
// Nobody walks off the floor by accident except you with the ball. Whoever throws it in stands behind the line.
const hold=(v,a,b,step)=>v<a?min(a,v+step):v>b?max(b,v-step):v;
function stayIn(s,p,dt){
 const out=s.phase==='inbound'&&s.throwIn?.from===p.id||p.mine&&s.phase==='live'&&s.ball.s==='held'&&s.ball.h===p.id&&calls(s,'out'),step=19*dt;if(out){p.x=clamp(p.x,-2.6,52.6);p.y=clamp(p.y,-2.6,s.full?LEN+2.6:LEN-1.4);return;}
 p.x=hold(p.x,1.4,48.6,step);p.y=hold(p.y,1.6,LEN-1.4,step);if(s.front&&!p.mine&&s.phase==='live'&&s.ball.s==='held'&&s.ball.h===p.id&&p.y<50)p.y=hold(p.y,0,45.4,step);
}
// ---- legs ----
// Two bars in one. `en` is what sprinting and moves cost, and it comes back the moment you ease off, even at a jog.
// `wind` is the most it can come back to: it drops a little all game and comes back on the bench, in timeouts and
// between quarters.
function breathe(s,p,dt,v,has){
 const hard=p.sprint&&v>7||!p.mine&&v>10&&(p.goal?.drive||p.cut>0||p.run>0||LEN>47&&p.y>30&&p.y<76),still=v<3.5;
 const legs=1-(p.card.motor||0)*.1;if(hard)p.en-=dt*legs*(p.sprint?has?14:10.5:has?10:7.5)*(LEN>47?.74:1);else if(!p.sliding)p.en+=dt*(still?13:v<9?8:has?3.6:4.6);
 const whole=s.time?s.time.of*s.time.len/s.time.rate:330;p.wind=max(55,p.wind-dt*legs*(v>9?56:18)/whole);p.en=clamp(p.en,0,p.wind);
}
const rest=(p,en,wind)=>{p.wind=min(100,p.wind+wind);p.en=min(p.wind,p.en+en);};
// ---- the post ----
// Hold post with your back to him. Pushing toward the rim walks him down, and every bump costs you both.
const strong=p=>p.sk.rebound*.38+p.sk.finish*.3+p.sk.block*.32;
// Weight, from 1 for a small guard to about 1.7 for a big center, and how hard he can push off the floor against it.
const HEFT={PG:1,G:1.04,SG:1.1,SF:1.24,F:1.3,PF:1.4,C:1.56},weigh=p=>{if(p.weighed!==p.sk){p.weighed=p.sk;p.mass=clamp((HEFT[p.card.player?.position]||1.2)+(strong(p)-80)*.006,.92,1.75);p.push=clamp(1+(p.sk.speed-78)*.0065-(p.mass-1.24)*.20,.84,1.16);}return p;},massOf=p=>weigh(p).mass,pushOf=p=>weigh(p).push;
export const canPost=(s,p)=>{if(s.phase!=='live'||holder(s)!==p||s.clear||p.shot||p.stun>0||fromHoop(p)>21||fromHoop(p)<2.5)return false;const g=guardOf(s,p.id);return g!==null&&dist(s.P[g],p)<7.5;};
function backIn(s,p){const g=s.P[guardOf(s,p.id)],d=max(1,fromHoop(p)),cross=(g.x-p.x)*(HOOP.y-p.y)/d-(g.y-p.y)*(HOOP.x-p.x)/d;p.post={t:0,side:cross>0?-1:1,bump:.3};p.dash=0;say(s,'post',{p:p.id,by:g.id});}
function backing(s,p,dt){
 const q=p.post,g=guardOf(s,p.id),d=g===null?null:s.P[g],far=max(1,fromHoop(p)),ux=(HOOP.x-p.x)/far,uy=(HOOP.y-p.y)/far;q.t+=dt;q.bump-=dt;
 if(!d||far>22||holder(s)!==p||s.phase!=='live'){p.post=null;return;}
 const cross=(d.x-p.x)*uy-(d.y-p.y)*ux;if(abs(cross)>.9)q.side=cross>0?-1:1;q.beat=fromHoop(d)>far+.8&&dist(d,p)>2;
 const push=p.steer?(p.steer.x*ux+p.steer.y*uy)*p.steer.k:p.goal?.post?1:0;
 if(push>.3&&dist(d,p)<3.3&&q.bump<=0){q.bump=.58;const edge=strong(p)-strong(d)-(d.sliding?9:0)+(p.en-d.en)*.12+(s.random()-.5)*20,k=clamp(1.3+edge*.055,.1,3);p.en=max(0,p.en-3);d.en=max(0,d.en-3.4);d.vx+=ux*k*5.4;d.vy+=uy*k*5.4;if(edge>14)d.stun=max(d.stun,.15);say(s,'bump',{p:p.id,by:d.id,hard:edge>8});}
}
function postMove(s,p,way){
 if(p.cool>0||p.en<8||p.shot)return false;const q=p.post,g=guardOf(s,p.id),d=g===null?null:s.P[g],far=max(1,fromHoop(p)),ux=(HOOP.x-p.x)/far,uy=(HOOP.y-p.y)/far;
 if(way==='rim'){
  // A shoulder into his chest. Wins you two or three feet, or nothing at all against somebody bigger.
  const edge=d?strong(p)-strong(d)-(d.sliding?8:0)+(s.random()-.5)*18:0;p.en=max(0,p.en-11);p.cool=.6;p.vx+=ux*7;p.vy+=uy*7;if(d&&dist(d,p)<4.2){const k=clamp(2+edge*.07,.4,4);d.vx+=ux*k*6;d.vy+=uy*k*6;if(edge>-4)d.stun=max(d.stun,.2+clamp(edge,0,20)*.012);}say(s,'bump',{p:p.id,by:d?.id,hard:true,move:true});return true;}
 if(way==='back'){p.post=null;p.dash=.22;p.dx=-ux;p.dy=-uy;p.cool=.45;p.back=.9;p.en=max(0,p.en-6);say(s,'move',{p:p.id,way:'faceup'});return true;}
 // The drop step: around one shoulder and to the rim.
 let sx=-uy,sy=ux;const want=way==='left'?-1:way==='right'?1:0;if(want?sx*want<0:q.side*(sx*uy-sy*ux)>0){sx=-sx;sy=-sy;}
 const shade=d?((d.x-p.x)*sx+(d.y-p.y)*sy)*.09:0,roll=d?clamp(.45+(p.sk.finish*.7+p.sk.handle*.3-d.sk.defense)*.011+min(.08,q.t*.05)-(s.brains[d.side].sharp-.5)*.16-(d.sliding?.08:0)-shade,.1,.84):1;
 if(d&&s.random()<roll){d.stun=.42+s.random()*.3;warm(p,4);}p.dash=.36;const l=hypot(ux*.8+sx*.72,uy*.8+sy*.72);p.dx=(ux*.8+sx*.72)/l;p.dy=(uy*.8+sy*.72)/l;p.cool=.8;p.en=max(0,p.en-9);p.post=null;say(s,'move',{p:p.id,way:'drop',turn:sx*uy-sy*ux>0?-1:1});return true;
}
// The computer in the post: walk him down, then a hook, a turnaround, a drop step, a fake, or out to whoever they left.
function aiPost(s,p,dt){
 const q=p.goal;if(!p.post){if(!canPost(s,p)){p.goal=null;p.wait=0;return;}backIn(s,p);}
 q.until-=dt;Object.assign(q,{x:HOOP.x+(p.x<25?-.8:.8),y:HOOP.y+1});const d=fromHoop(p),g=guardOf(s,p.id),man=g===null?null:s.P[g],help=s.P.some(o=>o.side!==p.side&&o!==man&&o.stun<=0&&dist(o,p)<5.2);
 if(hurry(s)>1.2&&q.until>0&&d>4.6&&!help&&!p.post?.beat)return;
 if(help&&s.random()<.75){const open=teamOf(s,p.side).filter(m=>m!==p&&!behind(s,m)&&openness(s,m)>5).sort((a,b)=>worth(s,b)-worth(s,a))[0];if(open&&pass(s,p,open))return;}
 const r=s.random(),big=p.sk.finish-p.sk.mid;p.goal=null;p.wait=.5;
 if(r<.3&&p.cool<=0){if(postMove(s,p,true)){p.goal={x:HOOP.x+(p.x<25?-1.2:1.2),y:HOOP.y+1.2,drive:true};p.wait=.6;return;}}
 if(r>.88&&man&&man.air<=0){say(s,'fake',{p:p.id});if(s.random()<s.brains[man.side].bite){if(!man.mine)jump(s,man);man.stun=max(man.stun,.22);}}
 if(p.post)p.post.want=d<11.5&&s.random()<.62+big*.02?'hook':'turn';startShot(s,p,'ai');
}
function move(s,dt){
 const h=holder(s);let call=null;
 for(const p of s.P){
  let top=topOf(s,p),wx=0,wy=0,sharp=46;
  if(p.stun>0){top*=.12;}
  if(p.run>0)p.run-=dt;if(p.post){backing(s,p,dt);const g=p.post?guardOf(s,p.id):null;top*=g===null?.6:dist(s.P[g],p)<3.2?clamp(.36+(strong(p)-strong(s.P[g]))*.008,.2,.55):.55;}
  if(p.shot){if(METERED.has(p.shot.kind))top*=.16;else{const d=fromHoop(p)||1,k=d>2.4?1:0;wx=(HOOP.x-p.x)/d*k;wy=(HOOP.y-p.y)/d*k;top=max(top,15);sharp=90;}}
  else if(p.dash>0){wx=p.dx;wy=p.dy;top*=1.62;sharp=130;}
  else if(p.steer){wx=p.steer.x*p.steer.k;wy=p.steer.y*p.steer.k;if(p.sprint)top*=1.17;else if(p.sliding){top*=1.07;sharp=62;}}
  else if(p.mine)sharp=58;
  else if(p.goal){const dx=p.goal.x-p.x,dy=p.goal.y-p.y,d=hypot(dx,dy);if(d>.5){const k=min(1,d/3.2);wx=dx/d*k;wy=dy/d*k;}if(p.side===s.side&&p!==h&&!(p.cut>0)&&!(p.run>0)&&p.y<36)top*=.8;else if(p.run>0&&p.side===s.side)top*=1.13;else if(p.close)top*=1.06;}
  if(p.shot&&METERED.has(p.shot.kind)){wx=0;wy=0;}
  // Slowing down is easier than speeding up, and a quick man does both better than a heavy one. A cut costs a step.
  const ax=wx*top-p.vx,ay=wy*top-p.vy,a=hypot(ax,ay),v0=hypot(p.vx,p.vy),slow=v0>3&&ax*p.vx+ay*p.vy<0?1.12:1,lim=sharp*dt*(p.shot||p.dash>0?1:pushOf(p)*slow)*(s.mods.has('ice')&&!p.shot?.3:1);p.vx+=a>lim?ax/a*lim:ax;p.vy+=a>lim?ay/a*lim:ay;
  const v=hypot(p.vx,p.vy);if(v>1.5){const k=min(1,dt*12);p.fx+=(p.vx/v-p.fx)*k;p.fy+=(p.vy/v-p.fy)*k;}
  breathe(s,p,dt,v,p===h);p.x+=p.vx*dt;p.y+=p.vy*dt;
 }
 // Bodies do not pass through each other, so a defender in the way has to be beaten.
 for(let i=0;i<s.P.length;i++)for(let j=i+1;j<s.P.length;j++){const a=s.P[i],b=s.P[j],dx=b.x-a.x,dy=b.y-a.y,d=hypot(dx,dy)||.01,firm=a.pick?.set||a.away?.set?-1:b.pick?.set||b.away?.set?1:0,need=a.side===b.side?2:firm?2.8:2.5;if(d>=need)continue;
  const push=(need-d)/2,ux=dx/d,uy=dy/d,ka=firm&&a.side!==b.side?firm<0?.1:1.9:a.post||b.post?a.post?clamp(.7-(strong(a)-strong(b))*.02,.3,1.4):2-clamp(.7-(strong(b)-strong(a))*.02,.3,1.4):a.stun>0?1.7:b.stun>0?.3:a===h?.62:s.pvp&&b===h?1.38:1,kb=2-ka;a.x-=ux*push*ka;a.y-=uy*push*ka;b.x+=ux*push*kb;b.y+=uy*push*kb;
  // What two bodies do to each other when they meet at speed: the lighter one takes more of it, and both of them feel it.
  const meet=(a.vx-b.vx)*ux+(a.vy-b.vy)*uy;if(meet>5&&(a.felt??-9)<s.t-.35&&(b.felt??-9)<s.t-.35){const ma=massOf(a)*(firm<0?3:1),mb=massOf(b)*(firm>0?3:1),j=min(16,meet)*1.15/(1/ma+1/mb);a.felt=b.felt=s.t;a.jolt={x:-ux*j/ma,y:-uy*j/ma};b.jolt={x:ux*j/mb,y:uy*j/mb};}
  if(a.side!==b.side){for(const [p,q,sx,sy] of [[a,b,ux,uy],[b,a,-ux,-uy]]){const into=p.vx*sx+p.vy*sy;if(p===h&&into>10&&!p.shot&&!p.post&&q.stun<=0&&s.phase==='live'&&s.t-(s.crash??-9)>1.5){s.crash=s.t;call=()=>collide(s,p,q,into);}if(into>0&&q.stun<=0){const k=min(.8,dt*(p.post?3:p===h?7:11));p.vx-=sx*into*k;p.vy-=sy*into*k;}}}}
 for(const p of s.P)stayIn(s,p,dt);call?.();
}
// He ran into somebody with the ball. A man who was already there takes it in the chest and it's an offensive foul. One who
// was still sliding over is the one who fouled. Most of the time it's just a bump.
function collide(s,p,q,into){
 if(s.phase!=='live'||holder(s)!==p||p.shot)return;const set=q.sliding||hypot(q.vx,q.vy)<3,away=fromHoop(p)>4.4;
 if(set&&away&&calls(s,'charge')&&s.random()<clamp((into-8)*.03,0,.24)*(q.sliding?1.5:.6)*(p.mine?.8:1)*(s.real?.8:1)){s.stats[p.id].pf++;s.fouls[p.side]++;q.stun=max(q.stun,.9);say(s,'charge',{p:p.id,by:q.id});turnover(s,p,'charge',p,{by:q.id});return;}
 if(!set&&s.fouls&&s.random()<.045*(s.real?1.4:.8)*s.tune.foul){whistle(s,q,p,'block');if(bonusOn(s,p.side)){toTheLine(s,p,2);return;}s.ball={s:'net',x:p.x,y:p.y,z:1,t:0};s.top=true;s.spotIn=s.full?{x:p.x,y:min(p.y,80)}:null;p.shot=null;dead(s,1.15);return;}
 const edge=strong(p)-strong(q);say(s,'crash',{p:p.id,by:q.id,hard:into>12&&edge>4});q.stun=max(q.stun,clamp((into-8)*.02+edge*.004,0,.2));
}
// The ball comes off the rim and everybody goes and gets it.
function rimOut(s,p,b){
   const far=hypot(b.from.x-HOOP.x,b.from.y-HOOP.y),a=Math.atan2(HOOP.y-b.from.y,HOOP.x-b.from.x)+Math.PI+(s.random()<.55?Math.PI:0)+(s.random()-.5)*1.9,r=3+s.random()*(3+far*.3);
   s.ball={s:'loose',x:HOOP.x,y:HOOP.y,z:10.6,t:0,dur:.72+s.random()*.25,from:{x:HOOP.x,y:HOOP.y,z:10.6},to:clampSpot(HOOP.x+Math.cos(a)*r,HOOP.y+abs(Math.sin(a))*r*.9+.6),shooter:p.id};
   for(const [side,key] of [['you','ctrl'],...(s.pvp?[['cpu','ctrl2']]:[])])if(side==='cpu'||s.lock===null)s[key]=teamOf(s,side).sort((x,y)=>dist(x,s.ball.to)-dist(y,s.ball.to))[0].id;
}
function freeLands(s,p,b){
 const f=s.ft;if(b.made){s.score[p.side]++;if(s.time)s.time.lines[p.side][s.time.q-1]++;const st=s.stats[p.id];st.pts++;st.ftm++;s.run=s.run.side===p.side?{side:p.side,pts:s.run.pts+1}:{side:p.side,pts:1};warm(p,3);}
 say(s,'free',{p:p.id,made:b.made,timing:b.timing,left:f?.left||0});if(s.score[p.side]>=s.target){s.over={winner:p.side};end(s,'score');return;}
 if(f?.left>0){s.ball={s:'held',h:p.id,x:p.x,y:p.y,z:3};f.wait=.8;return;}
 s.ft=null;for(const q of s.P){q.goal=null;q.wait=.2;q.seen={x:q.x,y:q.y};}
 if(b.made){s.ball={s:'net',x:HOOP.x,y:HOOP.y,z:9,t:0};dead(s,s.full?.7:1.2);swapSides(s,other(p.side));}else{s.phase='live';s.clock=clockOf(s);matchUp(s);rimOut(s,p,b);}
}
function flight(s,dt){
 const b=s.ball;
 if(b.s==='pass'){
  // The ball bends to where he is now, so a pass finds you wherever you ran and you are never pulled onto it.
  const man=s.P[b.target];b.t+=dt;const u=min(1,b.t/b.dur),k=min(1,dt*(3+9*u));
  if(b.wild){b.x=lerp(b.from.x,b.to.x,u);b.y=lerp(b.from.y,b.to.y,u);b.z=max(.6,4.6-u*2.4);if(b.x<0||b.x>50||b.y<0||b.y>LEN||u>=1){if(b.x>0&&b.x<50&&b.y>0&&b.y<LEN)b.x=b.x<25?-.4:50.4;turnover(s,s.P[b.by],'pass',{x:b.x,y:b.y});}return;}b.to.x+=(man.x-b.to.x)*k;b.to.y+=(man.y-b.to.y)*k;b.x=lerp(b.from.x,b.to.x,u);b.y=lerp(b.from.y,b.to.y,u);b.z=b.lob?lerp(6,11,u)+Math.sin(u*Math.PI)*4.5:4+Math.sin(u*Math.PI)*1.6;
  if(b.lob&&u>.5&&!man.air&&!b.up){b.up=true;man.air=man.airMax=b.dur*.5+.42;}
  if(b.pick&&u>=b.pick.u){const d=s.P[b.pick.id];s.stats[d.id].stl++;s.stats[b.by].tov++;warm(d,16);warm(s.P[b.by],-12);say(s,'steal',{p:b.by,by:d.id,pass:true});flip(s,d,'steal');return;}
  if(u>=1){const to=s.P[b.target];s.last={by:b.by,at:s.t};give(s,to);say(s,'catch',{p:to.id,...(b.lob?{lob:true}:{})});
   if(b.lob){to.lob=false;if(fromHoop(to)<5.4&&to.stun<=0&&s.phase==='live'){to.shot={kind:'dunk',t:.2,dur:.5,by:'ai',oop:true};to.air=to.airMax=.5;}}}
 }else if(b.s==='shot'){
  b.t+=dt;const u=min(1,b.t/b.dur);b.x=lerp(b.from.x,HOOP.x,u);b.y=lerp(b.from.y,HOOP.y,u);b.z=lerp(b.from.z,10.3,u)+Math.sin(u*Math.PI)*b.arc;
  // A hand on it while it's coming down.
  if(!b.free&&u>.6&&u<.97&&b.tend===undefined&&calls(s,'goaltend'))for(const d of s.P){if(d.side===s.P[b.shooter].side||d.air<=0||d.tended===b||hypot(d.x-b.x,d.y-b.y)>2.7)continue;d.tended=b;if(s.random()<(d.mine?.5:.045)){b.tend=d.id;b.made=true;say(s,'goaltend',{p:b.shooter,by:d.id});break;}}
  if(u<1)return;
  const p=s.P[b.shooter];if(b.free){freeLands(s,p,b);return;}
  if(b.made){
   s.score[p.side]+=b.pts;if(s.time)s.time.lines[p.side][s.time.q-1]+=b.pts;s.run=s.run.side===p.side?{side:p.side,pts:s.run.pts+b.pts}:{side:p.side,pts:b.pts};const st=s.stats[p.id];st.made++;st.pts+=b.pts;if(b.pts>=3)st.threes++;p.hot++;warm(p,(b.pts>=3?19:13)+(b.timing==='perfect'?5:0)+(b.kind==='dunk'?6:0)+(b.poster?10:0));
   let helper=null;if(s.last&&s.t-s.last.at<s.help+b.dur&&s.last.by!==p.id&&s.P[s.last.by].side===p.side){helper=s.last.by;s.stats[helper].ast++;warm(s.P[helper],b.oop?15:11);}
   say(s,'make',{p:p.id,q:s.time?.q,pts:b.pts,shot:b.kind,zone:b.zone,timing:b.timing,helper,...(b.oop?{oop:true}:{}),...(b.poster?{poster:true}:{}),...(b.foul!==undefined?{and1:true}:{}),...(b.tend!==undefined?{tend:b.tend}:{})});s.ball={s:'net',x:HOOP.x,y:HOOP.y,z:9,t:0};
   if(s.score[p.side]>=s.target){s.over={winner:p.side};end(s,'score');return;}
   if(s.moment){s.side=other(p.side);end(s,'make');return;}if(b.foul!==undefined){toTheLine(s,p,1);return;}dead(s,s.full?.7:1.25);swapSides(s,other(p.side));
  }else{
   if(b.foul!==undefined){s.stats[p.id].shots--;const e=s.events[b.said-1];if(e)e.void=true;toTheLine(s,p,b.pts>=3?3:2);return;}
   p.hot=0;warm(p,-6);say(s,'miss',{p:p.id,zone:b.zone,timing:b.timing,contest:b.contest});rimOut(s,p,b);
  }
 }else if(b.s==='loose'){
  b.t+=dt;const u=min(1,b.t/b.dur);b.x=lerp(b.from.x,b.to.x,u);b.y=lerp(b.from.y,b.to.y,u);b.z=max(1,lerp(b.from.z,1.2,u*u)+Math.sin(u*Math.PI)*3);
  if(u<.74)return;
  const reachy=s.P.filter(p=>p.stun<=0&&dist(p,b)<3.4+(p.air>0?1.2:0));if(!reachy.length)return;
  let total=0;const row=reachy.map(p=>{const w=max(.05,(p.sk.rebound-38)*.03*(1.2-dist(p,b)/6)*(p.air>0?1.35:1)*(p.side===s.side?.7:1)*(lit(p,'glass')?1.9:1));total+=w;return [p,w];});
  let roll=s.random()*total,got=row[0][0];for(const [p,w] of row){roll-=w;if(roll<=0){got=p;break;}}
  s.stats[got.id].reb++;warm(got,got.side===s.side?8:5);say(s,'rebound',{p:got.id,offense:got.side===s.side});
  if(got.side===s.side){s.clock=max(s.clock,s.mods.has('hurry')?7:s.full?14:9);s.last=null;give(s,got);got.wait=.2;matchUp(s);}else flip(s,got,'rebound');
 }
}
// Plays the rest by computer: for Skip, for previews, and for tests.
export function simCourt(s,limit=s.time?9000:1500){const until=s.t+limit;while(s.phase!=='over'&&s.t<until)stepCourt(s,1/30,null);if(s.phase!=='over'){s.over={winner:s.score.you>=s.score.cpu?'you':'cpu'};end(s,'time');}return s;}

// Runs the clock out on this quarter and stops at the horn.
export function simQuarter(s){const q=s.time?.q;let guard=0;while(s.phase!=='over'&&s.time?.q===q&&guard++<60000)stepCourt(s,1/30,null);return s;}
