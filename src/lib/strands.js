// Hair that hangs: locs, braids, twists, cornrows, a ponytail, a bun. Every rope starts at a real spot on the scalp, goes the
// way it was pulled, then falls and lies against the head. Grown once per style and shared by everybody who wears it.
import {HEAD} from './man.js';
const {sin,cos,sqrt,PI,max,min,abs,hypot,atan2}=Math,[CX,CY,CZ]=HEAD.at,[RX,RY,RZ]=HEAD.r;
const roll=seed=>()=>{seed=seed*16807%2147483647;return seed/2147483647;},unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l);},cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
// The scalp as an egg. push keeps a point off it, and off the neck and shoulders below.
const skull=(d,off=0)=>[CX+d[0]*(RX*.985+off),CY+d[1]*(RY*.985+off),CZ+d[2]*(RZ*.985+off)];
function push(p,off){let d=[(p[0]-CX)/(RX+off),(p[1]-CY)/(RY+off),(p[2]-CZ)/(RZ+off)];const l=hypot(...d);if(l<1&&p[2]>CZ-.30)return [CX+d[0]/l*(RX+off),CY+d[1]/l*(RY+off),CZ+d[2]/l*(RZ+off)];if(p[2]<=CZ-.22){const x=p[0]/(.215+off),y=(p[1]-.03)/(.215+off),q=hypot(x,y);if(q<1)return [x/q*(.215+off),.03+y/q*(.215+off),p[2]];}return p;}
// Where hair grows, about the same line as in bodyShader.js.
const grows=(x,y,z,line=0)=>{x=abs(x);const front=line+6.60-1.15*x*x;if(y>.40)return z>front;if(y>.10&&z<6.42)return false;return z>(y>.10?6.44:6.13);};
function rope(out,pts,r0,r1,seed,free,sides=5,along=0){
 const n=pts.length;let far=along;for(let i=0;i<n-1;i++){const a=pts[i],b=pts[i+1],step=hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const ring=(k,at)=>{const p=pts[k],q=pts[min(n-1,k+1)],o=pts[max(0,k-1)],t=unit([q[0]-o[0],q[1]-o[1],q[2]-o[2]]),u=unit(cross(t,abs(t[2])>.9?[1,0,0]:[0,0,1])),w=cross(t,u),r=(r0+(r1-r0)*k/(n-1))*(k===n-1?.62:1),list=[];for(let s=0;s<=sides;s++){const g=s/sides*PI*2,m=[0,1,2].map(c=>u[c]*cos(g)+w[c]*sin(g));list.push([p[0]+m[0]*r,p[1]+m[1]*r,p[2]+m[2]*r,...m,k/(n-1),s/sides,at,free?seed:0]);}return list;},A=ring(i,far),B=ring(i+1,far+step);for(let s=0;s<sides;s++)for(const v of [A[s],A[s+1],B[s+1],A[s],B[s+1],B[s]])out.push(...v);far+=step;}
}
// Falls: starts along `d`, bends down more with every step, never through the head.
function fall(from,d,long,n,drop,off,r){const pts=[from];let p=from,v=unit(d);for(let i=0;i<n;i++){const s=long/n;v=unit([v[0]*(1-drop)+(r()-.5)*.10,v[1]*(1-drop)+(r()-.5)*.10,v[2]*(1-drop)-drop]);p=push([p[0]+v[0]*s,p[1]+v[1]*s,p[2]+v[2]*s],off);pts.push(p);}return pts;}
const seeds=(n,r,least=.0)=>{const out=[];for(let i=0;out.length<n&&i<n*8;i++){const k=(i*.61803398875)%1,z=1-((i+.5)/(n*1.75)),a=k*PI*2,q=sqrt(max(0,1-z*z)),d=[cos(a)*q,sin(a)*q,z];if(z<-.55)break;const p=skull(d);if(grows(...p,least))out.push([d,p]);}return out;};
const MAKE={
 // long, how thick, how soon it falls, and how far it stands off first.
 locs(out,r){for(const [d,p] of seeds(74,r)){const back=max(0,-d[1]);rope(out,fall(p,[d[0]*.9+(d[1]>.2?Math.sign(d[0]||1)*.75:0),min(d[1],.15)*.6-.42,d[2]*.7+.22],.50+r()*.12+back*.12,7,.42,.030,r),.0215,.0175,.4+r()*.6,true);}},
 shortlocs(out,r){for(const [d,p] of seeds(70,r))rope(out,fall(p,[d[0]+(r()-.5)*.4,d[1]+(r()-.5)*.4+.12,d[2]+.35],.21+r()*.07,5,.26,.026,r),.0215,.0165,.35+r()*.5,true);},
 twists(out,r){for(const [d,p] of seeds(104,r))rope(out,fall(p,[d[0]*1.1+(r()-.5)*.7,d[1]+(r()-.5)*.7,d[2]+.25],.105+r()*.03,3,.10,.012,r),.0185,.0165,.1+r()*.2,true,4);},
 braids(out,r){for(const [d,p] of seeds(96,r)){const back=max(0,-d[1]);rope(out,fall(p,[d[0]*.75,d[1]*.35-.55,d[2]*.55+.1],.74+r()*.10+back*.08,8,.44,.022,r),.0125,.0110,.4+r()*.6,true,4);}},
 // Cornrows: from the hairline over the top and down to the nape, tight to the scalp, with a little tail on each.
 rows(out,r){for(let i=0;i<12;i++){const u=(i-5.5)/5.5,pts=[];for(let k=0;k<=22;k++){const a=1.45-k/22*3.35,x=u*(.86-.10*abs(a)),q=sqrt(max(0,1-x*x)),p=skull([x,sin(a)*q,cos(a)*q],.010);if(grows(...p,-.02))pts.push(p);}if(pts.length>4){rope(out,pts,.0235,.0225,0,false,6);const e=pts.at(-1);rope(out,fall(e,[u*.1,-.25,-1],.12+r()*.06,3,.3,.02,r),.018,.012,.4+r()*.4,true,4);}}},
 // Everything pulled back to one place, then down.
 pony(out,r){const tie=skull([0,-.93,.42],.05);MAKE.pulled(out,tie);for(let i=0;i<17;i++){const a=i*2.4,k=.028*sqrt(i/17);rope(out,fall([tie[0]+cos(a)*k,tie[1]-.01,tie[2]+sin(a)*k],[cos(a)*.35,-1,.25+sin(a)*.3],.62+r()*.12,8,.30,.03,r),.0150,.0115,.5+r()*.5,true,4);}},
 bun(out,r){const tie=skull([0,-.80,.70],.05);MAKE.pulled(out,tie);for(let i=0;i<9;i++){const pts=[],a0=i/9*PI*2,tilt=.5+.5*(i%3);for(let k=0;k<=8;k++){const g=k/8*PI*1.35+a0,q=.060;pts.push([tie[0]+cos(g)*q*cos(tilt)+sin(a0)*.018,tie[1]-.045+sin(g)*q*.8,tie[2]+.035+sin(g+tilt)*q*.72]);}rope(out,pts,.024,.020,0,false,5);}},
 pulled(out,tie){for(let i=0;i<30;i++){const a=(i+.5)/30*PI*2;const pts=[];for(let k=0;k<=9;k++){const t=k/9,d=unit([sin(a)*(1-t)*1.+tie[0]*t,(cos(a)*.98*(1-t))+(tie[1]-CY)/RY*t,(.32+.30*max(0,cos(a)))*(1-t)+(tie[2]-CZ)/RZ*t]),p=skull(d,.004+.012*t);if(grows(...p,-.005))pts.push(p);}if(pts.length>3)rope(out,pts,.0215,.014,0,false,4);}},
};
const WEAVE={locs:3,shortlocs:3,twists:2,braids:1,rows:1,pony:1,bun:2},grown=new Map();
export const ROPES=['','locs','shortlocs','twists','braids','rows','pony','bun'];
export const weaveOf=id=>WEAVE[id]||3;
// Ten numbers a point: where, which way it faces, how far down the rope, how far round it, how long in feet, how loose.
export function strandsOf(id){if(!MAKE[id])return null;if(!grown.has(id)){const out=[];MAKE[id](out,roll(97+id.length*31));grown.set(id,new Float32Array(out));}return grown.get(id);}
