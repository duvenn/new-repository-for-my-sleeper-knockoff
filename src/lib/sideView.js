// A game somebody else is playing, seen from wherever you're standing. courtView.js does this for the game you're in; this
// is the short version: who's where, what they're doing, and the ball. Positions come out in the park's feet.
import {FULL,HOOP,facing,holder,worldOf} from './court.js';
import {LAYUPS,createActor,dunkStyle,moveActor,perform,styleActor} from './actors.js';
import {dress,kitsFor} from './looks.js';
const {hypot,max,abs}=Math;
export function createSideView({game:s,arena,first,court,teams,light=true}){
 const actors=s.P.map(p=>styleActor(createActor(0,-1),p.card)),[a,b]=kitsFor(teams.you,teams.cpu),looks=[],nets={far:{flick:0,pull:0,x:0,y:0},near:{flick:0,pull:0,x:0,y:0}};let heard=0,time=0,lastBall=null,since=0,bounced=false;
 s.P.forEach((p,i)=>{const l=looks[i]=dress(p.card,p.side==='you'?a:b,{light},x=>{looks[i]=x;arena.dress(first+i,x);});arena.dress(first+i,l);});
 const W=p=>{const q=worldOf(s,p,'you');return {x:q.x+court.x,y:q.y+court.y};},rimOf=side=>({x:25+court.x,y:(s.full&&side!=='you'?FULL-HOOP.y:HOOP.y)+court.y,end:s.full&&side!=='you'?'near':'far'});
 const listen=e=>{
  const p=e.p!==undefined?actors[e.p]:null,by=e.by!==undefined?actors[e.by]:null,k=e.kind;if(k==='make'){const n=nets[rimOf(s.P[e.p].side).end];n.flick=1;if(e.shot==='dunk')n.pull=.3;}
  if(!p)return;if(k==='gather'){p.dunk=dunkStyle(p,s.P[e.p].sk.finish,e.id);p.way=LAYUPS[e.id%4];}else if(k==='shot')perform(p,e.shot==='dunk'?'flush':'follow',e.shot==='dunk'?.24:.6);else if(k==='make')perform(p,e.shot==='dunk'?'hang':'cheer',e.shot==='dunk'?.6:1.2,{n:e.id});else if(k==='pass')perform(p,'pass',.4,{});else if(k==='move')perform(p,e.way==='spin'?'spin':'cross',.4,{way:e.way==='spin'?1:'front'});else if(k==='rebound')perform(p,'grab',.36);else if(k==='block'&&by)perform(by,'swat',.46);else if(k==='steal'&&by)perform(by,'reach',.3,{side:1});else if(k==='ankles'&&by)perform(by,'fall',1.5);else if(k==='contact'&&by)perform(by,'shove',.4);
 };
 return {
  step(dt){
   time+=dt;while(heard<s.events.length)listen(s.events[heard++]);for(const n of Object.values(nets)){n.flick=max(0,n.flick-dt*3);n.pull*=Math.exp(-dt*5);}
   const f=facing(s,'you'),h=holder(s),bw=W(s.ball),people=[],balls=[];bounced=false;
   s.P.forEach((p,i)=>{const q=W(p),x=actors[i],rim=rimOf(p.side),man=p.side!==s.side&&s.marks[p.id]!==undefined?s.P[s.marks[p.id]]:null,on=man&&h===man;moveActor(x,{x:q.x,y:q.y,vx:p.vx*f,vy:p.vy*f,size:looks[i]?.size||1,hoop:rim,look:on?W(man):s.ball.s==='shot'?rim:{x:bw.x,y:bw.y,z:s.ball.s==='held'?4.5:s.ball.z},ball:h===p,shot:p.shot?{kind:p.shot.kind,t:p.shot.t,dur:p.shot.dur,turn:p.shot.turn,way:x.way,style:p.shot.kind==='dunk'?x.dunk||'one':null}:null,air:p.air,airMax:p.airMax,stun:p.stun,guard:s.phase==='live'&&man?on?.95:.35:0,inbound:s.phase==='inbound'&&h===p,mood:['dead','over','ft'].includes(s.phase)?'dead':null},dt);people.push({i:first+i,bones:x.bones,sway:x.sway,blink:x.blink,gaze:x.gaze,hat:looks[i]?.hat,wet:.4});});
   if(h&&actors[h.id].ball){const q=actors[h.id].ball;balls.push({x:q[0],y:q[1],z:q[2]});if((since+=dt)>.36&&hypot(h.vx,h.vy)>2){since=0;bounced=true;}lastBall=null;}else if(s.ball.s!=='net'||abs(s.ball.z||0)>0)balls.push({x:bw.x,y:bw.y,z:max(.4,s.ball.z??3)});
   return {people,balls,nets:{[court.id+':far']:nets.far,[court.id+':near']:nets.near},bounced};
  },actors,lastBall,
 };
}
