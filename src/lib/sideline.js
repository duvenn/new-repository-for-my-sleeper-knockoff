// Everybody on the floor who isn't playing: three referees who run with the ball and make the call, two coaches who can't
// sit still, and both benches, with the real players who are waiting to check in. They only watch the game and react.
import {FULL,HOOP,worldOf} from './court.js';
import {BENCH} from './venues.js';
import {createActor,moveActor,perform,styleActor} from './actors.js';
import {dress,somebody} from './looks.js';
const {abs,hypot,max,min}=Math,clamp=(v,a,b)=>max(a,min(b,v));
// How many extra people a building needs room for.
export const SEATS=light=>light?4:8,crewSize=light=>5+SEATS(light)*2;
const SIGNAL={foul:'foul',charge:'push',travel:'travel',clock:'clock',back:'back',three:'three3',out:'side',eight:'clock',goaltend:'wave',pass:'side',lost:'side'};
export const chairAt=(side,k,light)=>{const [a,b]=BENCH[side],n=SEATS(light);return {x:-8.9,y:a+(b-a)*(k+.5)/n};};
export function createSideline({arena,game:s,seat,kitOf,first,light=false}){
 const N=SEATS(light),W=p=>worldOf(s,p,seat),people=[],mine=side=>side===seat;let turn=0,roles=null,lastEnd=null;
 const add=(row,look,style)=>{const i=first+people.length,a=createActor(row.fx??1,row.fy??0);a.style=style;row.i=i;row.a=a;row.gap=0;row.vx=row.vy=0;people.push(row);if(look)arena.dress(i,look);return row;};
 // Referees.
 const refs=[[28.6,47],[-1.6,30],[51.6,64]].map(([x,y],n)=>add({kind:'ref',x,y,fx:0,fy:-1},somebody(n*5+2,{kind:'ref'},{light:true}),n*3+1));
 const coach={};for(const side of ['you','cpu']){const q=mine(side)?1:0,[a,b]=BENCH[q],k=kitOf(side);coach[side]=add({kind:'coach',side,x:-4.4,y:(a+b)/2,from:a-1,to:b+1,rest:1+q},somebody(q*4+3,{kind:'suit',top:['#20242e','#33363f','#1d2a3f'][q],bottom:'#1b1e26',tie:k.main},{light:true}),q*2+3);}
 const benches={you:[],cpu:[]};
 for(const side of ['you','cpu'])for(let n=0;n<N;n++){const at=chairAt(mine(side)?1:0,n,light),row=add({kind:'bench',side,n,x:at.x,y:at.y,card:undefined,up:0},null,n*7+(mine(side)?1:4));benches[side].push(row);}
 // Whoever is on the bench right now sits there. When somebody checks in, the man he replaced takes his chair.
 const fill=()=>{for(const side of ['you','cpu']){const list=s.bench[side]||[],kit=kitOf(side);benches[side].forEach((row,n)=>{const b=list[n],card=b?.card||null;if(row.card===card)return;row.card=card;const l=card?dress(card,kit,{light:true,as:'bench'},x=>{if(row.card===card)arena.dress(row.i,x);}):somebody(n+(side==='you'?0:9),n%4===3?{kind:'suit',top:'#2a2e38',bottom:'#1d2028',tie:kit.main}:{kind:'warm',top:kit.main,shirt:kit.trim,bottom:'#1c1e26'},{light:true});row.size=l.size;if(card)styleActor(row.a,card);arena.dress(row.i,l);});}};
 const go=(p,x,y,top,dt,easing=3)=>{const dx=x-p.x,dy=y-p.y,d=hypot(dx,dy),v=min(top,d*easing),k=min(1,dt*7);p.vx+=((d>.3?dx/d*v:0)-p.vx)*k;p.vy+=((d>.3?dy/d*v:0)-p.vy)*k;p.x+=p.vx*dt;p.y+=p.vy*dt;};
 const near=q=>refs.reduce((a,b)=>hypot(a.x-q.x,a.y-q.y)<hypot(b.x-q.x,b.y-q.y)?a:b);
 const cheerBench=(side,big)=>{for(const row of benches[side]){if(Math.random()<(big?.75:.3)){row.up=big?1.6+Math.random()*1.8:0;row.clap=big?0:1.4+Math.random()*1.4;row.want={at:Math.random()*.35,n:[2,0,9,10,6][Math.floor(Math.random()*5)]};}}const c=coach[side];if(Math.random()<(big?.8:.35))perform(c.a,'cheer',1.4,{n:[9,0,10][Math.floor(Math.random()*3)]});};
 return {
  people,
  listen(e){
   const p=e.p!==undefined?s.P[e.p]:null,by=e.by!==undefined?s.P[e.by]:null,k=e.kind;
   if(k==='make'&&p){const big=e.shot==='dunk'||e.pts>2||e.and1;cheerBench(p.side,big);if(e.pts===3)perform(near(W(p)).a,'signal',1.2,{call:'three'});}
   else if(k==='shot'&&e.pts===3&&p)perform(near(W(p)).a,'signal',.9,{call:'try'});
   else if(k==='block'&&by)cheerBench(by.side,true);else if(k==='steal'&&by)cheerBench(by.side,false);
   else if(k==='foul'||k==='charge'||k==='turnover'||k==='goaltend'){const call=k==='turnover'?SIGNAL[e.why]:SIGNAL[k];if(k==='turnover'&&e.why==='charge')return;const r=near(W(p||by));perform(r.a,'signal',1.7,{call:call==='side'?null:call==='three3'?'hold':call,side:1});const mad=coach[(k==='foul'?by:p)?.side];if(mad&&Math.random()<.6)perform(mad.a,'cheer',1.5,{n:4});}
   else if(k==='sub')fill();
   else if(k==='timeout'||k==='quarter')for(const c of Object.values(coach))perform(c.a,'cheer',1.6,{n:9});
  },
  // It's over, and they won it.
  party(side){for(const row of benches[side]){row.up=4;row.clap=0;row.want={at:Math.random()*.5,n:[2,0,9,10,6][Math.floor(Math.random()*5)]};}perform(coach[side].a,'cheer',2.4,{n:0});},
  step(dt,{ball,time}){
   fill();turn++;const far=s.full?s.side===seat:true,end=far?0:FULL,sg=far?1:-1,b=ball,depth=abs(b.y-end),ft=s.phase==='ft',look={x:b.x,y:b.y,z:b.z??4};
   // Where the three of them should be for this trip down the floor. Whoever is closest takes each job.
   const spots=s.phase==='tip'?[[28.4,47],[-1.8,34],[51.8,60]]:[[ft?25+(b.x<25?1:1)*9.5:b.x<25?39:11,end-sg*2.2],[51.8,end+sg*(ft?16:clamp(depth*.55+8,17,34))],[-1.9,end+sg*(ft?30:clamp(depth+9,27,62))]];
   if(roles===null||lastEnd!==end){lastEnd=end;const left=[0,1,2];roles=[];for(const r of [...refs].sort((a,c)=>abs(a.y-end)-abs(c.y-end))){let best=left[0],cost=1e9;for(const j of left){const d=hypot(spots[j][0]-r.x,spots[j][1]-r.y)+abs(spots[j][0]-r.x)*1.6;if(d<cost){cost=d;best=j;}}left.splice(left.indexOf(best),1);roles.push([r,best]);}}
   for(const [r,j] of roles){if(r.a.act?.kind!=='signal')go(r,...spots[j],s.phase==='dead'?7:17,dt,1.7);else{r.vx*=.8;r.vy*=.8;}moveActor(r.a,{x:r.x,y:r.y,vx:r.vx,vy:r.vy,size:.98,hoop:{x:25,y:5.3},look,ball:false,shot:null,air:0,airMax:0,stun:0,guard:0,mood:'rest',pose:hypot(r.vx,r.vy)<.7&&!r.a.act&&ft?'hips':null},dt);}
   for(const c of Object.values(coach)){
    c.gap+=dt;if((turn+c.rest)%2)continue;const d=c.gap;c.gap=0;c.wait=(c.wait||0)-d;if(c.wait<=0){c.wait=2.5+Math.random()*4;c.aim=clamp(b.y+(Math.random()-.5)*12,c.from,c.to);c.pose=['hips','crossed','pockets','easy','point','think'][Math.floor(Math.random()*6)];if(Math.random()<.18&&!c.a.act)perform(c.a,'cheer',1.4,{n:[9,10,4][Math.floor(Math.random()*3)]});}
    go(c,-4.2,c.aim??c.y,4.6,d,1.5);const still=hypot(c.vx,c.vy)<.8;moveActor(c.a,{x:c.x,y:c.y,vx:c.vx,vy:c.vy,size:.97,hoop:{x:25,y:5.3},look,ball:false,shot:null,air:0,airMax:0,stun:0,guard:0,mood:'rest',pose:still&&!c.a.act?c.pose||'hips':null},d);
   }
   // The benches move a few at a time. Nobody is looking that closely.
   for(const side of ['you','cpu'])for(const row of benches[side]){
    row.gap+=dt;if(row.up>0)row.up-=dt;if(row.clap>0)row.clap-=dt;if(row.want&&(row.want.at-=dt)<=0){if(row.up>0)perform(row.a,'cheer',Math.max(1,row.up),{n:row.want.n});row.want=null;}
    if((turn+row.i)%(row.up>0?2:6))continue;const d=min(.12,row.gap);row.gap=0;const up=row.up>0;moveActor(row.a,{x:row.x+(up?1.1:0),y:row.y,vx:0,vy:0,size:row.size||.97,hoop:{x:25,y:5.3},look,ball:false,shot:null,air:0,airMax:0,stun:0,guard:0,mood:'rest',lean:0,pose:up?null:row.clap>0?'clapsit':row.n%3===1?'lounge':'sit'},d);
   }
   void time;return people.map(p=>({i:p.i,bones:p.a.bones,sway:p.a.sway,blink:p.a.blink,gaze:p.a.gaze,low:1,cast:p.kind!=='bench',wet:0}));
  },
 };
}
void HOOP;
