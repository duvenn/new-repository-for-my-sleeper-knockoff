// Unpacks the player model and shapes one player out of it: his face, his build, and how his skin and clothes sit on it.
// Nothing in here touches the screen. The numbers live in data/man.js, and skeleton.js moves what comes out of this.
import {DATA,META} from '../data/man.js';
const {max,min,hypot}=Math;
export const MAT={skin:0,head:1,eye:2,jersey:3,shorts:4,upper:5,sole:6,top:7,pants:8};
export const POINTS=META.n;
// Ballplayers are broader than the body this started from. Shoulders and arms sit a little further out, joints and all, so
// nothing about how he moves has to know.
const S=(a,b,v)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t);},WIDER=.075;
export const broad=(x,z)=>Math.sign(x)*WIDER*max(S(.14,.58,Math.abs(x))*S(3.95,4.62,z),S(.82,1.0,Math.abs(x)));
export const REST=Object.fromEntries(Object.entries(META.rest).map(([k,[x,y,z]])=>[k,[x+(/^(arm|fore|hand|fing|tip|index|pinky|thumb)/.test(k)?Math.sign(x)*WIDER:0),y,z]]));
let kit=null;
function bytes(text){if(typeof Buffer!=='undefined'&&typeof atob==='undefined')return new Uint8Array(Buffer.from(text,'base64'));const s=atob(text),out=new Uint8Array(s.length);for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out;}
// Two halves of a list of 16 bit numbers, put back together.
const pair=(a,signed)=>{const n=a.length/2,out=signed?new Int16Array(n):new Uint16Array(n);for(let i=0;i<n;i++)out[i]=a[i]|a[i+n]<<8;return out;};
export function man(){
 if(kit)return kit;const raw=bytes(DATA),n=META.n,h=META.head;let at=0;const [p,nr,ao,mat,limb,b,w,f,g,...ix]=META.sizes.map(size=>raw.subarray(at,at+=size));
 const q=pair(p,true),pos=new Float32Array(n*3),nor=new Float32Array(n*3),nn=new Int8Array(nr.buffer,nr.byteOffset,nr.length);
 for(let i=0;i<n;i++){for(let k=0;k<3;k++){pos[i*3+k]=q[k*n+i]/META.scale+(k===2?META.mid:0);nor[i*3+k]=nn[k*n+i]/127;}const l=hypot(nor[i*3],nor[i*3+1],nor[i*3+2])||1;for(let k=0;k<3;k++)nor[i*3+k]/=l;}
 const index=ix.map(a=>{const d=pair(a),out=new Uint16Array(d.length);let last=0;for(let i=0;i<d.length;i++){last=last+d[i]&0xffff;out[i]=last;}return out;});
 const faces=new Int8Array(f.buffer,f.byteOffset,f.length),bodies=new Int8Array(g.buffer,g.byteOffset,g.length);
 // Clothes are kept twice: laid flat, which is what everything printed on them goes by, and hanging the way real cloth
 // fell on this body. How far each point fell is the last shape in the list, and it's always on.
 const hung=pos.slice(),drape=META.bodies.length-1,k=META.bodies[drape][1]/127;for(let c=0;c<3;c++)for(let j=0,at=(drape*3+c)*n;j<n;j++){const d=bodies[at+j];if(d)hung[j*3+c]+=d*k;}
 // Which points share an edge with which triangle, for working out how light falls on a reshaped face.
 kit={n,head:h,pos,hung,nor,ao,mat,limb,bone:b,weight:w,index,faces,bodies,flat:null};kit.flat=slopes(hung,index[0],n);return kit;
}
function slopes(pos,index,n){
 const out=new Float32Array(n*3);
 for(let i=0;i<index.length;i+=3){const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3,ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;for(const k of [a,b,c]){out[k]+=x;out[k+1]+=y;out[k+2]+=z;}}
 for(let i=0;i<n;i++){const k=i*3,l=hypot(out[k],out[k+1],out[k+2])||1;out[k]/=l;out[k+1]/=l;out[k+2]/=l;}return out;
}
export const FACE_SHAPES=META.faces.map(row=>row[0]),BODY_SHAPES=META.bodies.map(row=>row[0]).filter(k=>k!=='drape');
const faceAt=new Map(FACE_SHAPES.map((k,i)=>[k,i])),bodyAt=new Map(BODY_SHAPES.map((k,i)=>[k,i]));
// One player's points and normals. `face` and `body` are {shape: amount}, mostly between -1 and 1.
// `size` is how tall he is against 6'8". Heads don't grow with height, so a big man's looks small on him and a guard's doesn't.
export function shapeMan(face=null,body=null,size=1){
 const m=man(),pos=m.hung.slice(),{n,head}=m;let moved=false;
 for(const [key,amount] of Object.entries(face||{})){const i=faceAt.get(key),v=max(-1.6,min(1.6,Number(amount)||0));if(i===undefined||!v)continue;moved=true;const k=META.faces[i][1]*v/127,from=i*head*3;for(let c=0;c<3;c++){const at=from+c*head;for(let j=0;j<head;j++){const d=m.faces[at+j];if(d)pos[j*3+c]+=d*k;}}}
 for(const [key,amount] of Object.entries(body||{})){const i=bodyAt.get(key),v=max(-1.2,min(1.6,Number(amount)||0));if(i===undefined||!v)continue;moved=true;const k=META.bodies[i][1]*v/127,from=i*n*3;for(let c=0;c<3;c++){const at=from+c*n;for(let j=0;j<n;j++){const d=m.bodies[at+j];if(d)pos[j*3+c]+=d*k;}}}
 // Broader, and with some meat on the arms and legs. A lean man gets less of it, a strong one more.
 const b=body||{},meat=.014+.020*max(0,Number(b.muscle)||0)+.008*max(0,Number(b.heavy)||0)-.011*max(0,Number(b.lean)||0);
 for(let i=0,j=0;i<n;i++,j+=3){const x=m.pos[j],z=m.pos[j+2],mat=m.mat[i];if(mat===1||mat===2)continue;pos[j]+=broad(x,z);if(mat===0&&(z<3.4||Math.abs(x)>.6)&&z>.5){const l=m.limb[i]/75,end=(z<3.4&&Math.abs(x)<1.1?S(2.35,1.9,l)*.9+.1:S(2.05,1.7,l)*.85+.15)*meat*(Math.abs(x)>.6?1:1.25);pos[j]+=m.nor[j]*end;pos[j+1]+=m.nor[j+1]*end;pos[j+2]+=m.nor[j+2]*end*.4;}else if(mat===4||mat===8){const w=meat*.9;pos[j]+=m.nor[j]*w;pos[j+1]+=m.nor[j+1]*w;}}
 headsize(pos,m,headFor(size),1+.10*max(0,Number(body?.muscle)||0)+.10*max(0,Number(body?.heavy)||0)-.06*max(0,Number(body?.lean)||0));
 if(!moved)return {pos,nor:m.nor};
 // The stored normals come from the full sculpt. Only the change in shape is worked out here, so the detail stays.
 const now=slopes(pos,m.index[0],n),nor=new Float32Array(n*3);for(let i=0;i<n;i++){const k=i*3;let x=m.nor[k]+now[k]-m.flat[k],y=m.nor[k+1]+now[k+1]-m.flat[k+1],z=m.nor[k+2]+now[k+2]-m.flat[k+2];const l=hypot(x,y,z)||1;nor[k]=x/l;nor[k+1]=y/l;nor[k+2]=z/l;}
 return {pos,nor};
}
// The head and the neck, in proportion. Only where a point is drawn moves. Where it is on the body, which everything
// painted on him goes by, stays the same.
export const headFor=size=>1.13/Math.pow(size||1,.62);export const HEAD_PIVOT=[0,.10,5.74];
function headsize(pos,m,k,thick){
 const [,py,pz]=HEAD_PIVOT;for(let i=0;i<m.n;i++){const mat=m.mat[i];if(mat>2)continue;const j=i*3,z=m.pos[j+2];if(z<5.6||Math.abs(m.pos[j])>.62)continue;const up=S(5.62,5.88,z)*(z<5.8?1-S(.26,.40,Math.abs(m.pos[j])):1),w=1+(k-1)*up,neck=1+(thick*1.06-1)*up*(1-S(5.80,6.02,z));pos[j]*=w*neck;pos[j+1]=py+(pos[j+1]-py)*w*neck;pos[j+2]=pz+(pos[j+2]-pz)*(1+(k-1)*(z>pz?1:.35*up));}
}
// What to draw for each way of dressing: [first number, how many] in the index of each level of detail.
const PARTS=META.parts,ORDER=Object.keys(PARTS),startOf=(name,level)=>PARTS[name][level],endOf=(name,level)=>{const i=ORDER.indexOf(name)+1;return i<ORDER.length?PARTS[ORDER[i]][level]:META.tris[level];};
export const WEAR={game:['jersey','soleL'],casual:['skin','pants'],court:['shorts','top'],bare:['skin','eyes']};
export const spanOf=(wear,level)=>{const [a,b]=WEAR[wear]||WEAR.game,from=startOf(a,level);return [from,endOf(b,level)-from];};
// Where a face sits on the head, in head heights from the eye line (1 is the crown, -1 the chin). Faces are lined up to
// these before they are put on, so a nose in a scan lands on the nose of the head.
export const HEAD={at:[0,.2,6.356],r:[.25,.36,.3857]},FACE={eye:0,brow:.18,nose:-.39,mouth:-.61,chin:-.98,eyeX:.428,wide:1.2,top:1.1,low:-1.1};
