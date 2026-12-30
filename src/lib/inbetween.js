// The game always takes sixty steps a second, so it plays the same everywhere. Screens draw 60, 90, 120 times or whenever
// they get to it, and drawing the last step as it is makes everybody stutter: two pictures in one spot, then a jump. This
// remembers where people and the ball were one step ago and carries them on for the part of a step that has gone by since.
const {hypot}=Math;
// Further than this in one step is somebody being put somewhere, not somebody running (that would be over 90 feet a second).
export const JUMP=1.5;
export function createInbetween(s){
 const was=new Float64Array(s.P.length*2),ball=[0,0,0],lead0=[0,0],off=new Map();let side=null,who=null,kind=null,part=0,on=false;
 return {
  // Right before every step.
  mark(lead=null,me=null){s.P.forEach((p,i)=>{was[i*2]=p.x;was[i*2+1]=p.y;});const b=s.ball;ball[0]=b.x;ball[1]=b.y;ball[2]=b.z??3;kind=b.s;side=s.side;who=me;lead0[0]=lead?.x||0;lead0[1]=lead?.y||0;on=true;},
  // Before a picture: how much of the next step has gone by, from 0 to 1.
  set(ahead){
   part=on&&ahead>0?Math.min(1,ahead):0;off.clear();if(!part||side!==s.side)return;
   s.P.forEach((p,i)=>{const dx=p.x-was[i*2],dy=p.y-was[i*2+1];if(hypot(dx,dy)<JUMP)off.set(p,{x:p.x+dx*part,y:p.y+dy*part});});
   const b=this.ball();if(b!==s.ball)off.set(s.ball,b);
  },
  of:p=>off.get(p)||p,
  // The ball, with its height and its time in the air. When it changes hands it's drawn right where it is.
  ball(){const b=s.ball;if(!part||side!==s.side||kind!==b.s)return b;const dx=b.x-ball[0],dy=b.y-ball[1],dz=(b.z??3)-ball[2];if(hypot(dx,dy,dz)>JUMP*1.4)return b;return {...b,x:b.x+dx*part,y:b.y+dy*part,...(b.z===undefined?{}:{z:Math.max(.3,b.z+dz*part)}),...(b.t===undefined?{}:{t:b.dur?Math.min(b.dur,b.t+part/60):b.t+part/60})};},
  shot:t=>t+part/60,
  // Online your own player runs a little ahead of the picture. That part moves between steps too.
  lead(lead,me){if(!lead||!part||me!==who)return lead;const dx=lead.x-lead0[0],dy=lead.y-lead0[1];return hypot(dx,dy)<JUMP?{...lead,x:lead.x+dx*part,y:lead.y+dy*part}:lead;},
 };
}
