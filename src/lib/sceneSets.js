// Rooms for the cutscenes: the press room, the locker room, the tunnel and the stage. Built out of the same shapes as the
// arenas, in the team's colors, around center court (x 25, y 47).
import {dim,paint,shapes} from './shapes.js';
const {PI,sin,cos}=Math,glowing=(c,k)=>[c[0]*k,c[1]*k,c[2]*k,3],X=25,Y=47,TAU=PI*2;
// Four walls, a floor and a ceiling you see from the inside.
function room(s,{w=17,d=14,h=12.5,wall,floor,top=[.05,.05,.06,1],skirt}){
 const [a,b,c,e]=[X-w,X+w,Y-d,Y+d];s.quad([a,c,.02],[b,c,.02],[b,e,.02],[a,e,.02],floor);s.quad([a,c,h],[a,e,h],[b,e,h],[b,c,h],top);
 s.quad([b,c,0],[a,c,0],[a,c,h],[b,c,h],wall);s.quad([a,e,0],[b,e,0],[b,e,h],[a,e,h],dim(wall,.8));s.quad([a,c,0],[a,e,0],[a,e,h],[a,c,h],dim(wall,.9));s.quad([b,e,0],[b,c,0],[b,c,h],[b,e,h],dim(wall,.9));
 if(skirt){s.quad([b,c+.05,0],[a,c+.05,0],[a,c+.05,.55],[b,c+.05,.55],skirt);s.quad([a+.05,c,0],[a+.05,e,0],[a+.05,e,.55],[a+.05,c,.55],skirt);s.quad([b-.05,e,0],[b-.05,c,0],[b-.05,c,.55],[b-.05,e,.55],skirt);}
}
const chair=(s,x,y,back,color=[.1,.1,.12,1])=>{s.box(x-.8,x+.8,y-.75,y+.75,1.5,1.62,color);s.box(x-.8,x+.8,back>0?y+.68:y-.78,back>0?y+.78:y-.68,2.1,3.7,color);for(const [i,j] of [[-1,-1],[1,-1],[-1,1],[1,1]])s.post([x+i*.7,y+j*.66,0],[x+i*.7,y+j*.66,1.5],.05,.05,[.5,.5,.55,1],5);};
// The table with the microphones, and the wall everybody stands in front of.
export function pressRoom(main,trim){
 const s=shapes(),m=paint(main),t=paint(trim),wall=dim(m,.42);room(s,{wall,floor:[.13,.13,.15,1],skirt:dim(m,.2)});
 for(let i=0;i<9;i++)for(let j=0;j<4;j++){const x=X-12+i*3,z=2.2+j*2.3,on=(i+j)%2;s.quad([x+.75,Y-13.9,z-.42],[x-.75,Y-13.9,z-.42],[x-.75,Y-13.9,z+.42],[x+.75,Y-13.9,z+.42],on?dim(t,.72):dim(m,.95));if(on)s.quad([x+.3,Y-13.88,z-.16],[x-.3,Y-13.88,z-.16],[x-.3,Y-13.88,z+.16],[x+.3,Y-13.88,z+.16],dim(m,.7));}
 s.box(X-5.4,X+5.4,Y-9.6,Y-7.2,2.42,2.56,[.2,.2,.23,1],[.24,.24,.27,1]);s.quad([X-5.4,Y-7.18,0],[X+5.4,Y-7.18,0],[X+5.4,Y-7.18,2.45],[X-5.4,Y-7.18,2.45],dim(m,.8));s.quad([X-5.4,Y-7.16,1.95],[X+5.4,Y-7.16,1.95],[X+5.4,Y-7.16,2.2],[X-5.4,Y-7.16,2.2],t);s.box(X-5.42,X-5.38,Y-9.6,Y-7.2,0,2.45,dim(m,.6));s.box(X+5.38,X+5.42,Y-9.6,Y-7.2,0,2.45,dim(m,.6));
 for(const [x,lean] of [[-.5,.25],[.15,-.1],[.7,-.35]]){s.post([X+x+lean*2,Y-7.7,2.56],[X+x,Y-8.6,3.45],.035,.03,[.1,.1,.11,1],5);s.ball(X+x,Y-8.7,3.55,.12,.16,.12,[.16,.16,.18,1]);s.ball(X+lean*2+x,Y-7.7,2.58,.2,.2,.05,[.1,.1,.11,1]);}
 for(const x of [-3.2,2.9]){s.post([X+x,Y-8.2,2.56],[X+x,Y-8.2,3.15],.13,.13,[.75,.82,.9,1]);s.post([X+x,Y-8.2,3.15],[X+x,Y-8.2,3.25],.07,.07,t);}
 for(const x of [-9,0,9])s.box(X+x-2.6,X+x+2.6,Y-3,Y-2.2,12.2,12.45,[1.5,1.5,1.45,3]);for(const [x,y] of [[-5.6,3.6],[-.4,4.8],[5.2,3.4]])chair(s,X+x,Y+y,1);return s.list;
}
// Wooden stalls on three sides, a jersey hanging in every one, and a ring of light over the middle.
export function lockerRoom(main,trim){
 const s=shapes(),m=paint(main),t=paint(trim),wood=[.3,.21,.14,1],dark=[.12,.085,.06,1];room(s,{w:16,d:15,h:12,wall:[.16,.15,.17,1],floor:[.1,.1,.115,1],skirt:dim(m,.5)});
 const stall=(x,y,turn)=>{s.at(x,y,0,turn);s.box(-1.7,-1.55,0,2.3,0,8.4,wood);s.box(1.55,1.7,0,2.3,0,8.4,wood);s.box(-1.7,1.7,0,2.3,8.3,8.5,wood);s.box(-1.7,1.7,0,.12,0,8.4,dark);s.box(-1.55,1.55,.1,2.2,6.9,7.02,wood);s.box(-1.55,1.55,.1,2.7,1.45,1.65,wood,dim(m,.75));s.quad([-.85,1.1,3.3],[.85,1.1,3.3],[.8,1.1,6],[-.8,1.1,6],m);s.quad([-.4,1.13,4],[.4,1.13,4],[.4,1.13,5.1],[-.4,1.13,5.1],t);s.box(-1.4,1.4,2.18,2.3,8.05,8.25,[1.25,1.15,.95,3]);s.at(0,0,0,0);};
 for(let i=-4;i<=4;i++)stall(X+i*3.5,Y-14.9,0);for(let i=-3;i<=2;i++){stall(X-15.9,Y+i*3.5,-PI/2);stall(X+15.9,Y+i*3.5,PI/2);}
 for(let i=0;i<40;i++){const a=i/40*TAU,b=(i+1)/40*TAU,p=(q,r,z)=>[X+cos(q)*r,Y+sin(q)*r*.9,z];s.quad(p(a,7,11.6),p(b,7,11.6),p(b,7.7,11.6),p(a,7.7,11.6),[1.7,1.65,1.55,3]);s.tri(p(a,0,.03),p(a,5.2,.03),p(b,5.2,.03),dim(m,.62));s.quad(p(a,5.2,.035),p(a,5.6,.035),p(b,5.6,.035),p(b,5.2,.035),dim(t,.8));}
 return s.list;
}
// The way out to the floor. It runs from y 98 to y 138 and the court is at the end of it.
export function tunnel(main,trim){
 const s=shapes(),m=paint(main),t=paint(trim),wall=[.13,.13,.15,1],a=X-6.5,b=X+6.5,near=99,far=140,h=10.5;
 s.quad([a,near,.03],[b,near,.03],[b,far,.03],[a,far,.03],[.09,.09,.105,1]);s.quad([a,near,h],[a,far,h],[b,far,h],[b,near,h],[.05,.05,.06,1]);s.quad([a,near,0],[a,far,0],[a,far,h],[a,near,h],wall);s.quad([b,far,0],[b,near,0],[b,near,h],[b,far,h],wall);s.quad([a,far,0],[b,far,0],[b,far,h],[a,far,h],[.04,.04,.05,1]);
 for(const [x,k] of [[a+.06,1],[b-.06,-1]]){const q=(y0,y1,z0,z1,c)=>k>0?s.quad([x,y0,z0],[x,y1,z0],[x,y1,z1],[x,y0,z1],c):s.quad([x,y1,z0],[x,y0,z0],[x,y0,z1],[x,y1,z1],c);q(near,far,3.1,4.9,dim(m,.85));q(near,far,4.95,5.12,glowing(t,1.15));q(near,far,2.86,3.04,glowing(t,1.15));for(let y=near+3;y<far;y+=8)q(y,y+4.2,6,9.4,dim(m,.35));}
 for(let y=near+3;y<far;y+=6)s.box(X-3.2,X+3.2,y,y+.7,h-.2,h-.05,[1.35,1.35,1.4,3]);
 for(const x of [a-3,b])s.box(x,x+3,near-.6,near,0,h+2.5,dim(m,.5));s.box(a-3,b+3,near-.6,near,h,h+3,dim(m,.7));s.quad([b+3,near-.62,h+.9],[a-3,near-.62,h+.9],[a-3,near-.62,h+1.3],[b+3,near-.62,h+1.3],glowing(t,1.2));return s.list;
}
// A stage in the middle of a dark building: a wall of screens in one color, a stand to talk from, curtains.
export function bigStage(main,trim,seed=3){
 const s=shapes(),m=paint(main),t=paint(trim);let r=seed;const dice=()=>{r=r*16807%2147483647;return r/2147483647;};s.quad([X-24,Y-10,.02],[X+24,Y-10,.02],[X+24,Y+10,.02],[X-24,Y+10,.02],[.05,.05,.06,1]);s.box(X-24,X+24,Y+9.6,Y+10,0,.24,glowing(m,.9));
 for(let i=0;i<14;i++)for(let j=0;j<6;j++){const x=X-17.5+i*2.5,z=.6+j*2.5,k=.22+dice()*.3+(Math.abs(i-6.5)+j*.8<4.6?.32:0),c=dice()<.1?t:m;s.quad([x+2.42,Y-9.4,z],[x,Y-9.4,z],[x,Y-9.4,z+2.42],[x+2.42,Y-9.4,z+2.42],glowing(c,k));}
 for(const k of [-1,1])for(let i=0;i<6;i++){const x=X+k*(18.6+i*1.1);s.box(x-.55,x+.55,Y-9.6+(i%2)*.5,Y-9+(i%2)*.5,0,18,dim(m,.16+.05*(i%2)));}
 s.box(X-7.6,X-5.2,Y-3.4,Y-2.2,0,3.7,[.12,.12,.14,1],[.2,.2,.22,1]);s.quad([X-7.4,Y-2.18,1.3],[X-5.4,Y-2.18,1.3],[X-5.4,Y-2.18,3.1],[X-7.4,Y-2.18,3.1],glowing(m,.75));s.post([X-6.4,Y-2.8,3.7],[X-6.4,Y-3.2,4.55],.03,.03,[.1,.1,.11,1],5);s.ball(X-6.4,Y-3.26,4.6,.1,.13,.1,[.15,.15,.17,1]);return s.list;
}
// Chairs for the ones still waiting to hear their name.
export function greenRoom(){const s=shapes();s.quad([X-10,Y+13,.02],[X+10,Y+13,.02],[X+10,Y+27,.02],[X-10,Y+27,.02],[.07,.07,.085,1]);for(const x of [-3.4,0,3.4])chair(s,X+x,Y+19.8,-1,[.2,.18,.24,1]);s.post([X-1.7,Y+17.6,0],[X-1.7,Y+17.6,1.7],.12,.12,[.3,.3,.34,1]);s.ball(X-1.7,Y+17.6,1.75,1.1,1.1,.06,[.25,.24,.29,1],12);return s.list;}
// The ring itself, big enough to hold over your head: a gold band standing on a dark base.
export function trophy(){
 const s=shapes(),gold=[1.05,.78,.26,1],hot=[1.3,1.02,.42,1];s.post([0,0,0],[0,0,.34],.42,.38,[.1,.085,.075,1],14);s.post([0,0,.34],[0,0,.5],.3,.2,gold,14);const R=.56,r=.15,n=26,k=9,at=(i,j)=>{const a=i/n*TAU,b=j/k*TAU,d=[cos(a)*cos(b),sin(b),sin(a)*cos(b)];return [[cos(a)*(R+r*cos(b)),r*1.35*sin(b),1.16+sin(a)*(R+r*cos(b))],d];};
 for(let i=0;i<n;i++)for(let j=0;j<k;j++)for(const [a,b] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]){const [p,d]=at(a,b);s.list.push(...p,...d,...(j===4?hot:gold));}
 s.ball(0,0,1.95,.2,.2,.2,[.75,.95,1.2,1],6,4);return s.list;
}
