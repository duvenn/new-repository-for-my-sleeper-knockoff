// Two people in one game. The first player's device runs the game with both sets of controls and sends out where
// everything is about 12 times a second. The other device sends its controls, draws the same game a moment behind so
// it stays smooth, and answers its own stick and shot meter right away so it never feels late.
// The same thing runs games with up to ten people in them (a crew): one device runs it, and everybody else sends the
// controls of the one player that's theirs. Somebody who drops out is played by the CPU until he's back.
// Nothing here knows about the network or the screen: `send` takes a message, and `receive` is handed one.
import {FULL,facing,jumperFrom,postShot,resumeCourt,stepCourt,topOf} from './court.js';
const {min,max,hypot,exp}=Math,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,round=v=>Math.round(v*100)/100;
const SIDES=['you','cpu'],PHASES=['check','inbound','live','dead','over','ft','tip'],BALL=['held','pass','shot','loose','net','toss'],SHOTS=['jump','layup','dunk','fade','free','euro','floater','hook','turn','step'],METERED=['jump','fade','free','hook','turn'],TIMING=['perfect','good','ok','bad'],TAPS=['pass','move','steal','jump','swap','passTo','screen','heat'];
export const SEND_EVERY=1/12,QUIET=2.5,DELAY=.11,PATIENCE=9;

// ---- one picture of the game, small enough to send ----
export function pack(s,extra={}){
 const recent=[];let first=s.events.length;while(first>0&&s.events[first-1].at>s.t-.45)first--;for(const {id,...event} of s.events.slice(first))recent.push(event);
 const b=s.ball;return {k:'s',t:round(s.t),sd:SIDES.indexOf(s.side),ph:PHASES.indexOf(s.phase),pa:round(s.pause),c:round(s.clock),sc:[s.score.you,s.score.cpu],ct:[s.ctrl,s.ctrl2],po:s.poss,
  p:s.P.map(p=>[p.x,p.y,p.vx,p.vy,p.fx,p.fy,p.en,p.air,p.airMax,p.stun,p.hot,p.shot?SHOTS.indexOf(p.shot.kind):-1,p.shot?.t||0,p.shot?.dur||0,p.shot?SIDES.indexOf(p.shot.by):-1,p.heat,p.fire,p.post?p.post.side:0,p.wind??100].map(round)),
  b:[BALL.indexOf(b.s),b.h??-1,round(b.x),round(b.y),round(b.z??3),round(b.t||0),round(b.dur||0),b.from?[b.from.x,b.from.y,b.from.z??4].map(round):0,round(b.arc||0),TIMING.indexOf(b.timing)],
  ei:first,e:recent,...(s.ft?{ft:[s.ft.p,s.ft.left,s.ft.of,round(max(0,s.ft.wait))]}:{}),...(s.fouls?{fo:[s.fouls.you,s.fouls.cpu]}:{}),...(s.over?{o:s.over.winner,st:statRows(s)}:{}),m:[...s.mods],...(s.clear?{cl:1}:{}),...extra};
}
const STAT=['pts','made','shots','threes','reb','ast','stl','blk','tov','ftm','fta','pf'];
export const statRows=s=>s.stats.map(row=>STAT.map(key=>row[key]||0));
const putStats=(s,rows)=>rows?.forEach((row,i)=>STAT.forEach((key,j)=>{if(s.stats[i])s.stats[i][key]=row[j];}));
const turnedRow=r=>[50-r[0],FULL-r[1],-r[2],-r[3],-r[4],-r[5],...r.slice(6)];
// Writes a picture into a game. With a second one it fills in the movement between the two.
export function unpack(s,a,next=null,u=0,since=0){
 const side=SIDES[a.sd]||'you';s.side=side;s.phase=PHASES[a.ph];s.pause=a.pa;s.clock=s.phase==='live'?max(0,a.c-since):a.c;s.score.you=a.sc[0];s.score.cpu=a.sc[1];s.ctrl=a.ct[0];s.ctrl2=a.ct[1];s.poss=a.po;s.clear=Boolean(a.cl);s.t=a.t+since;s.ft=a.ft?{p:a.ft[0],left:a.ft[1],of:a.ft[2],wait:max(0,a.ft[3]-since),t:0}:null;if(a.fo)s.fouls={you:a.fo[0],cpu:a.fo[1]};
 const flip=s.full&&next&&next.sd!==a.sd;
 s.P.forEach((p,i)=>{const r=a.p[i],raw=next?.p[i],q=raw&&flip?turnedRow(raw):raw,k=q?u:0,glide=q?0:min(since,.16);
  p.x=q?lerp(r[0],q[0],k):r[0]+r[2]*glide;p.y=q?lerp(r[1],q[1],k):r[1]+r[3]*glide;p.vx=q?lerp(r[2],q[2],k):r[2];p.vy=q?lerp(r[3],q[3],k):r[3];p.fx=r[4];p.fy=r[5];p.en=r[6];p.air=max(0,r[7]-since);p.airMax=r[8];p.stun=max(0,r[9]-since);p.hot=r[10];p.heat=r[15]||0;p.fire=max(0,(r[16]||0)-since);p.post=r[17]?{side:r[17],t:0}:null;p.wind=r[18]??100;
  p.shot=r[11]<0?null:{kind:SHOTS[r[11]],t:r[12]+since,dur:r[13],by:SIDES[r[14]]||'ai'};});
 const b=a.b,n=next?.b,at=n?flip?[50-n[2],FULL-n[3],n[4]]:[n[2],n[3],n[4]]:null,k=at?u:0,from=b[7]?{x:b[7][0],y:b[7][1],z:b[7][2]}:null;
 s.ball={s:BALL[b[0]],h:b[1]<0?undefined:b[1],x:at?lerp(b[2],at[0],k):b[2],y:at?lerp(b[3],at[1],k):b[3],z:at?lerp(b[4],at[2],k):b[4],t:min(b[6]||9,b[5]+since),dur:b[6],from,arc:b[8],timing:TIMING[b[9]]};
 if(s.phase==='over')s.over={winner:a.o};
 return s;
}

// ---- the device that runs the game ----
// Running the game would be an unfair edge, because your own moves would land instantly. So this device plays by the same
// rules as the other one: `sim` is the real game, `game` is what you see, and your controls and picture are held back
// by the same delay the other player has (never more than a sixth of a second).
const blank=()=>({x:0,y:0,shoot:false,sprint:false,guard:false,post:false,rhythm:false,flick:0,fill:-1,remote:true});
export function hostGame({sim,game,send,lead=3,crew=null}){
 // crew: {me, seats}, both by where a player is in the game. Without one it's you against one other person.
 const mine=crew?crew.me:'you',keys=crew?crew.seats:['you','cpu'],far=keys.filter(k=>k!==mine),seats={};for(const k of keys)seats[k]={in:blank(),queue:[],ack:0,last:0,heard:-99,lag:.05};
 const id=Math.random().toString(36).slice(2,8),wire=[],sentAt=new Map();
 let clock=0,sent=-9,started=false,wait=lead,done=0,lag=far.length?.05:0,n=0;
 const near=joinGame({game,seat:crew?sim.P[mine].side:'you',you:crew?mine:null,send:m=>{if(m.k==='i')wire.push({at:clock+lag,m});}});
 const on=k=>clock-seats[k].heard<QUIET,heard=()=>max(...far.map(k=>seats[k].heard)),here=()=>crew?far.every(on)||started||clock>PATIENCE:on('cpu'),rest=()=>{for(const seat of Object.values(seats)){seat.queue.length=0;Object.assign(seat.in,blank());}};
 const take=(way,m)=>{way.x=clamp(Number(m.x)||0,-1,1);way.y=clamp(Number(m.y)||0,-1,1);way.sprint=Boolean(m.r);way.guard=Boolean(m.g);way.post=Boolean(m.po);way.rhythm=Boolean(m.y1);if(m.fl!==undefined)way.flick=clamp(Number(m.fl)||0,0,2);if(m.h&&!way.shoot)way.fill=-1;if(!m.h&&way.shoot&&m.f>=0)way.fill=clamp(Number(m.f),0,1.28);way.shoot=Boolean(m.h);for(const [key,value] of Array.isArray(m.a)?m.a:[])if(TAPS.includes(key))way[key]=value;};
 // Two roads lead here (see gameLine.js), so now and then something old shows up late. Its taps still count, the rest doesn't.
 const drain=seat=>{const next=()=>{const m=seat.queue.shift();if(m.s<seat.last&&seat.last-m.s<40){take(seat.in,{...m,x:seat.in.x,y:seat.in.y,r:seat.in.sprint,g:seat.in.guard,po:seat.in.post,y1:seat.in.rhythm,h:seat.in.shoot});return;}seat.last=m.s;take(seat.in,m);seat.ack=[m.s,round(sim.t)];};if(seat.queue.length)next();while(seat.queue.length>5)next();};
 return {
  host:true,lead:near.lead,get lag(){return lag;},
  // Who's really on their device right now, by seat. Everybody else's man is on his own.
  get present(){return keys.filter(k=>k===mine||on(k));},
  get status(){return sim.phase==='over'?{kind:'over'}:started&&here()?{kind:'live'}:here()?{kind:'count',n:Math.ceil(wait)}:{kind:'wait',seconds:clock-max(0,far.length?heard():0),missing:far.filter(k=>!on(k))};},
  receive(m){
   if(!m||m.f0!=='guest')return;const key=crew?m.u:'cpu',seat=seats[key];if(!seat||key===mine)return;seat.heard=clock;
   const went=sentAt.get(m.n);if(went!==undefined){const there=clamp((clock-went-(Number(m.q)||0))/2,0,.16);seat.lag=lerp(seat.lag,there,.12);const live=far.filter(on);lag=live.reduce((sum,k)=>sum+seats[k].lag,0)/(live.length||1);}
   if(m.k==='i'){seat.queue.push(m);return;}
   if(m.k==='hi'){if(!started&&m.snap&&sim.t<.5&&sim.phase!=='over'&&Array.isArray(m.snap.p)&&m.snap.p.length===sim.P.length){unpack(sim,m.snap);putStats(sim,m.snap.st);resumeCourt(sim);}sent=-9;}
  },
  step(dt,input){
   clock+=dt;
   if(sim.phase!=='over'){
    if(!here()){if(started){started=false;wait=2;}rest();}
    else if(!started){rest();wait-=dt;if(wait<=0)started=true;}
    else if(crew){const playing=[];for(const k of keys){drain(seats[k]);if(k===mine||on(k))playing.push({id:k,in:seats[k].in});else{seats[k].queue.length=0;Object.assign(seats[k].in,blank());}}stepCourt(sim,dt,playing);}
    else{drain(seats.you);drain(seats.cpu);stepCourt(sim,dt,seats.you.in,seats.cpu.in);}
   }else done+=dt;
   if(done<6&&clock-sent>=(started?SEND_EVERY:.25)){sent=clock;sentAt.set(++n,clock);sentAt.delete(n-60);const m={...pack(sim,{g:id,n,ak:crew?Object.fromEntries(keys.map(k=>[k,seats[k].ack])):[seats.you.ack,seats.cpu.ack],w:started?0:here()?round(max(.01,wait)):-1,...(n%24===0?{st:statRows(sim)}:{})}),f0:'host'};if(far.length)send(m);wire.push({at:clock+lag,m});}
   for(let i=0;i<wire.length;)if(wire[i].at<=clock){const {m}=wire.splice(i,1)[0];if(m.f0==='host')near.receive(m);else seats[mine].queue.push(m);}else i++;
   near.step(dt,input);
  },
 };
}

// Nobody else in it: no waiting, no delay. Anybody watching from the sideline still gets their pictures.
export function soloGame({game,me,send=null}){let sent=0,n=0;const ctrl=game.P[me].side==='you'?'ctrl':'ctrl2';game[ctrl]=me;return {host:true,lead:null,present:[me],get status(){return game.phase==='over'?{kind:'over'}:{kind:'live'};},receive(){},step(dt,input){stepCourt(game,dt,[{id:me,in:input}]);game[ctrl]=me;if(send&&(sent+=dt)>SEND_EVERY){sent=0;send({...pack(game,{g:'solo',n:++n,w:0,...(n%24===0?{st:statRows(game)}:{})}),f0:'host'});}}};}

// ---- the other player, and anyone watching ----
// `you` is your one player in a crew game. Somebody only watching sits a little further behind, so fewer pictures will do.
export function joinGame({game:s,send,seat='cpu',watch=false,you=null,delay=DELAY}){
 const buffer=[],waiting=[],lead={x:0,y:0,old:null},path=[],spoke=new Map(),ctrl=seat==='you'?'ctrl':'ctrl2';
 let clock=0,play=null,from=null,next=0,last=-99,said=-9,hello=-9,newest=null,offering=false,offers=0,was={x:0,y:0,h:0,r:0,g:0},taps=[],meter=null,held=false,me=null,w=-1,seq=0,acked=0,answer=null,late=.24,trust=1,pv={x:0,y:0};
 const speak=(input,fill)=>{const m={k:'i',f0:'guest',...(you!==null?{u:you}:{}),s:++seq,x:round(input.x||0),y:round(input.y||0),h:held?1:0,r:input.sprint?1:0,g:input.guard?1:0,...(input.post?{po:1}:{}),...(input.rhythm?{y1:1}:{}),n:newest?.n,q:round(clock-last)};if(fill!==undefined){m.f=round(fill);if(input.rhythm)m.fl=round(input.flick||0);}if(taps.length)m.a=taps;taps=[];was=m;said=clock;spoke.set(seq,clock);spoke.delete(seq-40);send(m);};
 return {
  host:false,lead:watch?null:lead,
  get status(){return s.phase==='over'?{kind:'over'}:clock-last>1.6?{kind:'wait',seconds:clock-max(0,last)}:w>0?{kind:'count',n:Math.ceil(w)}:w<0?{kind:'hold'}:{kind:'live'};},
  receive(m){
   if(!m||m.f0!=='host'||m.k!=='s'||!Array.isArray(m.p)||m.p.length!==s.P.length)return;
   // The other device started over (a reload, say). Hand it the game we still have before listening to its empty one.
   if(!watch&&from!==null&&m.g!==from&&newest&&m.t<newest.t-1&&offers<8){if(!offering){offering=true;hello=-9;}return;}offering=false;offers=0;
   last=clock;w=m.w;if(m.g!==from){from=m.g;buffer.length=0;waiting.length=0;next=newest?0:m.ei+m.e.length;play=null;}
   if(buffer.length&&m.t<buffer.at(-1).t)return;newest=m;if(buffer.at(-1)?.t===m.t)buffer[buffer.length-1]=m;else buffer.push(m);if(buffer.length>30)buffer.shift();
   m.e.forEach((event,i)=>{if(m.ei+i>=next){waiting.push(event);next=m.ei+i+1;}});
   const ack=m.ak?.[you!==null?you:seat==='you'?0:1];if(!watch&&Array.isArray(ack)&&ack[0]>acked&&!answer){acked=ack[0];answer={sent:spoke.get(acked),t:ack[1]};}
   if(m.st)s.lateStats=m.st;if(Array.isArray(m.m))s.mods=new Set(m.m);
  },
  step(dt,input){
   clock+=dt;
   if(!watch&&s.phase!=='over'&&(offering||clock-last>.8)&&clock-hello>.6){hello=clock;if(offering)offers++;send({k:'hi',f0:'guest',...(you!==null?{u:you}:{}),...(newest?{snap:{...newest,e:[],st:s.lateStats}}:{})});}
   if(newest){
    // Follow the other device's clock a touch behind the newest picture, easing instead of jumping.
    const aim=newest.t-delay+(w===0?min(clock-last,delay+.01):0);if(play===null||Math.abs(aim-play)>.6)play=aim;else if(w===0||play<aim)play+=dt*clamp(1+(aim-play)*2.2,.6,1.5);
    while(buffer.length>1&&buffer[1].t<=play)buffer.shift();const a=buffer[0],b=buffer[1],u=b?clamp((play-a.t)/(b.t-a.t||1),0,1):0,since=clamp(play-a.t,0,.25);unpack(s,a,b,u,since);if(you!==null)s[ctrl]=you;
    for(let i=0;i<waiting.length;)if(waiting[i].at<=play+.02||s.phase==='over'){s.events.push({id:s.events.length+1,...waiting[i]});waiting.splice(i,1);}else i++;
    if(s.phase==='over')putStats(s,s.lateStats);
   }
   if(watch||s.phase==='over'){for(const key of TAPS)input[key]=false;return;}
   const p=s.P[s[ctrl]];if(p!==me){if(me)lead.old={id:me.id,x:lead.x,y:lead.y};me=p;lead.x=lead.y=0;path.length=0;pv.x=p.vx*facing(s,seat);pv.y=p.vy*facing(s,seat);trust=1;}
   if(lead.old){const f=exp(-dt*9);lead.old.x*=f;lead.old.y*=f;if(hypot(lead.old.x,lead.old.y)<.05)lead.old=null;}
   for(const key of TAPS)if(input[key]){taps.push([key,input[key]]);input[key]=false;}
   // Shooting: the meter you see is the one that counts.
   const pressed=Boolean(input.shoot);let fill;
   if(pressed&&!held){held=true;const post=postShot(s,p,input,facing(s,seat)),dur=['live','ft'].includes(s.phase)&&w===0?post?.dur??jumperFrom(s,p):0;meter=dur?{p,t:0,dur,after:0,kind:post?.kind}:null;speak(input);}
   else if(meter&&!meter.free){meter.t+=dt;fill=meter.t/meter.dur;if(!pressed||fill>=1.28){held=false;meter.free=true;speak(input,min(1.28,fill));}}
   else if(!pressed&&held){held=false;speak(input);}
   if(!pressed&&held===false&&meter?.free){meter.after+=dt;if(meter.after>.9||s.ball.s!=='held'||s.ball.h!==meter.p.id)meter=null;}
   else if(meter&&!meter.free&&meter.t>.7&&(s.ball.s!=='held'||s.ball.h!==meter.p.id))meter=null;
   if(meter)meter.p.shot={kind:s.phase==='ft'?'free':meter.kind||'jump',t:meter.t,dur:meter.dur,by:seat};
   else if(METERED.includes(p.shot?.kind)&&p.shot.by===seat)p.shot=null;
   if(clock-said>.4||taps.length||((Math.abs(was.x-(input.x||0))+Math.abs(was.y-(input.y||0))>.08||was.r!==(input.sprint?1:0)||was.g!==(input.guard?1:0)||(was.po||0)!==(input.post?1:0))&&clock-said>.065))speak(input);
   // Your own player moves the moment you push the stick and stops the moment you let go. The picture shows what you did
   // `late` seconds ago (measured, not guessed), so the only thing to add is what you have done since. When a defender
   // is holding you up the picture moves less than you asked for, and `trust` takes that much off.
   if(answer&&play>=answer.t){if(answer.sent!==undefined)late=lerp(late,clamp(clock-(play-answer.t)-answer.sent,.02,.6),.2);answer=null;}
   const stick=hypot(input.x||0,input.y||0),free=w===0&&['live','inbound','dead'].includes(s.phase)&&!p.shot&&p.stun<=0,k=facing(s,seat),top=topOf(s,p)*(input.sprint&&p.en>14?1.17:1)/max(1,stick),go=free&&stick>.12?top:0;
   const ax=(input.x||0)*go-pv.x,ay=(input.y||0)*go-pv.y,a=hypot(ax,ay),lim=(go?46:58)*dt;pv.x+=a>lim?ax/a*lim:ax;pv.y+=a>lim?ay/a*lim:ay;path.push({at:clock,x:pv.x*dt,y:pv.y*dt,vx:pv.x,vy:pv.y});while(path.length&&path[0].at<clock-.7)path.shift();
   let sx=0,sy=0,then=null;for(const q of path){if(q.at<=clock-late)then=q;else{sx+=q.x;sy+=q.y;}}const speed=then?hypot(then.vx,then.vy):0;
   trust=speed>5?lerp(trust,clamp((p.vx*k*then.vx+p.vy*k*then.vy)/(speed*speed),0,1),min(1,dt*9)):lerp(trust,1,min(1,dt*3));
   const far=hypot(sx,sy)*trust,cut=far>4?4/far:1,near=min(1,dt*22);lead.x+=(sx*trust*cut-lead.x)*near;lead.y+=(sy*trust*cut-lead.y)*near;
  },
 };
}
