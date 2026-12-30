// How a player on the court moves. The game only knows where people are and what they are doing; this decides what that
// looks like. Recorded movement (moves.js) carries the body, actions.js bends it for shots and dunks, and the feet, the
// ball and the rim are then lined up with the real ones. It works in the floor's directions (see worldOf in court.js).
import {ANKLE,BONE_FLOATS,ROOT,addTurn,faceHead,kneeWay,lay,newPose,palmAt,palmWay,plantLeg,solve,turnOf,unit,whereIs} from './skeleton.js';
import {clip,sample} from './moves.js';
import {BALL,DUNKS,LAYUPS,PARTY,PASSES,POSES,POSE_NAMES,RIM_Z,arm,clamp,crouch,dunk,ease,fingers,grip,hang,hold,hook,jumper,layup,lerp,palmOn,party,shiftHips,shotClip,shotTime,swap,bump as hump} from './actions.js';
import {blend} from './skeleton.js';
import {gaitOf} from './gait.js';
const {sin,cos,hypot,abs,min,max,PI,exp,atan2,floor,sign}=Math,TAU=PI*2,X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
export {DUNKS,LAYUPS,PARTY,POSE_NAMES,RIM_Z};
export const GRAVITY=32;
let seed=1;const dice=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
export const FORMS=[{id:'smooth',name:'Smooth'},{id:'quick',name:'One motion'},{id:'high',name:'High release'},{id:'classic',name:'Old school'},{id:'set',name:'Set shot'},{id:'lean',name:'Lean back'},{id:'wide',name:'Wide base'},{id:'push',name:'Push shot'},{id:'stretch',name:'Long arms'}];
export const HANDLES=[['simple','Keep it simple'],['low','Low and quick'],['shifty','Shifty'],['show','Showtime']];
const SIZE={PG:.925,G:.94,SG:.955,SF:1,F:1.01,PF:1.035,C:1.075},EVEN={stride:1,bob:1,arms:1,lean:.02,low:.06,sway:1,snap:1};
const blankPlant=()=>({on:false,x:0,y:0,ox:0,oy:0,k:0,step:0});
export function createActor(fx=0,fy=-1){return {fx,fy,born:false,x:0,y:0,phase:dice(),bounce:dice(),hand:dice()<.8?1:-1,shoot:dice()<.88?1:-1,z:0,vz:0,act:null,play:null,pose:newPose(),goal:newPose(),from:newPose(),mix:newPose(),fade:0,fadeTime:.1,key:'',bones:new Float32Array(BONE_FLOATS),hands:null,head:null,feet:null,ball:null,breath:dice()*9,style:floor(dice()*1e6),sway:[0,0,0],form:FORMS[floor(dice()*FORMS.length)],own:null,g:0,d:0,sp:0,vr:0,vf:0,lx:0,ly:0,up:0,feel:null,live:false,see:null,plant:[blankPlant(),blankPlant()],blink:0,gaze:[0,0],spot:null,spotK:0};}
// A player's own way of doing things, picked by name for the ones you make and off his id for everyone else.
export function styleActor(a,card){
 const key=String(card?.player?.name||card?.id||''),look=card?.look;let h=7;for(const c of key)h=(h*31+c.charCodeAt(0))>>>0;a.style=h%1000003;a.shoot=look?.hand==='left'||!look&&h%9===4?-1:1;a.form=FORMS.find(f=>f.id===look?.jumper)||FORMS[h%FORMS.length];a.own={dunk:look?.dunk||null,party:PARTY.findIndex(([id])=>id===look?.party),handle:Math.max(0,HANDLES.findIndex(([id])=>id===look?.handle))};a.gait=gaitOf({name:card?.player?.name,id:card?.id,size:card?.tall||look?.tall||SIZE[card?.player?.position]||1,build:look?.build||{},speed:card?.skills?.speed||card?.sk?.speed||78});return a;
}
// Something he does once: a pass, a crossover, a swat, a celebration.
export const perform=(a,kind,time,extra={})=>{
 if(kind==='cross'||kind==='spin'||kind==='drop')a.hand=-a.hand;if(kind==='cheer'&&a.own?.party>=0&&extra.own)extra={...extra,n:a.own.party};
 // The end of a shot is played by the shot itself. This only matters when there was none.
 if(kind==='follow'){if(!a.play)a.play={kind:'jumper',name:shotClip(a.form.id)[0],mods:shotClip(a.form.id)[1],f:1,after:0,gone:true};return;}
 if(kind==='flush')return;if(kind==='hang'&&a.play){a.play.hang=time;a.play.hung=0;return;}
 a.act={kind,t:0,time,...extra};
};
// Puts him exactly where he should be on the next frame, with nothing left over from what he was doing.
export const settle=a=>{a.born=false;a.play=null;a.act=null;a.z=a.vz=0;};
export const dunkStyle=(a,finish=80,n=0)=>{if(a.own?.dunk&&n%3)return a.own.dunk;const list=['one','two','tomahawk','hammer','cradle','reverse','windmill','statue','clutch','spin','back360','legs'].slice(0,finish>=95?12:finish>=91?10:finish>=88?8:finish>=84?6:finish>=78?4:2);return list[(a.style+n*7)%list.length];};
const HELD=new Set(['jump','fade','free','turn','hook']);
// ---- never a pop ----
// A body has weight, so no joint may change its speed in an instant. Every frame the pose he should be in is compared with
// where the last one was heading. If a joint suddenly has to be somewhere else, because he went from running into a shot or
// one move cut off another, the difference is kept, with the speed the joint really had, and let out through a spring. He
// never waits in a frozen pose while something fades in, and it comes out the same at any frame rate.
const JOINTS21=21,SOFT=400,flowOf=()=>({rv:new Float32Array(JOINTS21*3),rs:new Float32Array(JOINTS21*3),ex:new Float32Array(9),es:new Float32Array(9),goal:new Float32Array(93),gv:new Float32Array(JOINTS21*3),ge:new Float32Array(9),pv:new Float32Array(JOINTS21*3),pe:new Float32Array(9),due:new Uint8Array(JOINTS21+9),on:false});
// The turn from one pose's joint to another's, as an axis times an angle.
const diff=(a,b,j,out)=>{const k=j*4,x=-a[k],y=-a[k+1],z=-a[k+2],w=a[k+3],X1=b[k],Y1=b[k+1],Z1=b[k+2],W1=b[k+3];let qx=W1*x+X1*w+Y1*z-Z1*y,qy=W1*y-X1*z+Y1*w+Z1*x,qz=W1*z+X1*y-Y1*x+Z1*w,qw=W1*w-X1*x-Y1*y-Z1*z;if(qw<0){qx=-qx;qy=-qy;qz=-qz;qw=-qw;}const l=hypot(qx,qy,qz),k1=l>1e-7?2*atan2(l,qw)/l:2;out[0]=qx*k1;out[1]=qy*k1;out[2]=qz*k1;};
const D3=[0,0,0];
function flow(a,o,p,dt,changed,time,first){
 const f=a.flow??=flowOf(),n=JOINTS21*3;
 if(first||!f.on){f.rv.fill(0);f.rs.fill(0);f.ex.fill(0);f.es.fill(0);f.gv.fill(0);f.ge.fill(0);f.pv.fill(0);f.pe.fill(0);f.due.fill(0);f.goal.set(o);p.set(o);f.on=true;return;}
 const w=5.4/max(.10,time*1.55),fall=exp(-w*dt),limit=(changed?0:SOFT)*dt*dt,most=26,inv=1/max(dt,.002);
 for(let j=0;j<JOINTS21;j++){
  diff(f.goal,o,j,D3);const k=j*3,jx=D3[0]-f.gv[k]*dt,jy=D3[1]-f.gv[k+1]*dt,jz=D3[2]-f.gv[k+2]*dt,jump=hypot(jx,jy,jz);
  if(f.due[j]&&!changed&&hypot(D3[0],D3[1],D3[2])*inv<11){// The frame after a jump says how fast the new thing moves. Only what's left of the old speed has to go.
   f.due[j]=0;for(let c=0;c<3;c++){const v=D3[c]*inv;f.gv[k+c]=v;f.rs[k+c]=clamp(f.rs[k+c]-v,-most,most);}
  }else if(jump>limit){// Not where he was heading: hold on to the difference, and to how fast this joint was really going.
   f.rv[k]-=jx;f.rv[k+1]-=jy;f.rv[k+2]-=jz;for(let c=0;c<3;c++)f.rs[k+c]=clamp(f.pv[k+c],-most,most);f.gv[k]=f.gv[k+1]=f.gv[k+2]=0;f.due[j]=1;
  }else for(let c=0;c<3;c++)f.gv[k+c]=D3[c]*inv;
  // A spring with no bounce, solved exactly, so a slow phone and a fast one land in the same place.
  for(let c=0;c<3;c++){const x=f.rv[k+c],s=f.rs[k+c],b=s+x*w;f.rv[k+c]=(x+b*dt)*fall;f.rs[k+c]=(s-b*w*dt)*fall;}
  const x=f.rv[k],y=f.rv[k+1],z=f.rv[k+2],l=hypot(x,y,z),q=j*4;let ox=o[q],oy=o[q+1],oz=o[q+2],ow=o[q+3];
  if(l>1e-5){const h=min(l,2.6)/2,s1=sin(h)/l,c1=cos(h),ax=x*s1,ay=y*s1,az=z*s1,nx=c1*ox+ax*ow+ay*oz-az*oy,ny=c1*oy-ax*oz+ay*ow+az*ox,nz=c1*oz+ax*oy-ay*ox+az*ow,nw=c1*ow-ax*ox-ay*oy-az*oz;ox=nx;oy=ny;oz=nz;ow=nw;}
  // How fast it's really turning, for the next time something changes.
  const pq=[p[q],p[q+1],p[q+2],p[q+3]];p[q]=ox;p[q+1]=oy;p[q+2]=oz;p[q+3]=ow;diff(pq,[ox,oy,oz,ow],0,D3);for(let c=0;c<3;c++)f.pv[k+c]=D3[c]*inv;
 }
 for(let i=0;i<9;i++){const at=ROOT+i,step=o[at]-f.goal[at],jump=step-f.ge[i]*dt,lim=(changed?0:i<3?60:SOFT)*dt*dt;const d=JOINTS21+i;if(f.due[d]&&!changed&&abs(step)*inv<9){f.due[d]=0;f.ge[i]=step*inv;f.es[i]=clamp(f.es[i]-f.ge[i],-14,14);}else if(abs(jump)>lim){f.ex[i]-=jump;f.es[i]=clamp(f.pe[i],-14,14);f.ge[i]=0;f.due[d]=1;}else f.ge[i]=step*inv;const x=f.ex[i],s=f.es[i],b=s+x*w;f.ex[i]=(x+b*dt)*fall;f.es[i]=(s-b*w*dt)*fall;const v=o[at]+f.ex[i];f.pe[i]=(v-p[at])*inv;p[at]=v;}
 f.goal.set(o);void n;
}
// ---- running around ----
const AHEAD=[['walk',4.6],['jog',11.9],['run',14.9],['sprint',19.9]];
const tmp=newPose(),tmp2=newPose();
function travel(o,a,vr,vf,speed,guard,ball,calm){
 const go=clamp((speed-.35)/2.1),deep=guard,idle=deep>.02?'stance':calm?'easy':'ready',beat=a.breath/clip(idle).time,feet=[1,1];
 if(go<1){sample(idle,beat*(calm?.8:1),o,a.style%2>0);if(deep>.02&&deep<.98){sample('ready',a.breath/clip('ready').time,tmp,a.style%2>0);blend(o,tmp,o,deep);}}
 if(go<=0)return {feet,stride:5.3};
 const c=vf/speed,s=vr/speed,list=[],add=(name,w,flip=false)=>{if(w>.01)list.push([name,w,flip]);};let stride=0;
 const f=c>0?c*c:0,b=c<0?c*c:0,r=s*s;
 if(f>.01){const v=speed;let i=0;while(i<AHEAD.length-2&&v>AHEAD[i+1][1])i++;const u=clamp((v-AHEAD[i][1])/(AHEAD[i+1][1]-AHEAD[i][1]));add(i===0&&ball?'dwalk':AHEAD[i][0],f*(1-u),ball&&i===0&&a.hand<0);add(AHEAD[i+1][0],f*u);}
 add('back',b,a.style%2>0);
 // Sideways: a real slide when he is down in a stance or moving fast, small steps when he isn't.
 const slide=clamp(max(deep*1.2,(speed-6)/4));add('slide',r*slide,s<0);add('side',r*(1-slide),s>0);
 let sum=0,L=0,R=0,first=true;for(const [name,w,flip] of list){const k=sample(name,a.phase+(flip?.5:0),first?tmp2:tmp,flip);sum+=w;stride+=clip(name).stride*w;L+=k[0]*w;R+=k[1]*w;if(first)first=false;else blend(tmp2,tmp2,tmp,w/sum);}
 stride/=sum||1;if(go>=1)o.set(tmp2);else blend(o,o,tmp2,go);feet[0]=lerp(1,L/sum,go);feet[1]=lerp(1,R/sum,go);
 // Defenders and ball handlers stay lower than somebody just jogging.
 return {feet,stride,run:list};
}
// ---- the ball on the floor ----
const FLOOR=.02;
function dribble(a,dt,run,low,cycle){
 const beat=lerp(lerp(.62,.46,low),clamp(cycle,.42,.8),run),stay=.5;a.bounce=(a.bounce+dt/beat)%1;const touch=lerp(2.55,2.95,run)-low*.62-(a.own?.handle===1?.3:0),top=touch+lerp(.36,.52,run)*(1-low*.35),u=a.bounce,h=a.hand;let z,hz,on;
 if(u<stay){const v=u/stay;z=touch+(top-touch)*sin(PI*v);hz=z;on=1;}else{const v=(u-stay)/(1-stay);z=BALL+FLOOR+(touch-BALL-FLOOR)*abs(1-2*v)**1.18;hz=touch+.05-.22*sin(PI*v);on=0;}
 const down=1-(z-BALL)/(top-BALL),x=h*lerp(lerp(.92,1.06,low),.82,run),y=lerp(lerp(.72,.52,low),1.25,run)+down*lerp(.12,.35,run);return {ball:[x+h*down*.12,y,z],hand:[x,y-down*.12*run,hz],on};
}
const wait=(o,h,at,low)=>{palmOn(o,h,[at[0],at[1],at[2]],[h*.22,-.30,.93],[-h*.10,.93,-.10-low*.2],{pole:[h*.85,-1,.05]});fingers(o,h,.16,.18,.12);};
// w: x, y, vx, vy, size, hoop {x,y}, look {x,y,z}, ball (he has it), shot {kind,t,dur,style,way,turn,hit}, air, airMax,
// stun, guard (0-1, how hard he is defending), inbound, moon, tired, post (which side the ball is on when he is backing
// in), bodyUp (defending somebody in the post), mood (dead, call), catching [x,y,z], reach [x,y,z], pose, lean.
export function moveActor(a,w,dt){
 const size=w.size||1,o=a.goal,act0=a.act;dt=min(dt,.1);w.dt=dt;
 // Where he is now. A jump across the floor means he was put there, so nothing carries over.
 const far=a.born?hypot(w.x-a.x,w.y-a.y):99,first=!a.born||far>4+hypot(w.vx,w.vy)*dt*3;if(first){a.born=true;a.fade=0;a.key='';for(const p of a.plant)Object.assign(p,blankPlant());a.sp=hypot(w.vx,w.vy);a.g=w.guard||0;a.d=w.ball?1:0;a.lx=a.ly=0;a.see=null;a.up=0;a.spot=null;a.spotK=0;a.live=false;if(!w.shot)a.play=null;a.z=0;a.vz=0;}
 a.x=w.x;a.y=w.y;a.breath+=dt;if(act0){act0.t+=dt/act0.time;if(act0.t>=1)a.act=null;}
 const act=a.act,kind=act?.kind,toHoop=[w.hoop.x-w.x,w.hoop.y-w.y],toLook=[w.look.x-w.x,w.look.y-w.y],speed0=hypot(w.vx,w.vy),shot=w.shot;
 // ---- the shot he is in ----
 let play=a.play;
 if(shot){
  const f=shot.t/shot.dur/(HELD.has(shot.kind)?shot.meter||.8:1),fresh=!play||play.gone||play.shot!==shot.kind||f<play.f-.05;
  if(fresh){const jump=['jump','fade','free','turn'].includes(shot.kind),[name,mods]=jump?shotClip(a.form.id,shot.kind):[null,null],dir=atan2(a.fy,a.fx);play=a.play={shot:shot.kind,kind:jump?'jumper':shot.kind==='hook'?'hook':shot.kind==='dunk'?'dunk':'layup',name,mods,style:shot.style||'one',way:shot.way||'roll',f:0,after:0,gone:false,hand:shot.kind==='dunk'||!jump&&shot.kind!=='hook'?shot.hand||a.hand:shot.kind==='hook'?(shot.turn>0?1:-1):a.shoot,dir,hit:shot.hit||0};}
  play.f=f;if(shot.hit)play.hit=shot.hit;if(shot.style)play.style=shot.style;
 }else if(play&&!play.gone){play.gone=true;play.after=0;play.f=play.kind==='dunk'?1:max(play.f,.55);}else if(play)play.after+=dt;
 // When the ball is gone he comes down, and once he's down he gets back to playing.
 if(play?.gone){
  if(play.kind==='jumper'){const c=clip(play.name),at=c.marks.go+play.after;if(at>c.time-.03||at>c.marks.land+.12&&(speed0>2.5||w.guard>.3||act||w.ball||w.stun>.1))play=a.play=null;}
  else if(play.kind==='dunk'){if(play.hang!==undefined)play.hung+=dt/play.hang;if(play.hang===undefined?play.after>.3:play.hung>=1){a.z=max(.4,a.pose[ROOT+2]);a.vz=0;a.drop=true;play=a.play=null;}}
  else{const c=clip(play.kind==='hook'?'hop':'lay'),at=(play.kind==='hook'?c.marks.top:c.marks.go)+play.after;if(at>c.time-.03||at>c.marks.land+.05&&(speed0>2.5||act||w.ball))play=a.play=null;}
 }
 // ---- which way he faces ----
 const posting=w.post&&!shot&&!play,busy=play&&(play.kind!=='dunk'||play.after<.1),away=play?.kind==='dunk'&&(play.style==='reverse'||play.style==='back360');
 let [wx,wy]=posting?[-toHoop[0],-toHoop[1]]:busy?toHoop:w.pose||w.guard>.2?toLook:w.ball?speed0>7?[w.vx,w.vy]:toHoop:speed0>8?[w.vx,w.vy]:toLook;
 if(act?.face){wx=act.face[0];wy=act.face[1];}
 const down=kind==='fall'||kind==='slip'||kind==='flat'||kind==='dive',l=hypot(wx,wy);
 if(l>.4&&!down&&!a.drop){
  wx/=l;wy/=l;const now=atan2(a.fy,a.fx);let want=atan2(wy,wx),most=(busy?15:posting?9:w.guard>.2?10:7.5)*dt;
  if(play?.kind==='dunk'){// Reverses and spins really turn him in the air, and he stays the way he came down.
   const s=a.style%2?1:-1,rim=atan2(toHoop[1],toHoop[0]);if(l<.9&&play.lock===undefined)play.lock=now;const base=play.lock??rim;if(play.lock===undefined&&play.f>.55)play.lock=rim;if(away){want=base+s*PI*ease((play.f-.22)/.5);most=14*dt;if(play.style==='back360')want=base+s*PI*ease((play.f-.15)/.6);}else if(play.style==='spin'){want=base+s*TAU*ease((play.f-.12)/.78);most=99;}else want=base;}
  if(play?.kind==='hook'){want=atan2(toHoop[1],toHoop[0])+play.hand*1.15*(1-ease(play.after/.4));}
  if(play?.kind==='layup'&&play.way==='reverse'){const s=play.hand;play.base??=atan2(toHoop[1],toHoop[0]);want=play.base+s*2.1*ease((play.f-.22)/.62);most=99;}
  if(first&&!play){a.fx=cos(want);a.fy=sin(want);}
  else{let turn=want-now;turn-=TAU*Math.round(turn/TAU);const k=most>90?1:min(1,dt*13),next=now+clamp(turn*k,-most,most);a.fx=cos(next);a.fy=sin(next);}
 }
 // ---- how he is moving ----
 const vf=w.vx*a.fx+w.vy*a.fy,vr=-w.vx*a.fy+w.vy*a.fx,near=(from,to,rate)=>from+(to-from)*(first?1:1-exp(-dt*rate)),was=[a.vf,a.vr];
 a.vf=near(a.vf,vf/size,14);a.vr=near(a.vr,vr/size,14);const speed=hypot(a.vf,a.vr);a.g=near(a.g,w.guard||0,9);a.d=near(a.d,w.ball&&!w.inbound&&!shot?1:0,14);
 // What his weight is doing. The push on him is worked out from the floor itself, so running a curve banks him into it and
 // a hard stop throws him back on his heels, and it moves his body through a spring that gives a little and comes back.
 const gait=a.gait||EVEN,Ax=first?0:clamp((w.vx-a.wx)/max(dt,.004),-90,90),Ay=first?0:clamp((w.vy-a.wy)/max(dt,.004),-90,90);a.wx=w.vx;a.wy=w.vy;a.ax=first?0:near(a.ax||0,(Ax*a.fx+Ay*a.fy)/60,16);a.ay=first?0:near(a.ay||0,(-Ax*a.fy+Ay*a.fx)/60,16);
 if(first||a.vlx===undefined){a.vlx=a.vly=0;}if(w.jolt&&w.jolt!==a.hitBy){a.hitBy=w.jolt;const j=w.jolt;a.vlx+=clamp((j.x*a.fx+j.y*a.fy)*.42,-5,5);a.vly+=clamp((-j.x*a.fy+j.y*a.fx)*.42,-5,5);}
 {const n=max(1,Math.ceil(dt*120)),h=dt/n,om=11.5*gait.snap,dm=2*.58*om;for(let i=0;i<n;i++){a.vlx+=(om*om*(clamp(a.ax,-1,1)-a.lx)-dm*a.vlx)*h;a.lx+=a.vlx*h;a.vly+=(om*om*(clamp(a.ay,-1,1)-a.ly)-dm*a.vly)*h;a.ly+=a.vly*h;}}
 const run=clamp((speed-4)/8),calm=Boolean(w.pose)||w.mood==='dead'&&!w.ball||w.mood==='rest',local=p=>{const dx=(p[0]-w.x)/size,dy=(p[1]-w.y)/size;return [-a.fy*dx+a.fx*dy,a.fx*dx+a.fy*dy,(p[2]??0)/size];};
 const rim=local([w.hoop.x,w.hoop.y,RIM_Z]);
 let key='move',ball=null,grounded=true,feet=[1,1],face=w.pose?.9:.8,cut=.12,cycle=.7,look=w.look;
 // ---- the big things: these own the whole body ----
 if(play){
  key='shot'+play.kind+(play.serial??=(a.serial=(a.serial||0)+1));cut=.11;const {f,after,hand:h}=play;look={x:w.hoop.x,y:w.hoop.y,z:RIM_Z};
  if(play.kind==='jumper'){
   const c=clip(play.name),at=play.gone?c.marks.go+after:shotTime(play.name,f),fade=play.shot==='fade'?1:play.shot==='turn'?.6:0;feet=jumper(o,play.name,at,play.mods||{},h,{fade,moon:w.moon?1.6:1});grounded=o[ROOT+2]<.12;
   if(!play.gone){// Both hands bring it up, then it rolls onto the shooting hand and off the fingers.
    const set=ease((f-.45)/.4);hold(o,1-set*.35);lay(o);const s=h>0?'R':'L',P=palmAt(s),n=palmWay(s),L=palmAt(h>0?'L':'R'),mid=[(P[0]+L[0])/2,(P[1]+L[1])/2,(P[2]+L[2])/2],top=[P[0]+n[0]*BALL,P[1]+n[1]*BALL,P[2]+n[2]*BALL];ball=[0,1,2].map(i=>lerp(mid[i],top[i],set));fingers(o,h,.18,.22,.15);fingers(o,-h,.12,.15,.1);}
   face=.95;
  }else if(play.kind==='hook'){const b=hook(o,min(1,f),h,{after:play.gone?after:0});if(!play.gone)ball=b;grounded=false;face=.9;}
  else if(play.kind==='dunk'){
   if(play.hang!==undefined){hang(o,rim,play.hung,play.style==='legs'?-h:h,play.style,a.style);key+='h';cut=.07;face=.2;}
   else{const b=dunk(o,play.style,play.gone?1+after:f,rim,h,{hit:play.hit});if(!play.gone)ball=b;face=.25;}
   grounded=false;
  }else{const b=layup(o,play.shot,play.shot==='layup'?play.way:play.shot,f,rim,h,{hit:play.hit,moon:w.moon?1.5:1,after:play.gone?after:0});if(!play.gone)ball=b;grounded=false;face=.85;}
  a.z=max(0,o[ROOT+2]);
 }else if(a.drop){
  // Letting go of the rim: down he comes, knees first to bend.
  const c=clip('jump'),top=1.05;a.vz-=GRAVITY*(w.moon?.45:1)*dt;a.z+=a.vz*dt;key='drop';cut=.12;grounded=false;if(a.z<=0){a.z=0;a.vz=0;a.drop=false;a.soak={t:0};}const u=clamp(1-a.z/top,0,1);sample('jump',lerp(c.marks.top,c.marks.land,u),o,a.style%2>0);o[ROOT+2]=max(a.z,0);
 }else if(down){
  // On the floor and back up again.
  const t=act.t,fall=clip(kind==='flat'?'fall':'slip'),up=clip('getup'),n=.44;key=t<n?kind:'getup';cut=t<n?.1:.22;grounded=false;if(t<n)sample(fall.name,t/n*fall.time*.98,o,a.style%2>0);else sample('getup',ease((t-n)/(1-n))*.35*up.time+(t-n)/(1-n)*.65*up.time,o,a.style%2>0);face=t>.8?.5:.1;a.z=0;
 }else if(kind==='stumble'){const c=clip('stumble');key='stumble';cut=.1;sample('stumble',act.t*c.time*.72,o,a.style%2>0);grounded=false;face=.4;for(const s of [-1,1])fingers(o,s,.2,.2,.1);}
 else if(kind==='spin'){
  // Round he goes with the ball on his hip.
  const name=act.way<0?'spinR':'spinL',c=clip(name);key='spin'+act.way;cut=.14;sample(name,lerp(.12,c.time*.88,act.t),o);grounded=false;face=.15;lay(o);const h=a.hand,b=palmAt(h>0?'R':'L'),P=whereIs('hips');ball=[lerp(b[0],P[0]+h*.7,.35),b[1],max(1.1,b[2]-.25)];const from=whereIs('neck'),out=unit([ball[0]-from[0],ball[1]-from[1],0]);ball=[ball[0]+out[0]*.2,ball[1]+out[1]*.2,ball[2]];palmOn(o,h,ball,[-out[0]*.2+h*.3,-out[1]*.2,.85],[out[0]*.5,out[1]*.5,-.5],{part:.9});
 }else if(!w.pose&&w.airMax>0&&w.air>0||a.jump&&a.jump.t<a.jump.time){
  // Off the ground without a shot: a block, a board, a tip, or a lob on its way.
  if(!a.jump||a.jump.t>=a.jump.time)a.jump={t:0,time:max(.42,w.airMax),serial:(a.serial=(a.serial||0)+1),quick:speed>9};const j=a.jump;j.t+=dt;const c=clip('hop'),t=j.t/j.time,at=t<.12?lerp(.24,c.marks.up,t/.12):lerp(c.marks.up,c.marks.land+.03,(t-.12)/.88);key='jump'+j.serial;cut=.07;sample('hop',at,o,a.style%2>0);const top=(w.lob?2.7:w.short?1.2:2.15)*(w.moon?1.9:1);if(o[ROOT+2]>0)o[ROOT+2]*=top/1.30;grounded=o[ROOT+2]<.05;face=.9;
  const open=hump(t),one=kind==='swat'||w.block,s=act?.side||(a.style%2?1:-1),to=w.reach?local(w.reach):null;lay(o);const nk=whereIs('neck');
  if(one){const hit=kind==='swat'?ease(act.t*3):0,p=to&&hypot(to[0]-nk[0],to[1]-nk[1])<2.6&&to[2]>6?to:[s*.55,.75,nk[2]+2.35];arm(o,s,[p[0]-s*hit*.6,p[1]+hit*.35,min(p[2],nk[2]+2.45)-hit*.5],{part:ease(t*5)*(1-ease((t-.78)/.22)),pole:[s*1,-.3,-.4],aim:[0,.2+hit*.7,1-hit*.5],palm:[0,1,-hit*.4]});lay(o);const q=whereIs('arm'+(s>0?'L':'R'));arm(o,-s,[q[0]-s*.75,q[1]+.6,q[2]-.35],{part:.7*open,pole:[-s,-.6,-.4]});}
  else{const c0=to&&hypot(to[0]-nk[0],to[1]-nk[1])<2.4&&to[2]>5.5?[to[0],to[1],min(to[2],nk[2]+2.35)]:[0,.7,nk[2]+2.25];if(w.ball||kind==='grab')ball=c0;grip(o,c0,ease(t*5)*(1-ease((t-.86)/.14)),-.1);}
  if(j.t>=j.time){a.jump=null;a.soak={t:0};}
 }else{
  // ---- on his feet ----
  a.jump=null;a.z=0;const guard=w.pose?0:a.g*(1-.62*a.up),step=travel(o,a,a.vr,a.vf,speed,guard,w.ball&&!w.inbound,calm&&speed<2);feet=step.feet;cycle=step.stride*gait.stride/max(speed,1);a.phase=(a.phase+dt*speed/max(3,step.stride*lerp(1,gait.stride,clamp((speed-3)/5))))%1;
  const low=clamp(guard*(1-clamp((speed-15)/6)*.4)),forward=speed>.5?clamp(abs(a.vf)/speed):0,h=a.hand;
  if(w.pose&&POSES[w.pose]&&!act&&speed<1){key='pose'+w.pose;cut=.35;const lean=w.lean??.07;if(!['sit','lounge','clapsit','desk','trophy'].includes(w.pose)&&lean)shiftHips(o,lean*1.3,0,-.02);const at=POSES[w.pose](o,a);if(Array.isArray(at))ball=at;else if(at==='lift'){lay(o);const L=palmAt('L'),R=palmAt('R');ball=[(L[0]+R[0])/2,(L[1]+R[1])/2,(L[2]+R[2])/2+.3];}if(['sit','lounge','clapsit','desk'].includes(w.pose))grounded=false;face=w.pose==='towel'?.4:.75;}
  else{
   if(guard>.02&&speed>1)crouch(o,low*.55*forward*clamp((speed-1)/3));
   // Leaning into a cut, a stop or a start.
   const pitch=clamp(a.lx*.36,-.30,.30),roll=clamp(a.ly*.36,-.30,.30);carry(o,a,gait,speed,run,dt,first,guard,calm);addTurn(o,'hips',X,-pitch-gait.lean*run);addTurn(o,'hips',Y,roll);
   // Stopping loads the legs: hips drop and sit back over the feet that are holding him. Starting is the other way round.
   const brake=speed>1.2?clamp(-a.lx*sign(a.vf||1),0,1):0,load=clamp(max(brake,abs(a.ly)*.8));if(load>.06){crouch(o,.36*load);addTurn(o,'chest',X,-.16*brake);}
   if(abs(a.ly)>.05)addTurn(o,'chest',Y,-roll*.45);
   // Knees take the landing.
   if(a.soak){a.soak.t+=dt/.30;const u=hump(a.soak.t);crouch(o,.62*u);addTurn(o,'belly',X,-.20*u);if(a.soak.t>=1)a.soak=null;}
   if(posting){
    // Back to the basket: low, wide, ball on the far hand, the other arm feeling for the man behind him.
    key='post';cut=.18;const s=w.post,hard=kind==='bump'?hump(act.t)*(act.hard?1.4:1):0;crouch(o,.52+.12*hard);addTurn(o,'hips',X,-.16+.20*hard);o[ROOT+1]-=.45*hard;addTurn(o,'chest',Z,-s*.16);a.hand=s;const d=dribble(a,dt,0,.75,cycle);ball=[s*(1.12),d.ball[1]-.12,d.ball[2]];wait(o,s,[s*1.12,d.hand[1]-.12,d.hand[2]],.6);lay(o);const q=whereIs('arm'+(s>0?'L':'R'));arm(o,-s,[q[0]-s*.62,q[1]-.55,q[2]-.75],{pole:[-s*1.1,-.9,-.1],aim:[0,.5,.6],palm:[-s*.6,-.8,0]});look=kind==='bump'?look:{x:w.x-a.fy*s*9+toHoop[0]*.4,y:w.y+a.fx*s*9+toHoop[1]*.4,z:6};
   }else if(w.ball&&!shot)ball=handle(o,a,w,act,kind,dt,{run,speed,cycle,h,local,first});
   else hands(o,a,w,act,kind,{run,speed,low,guard,local});
   if(act&&!w.ball)once(o,a,w,act,kind,{speed,local});else if(act&&['cheer','flex','down'].includes(kind))once(o,a,w,act,kind,{speed,local});
   // Knocked off balance, or caught on a screen.
   if(w.stun>.12&&!act){const q=sin(a.breath*13)*.09;addTurn(o,'hips',Y,q);addTurn(o,'chest',X,.16);addTurn(o,'chest',Z,q*1.4);crouch(o,.16);for(const s of [-1,1]){lay(o);const m=whereIs('arm'+(s>0?'R':'L'));arm(o,s,[m[0]+s*1.15,m[1]+.35,m[2]-.55+q*s*2],{part:.6,pole:[s*.6,-1,-.3]});}}
  }
 }
 if(!w.ball&&!shot)a.live=false;
 // ---- from one thing to the next: the last pose fades into the new one, except the first time we ever see him ----
 if(key!==a.key){if(a.key&&!first){a.fade=1;a.fadeTime=max(cut,/^(spin|stumble|getup)/.test(a.key)?.19:0);a.grab=a.hold?[...a.hold]:null;a.turned=true;}a.key=key;}
 const p=a.pose,free=a.out??=newPose();if(a.fade>0)a.fade=max(0,a.fade-dt/a.fadeTime);flow(a,o,free,dt,Boolean(a.turned),a.fadeTime||cut,first);a.turned=false;p.set(free);
 // ---- eyes on something ----
 if(face>0){
  const t=local([look.x,look.y,look.z??5.2]),eye=[0,.3,6.2+p[ROOT+2]],d=[t[0]-eye[0],t[1]-eye[1],t[2]-eye[2]],far1=hypot(d[0],d[1]);if(far1>.8){const dir=unit(d);if(!a.see||first)a.see=dir;else{const k=1-exp(-dt*9);a.see=unit(a.see.map((v,i)=>v+(dir[i]-v)*k));}
   // Nobody's head turns past his shoulder.
   const q=a.see[1]<-.35?.25:1;lay(p);faceHead(p,a.see,face*q);}
 }
 // ---- feet stay where they land ----
 plantFeet(a,p,w,dt,{grounded:grounded&&!a.drop,feet,size,first,speed,still:key.startsWith('pose')});
 const at=solve(a.bones,p,{x:w.x,y:w.y,z:0,fx:a.fx,fy:a.fy,size});a.hands=at.hands;a.head=at.head;a.hips=at.hips;a.feet=at.feet;
 // Loose cloth is always a little late.
 const lag=1-exp(-dt*9),sx=clamp(w.vx*.013,-.2,.2),sy=clamp(w.vy*.013,-.2,.2);a.sway[0]+=(sx-a.sway[0])*lag;a.sway[1]+=(sy-a.sway[1])*lag;
 const wink=(a.breath+a.style%7)%(2.6+a.style%4*.7);a.blink=wink<.14?hump(wink/.14):0;a.gaze[0]=sin(a.breath*.7+a.style)*.12;a.gaze[1]=sin(a.breath*.43+a.style*2)*.06;
 // ---- where the ball is, when it's his ----
 a.hold=ball;if(ball&&a.fade>0&&a.grab){const k=ease(a.fade);ball=ball.map((v,i)=>lerp(v,a.grab[i],k*.9));}
 a.ball=ball&&w.ball?[w.x+(-a.fy*ball[0]+a.fx*ball[1])*size,w.y+(a.fx*ball[0]+a.fy*ball[1])*size,ball[2]*size]:null;
 return a;
}
// His own way of carrying himself, on top of what the recording does.
const FREE=['clavL','armL','foreL','clavR','armR','foreR'].map(k=>['hips','belly','chest','neck','head','clavL','armL','foreL','handL','clavR','armR','foreR','handR','thighL','shinL','footL','toeL','thighR','shinR','footR','toeR'].indexOf(k)),ARMS=Array(21).fill(0);for(const i of FREE)ARMS[i]=1;
function carry(o,a,g,speed,run,dt,first,guard,calm){
 const go=clamp((speed-2)/4),beat=a.phase*TAU;
 if(go>0){// Rise and fall around his own middle height, more for some, hardly at all for others.
  const m=a.mid=first||a.mid===undefined?o[ROOT+2]:a.mid+(o[ROOT+2]-a.mid)*(1-exp(-dt*3));o[ROOT+2]+=(o[ROOT+2]-m)*(g.bob-1)*go;
  // Arms swing around where they'd hang.
  if(abs(g.arms-1)>.03&&guard<.2){sample('ready',a.breath/clip('ready').time,tmp,a.style%2>0);blend(o,o,tmp,clamp((1-g.arms)*.85,-.26,.34)*go,ARMS);}
  const s=sin(beat)*.045*(g.sway-.8)*go*(1-run*.35);addTurn(o,'hips',Y,s);addTurn(o,'hips',Z,cos(beat)*.05*(g.sway-.8)*go);addTurn(o,'chest',Y,-s*.9);addTurn(o,'chest',Z,-cos(beat)*.05*(g.sway-.8)*go);
 }else a.mid=undefined;
 if(g.low>.01&&!calm)crouch(o,g.low*.42*(1-run*.5));
 // Standing around he shifts from one leg to the other, never on the beat.
 const still=(1-clamp(speed/1.2))*(1-guard);if(still>.05){const t=a.breath*.62+a.style%7,q=sin(t+sin(t*.37)*1.4),k=q*(1.2-.2*q*q)*still*g.sway;shiftHips(o,k*.085,0,-abs(k)*.012);addTurn(o,'hips',Y,-k*.035);addTurn(o,'chest',Y,k*.042);addTurn(o,'chest',X,sin(a.breath*1.7)*.012);}
}
// ---- with the ball ----
function handle(o,a,w,act,kind,dt,{run,speed,cycle,h,local}){
 if(w.inbound){crouch(o,-.02);grip(o,[0,.55,6.35],1,-.15);return [0,.55,6.35];}
 const tight=w.tight||0,low=clamp(.25+tight*.6-run*.35),q=kind;
 if(q==='pass'){// Only when a fake or the throw itself is showing.
 }
 if(q==='grab'){const p=1-ease(act.t),b=[0,lerp(.85,.6,p),lerp(4.35,7.2,p)];grip(o,b,1);crouch(o,.2);addTurn(o,'chest',Z,sin(act.t*7)*.22*(1-p));return b;}
 if(q==='grabrack'){const p=hump(act.t),b=[(act.side||1)*.7*p,lerp(.85,1.5,p),lerp(4.1,3.35,p)];crouch(o,.35*p);addTurn(o,'chest',X,-.35*p);addTurn(o,'chest',Z,-(act.side||1)*.45*p);grip(o,b,1);return b;}
 if(q==='fake'){const c=clip('fake'),k=hump(act.t);sample('fake',act.t*c.time*.8,o,a.shoot<0);const b=hold(o,1);void k;return b;}
 if(speed>3||q&&['cross','size','back','hesi','drop'].includes(q)||w.dribble)a.live=true;
 // He caught it and hasn't put it on the floor yet.
 if(q==='catch'||!a.live){const s=a.shoot,k=q==='catch'?ease(act.t):1,b=[lerp(0,s*.62,k),lerp(1.25,.78,k),lerp(4.55,3.75,k)+sin(a.breath*2.2)*.05*k];crouch(o,.24*k);addTurn(o,'chest',Z,-s*.16*k);grip(o,b,1,.05);return b;}
 if(q==='cross'||q==='size'){
  // A size-up is two or three of these in a row while his feet keep moving.
  const many=q==='size'?act.many||2:1,all=act.t*many,n=min(many-1,floor(all)),u=clamp(all-n),from=q==='size'?h*(n%2?-1:1):-h,way=act.ways?.[n]||act.way||'front',b=swap(u,from,way),k=hump(u);
  if(q==='cross'&&speed>2&&way!=='back'){const name=from>0?'crossR':'crossL',c=clip(name);sample(name,lerp(.05,c.time*.72,act.t),tmp);blend(o,o,tmp,.75*hump(act.t*.92+.04));}
  crouch(o,.42*k);addTurn(o,'hips',Y,-from*.13*k);addTurn(o,'chest',Z,from*.30*k);addTurn(o,'chest',Y,-from*.10*k);
  if(way==='legs'&&speed<4){lay(o);const s=from>0?'L':'R',t=whereIs('foot'+s).slice(),e=turnOf('foot'+s).slice();plantLeg(o,s,[t[0],t[1]+.95*k,t[2]],[0,1,.4],1,e);const s2=from>0?'R':'L',t2=whereIs('foot'+s2).slice(),e2=turnOf('foot'+s2).slice();plantLeg(o,s2,[t2[0],t2[1]-.65*k,t2[2]+.1*k],[0,1,.4],1,e2);}
  const give=1-ease((u-.18)/.32),take=ease((u-.42)/.4);palmOn(o,from,[lerp(from*.62,b[0],give),lerp(.75,b[1],give),max(2.05,b[2])],[from*.4,-.2,.85],[-from*.35,.8,-.45],{pole:[from*.85,-1,.05]});palmOn(o,-from,[lerp(-from*.95,b[0],take),lerp(.75,b[1],take),max(2.05,b[2]+.02)],[-from*.45,-.15,.85],[from*.2,.85,-.4],{pole:[-from*.85,-1,.05]});addTurn(o,'neck',X,.12*k);a.bounce=.22;return b;
 }
 if(q==='back'){const k=hump(act.t);addTurn(o,'hips',X,.20*k);crouch(o,.22*k);}
 if(q==='hesi'){const k=hump(act.t*1.15);crouch(o,-.05*k);addTurn(o,'chest',X,.20*k);addTurn(o,'neck',X,.14*k);lay(o);const s=whereIs('arm'+(h>0?'L':'R'));arm(o,-h,[s[0]-h*.45,s[1]+.95,s[2]-.35],{part:.7*k,pole:[-h,-.6,-.5]});}
 if(q==='drop'){const k=hump(act.t);crouch(o,.36*k);addTurn(o,'hips',Y,(act.way||1)*.16*k);}
 crouch(o,(.20+tight*.26)*(1-run*.7));addTurn(o,'chest',Z,h*(.10+tight*.22)*(1-run));const d=dribble(a,dt,run,low,cycle);wait(o,h,d.hand,low);
 // The free arm: out in front when somebody is close, natural when he's running free.
 const shield=clamp(.35+tight*.6)*(1-run*.75);lay(o);const s=whereIs('arm'+(h>0?'L':'R'));arm(o,-h,[s[0]-h*lerp(.35,.85,tight),s[1]+lerp(.75,.95,tight),s[2]-lerp(1.25,.75,tight)],{part:shield,pole:[-h*1,-.7,-.3],aim:[h*.2,.85,.35],palm:[-h*.4,.3,-.8]});return d.ball;
}
// ---- without the ball ----
function hands(o,a,w,act,kind,{run,speed,low,guard,local}){
 const wave=sin(a.breath*7)*.1,want=w.handsUp?1:0;guard=a.g;a.up+=(want-a.up)*(1-exp(-(w.dt||1/60)*12));
 if(guard>.03||a.up>.05){
  // One hand on the ball, one in the lane. Further away it's one at his man and one at the ball.
  const on=clamp((guard-.45)/.4),s=w.side||(a.style%2?1:-1),part=clamp(guard*1.4)*(1-run*.55);
  if(w.bodyUp){addTurn(o,'hips',X,-.10);arm(o,s,[s*.15,1.25,4.35],{part,pole:[s*1.1,-.2,-.2],aim:[-s*.7,.5,.3],palm:[0,1,0]});arm(o,-s,[-s*1.05,.95,5.6+wave],{part,pole:[-s,-.4,-.5],aim:[0,.4,.9],palm:[0,1,0]});}
  else{arm(o,s,[s*lerp(1.35,.78,on),lerp(.9,1.62,on),lerp(4.2,3.55,on)+wave],{part:part*.85,pole:[s*.9,-.9,-.25],aim:[s*lerp(.35,.05,on),.8,.25],palm:[-s*.15,lerp(.6,-.1,on),lerp(-.4,.95,on)]});arm(o,-s,[-s*lerp(1.5,1.65,on),lerp(.75,.72,on),lerp(4.4,4.55,on)-wave],{part:part*.85,pole:[-s*.7,-1,-.25],aim:[-s*.6,.6,.5],palm:[s*.1,.9,-.1]});}
  if(a.up>.02){const u=a.up;lay(o);const n=whereIs('neck');arm(o,s,[s*.38,.85,n[2]+2.2],{part:u,pole:[s,-.2,-.5],aim:[0,.2,1],palm:[0,1,0]});arm(o,-s,[-s*1.1,.75,n[2]+.55],{part:u*.8,pole:[-s,-.4,-.6],aim:[-s*.2,.3,.9],palm:[0,1,0]});}
  return;
 }
 if(act)return;
 if(w.catching){// It's coming to him: hands out, eyes on it, and give a little as it lands.
  const b=local(w.catching),m=hypot(b[0],b[1]),k=clamp(1-(m-1.1)/9),u=ease(k),to=m>1.7?[b[0]/m*1.55,b[1]/m*1.55,clamp(b[2],3.4,6.6)]:[b[0],b[1],clamp(b[2],3,7)];if(to[1]>.1){grip(o,to,u*.95,.05);for(const s of [-1,1])fingers(o,s,.05,.08,.05);}return;}
 if(speed>2.4)return;
 // Nothing to do right now: ask for it, catch your breath, or clap the next one in.
 if(w.mood==='call'){const s=a.style%2?1:-1,q=sin(a.breath*8)*.16;arm(o,s,[s*.7,.45,7.15],{pole:[s,-.3,-.3],aim:[q,.15,1],palm:[0,1,0]});arm(o,-s,[-s*.55,1.0,4.55],{pole:[-s,-.6,-.5],aim:[0,.7,.6],palm:[s*.4,.7,.3]});}
 else if(w.tired&&speed<1){shiftHips(o,0,-.30,-.34);addTurn(o,'hips',X,-.66);lay(o);for(const s of [-1,1]){const k=whereIs('shin'+(s>0?'R':'L'));arm(o,s,[k[0]+s*.06,k[1]+.20,k[2]+.42],{pole:[s*1.1,-.5,.3],aim:[-s*.35,.35,-.85],palm:[-s*.1,-.95,-.2]});}addTurn(o,'neck',X,.40+sin(a.breath*3.4)*.05);}
 else if(w.mood==='dead'&&speed<1.5){const n=(a.style+floor(a.breath/5))%6;if(n===0)POSES.hips(o,a);else if(n===1&&w.happy!==false){const c=abs(sin(a.breath*6.5))*.32;for(const s of [-1,1])arm(o,s,[s*(.06+c),1.2,4.7],{pole:[s,-.6,-.5],aim:[-s*.05,.75,.6],palm:[-s,0,0]});}else if(n===4&&a.style%3===0)POSES.crossed(o,a);}
}
// ---- things done once, on top of whatever his legs are doing ----
function once(o,a,w,act,k,{local}){
 const t=act.t,h=a.hand;
 if(k==='pass'){const p=lerp(.4,1,ease(t/.28)),way=act.lob?'lob':act.way||'chest',out=ease((t-.62)/.38);tmp.set(o);(PASSES[way]||PASSES.chest)(o,p,h);if(way!=='back'&&way!=='one'){addTurn(o,'belly',X,-.08*p);}if(out>0)blend(o,o,tmp,out);}
 else if(k==='catch'){/* handled with the ball */}
 else if(k==='reach'){const p=hump(t),s=act.side||1,b=w.reach?local(w.reach):null,to=b&&hypot(b[0],b[1])<3.6?[b[0],b[1],clamp(b[2],1.6,4.6)]:[s*.3,2.2,3.3];crouch(o,.30*p);addTurn(o,'hips',X,-.34*p);addTurn(o,'chest',Z,s*.35*p);arm(o,s,to,{part:p,pole:[s,-.6,-.2],aim:[-s*.2,.9,-.2],palm:[-s*.5,0,-.8]});}
 else if(k==='swat'){const p=ease(t*3)*(1-ease((t-.6)/.4)),s=act.side||1;arm(o,s,[s*lerp(.75,-.25,ease(t*3)),lerp(.7,1.3,p),7.35],{part:p,pole:[s,-.3,-.4],aim:[0,.55,.8],palm:[0,.9,-.4]});addTurn(o,'chest',X,-.12*p);}
 else if(k==='shove'){const p=hump(t)*(act.hard?1.3:1);o[ROOT+1]-=.40*p;addTurn(o,'hips',X,.26*p);addTurn(o,'neck',X,-.2*p);for(const s of [-1,1]){lay(o);const m=whereIs('arm'+(s>0?'R':'L'));arm(o,s,[m[0]+s*.95,m[1]+.75,m[2]-.35],{part:min(1,p),pole:[s*.7,-1,-.3]});}}
 else if(k==='bump'){const p=hump(t);o[ROOT+1]+=.22*p;addTurn(o,'chest',X,-.16*p);}
 else if(k==='screen'){const p=ease(t*8)*(1-ease((t-.88)/.12));tmp.set(o);sample('stance',a.breath/2,o);shiftHips(o,0,0,.42);for(const s of [-1,1])arm(o,s,[-s*.10,.72,3.95-s*.12],{pole:[s*1.1,-.1,-.5],aim:[-s*.85,.1,-.3],palm:[0,-1,0]});blend(o,tmp,o,p);}
 else if(k==='cheer')party(o,a,t,act);
 else if(k==='flex')party(o,a,t,{...act,n:PARTY.findIndex(([id])=>id==='flex')});
 else if(k==='down'){const p=hump(t);addTurn(o,'neck',X,-.34*p);addTurn(o,'belly',X,-.10*p);if(a.style%3===0)for(const s of [-1,1])arm(o,s,[s*.36,.18,6.55],{part:p,pole:[s*1,.2,0],aim:[-s*.6,-.4,.5],palm:[-s*.4,-.3,-.8]});else if(a.style%3===1){for(const s of [-1,1]){arm(o,s,[s*1.05,.75,4.5],{part:p,pole:[s,-.8,-.2],aim:[s*.5,.7,.2],palm:[0,0,1]});}}}
 else if(k==='five'){const p=hump(t),s=act.side||1;arm(o,s,[s*.25,1.45,act.low?4.4:6.7],{part:p,pole:[s,-.3,-.6],aim:[0,.4,.9],palm:[0,1,0]});}
 else if(k==='bow'||k==='wave'){const p=ease(t*5)*(1-ease((t-.8)/.2)),q=sin(t*act.time*9)*.35;arm(o,1,[.85+q*.2,.5,6.95],{part:p,pole:[1,-.3,-.5],aim:[q,.1,.95],palm:[0,1,0]});}
 else if(k==='signal'){refSignal(o,act,t);}
}
// The referee's hands.
function refSignal(o,act,t){
 const p=ease(t*7)*(1-ease((t-.82)/.18)),call=act.call;const up=(h,to,opt)=>arm(o,h,to,{part:p,pole:[h,-.3,-.5],...opt});
 if(call==='three'){for(const h of [-1,1])up(h,[h*.55,.15,7.6],{aim:[0,0,1],palm:[0,1,0]});}
 else if(call==='try'){up(1,[.5,.2,7.55],{aim:[0,0,1],palm:[0,1,0]});fingers(o,1,.5*p,.5*p,.2);}
 else if(call==='foul'){up(1,[.45,.15,7.55],{aim:[0,0,1],palm:[0,1,0]});fingers(o,1,1.4*p,1.4*p,.7*p);}
 else if(call==='travel'){const r=t*act.time*9;for(const h of [-1,1])up(h,[h*.12,1.05+sin(r+(h>0?0:PI))*.28,4.85+cos(r+(h>0?0:PI))*.28],{pole:[h*1.2,-.1,-.2],aim:[-h*.9,.2,0],palm:[0,-1,0]});}
 else if(call==='clock'){up(1,[.30,.1,7.1+sin(t*act.time*8)*.12],{aim:[-.7,0,.5],palm:[0,0,-1]});}
 else if(call==='back'){const s=sin(t*act.time*7);up(1,[.7+s*.55,1.1,5.4],{aim:[.4,.7,.3],palm:[0,.8,-.4]});}
 else if(call==='wave'){const c=abs(sin(t*act.time*6));for(const h of [-1,1])up(h,[h*lerp(-.2,1.2,c),.95,5.1],{aim:[h*.6,.5,.1],palm:[0,.3,-.9]});}
 else if(call==='push'){for(const h of [-1,1])up(h,[h*.35,1.75,5.1],{aim:[0,.3,.95],palm:[0,1,0]});}
 else if(call==='hold'){up(1,[-.25,.95,5.4],{aim:[-.7,.2,.6],palm:[0,-1,0]});up(-1,[.1,1.1,4.6],{aim:[.4,-.2,.8],palm:[0,-1,0]});}
 else up(act.side||1,[(act.side||1)*2.0,.45,5.5],{aim:[act.side||1,.1,.05],palm:[0,.3,-.9]});
}
// ---- feet ----
// A foot that is down stays exactly where it landed until it's time for the next step. When the body has turned too far
// over a standing foot, he picks it up and puts it down again.
function plantFeet(a,o,w,dt,{grounded,feet,size,first,speed,still}){
 lay(o);const sides=['L','R'],most=speed>3?1.0:still?.5:.62,busy=a.plant.some(p=>p.step>0);
 for(let i=0;i<2;i++){
  const p=a.plant[i],s=sides[i],at=whereIs('foot'+s),wx=w.x+(-a.fy*at[0]+a.fx*at[1])*size,wy=w.y+(a.fx*at[0]+a.fy*at[1])*size,down=grounded&&feet[i]>.5;let lift=0;
  if(first){p.on=down;p.x=wx;p.y=wy;p.ox=p.oy=0;p.k=0;p.step=0;continue;}
  if(p.step>0){// Mid-step: from the old spot to where the pose wants it.
   p.step=max(0,p.step-dt/.17);const k=ease(p.step);p.ox=(p.sx-wx)*k;p.oy=(p.sy-wy)*k;lift=.20*hump(p.step);if(p.step===0){p.on=down;p.x=wx;p.y=wy;}}
  else if(down){if(!p.on){p.on=true;p.x=wx+p.ox;p.y=wy+p.oy;}p.ox=p.x-wx;p.oy=p.y-wy;const off=hypot(p.ox,p.oy)/size;if(off>most){if(speed>3){const k=most/off;p.x=wx+p.ox*k;p.y=wy+p.oy*k;p.ox*=k;p.oy*=k;}else if(!busy){p.step=1;p.sx=p.x;p.sy=p.y;p.on=false;}}}
  else{p.on=false;const k=exp(-dt*13);p.ox*=k;p.oy*=k;}
  if(!grounded){const k=exp(-dt*20);p.ox*=k;p.oy*=k;}
  if(abs(p.ox)+abs(p.oy)<.004&&!lift)continue;
  const dx=(-a.fy*p.ox+a.fx*p.oy)/size,dy=(a.fx*p.ox+a.fy*p.oy)/size;plantLeg(o,s,[at[0]+dx,at[1]+dy,at[2]+lift],kneeWay(s),1,turnOf('foot'+s).slice());
 }
 void ANKLE;void sign;
}
