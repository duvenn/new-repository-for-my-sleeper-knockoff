// One NBA game, possession by possession. Ratings, minutes, fatigue, morale, home court and the coach's
// plan all move the odds. The box score is always added up from the plays, so the two never disagree.
import {healthy,skill} from './people.js';
import {seeded} from './league.js';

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
 const starters=pickStarters(fit),inFive=new Set(starters.map(p=>p.id)),bench=fit.filter(p=>!inFive.has(p.id)),line=[...[...starters].sort((a,b)=>worth(b)-worth(a)),...bench].slice(0,10),raw=line.map((p,i)=>MINUTES[i]*(p.age>=35?.93:1)*(p.fatigue>75?.86:1));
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
 const out={overall:round(clamp(80+(sum/total-79.9)*3.4,55,99)),offense:round(clamp(80+(off/total-80.4)*3,55,99)),defense:round(clamp(80+(def/total-76)*3.2,55,99))};if(!saved||saved.auto!==false)ratings.set(roster,out);return out;
}
export const winChance=(mine,theirs,home)=>clamp(1/(1+Math.exp(-((mine-theirs)*.105+(home?.22:-.22)))),.04,.96);

// ---- the game ------------------------------------------------------------------------------------------------
const LINE=()=>({pts:0,reb:0,ast:0,stl:0,blk:0,tov:0,fgm:0,fga:0,threes:0,threeAtt:0,ftm:0,fta:0,pm:0});
function pick(list,weight,random){let total=0;const w=list.map(p=>{const v=max(.001,weight(p));total+=v;return v;});let roll=random()*total;for(let i=0;i<list.length;i++){roll-=w[i];if(roll<=0)return list[i];}return list[list.length-1];}
const clockText=s=>String(floor(s/60)).padStart(2,'0')+':'+String(floor(s%60)).padStart(2,'0');
const TEXT={
 rim:[p=>p+' finishes at the rim.',p=>p+' gets all the way to the basket.',p=>p+' goes up and lays it in.',p=>p+' powers it home.'],mid:[p=>p+' pulls up and hits it.',p=>p+' knocks down the jumper.',p=>p+' rises over his man and scores.'],
 three:[p=>p+' buries a three.',p=>p+' lets it go from deep. Good.',p=>p+' hits from the wing.',p=>p+' cashes the open three.'],miss:[p=>p+' misses.',p=>p+' can’t get it to fall.',p=>p+' leaves it short.',p=>p+' rims out.'],missThree:[p=>p+' misses from three.',p=>p+' is off from deep.'],
};
// side: {code, roster, rotation, plan, boost}. boost is a small edge from morale, rivalry or difficulty.
export function playGame({home,away,random=Math.random,watch=false,playoffs=false,id='game'}){
 const sides=[away,home].map((side,k)=>{const {minutes,starters}=rotationFor(side.roster,side.rotation),line=side.roster.filter(p=>minutes[p.id]>0),plan={...DEFAULT_PLAN,...(side.plan||{})};
  return {...side,plan,k,starters,minutes,line,stats:new Map(line.map(p=>[p.id,LINE()])),left:new Map(line.map(p=>[p.id,minutes[p.id]])),played:new Map(line.map(p=>[p.id,0])),score:0,quarters:[],five:[],form:new Map(line.map(p=>[p.id,(random()+random()+random()-1.5)*7])),edge:(side.boost||0)+(k===1?.0032:-.0032),star:[...line].sort((a,b)=>b.load*b.overall-a.load*a.overall)[0]?.id};});
 const [A,H]=sides,plays=[],emit=(side,quarter,clock,player,text,points,deltas)=>{for(const [pid,key,n] of deltas){const s=A.stats.get(pid)||H.stats.get(pid);if(s)s[key]+=n;}if(points){side.score+=points;const foe=side===A?H:A;for(const p of side.five)side.stats.get(p.id).pm+=points;for(const p of foe.five)foe.stats.get(p.id).pm-=points;}
  if(watch)plays.push({id:'p'+plays.length,quarter,clock:clockText(clock),team:side===H?'home':'away',player:player.name,playerId:player.id,text,points,homeScore:H.score,awayScore:A.score,d:deltas,five:[A.five.map(p=>p.id),H.five.map(p=>p.id)]});};
 const say=(kind,name)=>watch?TEXT[kind][floor(random()*TEXT[kind].length)](name):'';
 const lift=(p,side)=>side.form.get(p.id)-(p.fatigue>50?(p.fatigue-50)*.07:0);
 // Substitutions: whoever is furthest behind his planned minutes comes in, starters open, best five close.
 const sub=(side,quarter,slot,slots,timeLeft)=>{
  const close=quarter>=4&&slot>=slots-2,margin=Math.abs(H.score-A.score);
  if(quarter===1&&slot<2||quarter===3&&slot<1){side.five=side.starters.map(pid=>side.line.find(p=>p.id===pid)).filter(Boolean);}
  else if(close&&margin<14){side.five=pickStarters(side.line.filter(p=>side.minutes[p.id]>=14));}
  else{const need=p=>side.left.get(p.id)/max(3,timeLeft)+(side.five.includes(p)?.08:0)-(margin>24&&quarter>=4&&side.starters.includes(p.id)?1:0),order=[...side.line].sort((a,b)=>need(b)-need(a)),five=[];
   for(const p of order){if(five.length===5)break;if(five.filter(q=>(q.position==='C')===(p.position==='C')).length>=(p.position==='C'?1:5)&&order.length>6&&p.position==='C')continue;five.push(p);}
   for(const p of order)if(five.length<5&&!five.includes(p))five.push(p);side.five=five;}
  if(side.five.length<5)for(const p of side.line)if(side.five.length<5&&!side.five.includes(p))side.five.push(p);
 };
 const attack=(O,D,quarter,clock)=>{
  const five=O.five,foes=D.five,mean=(list,i)=>list.reduce((s,p)=>s+p.skills[i],0)/list.length,plan=O.plan,guard=D.plan.defense;
  const stop=mean(foes,8)-74.5,rimStop=(max(...foes.map(p=>p.skills[6]))-80)*.35+stop*.8,edge=O.edge-D.edge-clamp((O.score-D.score)*.0017,-.03,.04);
  for(let chance=0;chance<3;chance++){
   const shooter=pick(five,p=>{const s=p.skills;return p.load**.62*max(.2,1+(lift(p,O))*.012)*(plan.attack==='star'&&p.id===O.star?1.35:1)*(quarter>=4&&clock<180?1+max(0,p.overall-80)*.04:1)*max(.35,(s[0]+s[1]+s[2])/3/76);},random),s=shooter.skills,plus=lift(shooter,O);
   const lose=clamp(.142-(s[3]-76)*.0016+(mean(foes,5)-74)*.0016+(guard==='pressure'?.016:0)+(plan.pace==='fast'?.008:0)-edge*.3,.06,.22);
   if(chance===0&&random()<lose){const thief=random()<.6?pick(foes,p=>Math.exp((p.skills[5]-74)*.075),random):null;emit(O,quarter,clock,shooter,thief?thief.name+' strips '+shooter.name+'.':shooter.name+' turns it over.',0,[[shooter.id,'tov',1],...(thief?[[thief.id,'stl',1]]:[])]);return;}
   // Trips to the line.
   const drawn=clamp(.108+(s[0]-78)*.0022+(guard==='pressure'?.022:0)+(plan.attack==='paint'?.018:plan.attack==='threes'?-.014:0),.04,.22);
   if(random()<drawn){const sure=clamp(.752+(s[1]-78)*.0055,.45,.94),a=random()<sure?1:0,b=random()<sure?1:0,n=a+b;emit(O,quarter,clock,shooter,n===2?shooter.name+' makes both free throws.':n?shooter.name+' splits the free throws.':shooter.name+' misses both free throws.',n,[[shooter.id,'fta',2],...(n?[[shooter.id,'ftm',n],[shooter.id,'pts',n]]:[])]);return;}
   const wantThree=clamp(.355+(s[2]-76)*.0135+(plan.attack==='threes'?.085:plan.attack==='paint'?-.085:0)-(guard==='perimeter'?.035:0),.015,.72),wantRim=clamp(.56+(s[0]-s[1])*.011+(plan.attack==='paint'?.1:0),.2,.93),kind=random()<wantThree?'three':random()<wantRim?'rim':'mid';
   const passer=random()<(kind==='three'?.8:kind==='rim'?.56:.44)+(mean(five,4)-74)*.006?pick(five.filter(p=>p!==shooter),p=>Math.exp((p.skills[4]-74)*.07)*(.6+p.load*.4),random):null;
   const helped=passer?.012+(passer.skills[4]-74)*.0012:-.012,tired=chance?.02:0;
   const hit=clamp((kind==='three'?.337+(s[2]-78)*.0044:kind==='rim'?.642+(s[0]-78)*.0052:.428+(s[1]-78)*.005)+plus*.0032+helped+edge+tired-(kind==='rim'?rimStop*.0052:stop*.0042)-(playoffs?.012:0)
    -(guard==='paint'?(kind==='rim'?.03:kind==='three'?-.014:0):guard==='perimeter'?(kind==='three'?.022:kind==='rim'?-.022:0):guard==='pressure'?-.008:0)-(five.filter(p=>p.skills[2]>=74).length<2?.018:0),.08,.86);
   const three=kind==='three'?1:0,points=three?3:2;
   if(random()<hit){emit(O,quarter,clock,shooter,say(kind,shooter.name)+(passer&&watch?' '+passer.name+' with the assist.':''),points,[[shooter.id,'pts',points],[shooter.id,'fgm',1],[shooter.id,'fga',1],...(three?[[shooter.id,'threes',1],[shooter.id,'threeAtt',1]]:[]),...(passer?[[passer.id,'ast',1]]:[])]);return;}
   const wall=!three&&random()<clamp(.185+(max(...foes.map(p=>p.skills[6]))-82)*.0045,.06,.34)?pick(foes,p=>Math.exp((p.skills[6]-74)*.092),random):null;
   const crash=clamp(.255+(mean(five,7)-mean(foes,7))*.006-(three?.02:0),.13,.4),second=random()<crash,board=pick(second?five:foes,p=>Math.exp((p.skills[7]-74)*.033),random);
   emit(O,quarter,clock,wall||shooter,(wall?wall.name+' blocks '+shooter.name+'.':say(three?'missThree':'miss',shooter.name))+(watch?' '+board.name+(second?' keeps it alive.':' rebounds.'):''),0,[[shooter.id,'fga',1],...(three?[[shooter.id,'threeAtt',1]]:[]),...(wall?[[wall.id,'blk',1]]:[]),[board.id,'reb',1]]);
   if(!second)return;
  }
 };
 const pace=(PLANS.pace[A.plan.pace]?.[1]||0)+(PLANS.pace[H.plan.pace]?.[1]||0)+(random()-.5)*6-(playoffs?3:0),period=(quarter,minutes,slots)=>{
  const before=[A.score,H.score],trips=round((99+pace)*minutes/48),length=minutes/slots;let done=0;
  for(let slot=0;slot<slots;slot++){
   const timeLeft=quarter<=4?(4-quarter)*12+minutes-slot*length:minutes-slot*length;for(const side of sides)sub(side,quarter,slot,slots,timeLeft);
   const until=round(trips*(slot+1)/slots);
   for(;done<until;done++){const at=k=>max(0,minutes*60*(1-(done+k)/trips)),first=(quarter+done)%2?A:H,then=first===A?H:A;attack(first,then,quarter,at(.5));attack(then,first,quarter,at(1));}
   for(const side of sides)for(const p of side.five){side.left.set(p.id,side.left.get(p.id)-length);side.played.set(p.id,side.played.get(p.id)+length);}
  }
  A.quarters.push(A.score-before[0]);H.quarters.push(H.score-before[1]);
 };
 for(let quarter=1;quarter<=4;quarter++)period(quarter,12,6);
 let quarter=4;while(A.score===H.score){quarter++;if(quarter>12){const p=H.five[0];emit(H,quarter,1,p,p.name+' wins it at the line.',1,[[p.id,'fta',1],[p.id,'ftm',1],[p.id,'pts',1]]);H.quarters[H.quarters.length-1]++;break;}period(quarter,5,2);}
 const box=side=>side.line.filter(p=>side.played.get(p.id)>0).map(p=>({id:p.id,name:p.name,position:p.position,overall:p.overall,minutes:round(side.played.get(p.id)),...side.stats.get(p.id)})).sort((a,b)=>side.starters.includes(b.id)-side.starters.includes(a.id)||b.minutes-a.minutes);
 return {id,home:home.code,away:away.code,homeScore:H.score,awayScore:A.score,homePlayers:box(H),awayPlayers:box(A),quarterScores:{home:H.quarters,away:A.quarters},...(watch?{playByPlay:plays}:{}),final:true};
}
// The box score after the first n plays of a watched game, for taking over late.
export function boxAt(game,n){
 const rows=new Map([...game.homePlayers,...game.awayPlayers].map(p=>[p.id,{...LINE()}]));let last=null;
 for(const play of game.playByPlay.slice(0,n)){for(const [id,key,v] of play.d)if(rows.has(id))rows.get(id)[key]+=v;last=play;}
 return {rows,home:last?.homeScore||0,away:last?.awayScore||0,play:last};
}
export const gameScore=l=>l.pts+.4*l.fgm-.7*l.fga-.4*(l.fta-l.ftm)+.55*l.reb+l.stl+.7*l.ast+.7*l.blk-l.tov;
