// Small building blocks for everything in a scene that isn't a person: boxes, posts, balls and sheets, put together into
// one list the graphics card draws in a single go. Each point is [x,y,z, normal, r,g,b,kind].
// kind: 1 lit, 1.2 lit but snow never settles on it, 1.3 the same laid out as logs, 1.4 as brick, 2 the rim (it lights up and bends), 3 gives off its own light,
// .2 see-through glass.
const {PI,sin,cos,hypot}=Math,TAU=PI*2;
const unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
export const paint=(color,kind=1)=>{const text=String(color),hex=text.match(/^#([0-9a-f]{6})/i);if(hex){const n=parseInt(hex[1],16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255,kind];}const n=text.match(/[\d.]+/g)||[128,128,128];return [n[0]/255,n[1]/255,n[2]/255,kind];};
export const dim=(c,k)=>[c[0]*k,c[1]*k,c[2]*k,c[3]];
export function shapes(list=[]){
 // Everything placed between `at` and `done` is moved and turned together.
 let ox=0,oy=0,oz=0,c0=1,s0=0;const put=(p,n,c)=>list.push(ox+p[0]*c0-p[1]*s0,oy+p[0]*s0+p[1]*c0,oz+p[2],n[0]*c0-n[1]*s0,n[0]*s0+n[1]*c0,n[2],c[0],c[1],c[2],c[3]);
 const api={list,at(x,y,z=0,turn=0){ox=x;oy=y;oz=z;c0=cos(turn);s0=sin(turn);return api;},
  quad(a,b,c,d,color){const n=unit(cross(b.map((v,i)=>v-a[i]),d.map((v,i)=>v-a[i])));for(const p of [a,b,c,a,c,d])put(p,n,color);return api;},
  tri(a,b,c,color){const n=unit(cross(b.map((v,i)=>v-a[i]),c.map((v,i)=>v-a[i])));for(const p of [a,b,c])put(p,n,color);return api;},
  box(x0,x1,y0,y1,z0,z1,color,top=color){const q=(...p)=>api.quad(...p);q([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],color);q([x0,y0,z0],[x0,y0,z1],[x1,y0,z1],[x1,y0,z0],color);q([x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],color);q([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],color);q([x0,y0,z1],[x0,y1,z1],[x1,y1,z1],[x1,y0,z1],top);return api;},
  // A post or a cone between two points.
  post(a,b,r,r2,color,n=7){const t=unit(b.map((v,i)=>v-a[i])),tilt=(r-r2)/(hypot(...b.map((v,i)=>v-a[i]))||1),u=unit(cross(t,Math.abs(t[2])>.8?[1,0,0]:[0,0,1])),w=cross(t,u);for(let i=0;i<n;i++){const at=j=>{const q=j/n*TAU;return u.map((v,k)=>v*cos(q)+w[k]*sin(q));},p=at(i),q=at(i+1);const A=a.map((v,k)=>v+p[k]*r),B=a.map((v,k)=>v+q[k]*r),C=b.map((v,k)=>v+q[k]*r2),D=b.map((v,k)=>v+p[k]*r2),P=unit(p.map((v,k)=>v+t[k]*tilt)),Q=unit(q.map((v,k)=>v+t[k]*tilt));for(const [x,m] of [[A,P],[B,Q],[C,Q],[A,P],[C,Q],[D,P]])put(x,m,color);}return api;},
  ball(x,y,z,rx,ry,rz,color,n=7,k=5,lump=0){const at=(i,j)=>{const a=i/n*TAU,b=j/k*PI,d=[cos(a)*sin(b),sin(a)*sin(b),cos(b)],q=1+lump*sin(d[0]*7+x)*sin(d[1]*6+y)*sin(d[2]*8+z);return [[x+d[0]*rx*q,y+d[1]*ry*q,z+d[2]*rz*q],d];};for(let i=0;i<n;i++)for(let j=0;j<k;j++)for(const [a,b] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]){const [p,m]=at(a%n,b);put(p,m,color);}return api;}};
 return api;
}
