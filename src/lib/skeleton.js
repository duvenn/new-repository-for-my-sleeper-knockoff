// The bones inside a player: how a pose turns into the numbers that move his body, and how an arm or a leg reaches for a
// point. Local space is his own: x to his right, y the way he faces, z up, in feet. Everyone shares one skeleton, 6'8" in
// shoes, and is scaled from there.
import {REST} from './man.js';
const {sin,cos,sqrt,hypot,abs,min,max,atan2,acos,PI}=Math;
export const JOINTS=['hips','belly','chest','neck','head','clavL','armL','foreL','handL','clavR','armR','foreR','handR','thighL','shinL','footL','toeL','thighR','shinR','footR','toeR'];
export const J=Object.fromEntries(JOINTS.map((k,i)=>[k,i]));
const PARENT=[-1,0,1,2,3,2,5,6,7,2,9,10,11,0,13,14,15,0,17,18,19];
// Skin follows these. The extra ones spread a twist along the arm and curl the fingers.
export const BONES=31,BONE_FLOATS=BONES*12;
// A pose is 21 turns (x, y, z, w each, from the parent), then where the hips are against standing still, then the hands:
// curl, fingertips and thumb for the left, then the right.
export const QUATS=JOINTS.length*4,ROOT=QUATS,HANDS=QUATS+3,POSE=QUATS+9;
const v=k=>REST[k],sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};
const AT=JOINTS.map(v),OFF=AT.map((p,i)=>PARENT[i]<0?p:sub(p,AT[PARENT[i]]));
export const HIPS=AT[0],ANKLE=v('footL')[2],HIP_WIDE=v('thighR')[0];
// ---- turns ----
export const quat=(axis,angle)=>{const s=sin(angle/2);return [axis[0]*s,axis[1]*s,axis[2]*s,cos(angle/2)];};
export const times=(a,b)=>[a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];
export const back=q=>[-q[0],-q[1],-q[2],q[3]];
export const spin=(q,p)=>{const x=q[0],y=q[1],z=q[2],w=q[3],a=2*(y*p[2]-z*p[1]),b=2*(z*p[0]-x*p[2]),c=2*(x*p[1]-y*p[0]);return [p[0]+w*a+y*c-z*b,p[1]+w*b+z*a-x*c,p[2]+w*c+x*b-y*a];};
export function mixQ(a,b,t){const s=a[0]*b[0]+a[1]*b[1]+a[2]*b[2]+a[3]*b[3]<0?-1:1,k=1-t,x=a[0]*k+b[0]*t*s,y=a[1]*k+b[1]*t*s,z=a[2]*k+b[2]*t*s,w=a[3]*k+b[3]*t*s,l=hypot(x,y,z,w)||1;return [x/l,y/l,z/l,w/l];}
// The turn that carries one pair of directions onto another. Each pair is a main direction and one roughly square to it.
const frame=(u,h)=>{const y=unit(u),x=unit(cross(y,h)),z=cross(x,y);return [x,y,z];};
function ofFrame([x,y,z]){// columns x, y, z
 const t=x[0]+y[1]+z[2];if(t>0){const s=sqrt(t+1)*2;return [(y[2]-z[1])/s,(z[0]-x[2])/s,(x[1]-y[0])/s,s/4];}
 if(x[0]>y[1]&&x[0]>z[2]){const s=sqrt(1+x[0]-y[1]-z[2])*2;return [s/4,(y[0]+x[1])/s,(z[0]+x[2])/s,(y[2]-z[1])/s];}
 if(y[1]>z[2]){const s=sqrt(1+y[1]-x[0]-z[2])*2;return [(y[0]+x[1])/s,s/4,(z[1]+y[2])/s,(z[0]-x[2])/s];}
 const s=sqrt(1+z[2]-x[0]-y[1])*2;return [(z[0]+x[2])/s,(z[1]+y[2])/s,s/4,(x[1]-y[0])/s];}
const turnOnto=(from,u,h)=>times(ofFrame(frame(u,h)),from);
// ---- how the limbs are built at rest ----
const LIMB={},HAND={};
for(const s of ['L','R']){
 const arm=sub(v('fore'+s),v('arm'+s)),fore=sub(v('hand'+s),v('fore'+s)),hinge=unit(cross(arm,fore)),thigh=sub(v('shin'+s),v('thigh'+s)),shin=sub(v('foot'+s),v('shin'+s)),knee=unit(cross(shin,thigh));
 LIMB['arm'+s]={a:hypot(...arm),b:hypot(...fore),up:back(ofFrame(frame(arm,hinge))),low:back(ofFrame(frame(fore,hinge))),axis:unit(arm),far:unit(fore),hinge};
 LIMB['leg'+s]={a:hypot(...thigh),b:hypot(...shin),up:back(ofFrame(frame(thigh,knee))),low:back(ofFrame(frame(shin,knee))),hinge:knee};
 const fing=sub(v('fing'+s),v('hand'+s)),ix=sub(v('index'+s),v('hand'+s)),pk=sub(v('pinky'+s),v('hand'+s)),palm=unit(cross(ix,pk).map(n=>n*(s==='R'?1:-1))),far=unit(fing),flat=unit(palm.map((n,i)=>n-far[i]*dot(palm,far)));
 let knuckle=unit(sub(v('index'+s),v('pinky'+s)));const reach1=unit(sub(v('tip'+s),v('fing'+s)));if(dot(cross(knuckle,reach1),palm)<0)knuckle=knuckle.map(n=>-n);
 const thumb=unit(sub(v('thumbend'+s),v('thumb'+s)));let roll=unit(cross(thumb,palm));if(dot(cross(roll,thumb),sub(v('fing'+s),v('thumbend'+s)))<0)roll=roll.map(n=>-n);
 HAND[s]={far,palm:flat,from:back(ofFrame(frame(far,flat))),knuckle,roll,middle:[0,1,2].map(i=>(v('hand'+s)[i]*.35+v('fing'+s)[i]*.65)+palm[i]*.09)};
}
export const ARM_LONG=LIMB.armR.a+LIMB.armR.b,LEG_LONG=LIMB.legR.a+LIMB.legR.b;
// ---- working out where everything is ----
// `W` is which way each joint is turned in his own space and `P` where it is. They hold the last pose given to `lay`.
const W=JOINTS.map(()=>[0,0,0,1]),P=JOINTS.map(()=>[0,0,0]);
const get=(o,i)=>[o[i*4],o[i*4+1],o[i*4+2],o[i*4+3]],put=(o,i,q)=>{o[i*4]=q[0];o[i*4+1]=q[1];o[i*4+2]=q[2];o[i*4+3]=q[3];};
export function lay(o,from=0){
 for(let i=from;i<JOINTS.length;i++){const k=PARENT[i],q=get(o,i);if(k<0){W[0]=q;P[0]=[HIPS[0]+o[ROOT],HIPS[1]+o[ROOT+1],HIPS[2]+o[ROOT+2]];continue;}W[i]=times(W[k],q);const t=spin(W[k],OFF[i]);P[i]=[P[k][0]+t[0],P[k][1]+t[1],P[k][2]+t[2]];}
 return P;
}
export const whereIs=name=>P[J[name]],turnOf=name=>W[J[name]];
export const palmAt=side=>{const q=W[J['hand'+side]],m=spin(q,sub(HAND[side].middle,v('hand'+side))),p=P[J['hand'+side]];return [p[0]+m[0],p[1]+m[1],p[2]+m[2]];};
// Which way a palm faces and which way its fingers point.
export const palmWay=side=>spin(W[J['hand'+side]],HAND[side].palm),fingerWay=side=>spin(W[J['hand'+side]],HAND[side].far);
export const newPose=()=>rest(new Float32Array(POSE));
export function rest(o){o.fill(0);for(let i=0;i<JOINTS.length;i++)o[i*4+3]=1;return o;}
export function setTurn(o,joint,q,part=1){const i=typeof joint==='number'?joint:J[joint];put(o,i,part>=1?q:mixQ(get(o,i),q,part));}
export const getTurn=(o,joint)=>get(o,typeof joint==='number'?joint:J[joint]);
// Adds a turn on top of what a joint is doing, in the directions of its parent.
export function addTurn(o,joint,axis,angle){if(!angle)return;const i=typeof joint==='number'?joint:J[joint];put(o,i,times(quat(axis,angle),get(o,i)));}
// Two poses mixed: 0 is all `a`, 1 is all `b`. `only` limits it to some joints.
export function blend(out,a,b,t,only=null){
 for(let i=0;i<JOINTS.length;i++){const w=only?t*only[i]:t,k=i*4,s=a[k]*b[k]+a[k+1]*b[k+1]+a[k+2]*b[k+2]+a[k+3]*b[k+3]<0?-w:w,r=1-w;let x=a[k]*r+b[k]*s,y=a[k+1]*r+b[k+1]*s,z=a[k+2]*r+b[k+2]*s,q=a[k+3]*r+b[k+3]*s;const l=hypot(x,y,z,q)||1;out[k]=x/l;out[k+1]=y/l;out[k+2]=z/l;out[k+3]=q/l;}
 const w=only?t*only[0]:t;for(let i=ROOT;i<HANDS;i++)out[i]=a[i]+(b[i]-a[i])*w;const l=only?t*only[J.handL]:t,r=only?t*only[J.handR]:t;for(let i=0;i<3;i++){out[HANDS+i]=a[HANDS+i]+(b[HANDS+i]-a[HANDS+i])*l;out[HANDS+3+i]=a[HANDS+3+i]+(b[HANDS+3+i]-a[HANDS+3+i])*r;}return out;
}
// ---- reaching ----
// Bends a limb so its end is at `to`. `pole` is where the elbow or knee would like to point.
function bend(L,from,to,pole,leg){
 let d=sub(to,from),far=hypot(...d)||.001;const long=L.a+L.b,most=long*.997,dist=min(most,max(abs(L.a-L.b)+.12,far)),dir=[d[0]/far,d[1]/far,d[2]/far],along=(L.a*L.a-L.b*L.b+dist*dist)/(2*dist),out=sqrt(max(0,L.a*L.a-along*along)),k=dot(pole,dir);let p=[pole[0]-dir[0]*k,pole[1]-dir[1]*k,pole[2]-dir[2]*k];if(hypot(...p)<.02)p=abs(dir[2])<.9?cross(dir,[0,0,1]):[1,0,0];p=unit(p);
 const mid=[0,1,2].map(i=>from[i]+dir[i]*along+p[i]*out),end=[0,1,2].map(i=>from[i]+dir[i]*dist),up=sub(mid,from),low=sub(end,mid),hinge=leg?unit(cross(dir,p).map(n=>-n)):unit(cross(dir,p).map(n=>-n));
 return {mid,end,up:turnOnto(L.up,up,leg?hinge.map(n=>-n):hinge),low:turnOnto(L.low,low,leg?hinge.map(n=>-n):hinge)};
}
// `lay` has to have been called on this pose first. The hand keeps pointing the way it was unless setHand says otherwise.
export function reachArm(o,side,to,pole,part=1){
 if(part<=0)return;const c=J['clav'+side],a=c+1,f=c+2,h=c+3,keep=W[h],r=bend(LIMB['arm'+side],P[a],to,pole,false),Wa=part>=1?r.up:mixQ(W[a],r.up,part),Wf=part>=1?r.low:mixQ(W[f],r.low,part);
 put(o,a,times(back(W[c]),Wa));put(o,f,times(back(Wa),Wf));put(o,h,times(back(Wf),keep));W[a]=Wa;W[f]=Wf;const m=spin(Wa,OFF[f]);P[f]=[P[a][0]+m[0],P[a][1]+m[1],P[a][2]+m[2]];const e=spin(Wf,OFF[h]);P[h]=[P[f][0]+e[0],P[f][1]+e[1],P[f][2]+e[2]];
}
// Shoulders ride up and forward when an arm goes up, the way they really do.
export function shrug(o,side,up,fwd=0){if(!up&&!fwd)return;const s=side==='R'?1:-1;addTurn(o,'clav'+side,[0,-s,0],up);if(fwd)addTurn(o,'clav'+side,[0,0,s],fwd);}
// Which way the fingers point and which way the palm faces, in his own space.
export function setHand(o,side,fingers,palm,part=1){
 if(part<=0)return;const f=J['fore'+side],h=f+1,q=turnOnto(HAND[side].from,fingers,palm),w=part>=1?q:mixQ(W[h],q,part);put(o,h,times(back(W[f]),w));W[h]=w;
}
// Where the wrist has to be for the middle of the palm to touch a point.
export const wristFor=(side,point,fingers,palm)=>{const q=turnOnto(HAND[side].from,fingers,palm),m=spin(q,sub(HAND[side].middle,v('hand'+side)));return [point[0]-m[0],point[1]-m[1],point[2]-m[2]];};
export function plantLeg(o,side,to,pole,part=1,foot=null){
 if(part<=0)return;const a=J['thigh'+side],s=a+1,f=a+2,keep=W[f],r=bend(LIMB['leg'+side],P[a],to,pole,true),Wa=part>=1?r.up:mixQ(W[a],r.up,part),Ws=part>=1?r.low:mixQ(W[s],r.low,part),Wf=foot?part>=1?foot:mixQ(keep,foot,part):keep;
 put(o,a,times(back(W[0]),Wa));put(o,s,times(back(Wa),Ws));put(o,f,times(back(Ws),Wf));W[a]=Wa;W[s]=Ws;W[f]=Wf;const m=spin(Wa,OFF[s]);P[s]=[P[a][0]+m[0],P[a][1]+m[1],P[a][2]+m[2]];const e=spin(Ws,OFF[f]);P[f]=[P[s][0]+e[0],P[s][1]+e[1],P[s][2]+e[2]];
}
// Which way a knee is bent right now. A straight leg bends forward.
export function kneeWay(side){const hip=P[J['thigh'+side]],k=P[J['shin'+side]],f=P[J['foot'+side]],d=[k[0]-(hip[0]+f[0])/2,k[1]-(hip[1]+f[1])/2,k[2]-(hip[2]+f[2])/2],l=hypot(d[0],d[1],d[2]),more=max(0,1-l/.22);return [d[0],d[1]+.3*more,d[2]];}
// Turns one joint so that something it carries points a new way. Used for heads that look at the ball.
export function faceHead(o,dir,part,most=1.15){
 const c=turnOf('chest'),local=spin(back(c),dir),l=hypot(local[0],local[1])||1;let yaw=atan2(-local[0],local[1]),pitch=atan2(local[2],l);yaw=max(-most,min(most,yaw))*part;pitch=max(-.7,min(.75,pitch))*part;
 const q=times(quat([0,0,1],yaw*.45),quat([1,0,0],pitch*.35)),r=times(quat([0,0,1],yaw*.55),quat([1,0,0],pitch*.65));setTurn(o,'neck',mixQ(getTurn(o,'neck'),q,part));setTurn(o,'head',mixQ(getTurn(o,'head'),r,part));
}
// ---- bones for the screen ----
const TWO_PI=PI*2,twistOf=(q,axis)=>{let a=2*atan2(q[0]*axis[0]+q[1]*axis[1]+q[2]*axis[2],q[3]);if(a>PI)a-=TWO_PI;if(a<-PI)a+=TWO_PI;return a;};
const B={hips:0,belly:1,chest:2,neck:3,head:4,L:5,R:14,legL:23,legR:27};
// Writes three rows of four numbers per bone into `out`. `place` is where he stands: {x, y, z, fx, fy, size}.
export function solve(out,o,place){
 lay(o);const {x,y,z=0,fx,fy,size=1}=place;
 const set=(bone,q,at,from)=>{const a=q[0],b=q[1],c=q[2],d=q[3],m0=1-2*(b*b+c*c),m1=2*(a*b-c*d),m2=2*(a*c+b*d),m3=2*(a*b+c*d),m4=1-2*(a*a+c*c),m5=2*(b*c-a*d),m6=2*(a*c-b*d),m7=2*(b*c+a*d),m8=1-2*(a*a+b*b),t0=at[0]-(m0*from[0]+m1*from[1]+m2*from[2]),t1=at[1]-(m3*from[0]+m4*from[1]+m5*from[2]),t2=at[2]-(m6*from[0]+m7*from[1]+m8*from[2]),i=bone*12;
  // Out in the world his right is (-fy, fx) and forward is (fx, fy), because y runs toward the camera on this floor.
  out[i]=(-fy*m0+fx*m3)*size;out[i+1]=(-fy*m1+fx*m4)*size;out[i+2]=(-fy*m2+fx*m5)*size;out[i+3]=(-fy*t0+fx*t1)*size+x;out[i+4]=(fx*m0+fy*m3)*size;out[i+5]=(fx*m1+fy*m4)*size;out[i+6]=(fx*m2+fy*m5)*size;out[i+7]=(fx*t0+fy*t1)*size+y;out[i+8]=m6*size;out[i+9]=m7*size;out[i+10]=m8*size;out[i+11]=t2*size+z;};
 for(const k of ['hips','belly','chest','neck','head'])set(B[k],W[J[k]],P[J[k]],AT[J[k]]);
 for(const s of ['L','R']){
  const c=J['clav'+s],a=c+1,f=c+2,h=c+3,b=B[s],L=LIMB['arm'+s],H=HAND[s],g=HANDS+(s==='L'?0:3),q=get(o,a),tw=twistOf(q,L.axis),swing=times(q,quat(L.axis,-tw)),wr=twistOf(get(o,h),L.far);
  set(b,W[c],P[c],AT[c]);set(b+1,times(W[c],times(swing,quat(L.axis,tw*.4))),P[a],AT[a]);set(b+2,times(W[c],times(swing,quat(L.axis,tw*.9))),P[a],AT[a]);
  set(b+3,times(W[f],quat(L.far,wr*.12)),P[f],AT[f]);set(b+4,times(W[f],quat(L.far,wr*.62)),P[f],AT[f]);set(b+5,W[h],P[h],AT[h]);
  const wf=times(W[h],quat(H.knuckle,o[g])),o1=sub(v('fing'+s),v('hand'+s)),t1=spin(W[h],o1),pf=[P[h][0]+t1[0],P[h][1]+t1[1],P[h][2]+t1[2]];set(b+6,wf,pf,v('fing'+s));
  const wt=times(W[h],quat(H.knuckle,o[g]+o[g+1])),o2=spin(wf,sub(v('tip'+s),v('fing'+s)));set(b+7,wt,[pf[0]+o2[0],pf[1]+o2[1],pf[2]+o2[2]],v('tip'+s));
  const o3=spin(W[h],sub(v('thumb'+s),v('hand'+s)));set(b+8,times(W[h],quat(H.roll,o[g+2])),[P[h][0]+o3[0],P[h][1]+o3[1],P[h][2]+o3[2]],v('thumb'+s));
  const leg=J['thigh'+s],k=B['leg'+s];for(let i=0;i<4;i++)set(k+i,W[leg+i],P[leg+i],AT[leg+i]);
 }
 const world=p=>[x+(-fy*p[0]+fx*p[1])*size,y+(fx*p[0]+fy*p[1])*size,z+p[2]*size];
 return {hands:[world(palmAt('L')),world(palmAt('R'))],head:world([P[J.head][0],P[J.head][1],P[J.head][2]+.5]),hips:world(P[0]),feet:[world(P[J.footL]),world(P[J.footR])]};
}
// Where the middle of somebody is, straight from his bones.
export const middleOf=(b,i=0)=>[b[i]*HIPS[0]+b[i+1]*HIPS[1]+b[i+2]*HIPS[2]+b[i+3],b[i+4]*HIPS[0]+b[i+5]*HIPS[1]+b[i+6]*HIPS[2]+b[i+7],b[i+8]*HIPS[0]+b[i+9]*HIPS[1]+b[i+10]*HIPS[2]+b[i+11]];
export {mixQ as slerp,unit,cross,dot,sub};
