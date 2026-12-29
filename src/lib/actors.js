// How a player on the court moves. The game only knows where people are and what they are doing; this decides what
// that looks like: feet that match the ground, a hand that follows the ball, a jump shot, a dunk that ends on the rim.
// It works in the real floor's directions (see worldOf in court.js) and gives body.js a pose to solve.
import {ANKLE,K,POSE,newPose,solve,stand} from './body.js';
const {sin,cos,hypot,abs,min,max,PI,exp,atan2,floor}=Math,TAU=PI*2,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);},bump=t=>sin(clamp(t,0,1)*PI);
export const RIM_Z=10,GRAVITY=32;
let seed=1;const dice=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
export function createActor(fx=0,fy=-1){return {fx,fy,phase:dice(),bounce:0,hand:dice()<.8?1:-1,z:0,vz:0,act:null,pose:newPose(),goal:newPose(),bones:new Float32Array(156),hands:null,head:null,ball:null,breath:dice()*9,style:floor(dice()*1e6),look:0,held:0};}
// Something he does once: a pass, a crossover, a swat, a celebration.
export const perform=(a,kind,time,extra={})=>{if(kind==='cross'||kind==='spin')a.hand=-a.hand;a.act={kind,t:0,time,...extra};};
const DUNKS=['one','two','windmill','reverse','tomahawk'];
export const dunkStyle=(a,finish=80,n=0)=>{const list=finish>=92?DUNKS:finish>=86?DUNKS.slice(0,4):DUNKS.slice(0,2);return list[(a.style+n*7)%list.length];};

// How somebody stands when nothing is going on: menus, lineups, openings. Each one sets the arms and shifts the weight.
const POSES={
 easy:(g,arms)=>{arms(-.92,.14,2.95,.92,.2,2.98);},
 hips:(g,arms)=>{arms(-.6,.2,3.66,.6,.2,3.66);g[K.elL]=g[K.elR]=1.25;},
 crossed:(g,arms)=>{arms(.36,.62,4.36,-.36,.7,4.2);g[K.elL]=g[K.elR]=.85;g[K.lean]-=.05;},
 hold:(g,arms)=>{arms(-.36,.98,3.72,.36,.98,3.72);g[K.elL]=g[K.elR]=.55;return 'two';},
 hip:(g,arms)=>{arms(-.6,.2,3.66,1.28,.44,3.2);g[K.elL]=1.25;g[K.elR]=.35;return 'hip';},
 spin:(g,arms,a)=>{arms(-.62,.2,3.62,.86,.86,5.05+sin(a.breath*1.7)*.05);g[K.elL]=1.25;g[K.elR]=.2;g[K.look]=-.18;g[K.nod]-=.06;return 'finger';},
 point:(g,arms)=>{arms(-.6,.2,3.66,.42,1.62,5.35);g[K.elL]=1.25;g[K.twist]=-.18;},
 palms:(g,arms)=>{arms(-1.2,.72,3.9,1.2,.72,3.9);g[K.lean]-=.06;},
};
export const POSE_NAMES=Object.keys(POSES);
// w: x, y, vx, vy, size, hoop {x,y}, look {x,y}, ball (he has it), shot {kind,t,dur}, air, airMax, stun, guard (0-1, how
// hard he is defending), inbound, moon, tired, finish, calm.
export function moveActor(a,w,dt){
 const g=a.goal,speed=hypot(w.vx,w.vy),act=a.act,shot=w.shot,toHoop=[w.hoop.x-w.x,w.hoop.y-w.y],toLook=[w.look.x-w.x,w.look.y-w.y];
 a.breath+=dt;if(act){act.t+=dt/act.time;if(act.t>=1)a.act=null;}
 // ---- which way he faces ----
 const hang=act?.kind==='hang',busy=shot||act&&['follow','hang','flush'].includes(act.kind);
 let [wx,wy]=busy?toHoop:w.pose||w.guard>.2?toLook:w.ball?speed>7?[w.vx,w.vy]:toHoop:speed>8?[w.vx,w.vy]:toLook;const l=hypot(wx,wy);
 if(l>.4&&act?.kind!=='fall'){wx/=l;wy/=l;const now=atan2(a.fy,a.fx);let turn=atan2(wy,wx)-now;if(turn>PI)turn-=TAU;if(turn<-PI)turn+=TAU;const most=(busy?17:w.guard>.2?10:8.5)*dt,next=now+clamp(turn*min(1,dt*13),-most,most);a.fx=cos(next);a.fy=sin(next);}
 const vf=w.vx*a.fx+w.vy*a.fy,vr=-w.vx*a.fy+w.vy*a.fx,run=clamp((speed-4)/9,0,1),low=max(w.guard*.9,w.ball?.5:0)*(w.tired?.8:1);
 stand(g,sin(a.breath*2.1));
 // ---- legs: whatever foot is down stays where it landed ----
 const cycle=lerp(1,.55,clamp(speed/16,0,1)),down=lerp(.6,.36,run),stride=speed*cycle*down,ux=speed>.3?vr/speed:0,uy=speed>.3?vf/speed:0,wide=lerp(.38,.74,low)*(1-run*.45),step=clamp(speed/2.5,0,1);
 if(speed>.5)a.phase=(a.phase+dt/cycle)%1;
 for(const [side,x,y,z,p] of [[-1,K.flx,K.fly,K.flz,K.flp],[1,K.frx,K.fry,K.frz,K.frp]]){
  const u=(a.phase+(side>0?.5:0))%1,off=side*(low>.3?.18:.05);let along,lift=0,pitch=0;
  if(u<down){along=.5-u/down;pitch=max(0,u/down-.7)*1.4*run;}else{const k=(u-down)/(1-down);along=-.5+ease(k);lift=sin(PI*k)*lerp(.28,1.05,run);pitch=(1-k)*1.15*run-k*.3*run;}
  g[x]=side*wide+ux*along*stride*step;g[y]=off+uy*along*stride*step-run*.1;g[z]=ANKLE+lift*step;g[p]=pitch*step;}
 const bob=cos(a.phase*TAU*2)*.07*step;
 g[K.pz]=-.05-low*.52-run*.16+bob;g[K.lean]=.05+low*.34+(vf>0?run*.3:-run*.02)+(speed<1?sin(a.breath*2.1)*.012:0);g[K.side]=clamp(vr*.014,-.16,.16);g[K.twist]=sin(a.phase*TAU)*.13*run;g[K.nod]=-g[K.lean]*.55;
 // ---- arms ----
 const swing=sin(a.phase*TAU),arms=(lx,ly,lz,rx,ry,rz)=>{g[K.lx]=lx;g[K.ly]=ly;g[K.lz]=lz;g[K.rx]=rx;g[K.ry]=ry;g[K.rz]=rz;},ballArm=(side,x,y,z)=>{const i=side<0?K.lx:K.rx;g[i]=x;g[i+1]=y;g[i+2]=z;};
 arms(lerp(-.93,-.72,run),lerp(.16,.45,run)-swing*.85*run,lerp(2.98,3.95,run)-swing*.35*run,lerp(.93,.72,run),lerp(.16,.45,run)+swing*.85*run,lerp(2.98,3.95,run)+swing*.35*run);
 let rate=19,ball=null,own=false;
 if(w.guard>.2){const near=w.guard,wave=sin(a.breath*7)*.12;arms(-1.35*near-.3,.75,lerp(3.6,4.5,near)+wave,1.35*near+.3,.75,lerp(3.6,4.5,near)-wave);if(w.handsUp)arms(-.55,.8,7.1+wave,.55,.8,7.1-wave);}
 if(w.ball&&!shot){
  if(w.inbound){arms(-.26,.75,5.6,.26,.75,5.6);own='two';g[K.pz]=-.05;g[K.lean]=.05;}
  else{
   const beat=lerp(.54,.37,run);a.bounce=(a.bounce+dt/beat)%1;const h=a.hand;
   if(act?.kind==='cross'){const t=ease(act.t),low3=act.way==='back'?-.75:act.way==='legs'?.05:.75,x=lerp(h*-.95,h*.95,t),z=.42+1.75*abs(cos(PI*t));ball=[x,lerp(.6,low3,bump(t)),z];ballArm(-h,lerp(-h*.95,-h*.35,min(1,t*2)),lerp(.6,low3,bump(t)),max(1.9,z+.35));ballArm(h,lerp(h*.45,h*.95,t),.55,max(2,z+.4));g[K.side]=h*.3*bump(act.t);g[K.pz]-=.28*bump(act.t);g[K.twist]=-h*.3*bump(act.t);rate=26;}
   else{const top=2.72-low*.28,z=.42+(top-.42)*abs(cos(PI*a.bounce)),x=h*lerp(.98,.86,run),y=lerp(.55,1.25,run);ball=[x,y,z];ballArm(h,x,y-.05,max(z+.38,2.45));ballArm(-h,-h*lerp(1,.75,run),lerp(.7,.5,run)-swing*h*-.4*run,3.75);
    if(act?.kind==='back'){g[K.lean]-=.45*bump(act.t);g[K.pz]-=.2*bump(act.t);g[K.fly]+=.5*bump(act.t);}
    if(act?.kind==='hesi'){g[K.pz]+=.34*bump(act.t*1.4);g[K.lean]-=.22*bump(act.t*1.4);}}
  }
 }
 const h=a.hand;let air=0;
 if(shot){
  const f=clamp(shot.t/shot.dur,0,1.25);rate=30;own='two';
  if(shot.kind==='jump'||shot.kind==='fade'||shot.kind==='free'||shot.kind==='hook'){
   const dip=bump(f/.42),rise=ease((f-.3)/.44),still=shot.kind==='free';for(const i of [K.fly,K.fry])g[i]=0;g[K.flx]=-.42;g[K.frx]=.46;g[K.fry]=.12;g[K.flz]=g[K.frz]=ANKLE;
   g[K.pz]=-.12-.62*dip*(1-rise);g[K.lean]=lerp(.2,shot.kind==='fade'?-.32:.02,rise)*(f<.1?f*10:1);g[K.nod]=-.12;g[K.side]=g[K.twist]=0;air=(still?.12:1.55)*ease((f-.42)/.42);if(air>.3){g[K.flp]=g[K.frp]=.75;g[K.flz]=g[K.frz]=ANKLE+.05;}
   if(shot.kind==='hook'){own='right';arms(-.9,.6,5.2,lerp(.6,.75,rise),lerp(.5,.1,rise),lerp(3.8,7.6,rise));g[K.twist]=.7*rise;}
   else arms(lerp(-.24,-.2,rise),lerp(.78,.46,rise),lerp(3.35-dip*.35,6.85,rise),lerp(.24,.16,rise),lerp(.78,.42,rise),lerp(3.35-dip*.35,7,rise));
  }else if(shot.kind==='dunk'){
   const s=shot.style||'one',up=ease(f/.72),slam=ease((f-.68)/.32);air=lerp(0,3.15,sin(min(1,f*1.12)*PI/2));g[K.flx]=-.4;g[K.frx]=.4;g[K.fly]=-.5*up;g[K.fry]=.55*up;g[K.flz]=ANKLE+.55*up;g[K.frz]=ANKLE+1.25*up;g[K.flp]=1;g[K.frp]=.5;g[K.pz]=-.1;g[K.twist]=0;g[K.side]=0;
   if(s==='two'||s==='reverse'){arms(-.24,lerp(.7,lerp(-.12,1.15,slam),up),lerp(3.6,lerp(7.35,7.25,slam),up),.24,lerp(.7,lerp(-.12,1.15,slam),up),lerp(3.6,lerp(7.35,7.25,slam),up));g[K.lean]=lerp(.1,.3,slam)-.25*up*(1-slam);if(s==='reverse')g[K.spin]=PI*ease(f*1.2);}
   else{own=h>0?'right':'left';const a0=s==='windmill'?lerp(-PI*.5,PI*1.55,ease(f/.9)):null,x=h*.35,y=a0===null?lerp(.6,lerp(s==='tomahawk'?-.75:-.1,1.25,slam),up):.2+cos(a0+PI*.5)*-1.35*(1-slam)+1.2*slam,z=a0===null?lerp(3.5,lerp(s==='tomahawk'?6.7:7.3,7.3,slam),up):lerp(5.1+sin(a0)*1.9,7.3,slam);ballArm(h,x,y,z);ballArm(-h,-h*.9,.5,lerp(3.6,4.9,up));g[K.lean]=.05+.25*slam-.12*up;g[K.twist]=-h*.25*(1-slam);}
  }else{// layups, floaters and euro steps
   const up=ease(f/.85),side=shot.kind==='euro'?-h:h;own=side>0?'right':'left';air=(shot.kind==='floater'?1.35:2.25)*sin(min(1,f*1.1)*PI/2);
   const legs=side>0?[K.flz,K.fly,K.frz,K.fry]:[K.frz,K.fry,K.flz,K.fly];g[K.flx]=-.36;g[K.frx]=.36;g[legs[0]]=ANKLE+.1+.2*up;g[legs[1]]=-.35*up;g[legs[2]]=ANKLE+1.5*up;g[legs[3]]=.6*up;g[K.flp]=g[K.frp]=.7;g[K.pz]=-.08;
   ballArm(side,side*lerp(.6,.26,up),lerp(.6,shot.kind==='floater'?.55:.85,up),lerp(3.7,shot.kind==='floater'?7:7.45,up));ballArm(-side,-side*.75,.85,lerp(3.9,5.4,up));g[K.lean]=.08-.05*up;g[K.side]=side*.12-(shot.kind==='euro'?side*.3*bump(f):0);g[K.twist]=side*.3*up;
  }
 }else if(act){
  const t=act.t,k=act.kind;
  if(k==='follow'){rate=16;const keep=1-ease((t-.5)/.5);g[K.lean]=lerp(g[K.lean],.03,keep);arms(lerp(g[K.lx],-.42,keep),lerp(g[K.ly],.6,keep),lerp(g[K.lz],6.6,keep),lerp(g[K.rx],.2,keep),lerp(g[K.ry],.95,keep),lerp(g[K.rz],7.15,keep));}
  else if(k==='flush'){rate=26;arms(-.3,1.2,7.2,.3,1.2,7.2);g[K.flz]=ANKLE+.5;g[K.frz]=ANKLE+.8;}
  else if(k==='pass'){const p=bump(t*1.1);arms(lerp(g[K.lx],-.3,p),lerp(g[K.ly],act.lob?.9:1.95,p),lerp(g[K.lz],act.lob?7:4.6,p),lerp(g[K.rx],.3,p),lerp(g[K.ry],act.lob?.9:1.95,p),lerp(g[K.rz],act.lob?7:4.6,p));g[K.lean]+=.12*p;rate=30;}
  else if(k==='catch'&&w.ball){own='two';ball=null;const p=1-ease(t);arms(-.28,lerp(.75,1.25,p),4.35,.28,lerp(.75,1.25,p),4.35);rate=26;}
  else if(k==='reach'){const p=bump(t),s=act.side||1;ballArm(s,s*.3,lerp(.75,2.15,p),3.35);g[K.lean]+=.42*p;g[K.pz]-=.22*p;g[s>0?K.fry:K.fly]+=1*p;rate=28;}
  else if(k==='swat'){const p=ease(t*2.6),s=act.side||1;ballArm(s,s*lerp(.55,-.35,p),lerp(.6,1.15,p),7.25);ballArm(-s,-s*.9,.4,5);rate=30;}
  else if(k==='fall'){const p=ease(min(1,t*4.5))*(1-ease((t-.74)/.26));g[K.pz]=lerp(g[K.pz],-2.62,p);g[K.tip]=-.95*p;g[K.py]=-.6*p;g[K.lean]=.35*p;g[K.nod]=.25*p;arms(lerp(g[K.lx],-1.15,p),lerp(g[K.ly],-1.6,p),lerp(g[K.lz],.35,p),lerp(g[K.rx],1.15,p),lerp(g[K.ry],-1.6,p),lerp(g[K.rz],.35,p));g[K.flx]=-.6;g[K.frx]=.6;g[K.fly]=lerp(g[K.fly],1.55,p);g[K.fry]=lerp(g[K.fry],1.15,p);g[K.flz]=ANKLE+.25*p;g[K.frz]=ANKLE+.5*p;g[K.flp]=g[K.frp]=-.7*p;rate=22;}
  else if(k==='grab'){const p=1-ease(t);arms(-.32,.6,lerp(4.4,7.4,p),.32,.6,lerp(4.4,7.4,p));if(w.ball)own='two';rate=26;}
  else if(k==='cheer'){const p=ease(t*5)*(1-ease((t-.8)/.2)),n=act.n%4,beat=sin(act.t*act.time*11);
   if(n===0){ballArm(1,lerp(g[K.rx],.75,p),lerp(g[K.ry],.55,p),lerp(g[K.rz],5.6+beat*.5,p));g[K.lean]+=.12*p;}
   else if(n===1)arms(lerp(g[K.lx],-1.25,p),lerp(g[K.ly],.35,p),lerp(g[K.lz],5.75,p),lerp(g[K.rx],1.25,p),lerp(g[K.ry],.35,p),lerp(g[K.rz],5.75,p));
   else if(n===2)arms(lerp(g[K.lx],-1.5,p),lerp(g[K.ly],.2,p),lerp(g[K.lz],7,p),lerp(g[K.rx],1.5,p),lerp(g[K.ry],.2,p),lerp(g[K.rz],7,p));
   else ballArm(1,lerp(g[K.rx],.55,p),lerp(g[K.ry],.7,p),lerp(g[K.rz],6.6+beat*.12,p));}
  else if(k==='flex'){const p=ease(t*5)*(1-ease((t-.8)/.2));arms(lerp(g[K.lx],-1.35,p),lerp(g[K.ly],.5,p),lerp(g[K.lz],5.9,p),lerp(g[K.rx],1.35,p),lerp(g[K.ry],.5,p),lerp(g[K.rz],5.9,p));g[K.elL]=g[K.elR]=1.2*p;g[K.lean]-=.18*p;g[K.nod]=-.35*p;}
  else if(k==='down'){const p=bump(t);g[K.nod]+=.45*p;g[K.lean]+=.1*p;}
  else if(k==='screen'){arms(-.3,.55,3.35,.3,.55,3.35);g[K.flx]=-.72;g[K.frx]=.72;g[K.pz]=-.3;}
 }
 if(w.pose&&!shot&&!act&&speed<1&&POSES[w.pose]){own=POSES[w.pose](g,arms,a)||false;ball=null;rate=7;const lean=w.lean??.07;g[K.px]=lean;g[K.side]=-lean*.7;g[K.flx]=-.44;g[K.frx]=.5;g[K.fly]=lean>0?.02:.2;g[K.fry]=lean>0?.22:.02;}
 if(act?.kind==='spin'){g[K.spin]=TAU*ease(act.t)*(act.way||1);a.pose[K.spin]=g[K.spin];}
 else if(!(shot?.style==='reverse')){g[K.spin]=0;if(abs(a.pose[K.spin])>PI)a.pose[K.spin]-=TAU*Math.sign(a.pose[K.spin]);}
 // Off the ground without a shot: a block, a board, or a lob on its way.
 if(!shot&&w.airMax>0&&w.air>0){const u=bump(1-w.air/w.airMax);air=max(air,u*(w.lob?2.9:2.35)*(w.moon?1.8:1));if(!act||!['swat','grab','flush','hang','follow'].includes(act.kind))arms(-.42,.75,7.25,.42,.75,7.25);g[K.flz]=ANKLE+.35*u;g[K.frz]=ANKLE+.6*u;g[K.flp]=g[K.frp]=.8*u;g[K.fly]=-.35*u;rate=26;}
 if(w.stun>.12&&act?.kind!=='fall'&&!shot){const q=sin(a.breath*24)*.16;g[K.side]+=q;g[K.twist]+=q;g[K.pz]-=.1;}
 // ---- up and down ----
 if(hang){const rim=w.hoop,s=w.size||1;a.z=lerp(a.z,3-.18*ease(act.t),min(1,dt*20));a.vz=0;const swingy=sin(act.t*7)*.22;for(const side of [-1,1]){const wx1=rim.x-a.fy*side*.42-w.x-a.fx*.62,wy1=rim.y+a.fx*side*.42-w.y-a.fy*.62;ballArm(side,(-a.fy*wx1+a.fx*wy1)/s,(a.fx*wx1+a.fy*wy1)/s,(RIM_Z-.1-.22*(1-act.t)-a.z)/s);}g[K.py]=.35;g[K.fly]=.35+swingy;g[K.fry]=.55+swingy;g[K.flz]=ANKLE+.75;g[K.frz]=ANKLE+.55;g[K.flp]=g[K.frp]=.6;g[K.lean]=-.1;g[K.nod]=.2;rate=30;}
 else if(shot||w.air>0&&w.airMax>0&&!act?.land){if(air>=a.z-.01){a.vz=(air-a.z)/max(dt,.001);a.z=air;}else a.z=max(air,a.z-dt*9);a.vz=clamp(a.vz,-14,14);}
 else if(a.z>0||a.vz>0){a.vz=min(a.vz,3)-GRAVITY*(w.moon?.4:1)*dt;a.z+=a.vz*dt;if(a.z<=0){a.z=0;a.vz=0;}}
 const p=a.pose,k=1-exp(-dt*rate),kLegs=1-exp(-dt*26);for(let i=0;i<POSE;i++)p[i]+=(g[i]-p[i])*(i>=K.flx&&i<=K.frp?kLegs:k);p[K.up]=0;if(act?.kind==='spin')p[K.spin]=g[K.spin];
 const at=solve(a.bones,p,{x:w.x,y:w.y,z:a.z,fx:a.fx,fy:a.fy,size:w.size||1});a.hands=at.hands;a.head=at.head;
 // ---- where the ball is, when it's his ----
 a.ball=null;
 if(w.ball){const s=w.size||1;if(own){const [L,R]=at.hands;a.ball=own==='two'?[(L[0]+R[0])/2,(L[1]+R[1])/2,(L[2]+R[2])/2+.12]:own==='right'?[R[0],R[1],R[2]+.42]:own==='finger'?[R[0],R[1],R[2]+.52]:own==='hip'?[R[0]+a.fy*.36*s,R[1]-a.fx*.36*s,R[2]+.18]:[L[0],L[1],L[2]+.42];if(own==='two'&&a.z+p[K.rz]>6){a.ball[2]+=.32;}}
  else if(ball)a.ball=[w.x+(-a.fy*ball[0]+a.fx*ball[1])*s,w.y+(a.fx*ball[0]+a.fy*ball[1])*s,ball[2]];}
 return a;
}
