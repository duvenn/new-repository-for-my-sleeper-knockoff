// One basketball player as a real 3D body: the mesh (built here from rings, no files to download) and the math that
// turns "hands here, feet there, lean this much" into bones. Nothing in here touches the screen.
// Local space is his own: x to his right, y the way he faces, z up, in feet, for a man 6'8" tall.
export const BONES=15,BONE_FLOATS=BONES*12,HEAD={at:[0,.07,6.1],r:[.335,.4,.475]};
// Where a face sits on the head, in head heights from its middle (1 is the crown, -1 the chin). Faces are lined up to
// these before they are put on, so a nose in the photo lands on the nose of the head.
export const FACE={eye:0,brow:.17,nose:-.4,mouth:-.6,chin:-.98,eyeX:.4,wide:1.2,top:1.1,low:-1.1};
const {sin,cos,hypot,sqrt,abs,sign,max,min,exp,PI}=Math,TAU=PI*2;
const PELVIS=[0,0,3.35],CHEST=[0,0,3.8],NECK=[0,.03,5.5],SHOULDER=[.655,0,5.05],HIP=[.31,0,3.25],ARM=[1.08,1],LEG=[1.45,1.47];
export const ANKLE=.33,REACH=ARM[0]+ARM[1]+.42;
// What each part is made of. The shader has one color for each.
export const MAT={skin:0,jersey:1,shorts:2,shoe:3,sock:4,head:5,trim:6,sleeve:7,sole:8,hair:9,band:10,knee:11,locs:12,wrist:13,ear:14},MATS=15;
const B={pelvis:0,chest:1,head:2,armL:3,foreL:4,armR:5,foreR:6,thighL:7,shinL:8,footL:9,thighR:10,shinR:11,footR:12,handL:13,handR:14};
const soft=(a,b,v)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t);},hill=(v,at,wide)=>exp(-(((v-at)/wide)**2));

// ---- the head -----------------------------------------------------------------------------------------------------
// Where the skin is in one direction from the middle of the head. `nose` comes back on its own, so every player can have
// his own size of it.
export function headAt(dx,dy,dz,{face=true}={}){
 const [rx,ry,rz]=HEAD.r,low=soft(-.05,-1,dz),up=soft(.2,1,dz);let x=dx*rx,y=dy*ry,z=dz*rz;
 x*=1-.3*low;y*=dy<0?1.05-.42*low:.95-.05*low-.03*up;if(dy>0&&dz<-.45)y+=.075*soft(-.45,-.88,dz)*soft(.1,.9,dy);
 let nose=0;
 if(face&&dy>.15){
  const X=x/rx,Z=dz,front=soft(.15,.6,dy),run=min(1,max(0,(.14-Z)/.46)),down=1-soft(-.36,-.46,Z);
  nose=front*(.014+.062*run)*hill(X,0,.11+.085*run)*down*soft(.22,.08,Z)+front*.02*(hill(X,.2,.075)+hill(X,-.2,.075))*hill(Z,-.33,.075);
  let out=0;for(const s of [-1,1]){out-=.034*hill(X,s*.4,.2)*hill(Z,.01,.1);out+=.02*hill(X,s*.4,.12)*hill(Z,0,.055);out+=.02*hill(X,s*.42,.27)*hill(Z,.19,.06);out+=.018*hill(X,s*.64,.22)*hill(Z,-.2,.14);out-=.012*hill(X,s*.62,.2)*hill(Z,-.52,.16);}
  out+=.018*hill(X,0,.32)*hill(Z,-.6,.15)+.017*hill(X,0,.21)*(hill(Z,-.555,.04)+1.1*hill(Z,-.66,.045))-.012*hill(X,0,.26)*hill(Z,-.605,.018)-.014*hill(X,0,.2)*hill(Z,-.765,.05)+.026*hill(X,0,.2)*hill(Z,-.92,.1);y+=out*front;
 }
 return {x,y,z,nose};
}
// ---- the mesh --------------------------------------------------------------------------------------------------------
// A ring is [center x, y, z, half width, half depth, bone, second bone, share of the second]. `detail` below 1 uses fewer
// points for older phones.
export function bodyMesh(detail=1){
 const data=[],index=[],round=n=>max(6,Math.round(n*detail/2)*2);
 const push=(points,normals,info)=>{points.forEach((row,i)=>row.forEach((p,j)=>{const m=normals[i][j],l=hypot(...m)||1;data.push(...p,m[0]/l,m[1]/l,m[2]/l,...info(i,j));}));};
 const skinOver=(points,n,base,normals,closed=true)=>{const tri=(a,b,c)=>{const [p,q,r]=[a,b,c].map(([i,j])=>points[i][j]),u=q.map((v,k)=>v-p[k]),w=r.map((v,k)=>v-p[k]),m=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];for(const [i,j] of [a,b,c])for(let k=0;k<3;k++)normals[i][j][k]+=m[k];index.push(...[a,b,c].map(([i,j])=>base+i*n+j));};
  for(let i=0;i<points.length-1;i++)for(let j=0;j<(closed?n:n-1);j++){const k=(j+1)%n;tri([i,j],[i+1,j],[i+1,k]);tri([i,j],[i+1,k],[i,k]);}return tri;};
 // Everything is wound the same way, so check the normals against the center line and turn them all if they point in.
 const faceOut=(points,normals,centers,flat)=>{let out=0;points.forEach((row,i)=>row.forEach((p,j)=>{const [cx,cy,cz]=centers[i],m=normals[i][j];out+=(p[0]-cx)*m[0]+(flat?(p[2]-cz)*m[2]:(p[1]-cy)*m[1]);}));if(out<0)for(const row of normals)for(const m of row){m[0]*=-1;m[1]*=-1;m[2]*=-1;}};
 const tube=(rings,n,mat,{flat=false,square=2,caps=true,bump=null}={})=>{
  n=round(n);const base=data.length/10,points=rings.map(([cx,cy,cz,a,b])=>Array.from({length:n},(_,i)=>{const t=i/n*TAU,c=cos(t),s=sin(t),e=2/square,x=a*sign(c)*abs(c)**e,y=b*sign(s)*abs(s)**e;if(flat)return [cx+x,cy,max(.004,cz+y)];const k=bump?bump(x/(a||1),y/(b||1),cz):0,l=hypot(x,y)||1;return [cx+x+x/l*k,cy+y+y/l*k,cz];})),normals=points.map(row=>row.map(()=>[0,0,0])),tri=skinOver(points,n,base,normals);
  if(caps)for(const i of caps==='top'?[0]:[0,rings.length-1])for(let j=1;j<n-1;j++)i?tri([i,0],[i,j+1],[i,j]):tri([i,0],[i,j],[i,j+1]);
  faceOut(points,normals,rings,flat);push(points,normals,i=>{const [,,,,,b1,b2=b1,w=0]=rings[i];return [b1,b2,w,mat];});
 };
 // A tube along any path, for fingers and hair: [[x,y,z,radius],...].
 const cord=(path,n,mat,bone)=>{const base=data.length/10,points=path.map(([x,y,z,r],i)=>{const a=path[max(0,i-1)],b=path[min(path.length-1,i+1)],d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=hypot(...d)||1,t=d.map(v=>v/l),u0=abs(t[2])>.8?[1,0,0]:[0,0,1],k=t[0]*u0[0]+t[1]*u0[1]+t[2]*u0[2],u=u0.map((v,j)=>v-t[j]*k),ul=hypot(...u)||1,e=u.map(v=>v/ul),f=[t[1]*e[2]-t[2]*e[1],t[2]*e[0]-t[0]*e[2],t[0]*e[1]-t[1]*e[0]];return Array.from({length:n},(_,j)=>{const q=j/n*TAU;return [x+(e[0]*cos(q)+f[0]*sin(q))*r,y+(e[1]*cos(q)+f[1]*sin(q))*r,z+(e[2]*cos(q)+f[2]*sin(q))*r];});}),normals=points.map((row,i)=>row.map(p=>[p[0]-path[i][0],p[1]-path[i][1],p[2]-path[i][2]])),throwaway=points.map(row=>row.map(()=>[0,0,0]));skinOver(points,n,base,throwaway);push(points,normals,()=>[bone,bone,0,mat]);};
 const {pelvis:P,chest:C,head:H}=B;
 // Torso, in a jersey: chest in front, shoulder blades and a spine behind, narrow at the waist.
 const chest=(x,y,z)=>y>0?.05*(hill(x,.42,.3)+hill(x,-.42,.3))*hill(z,4.72,.2)-.014*hill(x,0,.09)*hill(z,4.7,.3):.026*(hill(x,.5,.28)+hill(x,-.5,.28))*hill(z,4.85,.22)-.03*hill(x,0,.13)*soft(3.7,4.3,z)*soft(5.3,4.9,z);
 tube([[0,0,3.5,.43,.3,P],[0,0,3.64,.45,.318,P,C,.2],[0,0,3.8,.462,.322,P,C,.45],[0,.005,4.02,.488,.332,P,C,.8],[0,.01,4.24,.532,.35,C],[0,.015,4.46,.588,.37,C],[0,.015,4.66,.632,.385,C],[0,.01,4.84,.652,.382,C],[0,.005,4.99,.65,.362,C],[0,0,5.11,.64,.325,C],[0,-.005,5.21,.61,.282,C],[0,-.01,5.29,.53,.246,C],[0,-.012,5.36,.4,.222,C],[0,-.008,5.42,.285,.205,C],[0,0,5.48,.215,.192,C],[0,.005,5.54,.165,.165,C]],24,MAT.jersey,{square:2.35,bump:chest});
 tube([[0,0,3.84,.502,.36,P,C,.42],[0,0,3.76,.507,.368,P,C,.2],[0,0,3.6,.527,.392,P],[0,0,3.35,.54,.42,P],[0,0,3.14,.48,.41,P],[0,0,3.02,.33,.31,P]],22,MAT.shorts,{square:2.3});
 // Neck, with the two cords at the front and the slope into the shoulders.
 tube([[0,-.02,5.24,.3,.19,C],[0,-.015,5.36,.262,.196,C],[0,-.004,5.47,.212,.194,C,H,.3],[0,.012,5.58,.196,.19,C,H,.7],[0,.028,5.72,.192,.196,H],[0,.035,5.86,.19,.2,H]],16,MAT.skin,{caps:false,bump:(x,y,z)=>y>0?.012*(hill(x,.5,.2)+hill(x,-.5,.2))*soft(5.9,5.5,z):0});
 // The head. More points where the face is.
 {const rows=round(44),cols=round(40),lat=i=>{const t=i/rows,a=-PI/2+PI*t;return a-.16*sin(2*a+.5);},grid=[],nose=[];
  for(let i=0;i<=rows;i++){const a=i===0?-PI/2+.02:i===rows?PI/2-.02:lat(i),row=[],keep=[];for(let j=0;j<cols;j++){const t=j/cols*TAU,o=t-.42*sin(t),p=headAt(sin(o)*cos(a),cos(o)*cos(a),sin(a));row.push([p.x,HEAD.at[1]+p.y,HEAD.at[2]+p.z]);keep.push(p.nose);}grid.push(row);nose.push(keep);}
  // Shade it with the nose on, then store it without: the shader adds each player's own.
  const base=data.length/10,full=grid.map((row,i)=>row.map((p,j)=>[p[0],p[1]+nose[i][j],p[2]])),normals=grid.map(row=>row.map(()=>[0,0,0]));skinOver(full,cols,base,normals);faceOut(full,normals,full.map(row=>[0,HEAD.at[1],row[0][2]]));push(grid,normals,(i,j)=>[H,H,nose[i][j]*4,MAT.head]);
  // Hair is a second skin over the skull. How far it stands off is up to the haircut.
  const hr=round(26),hc=round(36),shell=[],hn=[];for(let i=0;i<=hr;i++){const a=lerp(-.72,PI/2-.02,i/hr),row=[],out=[];for(let j=0;j<hc;j++){const o=j/hc*TAU,d=[sin(o)*cos(a),cos(o)*cos(a),sin(a)],p=headAt(...d,{face:false});row.push([p.x,HEAD.at[1]+p.y,HEAD.at[2]+p.z]);out.push([d[0]/HEAD.r[0],d[1]/HEAD.r[1],d[2]/HEAD.r[2]]);}shell.push(row);hn.push(out);}
  const at=data.length/10,skip=shell.map(row=>row.map(()=>[0,0,0]));skinOver(shell,hc,at,skip);push(shell,hn,()=>[H,H,0,MAT.hair]);}
 for(const side of [-1,1]){const x=.335*side;tube([[x-.01*side,.03,6.21,.012,.02,H],[x+.03*side,.015,6.19,.02,.06,H],[x+.043*side,.01,6.12,.022,.078,H],[x+.038*side,.02,6.03,.02,.066,H],[x+.025*side,.035,5.945,.02,.045,H],[x+.005*side,.045,5.895,.01,.016,H]],8,MAT.ear);}
 tube([[0,.065,6.26,.349,.408,H],[0,.065,6.275,.358,.417,H],[0,.065,6.36,.35,.409,H],[0,.065,6.375,.338,.397,H]],28,MAT.band,{caps:false});
 for(const side of [-1,1]){
  const L=side<0,x=SHOULDER[0]*side,hx=HIP[0]*side,arm=L?B.armL:B.armR,fore=L?B.foreL:B.foreR,hand=L?B.handL:B.handR,thigh=L?B.thighL:B.thighR,shin=L?B.shinL:B.shinR,foot=L?B.footL:B.footR,skin=L?MAT.skin:MAT.sleeve,o=side*.01;
  // Shoulder and arm: the cap of the shoulder, biceps in front, triceps behind, a forearm that narrows into the wrist.
  tube([[x-side*.22,-.01,5.3,.07,.1,arm,C,.8],[x-side*.13,-.005,5.31,.145,.165,arm,C,.62],[x-side*.06,0,5.27,.18,.196,arm,C,.42],[x-side*.01,0,5.18,.2,.212,arm,C,.22],[x+o*.9,0,5.05,.205,.217,arm,C,.08],[x+o*1.2,0,4.9,.197,.21,arm],[x+o,0,4.7,.176,.192,arm]],16,MAT.skin,{caps:'top',bump:(a,b,z)=>.01*hill(b,.75,.3)*hill(z,4.95,.12)});
  tube([[x+o,0,4.72,.178,.194,arm],[x,0,4.56,.167,.186,arm],[x,.004,4.4,.161,.182,arm],[x,.004,4.24,.147,.165,arm],[x,0,4.1,.128,.14,arm,fore,.22],[x,-.005,3.99,.121,.131,arm,fore,.5],[x+o,0,3.88,.131,.134,arm,fore,.8],[x+o*1.6,.004,3.74,.142,.138,fore],[x+o,.004,3.58,.136,.133,fore],[x,0,3.4,.116,.117,fore],[x,0,3.2,.092,.1,fore],[x,0,3.06,.078,.09,fore]],16,skin,{caps:false,bump:(a,b,z)=>.016*hill(b,.85,.4)*hill(z,4.42,.15)+.014*hill(b,-.85,.4)*hill(z,4.5,.17)});
  tube([[x,0,3.16,.102,.112,fore],[x,0,3.13,.107,.117,fore],[x,0,3.05,.102,.113,fore],[x,0,3.02,.094,.106,fore]],14,MAT.wrist,{caps:false});
  // The hand: a palm, four fingers a little curled and a thumb.
  tube([[x,0,3.09,.08,.094,fore,hand,.4],[x,0,2.99,.074,.1,fore,hand,.8],[x,.004,2.89,.072,.128,hand],[x,.008,2.78,.07,.148,hand],[x,.006,2.68,.064,.15,hand],[x,.004,2.61,.05,.142,hand],[x,.004,2.585,.02,.12,hand]],12,MAT.skin);
  const n=detail<1?4:6;[[-.102,.2,.03],[-.034,.265,.034],[.036,.28,.035],[.105,.25,.034]].forEach(([y,long,r])=>cord([[x,y,2.66,r],[x-side*.004,y*1.05,2.6-long*.25,r],[x-side*.02,y*1.1,2.6-long*.55,r*.95],[x-side*.055,y*1.1,2.6-long*.82,r*.86],[x-side*.085,y*1.08,2.6-long,r*.5]],n,MAT.skin,hand));
  cord([[x-side*.01,.08,2.93,.045],[x-side*.03,.155,2.85,.045],[x-side*.055,.2,2.75,.04],[x-side*.075,.218,2.65,.034],[x-side*.085,.222,2.59,.018]],n,MAT.skin,hand);
  // Shorts to just above the knee, with an inside so you never see through the leg.
  tube([[hx*.8,0,3.4,.27,.38,P,thigh,.25],[hx*.95,0,3.12,.325,.408,P,thigh,.65],[hx,0,2.86,.345,.42,P,thigh,.92],[hx*1.03,0,2.5,.365,.435,thigh],[hx*1.05,0,2.16,.385,.455,thigh],[hx*1.05,0,2.135,.375,.445,thigh],[hx*1.05,0,2.17,.33,.4,thigh],[hx,0,2.6,.29,.33,thigh]],18,MAT.shorts,{caps:false});
  // Thigh, knee and calf. The knee has its own color for pads and leg sleeves.
  tube([[hx,.005,2.98,.268,.292,thigh],[hx,.01,2.62,.252,.276,thigh],[hx,.012,2.36,.228,.25,thigh]],16,MAT.skin,{caps:false});
  tube([[hx,.012,2.37,.229,.251,thigh],[hx,.012,2.14,.204,.222,thigh,shin,.08],[hx,.018,1.96,.186,.2,thigh,shin,.28],[hx,.026,1.8,.176,.194,thigh,shin,.5],[hx,.008,1.64,.17,.184,thigh,shin,.78],[hx,-.02,1.48,.176,.194,shin],[hx,-.042,1.3,.178,.204,shin]],16,L?MAT.skin:MAT.knee,{caps:false,bump:(a,b,z)=>.018*hill(b,1,.35)*hill(z,1.84,.1)});
  tube([[hx,-.042,1.31,.179,.205,shin],[hx,-.04,1.14,.166,.192,shin],[hx,-.024,.94,.136,.156,shin],[hx,-.01,.74,.112,.13,shin],[hx,0,.55,.1,.12,shin]],14,MAT.skin,{caps:false,bump:(a,b,z)=>.012*hill(b,-1,.4)*hill(abs(a),.5,.3)*hill(z,1.26,.14)});
  tube([[hx,-.018,.92,.146,.168,shin],[hx,-.012,.86,.14,.158,shin],[hx,-.006,.68,.122,.142,shin],[hx,0,.48,.12,.142,shin,foot,.5],[hx,0,.3,.13,.16,foot]],14,MAT.sock,{caps:false});
  tube([[hx,-.345,.24,.04,.08,foot],[hx,-.315,.27,.115,.21,foot],[hx,-.23,.285,.15,.255,foot],[hx,-.1,.285,.16,.255,foot],[hx,.04,.255,.166,.215,foot],[hx+o*.6,.18,.205,.182,.158,foot],[hx+o,.34,.165,.198,.115,foot],[hx+o,.49,.14,.188,.088,foot],[hx+o*.6,.6,.122,.14,.062,foot],[hx,.67,.11,.05,.03,foot]],16,MAT.shoe,{flat:true,square:2.2});
  tube([[hx,-.37,.055,.05,.05,foot],[hx,-.335,.055,.135,.055,foot],[hx,-.2,.052,.168,.052,foot],[hx,.02,.045,.17,.045,foot],[hx+o*.8,.24,.045,.204,.045,foot],[hx+o,.44,.048,.208,.048,foot],[hx+o*.7,.6,.055,.162,.05,foot],[hx,.695,.065,.06,.04,foot]],16,MAT.sole,{flat:true,square:4.5});
 }
 // Long hair, drawn only for players who have it.
 const from=index.length,ropes=detail<1?16:30;
 for(let i=0;i<ropes;i++){const ring=i%3,a=PI*(.23+1.54*((i*.618)%1)),lift=[.52,.3,.06][ring],d=[sin(a)*cos(lift),cos(a)*cos(lift),sin(lift)],p=headAt(...d,{face:false}),x=p.x,y=HEAD.at[1]+p.y,z=HEAD.at[2]+p.z,long=.42+((i*7)%5)*.05+ring*-.03;cord([[x*.94,y*.94,z,.03],[x*1.14,y*1.12,z-.02,.034],[x*1.26,y*1.24,z-long*.35,.034],[x*1.24,y*1.22,z-long*.7,.031],[x*1.17,y*1.15,z-long,.016]],5,MAT.locs,H);}
 return {data:new Float32Array(data),index:new Uint16Array(index),locs:{from,count:index.length-from}};
}
const lerp=(a,b,t)=>a+(b-a)*t;

// ---- a pose ------------------------------------------------------------------------------------------------------
// Everything about how a body is held, as one flat list, so moving from one pose to another is just moving numbers.
// wr is how far a wrist bends toward the palm, tu how far the hand is turned palm down.
export const K={px:0,py:1,pz:2,tip:3,roll:4,turn:5,lean:6,side:7,twist:8,nod:9,look:10,lx:11,ly:12,lz:13,rx:14,ry:15,rz:16,flx:17,fly:18,flz:19,frx:20,fry:21,frz:22,flp:23,frp:24,up:25,elL:26,elR:27,spin:28,wrL:29,wrR:30,tuL:31,tuR:32,shL:33,shR:34},POSE=35;
export const newPose=()=>stand(new Float32Array(POSE));
export function stand(o,breath=0){
 o.fill(0);o[K.pz]=-.05;o[K.lean]=.03+breath*.01;o[K.lx]=-.86;o[K.ly]=.14;o[K.lz]=2.98+breath*.02;o[K.rx]=.86;o[K.ry]=.14;o[K.rz]=2.98+breath*.02;o[K.flx]=-.37;o[K.frx]=.37;o[K.flz]=o[K.frz]=ANKLE;o[K.wrL]=o[K.wrR]=.12;o[K.tuL]=o[K.tuR]=.35;return o;
}
// ---- small matrices, written out by row --------------------------------------------------------------------------
const mul=(a,b)=>[a[0]*b[0]+a[1]*b[3]+a[2]*b[6],a[0]*b[1]+a[1]*b[4]+a[2]*b[7],a[0]*b[2]+a[1]*b[5]+a[2]*b[8],a[3]*b[0]+a[4]*b[3]+a[5]*b[6],a[3]*b[1]+a[4]*b[4]+a[5]*b[7],a[3]*b[2]+a[4]*b[5]+a[5]*b[8],a[6]*b[0]+a[7]*b[3]+a[8]*b[6],a[6]*b[1]+a[7]*b[4]+a[8]*b[7],a[6]*b[2]+a[7]*b[5]+a[8]*b[8]];
const go=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]];
// Lean forward is around his left-right line, roll is a tilt to his right, turn is around the spine.
const lean=a=>{const c=cos(a),s=sin(a);return [1,0,0,0,c,s,0,-s,c];},roll=a=>{const c=cos(a),s=sin(a);return [c,0,s,0,1,0,-s,0,c];},turn=a=>{const c=cos(a),s=sin(a);return [c,-s,0,s,c,0,0,0,1];};
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],less=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],unit=a=>{const l=hypot(a[0],a[1],a[2])||1;return [a[0]/l,a[1]/l,a[2]/l];};
// Two bones reaching for a point, with the joint in the middle pushed toward `pole`. `way` says which side of the limb
// is its front: arms bend the other way from legs.
function reach(from,to,[a,b],pole,way=1){
 const d=less(to,from),far=hypot(...d)||.001,long=min(a+b-.012,max(abs(a-b)+.05,far)),dir=[d[0]/far,d[1]/far,d[2]/far],along=(a*a-b*b+long*long)/(2*long),out=sqrt(max(0,a*a-along*along)),k=dot(pole,dir),p=unit([pole[0]-dir[0]*k,pole[1]-dir[1]*k,pole[2]-dir[2]*k]);
 const mid=[from[0]+dir[0]*along+p[0]*out,from[1]+dir[1]*along+p[1]*out,from[2]+dir[2]*along+p[2]*out],end=[from[0]+dir[0]*long,from[1]+dir[1]*long,from[2]+dir[2]*long],n=unit(cross(dir,p)).map(v=>v*way);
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
  // Shoulders ride up when an arm goes up, the way they really do.
  const L=side<0,h=L?[o[K.lx],o[K.ly],o[K.lz]]:[o[K.rx],o[K.ry],o[K.rz]],s0=[SHOULDER[0]*side,0,SHOULDER[2]],flat=add(chestAt,go(chest,less(s0,CHEST))),high=min(1,max(0,(h[2]-flat[2]+.7)/1.6)),shrug=.13*high+(L?o[K.shL]:o[K.shR]),s=add(chestAt,go(chest,less([s0[0]-side*shrug*.5,shrug*.15,s0[2]+shrug],CHEST))),out3=L?o[K.elL]:o[K.elR];
  const a=reach(s,h,ARM,[side*(.45+.5*high+out3),-1+1.5*high,-.35],-1);put(L?B.armL:B.armR,a.upper,s,s0);put(L?B.foreL:B.foreR,a.lower,a.mid,[s0[0],0,s0[2]-ARM[0]]);
  const palm=mul(a.lower,mul(turn(-side*(L?o[K.tuL]:o[K.tuR])),roll(side*(L?o[K.wrL]:o[K.wrR]))));put(L?B.handL:B.handR,palm,a.end,[s0[0],0,s0[2]-ARM[0]-ARM[1]]);hands.push(world(add(a.end,go(palm,[-side*.05,.02,-.32]))));
  const g0=[HIP[0]*side,0,HIP[2]],g=add(mid,go(hips,less(g0,PELVIS))),f=L?[o[K.flx],o[K.fly],o[K.flz]]:[o[K.frx],o[K.fry],o[K.frz]],knee=reach(g,f,LEG,[side*.16,1,.1]);put(L?B.thighL:B.thighR,knee.upper,g,g0);put(L?B.shinL:B.shinR,knee.lower,knee.mid,[g0[0],0,g0[2]-LEG[0]]);
  put(L?B.footL:B.footR,mul(turn(-side*.12),lean(L?o[K.flp]:o[K.frp])),knee.end,[g0[0],0,g0[2]-LEG[0]-LEG[1]]);
 }
 return {hands,head:world(add(headAt,go(head,[0,0,1.2])))};
}
