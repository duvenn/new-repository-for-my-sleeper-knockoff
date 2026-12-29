// One basketball player as a real 3D body: the mesh (built from rings, no files to download) and the math that turns
// "hands here, feet there, lean this much" into bones. Nothing in here touches the screen.
// Local space is his own: x to his right, y the way he faces, z up, in feet, for a man 6'8" tall.
export const BONES=13,HEAD={at:[0,.05,6.12],r:[.45,.5,.6]};
const {sin,cos,hypot,sqrt,abs,sign,max,min,PI}=Math,TAU=PI*2;
const PELVIS=[0,0,3.35],CHEST=[0,0,3.8],NECK=[0,.03,5.5],SHOULDER=[.73,0,5.08],HIP=[.34,0,3.25],ARM=[1.08,1],LEG=[1.45,1.47];
export const ANKLE=.33,REACH=ARM[0]+ARM[1]+.42;
// What each part is made of. The shader has one color for each.
export const MAT={skin:0,jersey:1,shorts:2,shoe:3,sock:4,head:5,trim:6,sleeve:7};
const B={pelvis:0,chest:1,head:2,armL:3,foreL:4,armR:5,foreR:6,thighL:7,shinL:8,footL:9,thighR:10,shinR:11,footR:12};

// ---- the mesh --------------------------------------------------------------------------------------------------
// A ring is [center x, y, z, half width, half depth, bone, second bone, share of the second].
export function bodyMesh(){
 const data=[],index=[];
 const tube=(rings,n,mat,{flat=false,square=2,caps=true}={})=>{
  const base=data.length/10,points=rings.map(([cx,cy,cz,a,b])=>Array.from({length:n},(_,i)=>{const t=i/n*TAU,c=cos(t),s=sin(t),e=2/square,x=a*sign(c)*abs(c)**e,y=b*sign(s)*abs(s)**e;return flat?[cx+x,cy,max(.02,cz+y)]:[cx+x,cy+y,cz];})),normals=points.map(row=>row.map(()=>[0,0,0]));
  const tri=(a,b,c)=>{const [p,q,r]=[a,b,c].map(([i,j])=>points[i][j]),u=q.map((v,k)=>v-p[k]),w=r.map((v,k)=>v-p[k]),m=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];for(const [i,j] of [a,b,c])for(let k=0;k<3;k++)normals[i][j][k]+=m[k];index.push(...[a,b,c].map(([i,j])=>base+i*n+j));};
  for(let i=0;i<rings.length-1;i++)for(let j=0;j<n;j++){const k=(j+1)%n;tri([i,j],[i+1,j],[i+1,k]);tri([i,j],[i+1,k],[i,k]);}
  if(caps)for(const i of [0,rings.length-1])for(let j=1;j<n-1;j++)i?tri([i,0],[i,j+1],[i,j]):tri([i,0],[i,j],[i,j+1]);
  // Every tube is wound the same way, so check one normal against the center line and turn them all if they point in.
  let out=0;points.forEach((row,i)=>row.forEach((p,j)=>{const [cx,cy,cz]=rings[i],m=normals[i][j];out+=(p[0]-cx)*m[0]+(flat?(p[2]-cz)*m[2]:(p[1]-cy)*m[1]);}));const way=out<0?-1:1;
  points.forEach((row,i)=>row.forEach((p,j)=>{const m=normals[i][j],l=hypot(...m)*way||1,[,,,,,b1,b2=b1,w=0]=rings[i];data.push(...p,m[0]/l,m[1]/l,m[2]/l,b1,b2,w,mat);}));
 };
 const {pelvis:P,chest:C,head:H}=B;
 tube([[0,0,3.45,.5,.34,P],[0,0,3.75,.5,.33,P,C,.3],[0,.01,4.1,.56,.36,P,C,.8],[0,.02,4.5,.65,.41,C],[0,.02,4.85,.72,.42,C],[0,.01,5.08,.74,.37,C],[0,0,5.24,.68,.3,C],[0,0,5.36,.5,.25,C],[0,0,5.46,.32,.215,C],[0,0,5.54,.21,.195,C]],18,MAT.jersey,{square:2.5});
 tube([[0,0,3.98,.54,.375,P,C,.35],[0,0,3.72,.56,.4,P],[0,0,3.4,.58,.43,P],[0,0,3.15,.52,.42,P],[0,0,3,.36,.32,P]],18,MAT.shorts,{square:2.4});
 tube([[0,.01,5.3,.21,.2,C],[0,.02,5.5,.195,.19,C,H,.5],[0,.04,5.8,.2,.2,H]],12,MAT.skin,{caps:false});
 // The head, a touch narrower at the jaw.
 {const rows=14;tube(Array.from({length:rows+1},(_,i)=>{const a=PI*i/rows,z=-cos(a),r=max(.03,sin(a)),jaw=z<0?1-.17*(-z)**1.4:1;return [0,HEAD.at[1],HEAD.at[2]+z*HEAD.r[2],HEAD.r[0]*r*jaw,HEAD.r[1]*r*jaw,H];}),20,MAT.head);}
 for(const side of [-1,1]){
  const L=side<0,x=SHOULDER[0]*side,hx=HIP[0]*side,arm=L?B.armL:B.armR,fore=L?B.foreL:B.foreR,thigh=L?B.thighL:B.thighR,shin=L?B.shinL:B.shinR,foot=L?B.footL:B.footR,skin=L?MAT.skin:MAT.sleeve;
  tube([[x,0,5.36,.05,.05,arm],[x,0,5.32,.15,.15,arm],[x,0,5.22,.225,.225,arm],[x,0,5.05,.255,.26,arm],[x,0,4.8,.235,.24,arm]],12,MAT.skin);
  tube([[x,0,4.82,.235,.24,arm],[x,0,4.45,.205,.215,arm],[x,0,4.18,.155,.165,arm,fore,.2],[x,0,4.02,.15,.16,arm,fore,.5],[x,0,3.86,.155,.165,arm,fore,.8],[x,0,3.6,.155,.165,fore],[x,0,3.25,.12,.13,fore],[x,0,3.04,.095,.105,fore]],12,skin);
  tube([[x,0,3.08,.09,.1,fore],[x,.01,2.92,.08,.135,fore],[x,.02,2.74,.085,.155,fore],[x,.02,2.57,.07,.13,fore],[x,.02,2.45,.03,.06,fore]],10,MAT.skin);
  tube([[hx*.92,0,3.38,.33,.4,P,thigh,.35],[hx,0,2.95,.37,.43,P,thigh,.85],[hx*1.03,0,2.45,.41,.46,thigh],[hx*1.05,0,2.02,.435,.485,thigh],[hx*1.05,0,2.03,.36,.41,thigh],[hx,0,2.5,.3,.33,thigh]],14,MAT.shorts,{caps:false});
  tube([[hx,0,3,.29,.31,thigh],[hx,0,2.4,.265,.285,thigh],[hx,.01,2,.215,.23,thigh,shin,.15],[hx,.02,1.8,.2,.215,thigh,shin,.5],[hx,0,1.6,.19,.205,thigh,shin,.85],[hx,-.05,1.3,.205,.225,shin],[hx,-.03,.95,.155,.17,shin],[hx,0,.6,.12,.13,shin]],12,MAT.skin,{caps:false});
  tube([[hx,-.02,.98,.172,.187,shin],[hx,-.01,.72,.15,.16,shin],[hx,0,.45,.135,.15,shin,foot,.5],[hx,0,.28,.14,.16,foot]],12,MAT.sock);
  tube([[hx,-.34,.2,.03,.04,foot],[hx,-.3,.2,.15,.17,foot],[hx,-.12,.23,.18,.22,foot],[hx,.1,.2,.19,.2,foot],[hx+side*.01,.36,.15,.215,.15,foot],[hx,.55,.12,.18,.115,foot],[hx,.67,.1,.06,.06,foot]],12,MAT.shoe,{flat:true});
 }
 return {data:new Float32Array(data),index:new Uint16Array(index)};
}

// ---- a pose ------------------------------------------------------------------------------------------------------
// Everything about how a body is held, as one flat list, so moving from one pose to another is just moving numbers.
export const K={px:0,py:1,pz:2,tip:3,roll:4,turn:5,lean:6,side:7,twist:8,nod:9,look:10,lx:11,ly:12,lz:13,rx:14,ry:15,rz:16,flx:17,fly:18,flz:19,frx:20,fry:21,frz:22,flp:23,frp:24,up:25,elL:26,elR:27,spin:28},POSE=29;
export const newPose=()=>stand(new Float32Array(POSE));
export function stand(o,breath=0){
 o.fill(0);o[K.pz]=-.06;o[K.lean]=.03+breath*.01;o[K.lx]=-.93;o[K.ly]=.16;o[K.lz]=2.98+breath*.03;o[K.rx]=.93;o[K.ry]=.16;o[K.rz]=2.98+breath*.03;o[K.flx]=-.42;o[K.frx]=.42;o[K.flz]=o[K.frz]=ANKLE;return o;
}
// ---- small matrices, written out by row --------------------------------------------------------------------------
const mul=(a,b)=>[a[0]*b[0]+a[1]*b[3]+a[2]*b[6],a[0]*b[1]+a[1]*b[4]+a[2]*b[7],a[0]*b[2]+a[1]*b[5]+a[2]*b[8],a[3]*b[0]+a[4]*b[3]+a[5]*b[6],a[3]*b[1]+a[4]*b[4]+a[5]*b[7],a[3]*b[2]+a[4]*b[5]+a[5]*b[8],a[6]*b[0]+a[7]*b[3]+a[8]*b[6],a[6]*b[1]+a[7]*b[4]+a[8]*b[7],a[6]*b[2]+a[7]*b[5]+a[8]*b[8]];
const go=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
// Lean forward is around his left-right line, roll is a tilt to his right, turn is around the spine.
const lean=a=>{const c=cos(a),s=sin(a);return [1,0,0,0,c,s,0,-s,c];},roll=a=>{const c=cos(a),s=sin(a);return [c,0,s,0,1,0,-s,0,c];},turn=a=>{const c=cos(a),s=sin(a);return [c,-s,0,s,c,0,0,0,1];};
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],less=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const l=hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};
// Two bones reaching for a point, with the joint in the middle pushed toward `pole`.
function reach(from,to,[a,b],pole){
 const d=less(to,from),far=hypot(...d)||.001,long=min(a+b-.012,max(abs(a-b)+.05,far)),dir=[d[0]/far,d[1]/far,d[2]/far],along=(a*a-b*b+long*long)/(2*long),out=sqrt(max(0,a*a-along*along)),k=dot(pole,dir),p=unit([pole[0]-dir[0]*k,pole[1]-dir[1]*k,pole[2]-dir[2]*k]);
 const mid=[from[0]+dir[0]*along+p[0]*out,from[1]+dir[1]*along+p[1]*out,from[2]+dir[2]*along+p[2]*out],end=[from[0]+dir[0]*long,from[1]+dir[1]*long,from[2]+dir[2]*long],n=unit(cross(dir,p));
 const frame=(s,e)=>{const z=unit(less(s,e)),y=cross(z,n);return [n[0],y[0],z[0],n[1],y[1],z[1],n[2],y[2],z[2]];};
 return {mid,end,upper:frame(from,mid),lower:frame(mid,end)};
}
// Turns a pose into bones in world space. `out` gets three rows of four numbers for each bone. `place` is where he
// stands: {x,y,z,fx,fy,size}. Returns where his hands and head ended up.
export function solve(out,o,place,at=0){
 const {x,y,z=0,size=1}=place;let {fx,fy}=place;if(o[K.spin]){const c=cos(o[K.spin]),s=sin(o[K.spin]);[fx,fy]=[fx*c-fy*s,fx*s+fy*c];}
 const hips=mul(turn(o[K.turn]),mul(lean(o[K.tip]),roll(o[K.roll]))),mid=[o[K.px],o[K.py],PELVIS[2]+o[K.pz]],chest=mul(hips,mul(turn(o[K.twist]),mul(lean(o[K.lean]),roll(o[K.side])))),chestAt=add(mid,go(hips,less(CHEST,PELVIS))),head=mul(turn(o[K.look]+o[K.turn]*.4),lean(o[K.nod]+o[K.lean]*.25+o[K.tip]*.4)),headAt=add(chestAt,go(chest,less(NECK,CHEST)));
 const up=z+o[K.up],put=(bone,m,at3,rest)=>{
  // World: right is (-fy, fx) and forward is (fx, fy), because y runs toward the camera on this floor.
  const t=less(at3,go(m,rest)),i=at+bone*12;for(let c=0;c<4;c++){const a=c<3?m[c]:t[0],b=c<3?m[3+c]:t[1],h=c<3?m[6+c]:t[2];out[i+c]=(-fy*a+fx*b)*size+(c===3?x:0);out[i+4+c]=(fx*a+fy*b)*size+(c===3?y:0);out[i+8+c]=h*size+(c===3?up:0);}};
 put(B.pelvis,hips,mid,PELVIS);put(B.chest,chest,chestAt,CHEST);put(B.head,head,headAt,NECK);
 const world=p=>[x+(-fy*p[0]+fx*p[1])*size,y+(fx*p[0]+fy*p[1])*size,up+p[2]*size],hands=[];
 for(const side of [-1,1]){
  const L=side<0,s0=[SHOULDER[0]*side,0,SHOULDER[2]],s=add(chestAt,go(chest,less(s0,CHEST))),h=L?[o[K.lx],o[K.ly],o[K.lz]]:[o[K.rx],o[K.ry],o[K.rz]],high=min(1,max(0,(h[2]-s[2]+.7)/1.6)),out3=L?o[K.elL]:o[K.elR];
  const a=reach(s,h,ARM,[side*(.45+.5*high+out3),-1+1.5*high,-.35]);put(L?B.armL:B.armR,a.upper,s,s0);put(L?B.foreL:B.foreR,a.lower,a.mid,[s0[0],0,s0[2]-ARM[0]]);
  const palm=add(a.end,go(a.lower,[0,.05,-.3]));hands.push(world(palm));
  const g0=[HIP[0]*side,0,HIP[2]],g=add(mid,go(hips,less(g0,PELVIS))),f=L?[o[K.flx],o[K.fly],o[K.flz]]:[o[K.frx],o[K.fry],o[K.frz]],knee=reach(g,f,LEG,[side*.18,1,.1]);put(L?B.thighL:B.thighR,knee.upper,g,g0);put(L?B.shinL:B.shinR,knee.lower,knee.mid,[g0[0],0,g0[2]-LEG[0]]);
  put(L?B.footL:B.footR,mul(turn(-side*.12),lean(L?o[K.flp]:o[K.frp])),knee.end,[g0[0],0,g0[2]-LEG[0]-LEG[1]]);
 }
 return {hands,head:world(add(headAt,go(head,[0,0,1.25])))};
}
