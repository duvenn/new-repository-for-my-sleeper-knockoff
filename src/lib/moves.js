// Reads the recorded movement in data/moves.js. A clip is a list of poses; ask for a moment in one and get the pose there.
import {CLIPS,FRAMES} from '../data/moves.js';
import {HIPS,QUATS,ROOT} from './skeleton.js';
const {floor,min,max,hypot}=Math,WIDTH=21*3+3+1;
let open=null;
function unpack(){
 if(open)return open;const s=typeof atob==='undefined'?Buffer.from(FRAMES,'base64').toString('binary'):atob(FRAMES),n=s.length/2,num=new Int16Array(n);for(let i=0;i<n;i++)num[i]=s.charCodeAt(i)|s.charCodeAt(i+n)<<8;
 open=new Map();let at=0;for(const [name,count,time,speed,loops,marks] of CLIPS){
  const v=new Int16Array(count*WIDTH);for(let c=0;c<WIDTH;c++){let last=0;for(let f=0;f<count;f++){last=last+num[at++]<<16>>16;v[f*WIDTH+c]=last;}}
  const q=new Float32Array(count*QUATS),root=new Float32Array(count*3),feet=new Uint8Array(count);
  for(let f=0;f<count;f++){for(let j=0;j<21;j++){const x=v[f*WIDTH+j*3]/32767,y=v[f*WIDTH+j*3+1]/32767,z=v[f*WIDTH+j*3+2]/32767,k=f*QUATS+j*4;q[k]=x;q[k+1]=y;q[k+2]=z;q[k+3]=Math.sqrt(max(0,1-x*x-y*y-z*z));}for(let c=0;c<3;c++)root[f*3+c]=v[f*WIDTH+63+c]/4000-(c===2?HIPS[2]:0);feet[f]=v[f*WIDTH+66];}
  open.set(name,{name,count,time,speed,loops:Boolean(loops),stride:time*speed,marks,q,root,feet});}
 return open;
}
export const clip=name=>unpack().get(name);
export const clipNames=()=>[...unpack().keys()];
// Left and right joints trade places when a clip is played the other way round.
const TWIN=[0,1,2,3,4,9,10,11,12,5,6,7,8,17,18,19,20,13,14,15,16];
// Writes the pose at a moment into `out`: 0 to 1 round a loop, or seconds into anything else. Returns which feet are down
// there as [left, right], each 0 to 1.
export function sample(name,at,out,flip=false){
 const c=clip(name),n=c.count,f=c.loops?((at%1+1)%1)*n:min(n-1,max(0,at/c.time*(n-1))),i=min(n-1,floor(f)),j=c.loops?(i+1)%n:min(n-1,i+1),u=f-i,r=1-u,a=i*QUATS,b=j*QUATS;
 for(let k=0;k<21;k++){const from=(flip?TWIN[k]:k)*4,p=a+from,q=b+from,dot=c.q[p]*c.q[q]+c.q[p+1]*c.q[q+1]+c.q[p+2]*c.q[q+2]+c.q[p+3]*c.q[q+3],s=dot<0?-u:u;let x=c.q[p]*r+c.q[q]*s,y=c.q[p+1]*r+c.q[q+1]*s,z=c.q[p+2]*r+c.q[q+2]*s,w=c.q[p+3]*r+c.q[q+3]*s;const l=hypot(x,y,z,w)||1,t=k*4;if(flip){y=-y;z=-z;}out[t]=x/l;out[t+1]=y/l;out[t+2]=z/l;out[t+3]=w/l;}
 for(let k=0;k<3;k++)out[ROOT+k]=c.root[i*3+k]*r+c.root[j*3+k]*u;if(flip)out[ROOT]=-out[ROOT];
 const L=(c.feet[i]&1?r:0)+(c.feet[j]&1?u:0),R=(c.feet[i]&2?r:0)+(c.feet[j]&2?u:0);return flip?[R,L]:[L,R];
}
