// How a player on the court moves. The game only knows where people are and what they are doing; this decides what
// that looks like: feet that match the ground, a hand that follows the ball, a jump shot, a dunk that ends on the rim.
// It works in the real floor's directions (see worldOf in court.js) and gives body.js a pose to solve.
import {ANKLE,BONE_FLOATS,K,POSE,newPose,solve,stand} from './body.js';
const {sin,cos,hypot,abs,min,max,PI,exp,atan2,floor}=Math,TAU=PI*2,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t);},bump=t=>sin(clamp(t,0,1)*PI);
export const RIM_Z=10,GRAVITY=32;
let seed=1;const dice=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
// ---- styles ----
// set: how high the ball is before it goes up. dip: how far it drops first. wide: feet. turn: shoulders. kick: how far the
// legs swing. lean: back from the rim. lift: how high he jumps.
export const FORMS=[
 {id:'smooth',name:'Smooth',set:6.05,dip:.34,wide:.4,turn:-.12,kick:.1,lean:-.02,lift:1.45},
 {id:'quick',name:'One motion',set:5.7,dip:.12,wide:.34,turn:-.2,kick:.2,lean:.03,lift:1.05},
 {id:'high',name:'High release',set:6.6,dip:.3,wide:.4,turn:-.06,kick:0,lean:-.08,lift:1.75},
 {id:'classic',name:'Old school',set:6.2,dip:.5,wide:.36,turn:0,kick:.5,lean:-.04,lift:1.8},
 {id:'set',name:'Set shot',set:5.9,dip:.45,wide:.46,turn:-.1,kick:0,lean:.02,lift:.5},
 {id:'lean',name:'Lean back',set:6.35,dip:.28,wide:.42,turn:-.16,kick:.32,lean:-.2,lift:1.55},
 {id:'wide',name:'Wide base',set:6.0,dip:.38,wide:.62,turn:-.08,kick:0,lean:0,lift:1.2}];
export const DUNKS=[['one','One hand'],['two','Two hands'],['tomahawk','Tomahawk'],['reverse','Reverse'],['windmill','Windmill'],['cradle','Rock the cradle'],['clutch','Double clutch'],['spin','Three-sixty']];
export const PARTY=[['fist','Fist pump'],['wide','Arms wide'],['up','Both arms up'],['no','Finger wag'],['shrug','Shrug'],['shimmy','Shimmy'],['sky','Point up'],['ice','Cold wrist'],['chest','Pound the chest'],['clap','Clap it up'],['loud','Louder'],['flex','Flex']];
export const HANDLES=[['simple','Keep it simple'],['low','Low and quick'],['shifty','Shifty'],['show','Showtime']];
export function createActor(fx=0,fy=-1){return {fx,fy,phase:dice(),bounce:0,hand:dice()<.8?1:-1,shoot:dice()<.88?1:-1,z:0,vz:0,act:null,pose:newPose(),goal:newPose(),bones:new Float32Array(BONE_FLOATS),hands:null,head:null,ball:null,breath:dice()*9,style:floor(dice()*1e6),look:0,held:0,land:0,sway:[0,0,0],form:FORMS[floor(dice()*FORMS.length)],own:null};}
// A player's own way of doing things, picked by name for the ones you make and off his id for everyone else.
export function styleActor(a,card){
 const key=String(card?.player?.name||card?.id||''),look=card?.look;let h=7;for(const c of key)h=(h*31+c.charCodeAt(0))>>>0;a.style=h%1000003;a.shoot=look?.hand==='left'||!look&&h%9===4?-1:1;a.form=FORMS.find(f=>f.id===look?.jumper)||FORMS[h%FORMS.length];a.own={dunk:look?.dunk||null,party:PARTY.findIndex(([id])=>id===look?.party),handle:Math.max(0,HANDLES.findIndex(([id])=>id===look?.handle))};return a;
}
// Something he does once: a pass, a crossover, a swat, a celebration.
export const perform=(a,kind,time,extra={})=>{if(kind==='cross'||kind==='spin'||kind==='drop')a.hand=-a.hand;if(kind==='cheer'&&a.own?.party>=0&&extra.own)extra={...extra,n:a.own.party};a.act={kind,t:0,time,...extra};};
export const dunkStyle=(a,finish=80,n=0)=>{if(a.own?.dunk&&n%3)return a.own.dunk;const list=DUNKS.map(([id])=>id).slice(0,finish>=93?8:finish>=88?6:finish>=84?4:2);return list[(a.style+n*7)%list.length];};
export const LAYUPS=['roll','scoop','high','cradle','reverse'];

// How somebody stands when nothing is going on: menus, lineups, openings. Each one sets the arms and shifts the weight.
const POSES={
 easy:(g,arms)=>{arms(-.84,.14,2.96,.84,.18,2.98);},
 hips:(g,arms)=>{arms(-.62,.14,3.78,.62,.14,3.78);g[K.elL]=g[K.elR]=1.3;g[K.wrL]=g[K.wrR]=.7;g[K.tuL]=g[K.tuR]=.9;},
 crossed:(g,arms)=>{arms(.2,.52,4.36,-.2,.62,4.22);g[K.elL]=g[K.elR]=.95;g[K.lean]-=.05;g[K.tuL]=g[K.tuR]=.2;g[K.wrL]=g[K.wrR]=.75;},
 hold:(g,arms)=>{arms(-.38,.86,3.86,.38,.86,3.86);g[K.elL]=g[K.elR]=.6;g[K.tuL]=g[K.tuR]=.1;return 'two';},
 hip:(g,arms)=>{arms(-.62,.14,3.78,1.18,.34,3.3);g[K.elL]=1.3;g[K.elR]=.35;g[K.wrL]=.7;g[K.tuL]=.9;g[K.tuR]=.1;return 'hip';},
 spin:(g,arms,a)=>{arms(-.62,.14,3.78,.8,.8,5.05+sin(a.breath*1.7)*.05);g[K.elL]=1.3;g[K.elR]=.2;g[K.look]=-.18;g[K.nod]-=.06;g[K.wrR]=-.5;return 'finger';},
 point:(g,arms)=>{arms(-.62,.14,3.78,.42,1.5,5.3);g[K.elL]=1.3;g[K.twist]=-.18;g[K.wrR]=0;},
 palms:(g,arms)=>{arms(-1.15,.66,3.95,1.15,.66,3.95);g[K.lean]-=.06;g[K.tuL]=g[K.tuR]=-1.2;},
 towel:(g,arms)=>{arms(-.34,.42,4.95,.34,.42,4.95);g[K.elL]=g[K.elR]=.5;g[K.nod]+=.05;},
 desk:(g,arms,a)=>{POSES.sit(g,arms);arms(-.52,1.42,2.78,.52,1.42,2.78);g[K.lean]=.22;g[K.elL]=g[K.elR]=.7;g[K.nod]=.02+sin(a.breath*.9)*.03;return 'sit';},
 sit:(g,arms)=>{arms(-.42,1.18,2.22,.42,1.18,2.22);g[K.pz]=-1.55;g[K.lean]=.32;g[K.flx]=-.5;g[K.frx]=.5;g[K.fly]=1.5;g[K.fry]=1.5;g[K.tuL]=g[K.tuR]=.9;return 'sit';},
 lean:(g,arms)=>{arms(-.34,1.25,3.75,.34,1.25,3.75);g[K.lean]+=.34;g[K.tuL]=g[K.tuR]=1.3;g[K.nod]-=.16;},
 shake:(g,arms,a)=>{arms(-.8,.14,2.98,.12,1.45,3.95+sin(a.breath*7)*.08);g[K.twist]=.14;},
 trophy:(g,arms)=>{arms(-.3,.62,6.9,.3,.62,6.9);g[K.lean]-=.1;g[K.nod]=-.35;return 'lift';},
};
export const POSE_NAMES=Object.keys(POSES).filter(id=>!['sit','desk','lean','shake','trophy'].includes(id));
// Where the ball is while it changes hands, u from 0 to 1. h is the hand it starts in.
const swap=(u,h,way)=>{const t=ease(u),low3=way==='back'?-.72:way==='legs'?.05:.78;return [lerp(h*-.92,h*.92,t)*-1,lerp(.6,low3,bump(u)),.42+1.7*abs(cos(PI*t))];};
// w: x, y, vx, vy, size, hoop {x,y}, look {x,y}, ball (he has it), shot {kind,t,dur}, air, airMax, stun, guard (0-1, how
// hard he is defending), inbound, moon, tired, finish, calm, post (which side the ball is on when he is backing in),
// bodyUp (defending somebody in the post), mood (dead, call).
export function moveActor(a,w,dt){
 const g=a.goal,speed=hypot(w.vx,w.vy),act=a.act,shot=w.shot,toHoop=[w.hoop.x-w.x,w.hoop.y-w.y],toLook=[w.look.x-w.x,w.look.y-w.y];
 a.breath+=dt;if(act){act.t+=dt/act.time;if(act.t>=1)a.act=null;}
 // ---- which way he faces ----
 const hang=act?.kind==='hang',posting=w.post&&!shot,busy=shot||act&&['follow','hang','flush'].includes(act.kind);
 let [wx,wy]=posting?[-toHoop[0],-toHoop[1]]:busy?toHoop:w.pose||w.guard>.2?toLook:w.ball?speed>7?[w.vx,w.vy]:toHoop:speed>8?[w.vx,w.vy]:toLook;
 if(shot?.kind==='hook'){const s=(shot.turn||1)*1.25,c=cos(s),q=sin(s);[wx,wy]=[wx*c-wy*q,wx*q+wy*c];}
 const l=hypot(wx,wy);if(l>.4&&act?.kind!=='fall'){wx/=l;wy/=l;const now=atan2(a.fy,a.fx);let turn=atan2(wy,wx)-now;if(turn>PI)turn-=TAU;if(turn<-PI)turn+=TAU;const most=(busy?17:posting?9:w.guard>.2?10:8.5)*dt,next=now+clamp(turn*min(1,dt*13),-most,most);a.fx=cos(next);a.fy=sin(next);}
 const vf=w.vx*a.fx+w.vy*a.fy,vr=-w.vx*a.fy+w.vy*a.fx,run=clamp((speed-4)/9,0,1),low=max(w.guard*.95,posting?.95:w.ball?.5:0)*(w.tired?.8:1);
 stand(g,sin(a.breath*2.1));
 // ---- legs: whatever foot is down stays where it landed ----
 const cycle=lerp(1,.55,clamp(speed/16,0,1)),down=lerp(.6,.36,run),stride=speed*cycle*down,ux=speed>.3?vr/speed:0,uy=speed>.3?vf/speed:0,wide=lerp(.34,.8,low)*(1-run*.5),step=clamp(speed/2.5,0,1);
 if(speed>.5)a.phase=(a.phase+dt/cycle)%1;
 for(const [side,x,y,z,p] of [[-1,K.flx,K.fly,K.flz,K.flp],[1,K.frx,K.fry,K.frz,K.frp]]){
  const u=(a.phase+(side>0?.5:0))%1,off=side*(low>.3?.18:.05);let along,lift=0,pitch=0;
  if(u<down){along=.5-u/down;pitch=max(0,u/down-.7)*1.5*run;}else{const k=(u-down)/(1-down);along=-.5+ease(k);lift=sin(PI*k)*lerp(.26,1.15,run);pitch=(1-k)*1.3*run-k*.34*run;}
  g[x]=side*wide+ux*along*stride*step;g[y]=off+uy*along*stride*step-run*.1;g[z]=ANKLE+lift*step;g[p]=pitch*step;}
 const bob=cos(a.phase*TAU*2)*.07*step,swing=sin(a.phase*TAU);
 g[K.pz]=-.05-low*.56-run*.15+bob;g[K.lean]=.05+low*.36+(vf>0?run*.3:-run*.02)+(speed<1?sin(a.breath*2.1)*.012:0);g[K.side]=clamp(vr*.014,-.16,.16);g[K.twist]=swing*.17*run;g[K.turn]=-swing*.12*run;g[K.nod]=-g[K.lean]*.55;
 // ---- arms ----
 const arms=(lx,ly,lz,rx,ry,rz)=>{g[K.lx]=lx;g[K.ly]=ly;g[K.lz]=lz;g[K.rx]=rx;g[K.ry]=ry;g[K.rz]=rz;},ballArm=(side,x,y,z)=>{const i=side<0?K.lx:K.rx;g[i]=x;g[i+1]=y;g[i+2]=z;},wrist=(side,v,tu)=>{g[side<0?K.wrL:K.wrR]=v;if(tu!==undefined)g[side<0?K.tuL:K.tuR]=tu;};
 // Running: elbows at a right angle, hands from the hip to the chest.
 arms(lerp(-.85,-.66,run),lerp(.14,.36,run)-swing*.72*run,lerp(2.98,4.02,run)-swing*.42*run,lerp(.85,.66,run),lerp(.14,.36,run)+swing*.72*run,lerp(2.98,4.02,run)+swing*.42*run);if(run>.3)g[K.wrL]=g[K.wrR]=.45;
 let rate=19,ball=null,own=false;
 if(w.guard>.2){const near=w.guard,wave=sin(a.breath*7)*.12;arms(-1.32*near-.26,.72,lerp(3.6,4.4,near)+wave,1.32*near+.26,.72,lerp(3.6,4.4,near)-wave);g[K.tuL]=g[K.tuR]=-.9;g[K.wrL]=g[K.wrR]=-.35;if(w.bodyUp){arms(-.36,1,4.25,.85,.9,5.6+wave);g[K.lean]+=.12;}if(w.handsUp)arms(-.5,.78,7.05+wave,.5,.78,7.05-wave);}
 else if(!w.ball&&!shot&&speed<2.4&&!w.pose){
  // Nothing to do right now: ask for it, catch your breath, or clap the next one in.
  if(w.mood==='call'){const s=a.style%2?1:-1,wave=sin(a.breath*8)*.14;ballArm(s,s*.62,.55,6.95+wave);wrist(s,-.2,-.6);ballArm(-s,-s*.7,.72,4.1);}
  else if(w.tired){arms(-.4,.62,2.34,.4,.62,2.34);g[K.lean]+=.62;g[K.pz]-=.3;g[K.nod]-=.42;g[K.tuL]=g[K.tuR]=1.2;rate=9;}
  else if(w.mood==='dead'){const n=(a.style+floor(a.breath/4))%5;if(n===0)POSES.hips(g,arms);else if(n===1){const c=abs(sin(a.breath*6.5))*.3;arms(-.06-c,.95,4.3,.06+c,.95,4.3);g[K.tuL]=g[K.tuR]=0;g[K.elL]=g[K.elR]=.4;}else if(n===2){arms(-.5,.72,3.9,.5,.72,3.9);g[K.elL]=g[K.elR]=.5;}rate=9;}
  else if(speed<1.2){const ready=.5+.5*sin(a.breath*1.3);arms(-.62,.7,3.7+ready*.12,.62,.7,3.7+ready*.12);g[K.lean]+=.12;g[K.pz]-=.14;g[K.tuL]=g[K.tuR]=-.4;}
 }
 const h=a.hand;let air=0;
 if(w.ball&&!shot){
  if(w.inbound){arms(-.26,.72,5.6,.26,.72,5.6);own='two';g[K.pz]=-.05;g[K.lean]=.05;}
  else if(posting){
   // Back to the basket: low, wide, ball on the far hand, the other arm feeling for the man behind him.
   const s=w.post,beat=.6;a.bounce=(a.bounce+dt/beat)%1;const z=.42+1.75*abs(cos(PI*a.bounce));ball=[s*1.02,.34,z];ballArm(s,s*1.02,.3,max(z+.36,2.25));wrist(s,.2,1.35);ballArm(-s,-s*1.05,-.42,4.05);wrist(-s,.2,.3);g[s<0?K.elR:K.elL]=.9;g[K.lean]=.16;g[K.side]=-s*.1;g[K.look]=s*.55;g[K.nod]=-.1;
   if(act?.kind==='bump'){const b=bump(act.t);g[K.py]-=.42*b*(act.hard?1.5:1);g[K.lean]-=.2*b;g[K.pz]-=.12*b;}
  }else{
   const beat=lerp(.54,.37,run);a.bounce=(a.bounce+dt/beat)%1;
   if(act?.kind==='cross'||act?.kind==='size'){
    // A size-up is two or three of these in a row while his feet keep moving.
    const many=act.kind==='size'?act.many||2:1,all=act.t*many,n=min(many-1,floor(all)),u=clamp(all-n,0,1),from=act.kind==='size'?h*(n%2?-1:1):-h,way=act.ways?.[n]||act.way||'front';ball=swap(u,from,way);const t=ease(u);
    ballArm(from,lerp(from*.92,from*.4,min(1,u*2)),lerp(.6,ball[1],bump(u)),max(1.95,ball[2]+.32));ballArm(-from,lerp(-from*.5,-from*.92,t),.55,max(2,ball[2]+.36));wrist(from,.35,1.2);wrist(-from,.35,1.2);g[K.side]=-from*.3*bump(u);g[K.pz]-=.26*bump(u);g[K.twist]=from*.32*bump(u);rate=26;
    if(way==='legs'){g[K.fly]+=.62*bump(u)*(from>0?1:-.7);g[K.fry]+=.62*bump(u)*(from>0?-.7:1);}if(act.kind==='size'){g[K.flx]-=.14*bump(u);g[K.frx]+=.14*bump(u);g[K.nod]-=.05;}
   }else{
    const flash=a.own?.handle||0,top=(flash===1?2.35:2.72)-low*.28,z=.42+(top-.42)*abs(cos(PI*a.bounce)),x=h*lerp(.98,.84,run),y=lerp(.55,1.22,run);ball=[x,y,z];ballArm(h,x*.97,y-.05,max(z+.36,2.42));wrist(h,.3-.5*abs(cos(PI*a.bounce)),1.35);ballArm(-h,-h*lerp(.95,.68,run),lerp(.7,.45,run)-swing*h*-.4*run,lerp(3.85,4.05,run));if(run<.4)g[K.twist]=h*.12;
    if(act?.kind==='back'){g[K.lean]-=.45*bump(act.t);g[K.pz]-=.2*bump(act.t);g[K.fly]+=.5*bump(act.t);}
    if(act?.kind==='hesi'){g[K.pz]+=.36*bump(act.t*1.4);g[K.lean]-=.24*bump(act.t*1.4);g[K.nod]-=.16*bump(act.t*1.4);}
   }
  }
 }
 if(shot){
  const f=clamp(shot.t/shot.dur,0,1.25),q=a.shoot,F=a.form;rate=30;own='two';
  if(['jump','fade','free','turn'].includes(shot.kind)){
   const fade=shot.kind==='fade'||shot.kind==='turn',still=shot.kind==='free',dip=bump(f/.4),rise=ease((f-.18)/.36),push=ease((f-.54)/.26);for(const i of [K.fly,K.fry])g[i]=0;
   g[K.flx]=-F.wide-.04;g[K.frx]=F.wide+.04;g[q>0?K.fry:K.fly]=.16;g[K.flz]=g[K.frz]=ANKLE;g[K.pz]=-.1-.6*dip*(1-push);g[K.lean]=lerp(.24,F.lean+(fade?-.28:.02),rise)*(f<.1?f*10:1);g[K.nod]=-.16;g[K.side]=0;g[K.twist]=F.turn*q;g[K.turn]=0;
   air=(still?.1:F.lift*(fade?1.05:1))*ease((f-.42)/.4);if(air>.25){const kick=F.kick+(fade?.35:0);g[K.flp]=g[K.frp]=.85;g[K.flz]=ANKLE+.05;g[K.frz]=ANKLE+.05+(fade?.35:0);g[K.fly]=kick*.6;g[K.fry]=.12+kick*(fade?1.5:1);}
   // The ball comes up in one line: hip, forehead, and off the fingers.
   const lz=lerp(lerp(3.5-F.dip*dip,F.set,rise),7.02,push),rz=lerp(lerp(3.45-F.dip*dip,F.set-.12,rise),7.28,push),ly=lerp(lerp(.74,.5,rise),.44,push),ry=lerp(lerp(.74,.42,rise),.74,push);
   if(q>0)arms(lerp(-.26,-.3,push),ly,lerp(lz,6.55,push),lerp(.25,.2,rise),ry,rz);else arms(lerp(-.25,-.2,rise),ry,rz,lerp(.26,.3,push),ly,lerp(lz,6.55,push));
   wrist(q,lerp(lerp(.1,-1.05,rise),.95,ease((f-.72)/.14)),lerp(.2,-.1,rise));wrist(-q,lerp(.1,-.2,rise),lerp(.1,.55,rise));own=rise>.55?'shoot':'two';
  }else if(shot.kind==='hook'){
   // Sideways to the rim: one arm holds him off, the other goes straight up and over.
   const s=shot.turn>0?1:-1,rise=ease((f-.12)/.62);air=.95*ease((f-.35)/.4);own=s>0?'right':'left';ballArm(s,s*lerp(.62,.42,rise),lerp(.62,-.02,rise),lerp(3.7,7.5,rise));wrist(s,lerp(-.5,.8,ease((f-.7)/.15)),lerp(.6,0,rise));ballArm(-s,-s*1.02,.42,lerp(4.1,5.15,rise));g[K.side]=-s*.2*rise;g[K.lean]=.08;g[K.nod]=-.14;g[K.look]=-s*.8;const leg=s>0?[K.frz,K.fry]:[K.flz,K.fly];g[leg[0]]=ANKLE+1.25*rise;g[leg[1]]=.55*rise;g[K.flp]=g[K.frp]=.6*rise;g[K.pz]=-.3*(1-rise)-.05;
  }else if(shot.kind==='dunk'){
   const s=shot.style||'one',up=ease(f/.72),slam=ease((f-.68)/.32);air=lerp(0,3.2,sin(min(1,f*1.12)*PI/2));g[K.flx]=-.36;g[K.frx]=.36;g[K.fly]=-.5*up;g[K.fry]=.55*up;g[K.flz]=ANKLE+.6*up;g[K.frz]=ANKLE+1.35*up;g[K.flp]=1;g[K.frp]=.6;g[K.pz]=-.1;g[K.twist]=0;g[K.side]=0;g[K.turn]=0;
   if(['two','reverse','clutch','spin'].includes(s)){const tuck=s==='clutch'?bump((f-.3)/.42):0;const y=lerp(.62,lerp(-.18,1.05,slam),up)+tuck*.4,z=lerp(3.6,lerp(7.35,7.2,slam),up)-tuck*2.3;arms(-.22,y,z,.22,y,z);wrist(-1,lerp(-.4,.8,slam),0);wrist(1,lerp(-.4,.8,slam),0);g[K.lean]=lerp(.1,.32,slam)-.28*up*(1-slam)+tuck*.2;if(s==='reverse')g[K.spin]=PI*ease(f*1.2);if(s==='spin')g[K.spin]=TAU*ease(f*1.25)*(a.style%2?1:-1);if(s==='clutch'){g[K.flz]+=.5*tuck;g[K.frz]+=.4*tuck;}}
   else{own=h>0?'right':'left';const turnAt=s==='windmill'?lerp(-PI*.5,PI*1.55,ease(f/.9)):null,rock=s==='cradle'?ease(f/.85):null;let x=h*.34,y,z;
    if(turnAt!==null){y=.2+cos(turnAt+PI*.5)*-1.3*(1-slam)+1.05*slam;z=lerp(5.05+sin(turnAt)*1.9,7.25,slam);}else if(rock!==null){x=h*lerp(.9,.3,slam)-h*.9*bump(rock)*(1-slam);y=lerp(.8,1.05,slam);z=lerp(3.4+rock*2.2-1.1*bump(rock),7.25,slam);}else{y=lerp(.6,lerp(s==='tomahawk'?-.8:-.1,1.1,slam),up);z=lerp(3.5,lerp(s==='tomahawk'?6.5:7.25,7.25,slam),up);}
    ballArm(h,x,y,z);wrist(h,lerp(-.5,.9,slam),.1);ballArm(-h,-h*.88,.5,lerp(3.7,4.9,up));g[K.lean]=.05+.27*slam-.14*up;g[K.twist]=-h*.28*(1-slam);}
  }else{// layups, floaters, euro steps and the step through
   const up=ease(f/.85),kind=shot.kind,side=kind==='euro'||kind==='step'?-h:h,way=kind==='layup'?shot.way||'roll':kind;own=side>0?'right':'left';air=(kind==='floater'?1.35:kind==='step'?1.5:2.25)*sin(min(1,f*1.1)*PI/2);
   const legs=side>0?[K.flz,K.fly,K.frz,K.fry]:[K.frz,K.fry,K.flz,K.fly];g[K.flx]=-.34;g[K.frx]=.34;g[legs[0]]=ANKLE+.1+.2*up;g[legs[1]]=-.4*up;g[legs[2]]=ANKLE+1.6*up;g[legs[3]]=.62*up;g[K.flp]=g[K.frp]=.7;g[K.pz]=-.08;g[K.turn]=0;
   const low1=way==='scoop'||way==='step',swoop=way==='cradle'?bump(f/.75):0,far=way==='reverse'?-.25:kind==='floater'?.5:.8;ballArm(side,side*lerp(.6,.26,up)-side*.7*swoop,lerp(low1?1.05:.6,far,up),lerp(low1?2.7:3.7,kind==='floater'?6.9:7.35,up)-swoop*.8);wrist(side,low1?-.9:lerp(-.6,.55,ease((f-.6)/.3)),low1?-1.4:0);ballArm(-side,-side*.75,.85,lerp(3.9,way==='high'?6.2:5.3,up));g[K.lean]=.1-.06*up+(way==='step'?.3*(1-up):0);g[K.side]=side*.12-(kind==='euro'?side*.34*bump(f):0);g[K.twist]=side*.3*up;g[K.nod]=-.24;if(way==='reverse'){g[K.lean]-=.16*up;g[K.nod]=-.5;}
  }
 }else if(act){
  const t=act.t,k=act.kind,q=a.shoot;
  if(k==='follow'){rate=16;const keep=1-ease((t-.55)/.45);g[K.lean]=lerp(g[K.lean],.02,keep);const sx=q*.2,to=(i,v)=>{g[i]=lerp(g[i],v,keep);};const [A,G]=q>0?[K.rx,K.lx]:[K.lx,K.rx];to(A,sx);to(A+1,.86);to(A+2,7.18);to(G,-q*.4);to(G+1,.62);to(G+2,6.3);wrist(q,lerp(.12,1.15,keep),0);wrist(-q,.05,.4);g[K.nod]=lerp(g[K.nod],-.2,keep);}
  else if(k==='flush'){rate=26;arms(-.28,1.1,7.15,.28,1.1,7.15);g[K.wrL]=g[K.wrR]=.9;g[K.flz]=ANKLE+.5;g[K.frz]=ANKLE+.8;}
  else if(k==='pass'){const p=bump(t*1.1),way=act.lob?'lob':act.way||'chest';if(way==='back'){const s=h;ballArm(s,lerp(s*.8,-s*.35,ease(t*1.4)),-.62*p+.1,3.1);g[K.twist]=-s*.4*p;}else if(way==='one'){const s=h;ballArm(s,lerp(g[s>0?K.rx:K.lx],s*.55,p),lerp(.5,1.85,p),lerp(4.4,5.1,p));wrist(s,.7*p,.3);}else arms(lerp(g[K.lx],-.3,p),lerp(g[K.ly],act.lob?.88:way==='bounce'?1.6:1.85,p),lerp(g[K.lz],act.lob?6.95:way==='bounce'?3.3:4.55,p),lerp(g[K.rx],.3,p),lerp(g[K.ry],act.lob?.88:way==='bounce'?1.6:1.85,p),lerp(g[K.rz],act.lob?6.95:way==='bounce'?3.3:4.55,p));g[K.lean]+=(way==='bounce'?.26:.12)*p;g[legsOf(q)]+=.5*p;rate=30;}
  else if(k==='catch'&&w.ball&&!posting){own='two';ball=null;const p=1-ease(t);arms(-.3,lerp(.72,1.25,p),4.3,.3,lerp(.72,1.25,p),4.3);g[K.tuL]=g[K.tuR]=0;rate=26;}
  else if(k==='reach'){const p=bump(t),s=act.side||1;ballArm(s,s*.3,lerp(.75,2.1,p),3.35);wrist(s,-.2,1.1);g[K.lean]+=.42*p;g[K.pz]-=.22*p;g[s>0?K.fry:K.fly]+=1*p;rate=28;}
  else if(k==='swat'){const p=ease(t*2.6),s=act.side||1;ballArm(s,s*lerp(.55,-.35,p),lerp(.6,1.1,p),7.15);wrist(s,lerp(-.6,.8,p),0);ballArm(-s,-s*.9,.4,5);rate=30;}
  else if(k==='fall'){const p=ease(min(1,t*4.5))*(1-ease((t-.74)/.26));g[K.pz]=lerp(g[K.pz],-2.66,p);g[K.tip]=-.95*p;g[K.py]=-.6*p;g[K.lean]=.35*p;g[K.nod]=.25*p;arms(lerp(g[K.lx],-1.1,p),lerp(g[K.ly],-1.55,p),lerp(g[K.lz],.35,p),lerp(g[K.rx],1.1,p),lerp(g[K.ry],-1.55,p),lerp(g[K.rz],.35,p));g[K.flx]=-.6;g[K.frx]=.6;g[K.fly]=lerp(g[K.fly],1.55,p);g[K.fry]=lerp(g[K.fry],1.15,p);g[K.flz]=ANKLE+.25*p;g[K.frz]=ANKLE+.5*p;g[K.flp]=g[K.frp]=-.7*p;rate=22;}
  else if(k==='grab'){const p=1-ease(t);arms(-.32,.6,lerp(4.4,7.3,p),.32,.6,lerp(4.4,7.3,p));if(w.ball)own='two';rate=26;}
  else if(k==='shove'){const p=bump(t);g[K.py]-=.5*p;g[K.lean]-=.3*p;arms(lerp(g[K.lx],-1.05,p),lerp(g[K.ly],.5,p),lerp(g[K.lz],4.6,p),lerp(g[K.rx],1.05,p),lerp(g[K.ry],.5,p),lerp(g[K.rz],4.6,p));rate=24;}
  else if(k==='cheer')party(g,a,arms,ballArm,wrist,t,act);
  else if(k==='flex'){const p=ease(t*5)*(1-ease((t-.8)/.2));arms(lerp(g[K.lx],-1.28,p),lerp(g[K.ly],.46,p),lerp(g[K.lz],5.8,p),lerp(g[K.rx],1.28,p),lerp(g[K.ry],.46,p),lerp(g[K.rz],5.8,p));g[K.elL]=g[K.elR]=1.2*p;g[K.wrL]=g[K.wrR]=.7*p;g[K.lean]-=.18*p;g[K.nod]=-.35*p;}
  else if(k==='down'){const p=bump(t);g[K.nod]+=.45*p;g[K.lean]+=.1*p;if(a.style%3===0)arms(lerp(g[K.lx],-.3,p),lerp(g[K.ly],.2,p),lerp(g[K.lz],6.3,p),lerp(g[K.rx],.3,p),lerp(g[K.ry],.2,p),lerp(g[K.rz],6.3,p));}
  else if(k==='screen'){arms(-.24,.5,3.45,.24,.5,3.45);g[K.elL]=g[K.elR]=.5;g[K.flx]=-.72;g[K.frx]=.72;g[K.pz]=-.3;}
  else if(k==='drop'){const p=bump(t);g[K.pz]-=.3*p;g[K.side]=(act.way||1)*.32*p;g[(act.way||1)>0?K.fry:K.fly]+=1.1*p;}
  else if(k==='grabrack'){const p=bump(t);arms(-.3,lerp(.7,1.3,p),lerp(3.9,2.9,p),.3,lerp(.7,1.3,p),lerp(3.9,2.9,p));g[K.lean]+=.4*p;g[K.twist]=(act.side||1)*.5*p;own='two';rate=24;}
 }
 if(w.pose&&!shot&&!act&&speed<1&&POSES[w.pose]){own=POSES[w.pose](g,arms,a)||false;ball=null;rate=7;if(own!=='sit'){const lean=w.lean??.07;g[K.px]=lean;g[K.side]=-lean*.7;g[K.flx]=-.4;g[K.frx]=.46;g[K.fly]=lean>0?.02:.2;g[K.fry]=lean>0?.22:.02;}else own=false;}
 if(act?.kind==='spin'){g[K.spin]=TAU*ease(act.t)*(act.way||1);a.pose[K.spin]=g[K.spin];}
 else if(!['reverse','spin'].includes(shot?.style)){g[K.spin]=0;if(abs(a.pose[K.spin])>PI)a.pose[K.spin]-=TAU*Math.sign(a.pose[K.spin]);}
 // Off the ground without a shot: a block, a board, or a lob on its way.
 if(!shot&&w.airMax>0&&w.air>0){const u=bump(1-w.air/w.airMax);air=max(air,u*(w.lob?2.9:2.35)*(w.moon?1.8:1));if(!act||!['swat','grab','flush','hang','follow'].includes(act.kind)){arms(-.4,.72,7.2,.4,.72,7.2);g[K.wrL]=g[K.wrR]=-.1;}g[K.flz]=ANKLE+.35*u;g[K.frz]=ANKLE+.6*u;g[K.flp]=g[K.frp]=.8*u;g[K.fly]=-.35*u;rate=26;}
 if(w.stun>.12&&act?.kind!=='fall'&&!shot){const q=sin(a.breath*24)*.16;g[K.side]+=q;g[K.twist]+=q;g[K.pz]-=.1;}
 // Knees take the landing.
 if(a.land>0){a.land-=dt;const u=bump(1-a.land/.26);g[K.pz]-=.42*u;g[K.lean]+=.14*u;}
 // ---- up and down ----
 const was=a.z;
 if(hang){const rim=w.hoop,s=w.size||1;a.z=lerp(a.z,3-.18*ease(act.t),min(1,dt*20));a.vz=0;const swingy=sin(act.t*7)*.22;for(const side of [-1,1]){const wx1=rim.x-a.fy*side*.42-w.x-a.fx*.62,wy1=rim.y+a.fx*side*.42-w.y-a.fy*.62;ballArm(side,(-a.fy*wx1+a.fx*wy1)/s,(a.fx*wx1+a.fy*wy1)/s,(RIM_Z-.1-.22*(1-act.t)-a.z)/s);wrist(side,.9,0);}g[K.py]=.35;g[K.fly]=.35+swingy;g[K.fry]=.55+swingy;g[K.flz]=ANKLE+.75;g[K.frz]=ANKLE+.55;g[K.flp]=g[K.frp]=.6;g[K.lean]=-.1;g[K.nod]=.2;rate=30;}
 else if(shot||w.air>0&&w.airMax>0&&!act?.land){if(air>=a.z-.01){a.vz=(air-a.z)/max(dt,.001);a.z=air;}else a.z=max(air,a.z-dt*9);a.vz=clamp(a.vz,-14,14);}
 else if(a.z>0||a.vz>0){a.vz=min(a.vz,3)-GRAVITY*(w.moon?.4:1)*dt;a.z+=a.vz*dt;if(a.z<=0){a.z=0;a.vz=0;}}
 if(was>.5)a.high=max(a.high||0,was);if(a.z<=0&&a.high>.7){a.land=.26;a.high=0;}
 const p=a.pose,k=1-exp(-dt*rate),kLegs=1-exp(-dt*26);for(let i=0;i<POSE;i++)p[i]+=(g[i]-p[i])*(i>=K.flx&&i<=K.frp?kLegs:k);p[K.up]=0;if(act?.kind==='spin')p[K.spin]=g[K.spin];
 const at=solve(a.bones,p,{x:w.x,y:w.y,z:a.z,fx:a.fx,fy:a.fy,size:w.size||1});a.hands=at.hands;a.head=at.head;
 // Loose cloth is always a little late.
 const lag=1-exp(-dt*9),sx=clamp(w.vx*.013,-.2,.2),sy=clamp(w.vy*.013,-.2,.2);a.sway[0]+=(sx-a.sway[0])*lag;a.sway[1]+=(sy-a.sway[1])*lag;
 // ---- where the ball is, when it's his ----
 a.ball=null;
 if(w.ball){const s=w.size||1;if(own){const [L,R]=at.hands,S=a.shoot>0?R:L;a.ball=own==='two'||own==='lift'?[(L[0]+R[0])/2,(L[1]+R[1])/2,(L[2]+R[2])/2+(own==='lift'?.3:.1)]:own==='shoot'?[lerp((L[0]+R[0])/2,S[0],.7)+a.fx*.1,lerp((L[1]+R[1])/2,S[1],.7)+a.fy*.1,S[2]+.4]:own==='right'?[R[0],R[1],R[2]+.4]:own==='finger'?[R[0],R[1],R[2]+.5]:own==='hip'?[R[0]+a.fy*.32*s,R[1]-a.fx*.32*s,R[2]+.2]:[L[0],L[1],L[2]+.4];}
  else if(ball)a.ball=[w.x+(-a.fy*ball[0]+a.fx*ball[1])*s,w.y+(a.fx*ball[0]+a.fy*ball[1])*s,ball[2]];}
 return a;
}
const legsOf=side=>side>0?K.fly:K.fry;
// What he does after a big one.
function party(g,a,arms,ballArm,wrist,t,act){
 const p=ease(t*5)*(1-ease((t-.82)/.18)),n=act.n%PARTY.length,beat=sin(act.t*act.time*11),to=(lx,ly,lz,rx,ry,rz)=>arms(lerp(g[K.lx],lx,p),lerp(g[K.ly],ly,p),lerp(g[K.lz],lz,p),lerp(g[K.rx],rx,p),lerp(g[K.ry],ry,p),lerp(g[K.rz],rz,p)),one=(x,y,z)=>ballArm(1,lerp(g[K.rx],x,p),lerp(g[K.ry],y,p),lerp(g[K.rz],z,p));
 if(n===0){one(.72,.5,5.5+beat*.5);wrist(1,.5*p);g[K.lean]+=.12*p;}
 else if(n===1){to(-1.7,.35,5.2,1.7,.35,5.2);g[K.lean]-=.14*p;g[K.nod]-=.2*p;g[K.tuL]=g[K.tuR]=-1.2*p;}
 else if(n===2)to(-.72,.2,7,.72,.2,7);
 else if(n===3){one(.5,.75,6.4);wrist(1,-.1,beat*.7);}
 else if(n===4){to(-1.1,.5,4.5+.2*bump(t*1.6),1.1,.5,4.5+.2*bump(t*1.6));g[K.shL]=g[K.shR]=.16*bump(t*1.6);g[K.tuL]=g[K.tuR]=-1.5*p;g[K.nod]-=.08;g[K.roll]=.05*p;}
 else if(n===5){to(-.75,.8,4.6+beat*.25,.75,.8,4.6-beat*.25);g[K.twist]=beat*.24*p;g[K.shL]=beat*.1*p;g[K.shR]=-beat*.1*p;g[K.pz]-=.12*p;}
 else if(n===6){one(.38,.3,7.3);wrist(1,0);g[K.nod]=-.5*p;}
 else if(n===7){to(-.18,1.05,4.55,.22,1.0,4.75+beat*.1);g[K.tuL]=-1.2*p;g[K.elL]=g[K.elR]=.5*p;g[K.nod]+=.12*p;}
 else if(n===8){one(.02,.52,4.7+max(0,beat)*.16);wrist(1,.3,.8);g[K.lean]-=.1*p;g[K.nod]-=.12*p;}
 else if(n===9){const c=abs(beat)*.34;to(-.06-c,1,4.7,.06+c,1,4.7);g[K.lean]+=.14*p;}
 else if(n===10){to(-1.15,.55,5.4+beat*.55,1.15,.55,5.4+beat*.55);g[K.tuL]=g[K.tuR]=-1.3*p;g[K.nod]-=.15*p;}
 else{to(-1.28,.46,5.8,1.28,.46,5.8);g[K.elL]=g[K.elR]=1.2*p;g[K.wrL]=g[K.wrR]=.7*p;}
}
