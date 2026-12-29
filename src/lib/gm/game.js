// One NBA game, possession by possession. Ratings, minutes, fatigue, morale, home court and the coach's
// plan all move the odds. The box score is always added up from the plays, so the two never disagree.
import {healthy,rate} from './people.js';
import {has} from './traits.js';
import {callShot,shotSpot} from './calls.js';

const {min,max,round,floor}=Math,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
export const PLANS={pace:{slow:['Grind it out',-4],normal:['Balanced',0],fast:['Push the pace',5]},attack:{balanced:['Balanced'],threes:['Let it fly'],paint:['Attack the rim'],star:['Run it through your star']},defense:{balanced:['Balanced'],pressure:['Full pressure'],paint:['Protect the paint'],perimeter:['Chase shooters']}};
export const DEFAULT_PLAN={pace:'normal',attack:'balanced',defense:'balanced'};
const ORDER=['PG','SG','SF','PF','C'],place=p=>ORDER.indexOf(p.position);

// ---- who plays, and how much -----------------------------------------------------------------------------
const worth=p=>p.overall-(p.fatigue>55?(p.fatigue-55)*.12:0);
// Five starters who cover the floor: the best mix of guards and bigs, not just the five highest numbers.
export function pickStarters(players){
 const pool=[...players].sort((a,b)=>worth(b)-worth(a)).slice(0,9);let best=null;
 const cost=five=>{const sorted=[...five].sort((a,b)=>place(a)-place(b));let off=0;sorted.forEach((p,i)=>{const gap=Math.abs(place(p)-i);off+=gap<=1?gap*.7:gap*2.8;});return five.reduce((sum,p)=>sum+worth(p),0)-off;};
 const go=(start,five)=>{if(five.length===5){const value=cost(five);if(!best||value>best.value)best={value,five:[...five]};return;}for(let i=start;i<pool.length&&pool.length-i>=5-five.length;i++){five.push(pool[i]);go(i+1,five);five.pop();}};
 go(0,[]);return (best?.five||pool.slice(0,5)).sort((a,b)=>place(a)-place(b));
}
const MINUTES=[35.5,34.5,33,31,29,23,19.5,16,11.5,7];
export function autoRotation(roster){
 const fit=roster.filter(healthy).sort((a,b)=>worth(b)-worth(a));if(fit.length<=5)return Object.fromEntries(fit.map(p=>[p.id,240/max(1,fit.length)]));
 const starters=pickStarters(fit),inFive=new Set(starters.map(p=>p.id)),bench=fit.filter(p=>!inFive.has(p.id)),order=[...[...starters].sort((a,b)=>worth(b)-worth(a)),...bench],line=order.slice(0,10),raw=line.map((p,i)=>(p.mins?MINUTES[i]*.35+p.mins*.65:MINUTES[i]*(p.age>=35?.93:1))*(p.fatigue>75?.86:1));
 return settle(line,raw);
}
// Scales minutes to exactly 240 with nobody over 42.
function settle(line,raw){let minutes=raw.map(v=>clamp(v,0,42));for(let pass=0;pass<8;pass++){const gap=240-minutes.reduce((a,b)=>a+b,0);if(Math.abs(gap)<.05)break;const open=minutes.map((v,i)=>v>0&&(gap>0?v<42:v>0)?i:-1).filter(i=>i>=0),share=open.reduce((s,i)=>s+minutes[i],0)||1;for(const i of open)minutes[i]=clamp(minutes[i]+gap*minutes[i]/share,0,42);}
 return Object.fromEntries(line.map((p,i)=>[p.id,round(minutes[i]*10)/10]));}
// Rosters are rebuilt once a day, so each one's rotation only has to be worked out once.
const rotations=new WeakMap(),ratings=new WeakMap();
// The coach's own minutes, with anyone hurt or gone replaced automatically.
export function rotationFor(roster,saved){
 if(!saved||saved.auto!==false){let out=rotations.get(roster);if(!out){out={minutes:autoRotation(roster),starters:pickStarters(roster.filter(healthy)).map(p=>p.id)};rotations.set(roster,out);}return out;}
 const fit=roster.filter(healthy),ids=new Set(fit.map(p=>p.id)),line=fit.filter(p=>(saved.minutes?.[p.id]||0)>0),bench=fit.filter(p=>!line.includes(p)).sort((a,b)=>worth(b)-worth(a));
 while(line.length<8&&bench.length)line.push(bench.shift());
 let starters=(saved.starters||[]).filter(id=>ids.has(id)&&line.some(p=>p.id===id));for(const p of [...line].sort((a,b)=>(saved.minutes?.[b.id]||0)-(saved.minutes?.[a.id]||0)))if(starters.length<5&&!starters.includes(p.id))starters.push(p.id);
 return {minutes:settle(line,line.map(p=>saved.minutes?.[p.id]||12)),starters:starters.slice(0,5)};
}

// ---- team strength, for every screen that compares two teams --------------------------------------------------
export function teamRating(roster,saved){
 if((!saved||saved.auto!==false)&&ratings.has(roster))return ratings.get(roster);
 const {minutes}=rotationFor(roster,saved),by=new Map(roster.map(p=>[p.id,p]));let sum=0,total=0,off=0,def=0;
 for(const [id,m] of Object.entries(minutes)){const p=by.get(id);if(!p||!m)continue;const w=m*(.7+p.load*.3);sum+=p.overall*w;total+=w;const sk=p.skills;off+=(sk[0]*1.1+sk[1]*.7+sk[2]*1.1+sk[3]*.6+sk[4]*.7)/4.2*w;def+=(sk[8]*1.6+sk[5]*.4+sk[6]*.7+sk[7]*.7)/3.4*w;}
 if(!total)return {overall:60,offense:60,defense:60};
 // Spread out so the best team sits in the mid 90s and the worst in the high 60s, like a 2K team rating.
 const out={overall:round(clamp(82+(sum/total-81.4)*3.9,58,99)),offense:round(clamp(82+(off/total-81.5)*3.2,58,99)),defense:round(clamp(82+(def/total-75.9)*3.4,58,99))};if(!saved||saved.auto!==false)ratings.set(roster,out);return out;
}
export const winChance=(mine,theirs,home)=>clamp(1/(1+Math.exp(-((mine-theirs)*.105+(home?.22:-.22)))),.04,.96);

// Substitutions: whoever is furthest behind his planned minutes comes in, starters open, best five close.
function nextFive(side,quarter,slot,slots,timeLeft,margin){
 const close=quarter>=4&&slot>=slots-2;
 if(quarter===1&&slot<2||quarter===3&&slot<1){side.five=side.starters.map(pid=>side.line.find(p=>p.id===pid)).filter(Boolean);}
 else if(close&&margin<14){side.five=pickStarters(side.line.filter(p=>side.minutes[p.id]>=14));}
 else{const need=p=>side.left.get(p.id)/max(3,timeLeft)+(side.five.includes(p)?.08:0)-(margin>24&&quarter>=4&&side.starters.includes(p.id)?1:0),order=[...side.line].sort((a,b)=>need(b)-need(a)),five=[];
  for(const p of order){if(five.length===5)break;if(five.filter(q=>(q.position==='C')===(p.position==='C')).length>=(p.position==='C'?1:5)&&order.length>6&&p.position==='C')continue;five.push(p);}
  for(const p of order)if(five.length<5&&!five.includes(p))five.push(p);side.five=five;}
 if(side.five.length<5)for(const p of side.line)if(side.five.length<5&&!side.five.includes(p))side.five.push(p);
}
// Usage only means something next to the four men beside you. This walks through a normal night's lineups and nudges
// each player until his share of the plays gives him what he really averages.
const PLAYS=113;
// Nobody runs every play, however thin the team around him is. Whatever goes past his limit is shared by the other four.
const most=p=>clamp(.275+(p.overall-78)*.0056,.24,.385);
function sharesOf(five,weight){
 const lids=five.map(most);let w=five.map(p=>max(.0005,weight(p)));const all=w.reduce((a,b)=>a+b,0);w=w.map(v=>v/all);
 for(let pass=0;pass<3;pass++){let extra=0,open=0;for(let i=0;i<w.length;i++)if(w[i]>=lids[i]){extra+=w[i]-lids[i];w[i]=lids[i];}else open+=w[i];if(extra<.001||!open)break;for(let i=0;i<w.length;i++)if(w[i]<lids[i])w[i]*=1+extra/open;}
 return w;
}
export function tuneTeam(list){
 const {minutes,starters}=rotationFor(list,null),line=list.filter(p=>minutes[p.id]>0);if(line.length<5)return;
 const side={line,minutes,starters,left:new Map(line.map(p=>[p.id,minutes[p.id]])),five:[]},fives=[];
 for(let n=0;n<24;n++){nextFive(side,floor(n/6)+1,n%6,6,48-n*2,8);fives.push(side.five);for(const p of side.five)side.left.set(p.id,side.left.get(p.id)-2);}
 const floorTime=new Map(line.map(p=>[p.id,fives.filter(f=>f.includes(p)).length*2])),use=new Map(line.map(p=>[p.id,rate(p,'use')])),start=new Map(use);
 const goal=new Map(line.map(p=>{const m=floorTime.get(p.id);return [p.id,p.fit?.use&&p.mins&&m?rate(p,'use')*p.mins*clamp(m/p.mins,.6,1.2)**.15:0];}));
 for(let pass=0;pass<60;pass++){const got=new Map(line.map(p=>[p.id,0]));for(const five of fives){const part=sharesOf(five,p=>use.get(p.id));five.forEach((p,i)=>got.set(p.id,got.get(p.id)+PLAYS/24*part[i]));}
  for(const p of line){const want=goal.get(p.id);if(want)use.set(p.id,clamp(use.get(p.id)*(want/max(.3,got.get(p.id)))**(.5*clamp((want/22)**2,.04,1)),start.get(p.id)*.5,start.get(p.id)*2.2));}}
 for(const p of line)if(goal.get(p.id))p.fit={...p.fit,use:Number((p.fit.use*use.get(p.id)/start.get(p.id)).toFixed(3))};
}

// ---- the game ------------------------------------------------------------------------------------------------
const LINE=()=>({pts:0,reb:0,ast:0,stl:0,blk:0,tov:0,fgm:0,fga:0,threes:0,threeAtt:0,ftm:0,fta:0,pm:0});
function pick(list,weight,random){let total=0;const w=list.map(p=>{const v=max(.0005,weight(p));total+=v;return v;});let roll=random()*total;for(let i=0;i<list.length;i++){roll-=w[i];if(roll<=0)return list[i];}return list[list.length-1];}
const clockText=s=>String(floor(s/60)).padStart(2,'0')+':'+String(floor(s%60)).padStart(2,'0');
// Everything about a player that stays the same all game, looked up once.
const sheet=p=>({use:rate(p,'use'),lose:rate(p,'lose'),foul:rate(p,'foul'),deep:clamp(rate(p,'deep'),0,.95),three:rate(p,'three'),two:rate(p,'two'),line:clamp(rate(p,'line'),.3,.97),ast:rate(p,'ast'),reb:rate(p,'reb'),stl:rate(p,'stl'),blk:rate(p,'blk'),rim:clamp(.56+(p.skills[0]-p.skills[1])*.011,.15,.95),clutch:has(p,'clutch')});
// side: {code, roster, rotation, plan, boost, att, guard}. boost is a small edge at both ends from morale, rivalry or
// difficulty. att only helps the offense and guard only the defense.
export function playGame({home,away,random=Math.random,watch=false,playoffs=false,id='game'}){
 const sides=[away,home].map((side,k)=>{const {minutes,starters}=rotationFor(side.roster,side.rotation),line=side.roster.filter(p=>minutes[p.id]>0),plan={...DEFAULT_PLAN,...(side.plan||{})};
  return {...side,plan,k,starters,minutes,line,r:new Map(line.map(p=>[p.id,sheet(p)])),stats:new Map(line.map(p=>[p.id,LINE()])),left:new Map(line.map(p=>[p.id,minutes[p.id]])),played:new Map(line.map(p=>[p.id,0])),score:0,quarters:[],five:[],form:new Map(line.map(p=>[p.id,(random()+random()+random()-1.5)*7])),edge:(side.boost||0)+(k===1?.0045:-.0045),star:[...line].sort((a,b)=>b.load*b.overall-a.load*a.overall)[0]?.id};});
 const [A,H]=sides,plays=[],emit=(side,quarter,clock,player,text,points,deltas,extra)=>{for(const [pid,key,n] of deltas){const s=A.stats.get(pid)||H.stats.get(pid);if(s)s[key]+=n;}if(points){side.score+=points;const foe=side===A?H:A;for(const p of side.five)side.stats.get(p.id).pm+=points;for(const p of foe.five)foe.stats.get(p.id).pm-=points;}
  if(watch)plays.push({id:'p'+plays.length,quarter,clock:clockText(clock),team:side===H?'home':'away',player:player.name,playerId:player.id,text:typeof text==='function'?text():text,points,homeScore:H.score,awayScore:A.score,d:deltas,five:[A.five.map(p=>p.id),H.five.map(p=>p.id)],hoop,...extra});};
 const lift=(p,side)=>side.form.get(p.id)-(p.fatigue>50?(p.fatigue-50)*.07:0);
 const sub=(side,quarter,slot,slots,timeLeft)=>nextFive(side,quarter,slot,slots,timeLeft,Math.abs(H.score-A.score));
 let hoop='home',fresh=null;// how the last trip ended, so a steal can turn into a fast break
 const attack=(O,D,quarter,clock)=>{
  const five=O.five,foes=D.five,mean=(list,i)=>list.reduce((s,p)=>s+p.skills[i],0)/list.length,plan=O.plan,guard=D.plan.defense,r=p=>O.r.get(p.id),d=p=>D.r.get(p.id),run=fresh==='steal'&&random()<.5;fresh=null;hoop=O===H?'home':'away';
  const stop=mean(foes,8)-LEVEL.defense,rimStop=(max(...foes.map(p=>p.skills[6]))-LEVEL.rim)*.3+stop*.8,edge=O.edge+(O.att||0)-D.edge-(D.guard||0)-clamp((O.score-D.score)*.0017,-.03,.04),tense=quarter>=4&&clock<180&&Math.abs(O.score-D.score)<=8,say=(kind,p,extra={})=>()=>callShot(kind,p,{random,run,quarter,clock,O,D,...extra});
  for(let chance=0;chance<3;chance++){
   const part=sharesOf(five,p=>r(p).use*max(.2,1+lift(p,O)*.012)*(plan.attack==='star'&&p.id===O.star?1.3:1)*(quarter>=4&&clock<180?1+max(0,p.overall-82)*.035:1)),shooter=pick(five,p=>part[five.indexOf(p)],random),s=shooter.skills,me=r(shooter),plus=lift(shooter,O)+(tense&&me.clutch?9:0);
   const lose=clamp(me.lose+(mean(foes,5)-LEVEL.steal)*.0012+(guard==='pressure'?.016:0)+(plan.pace==='fast'?.007:0)-edge*.3,.02,.34);
   if(random()<lose){const thief=random()<clamp(foes.reduce((n,p)=>n+d(p).stl,0)*48/13.8,.3,.82)?pick(foes,p=>d(p).stl,random):null;
    if(thief){emit(D,quarter,clock,thief,say('steal',thief,{from:shooter}),0,[[shooter.id,'tov',1],[thief.id,'stl',1]],{k:'steal'});fresh='steal';}else emit(O,quarter,clock,shooter,say('turnover',shooter),0,[[shooter.id,'tov',1]],{k:'tov'});return;}
   // Trips to the line.
   if(random()<clamp(me.foul/(1-me.lose)+(guard==='pressure'?.02:0)+(plan.attack==='paint'?.014:plan.attack==='threes'?-.009:0),0,.42)){const a=random()<me.line?1:0,b=random()<me.line?1:0,n=a+b;emit(O,quarter,clock,shooter,say(n===2?'ft2':n?'ft1':'ft0',shooter),n,[[shooter.id,'fta',2],...(n?[[shooter.id,'ftm',n],[shooter.id,'pts',n]]:[])],{k:'ft',at:[25,19]});return;}
   const wantThree=clamp(me.deep+(plan.attack==='threes'?.06:plan.attack==='paint'?-.06:0)-(guard==='perimeter'?.03:0)-(run?.2:0),0,.95),wantRim=clamp(me.rim+(plan.attack==='paint'?.1:0)+(run?.4:0),.15,.97),kind=random()<wantThree?'three':random()<wantRim?'rim':'mid',three=kind==='three';
   const passer=random()<(three?.82:kind==='rim'?.57:.42)+(mean(five,4)-LEVEL.pass)*.006?pick(five.filter(p=>p!==shooter),p=>r(p).ast,random):null;
   const helped=passer?.008+(passer.skills[4]-78)*.0009:-.012,tired=chance?.02:0,split=me.rim*.2;
   const hit=clamp((three?me.three:kind==='rim'?me.two+(.2-split):me.two-split)+plus*.0032+helped+edge+tired+(run&&!three?.08:0)-(kind==='rim'?rimStop*.0052:stop*.0042)-(playoffs?.01:0)
    -(guard==='paint'?(kind==='rim'?.03:three?-.014:0):guard==='perimeter'?(three?.022:kind==='rim'?-.022:0):guard==='pressure'?-.008:0)-(five.filter(p=>p.skills[2]>=74).length<2?.015:0),.06,.9);
   const points=three?3:2,at=watch?shotSpot(kind,shooter,random):null,shot={k:'shot',kind,at,run};
   if(random()<hit){emit(O,quarter,clock,shooter,say(kind,shooter,{made:true,passer,at,second:chance>0}),points,[[shooter.id,'pts',points],[shooter.id,'fgm',1],[shooter.id,'fga',1],...(three?[[shooter.id,'threes',1],[shooter.id,'threeAtt',1]]:[]),...(passer?[[passer.id,'ast',1]]:[])],{...shot,made:true,...(passer?{by:passer.id}:{})});return;}
   const wall=!three&&random()<clamp(foes.reduce((n,p)=>n+d(p).blk,0)*48/22.5,.04,.45)?pick(foes,p=>d(p).blk,random):null;
   const crash=clamp(.262+(mean(five,7)-mean(foes,7))*.006-(three?.02:0),.13,.4),second=random()<crash,board=pick(second?five:foes,p=>second?r(p).reb:d(p).reb,random);
   if(wall)emit(D,quarter,clock,wall,say('block',wall,{from:shooter}),0,[[shooter.id,'fga',1],[wall.id,'blk',1]],{k:'block',at});
   else emit(O,quarter,clock,shooter,say(three?'missThree':'miss',shooter,{at,kind,passer}),0,[[shooter.id,'fga',1],...(three?[[shooter.id,'threeAtt',1]]:[])],{...shot,made:false});
   if(random()<.085)emit(second?O:D,quarter,max(0,clock-1),board,()=>'Off the rim and out of bounds.',0,[],{k:'out'});
   else emit(second?O:D,quarter,max(0,clock-1),board,say(second?'oreb':'reb',board),0,[[board.id,'reb',1]],{k:second?'oreb':'reb'});
   if(!second)return;
  }
 };
 const pace=(PLANS.pace[A.plan.pace]?.[1]||0)+(PLANS.pace[H.plan.pace]?.[1]||0)+(random()-.5)*6-(playoffs?3:0),period=(quarter,minutes,slots)=>{
  const before=[A.score,H.score],trips=round((LEVEL.trips+pace)*minutes/48),length=minutes/slots;let done=0;
  for(let slot=0;slot<slots;slot++){
   const timeLeft=quarter<=4?(4-quarter)*12+minutes-slot*length:minutes-slot*length;for(const side of sides)sub(side,quarter,slot,slots,timeLeft);
   const until=round(trips*(slot+1)/slots);
   for(;done<until;done++){const at=k=>max(0,minutes*60*(1-(done+k)/trips)),first=(quarter+done)%2?A:H,then=first===A?H:A;attack(first,then,quarter,at(.5));attack(then,first,quarter,at(1));}
   for(const side of sides)for(const p of side.five){side.left.set(p.id,side.left.get(p.id)-length);side.played.set(p.id,side.played.get(p.id)+length);}
  }
  A.quarters.push(A.score-before[0]);H.quarters.push(H.score-before[1]);
 };
 for(let quarter=1;quarter<=4;quarter++)period(quarter,12,6);
 let quarter=4;while(A.score===H.score){quarter++;if(quarter>12){const p=H.five[0];emit(H,quarter,1,p,p.name+' wins it at the line.',1,[[p.id,'fta',1],[p.id,'ftm',1],[p.id,'pts',1]],{k:'ft',at:[25,19]});H.quarters[H.quarters.length-1]++;break;}period(quarter,5,2);}
 const box=side=>side.line.filter(p=>side.played.get(p.id)>0).map(p=>({id:p.id,name:p.name,position:p.position,overall:p.overall,minutes:round(side.played.get(p.id)),...side.stats.get(p.id)})).sort((a,b)=>side.starters.includes(b.id)-side.starters.includes(a.id)||b.minutes-a.minutes);
 return {id,home:home.code,away:away.code,homeScore:H.score,awayScore:A.score,homePlayers:box(H),awayPlayers:box(A),quarterScores:{home:H.quarters,away:A.quarters},...(watch?{playByPlay:plays}:{}),final:true};
}
// Where an average five sits on each scale. Everything above is measured from here.
const LEVEL={defense:75.6,rim:85,steal:73.5,pass:75.5,trips:101};
// The box score after the first n plays of a watched game, for taking over late.
export function boxAt(game,n){
 const rows=new Map([...game.homePlayers,...game.awayPlayers].map(p=>[p.id,{...LINE()}]));let last=null;
 for(const play of game.playByPlay.slice(0,n)){for(const [id,key,v] of play.d)if(rows.has(id))rows.get(id)[key]+=v;last=play;}
 return {rows,home:last?.homeScore||0,away:last?.awayScore||0,play:last};
}
export const gameScore=l=>l.pts+.4*l.fgm-.7*l.fga-.4*(l.fta-l.ftm)+.55*l.reb+l.stl+.7*l.ast+.7*l.blk-l.tov;
