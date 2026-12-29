// What goes on in the park: where you're walking, the games on the courts, the people on the paths, and what each court
// is for. Nothing here touches the screen.
import {createCourt,stepCourt,holder} from './court.js';
import {PARK,courtSpot} from './venues.js';
const {sin,cos,min,max,hypot,floor,PI}=Math,clamp=(v,a,b)=>max(a,min(b,v));
// ---- what each court is for ----
export const RUNS={
 main:{name:'Main court',text:'Three on three to 21. Win and you stay on, and it pays more every time.',slots:['PG','SF','C'],target:21,streak:true},
 east:{name:'East court',text:'A quick run. Three on three, first to 11.',slots:['PG','SF','C'],target:11},
 west:{name:'West court',text:'One on one with your best player, first to 7.',one:true,target:7},
 north:{name:'Back court',text:'The three-point contest.',contest:true},
 south:{name:'Pond court',text:'Play somebody real, online.',online:true},
};
export const RANKS=[[0,'New face'],[60,'Regular'],[180,'Problem'],[420,'Neighborhood name'],[900,'Park favorite'],[1800,'Landlord']];
export const rankOf=rep=>{let i=0;while(i<RANKS.length-1&&rep>=RANKS[i+1][0])i++;const [from,name]=RANKS[i],next=RANKS[i+1];return {name,level:i+1,next:next?.[1]||null,part:next?(rep-from)/(next[0]-from):1,left:next?next[0]-rep:0};};
export const blankPark=()=>({rep:0,streak:0,best:0,wins:0,losses:0,cart:0});
export const cleanPark=raw=>{const n=(v,m=1e6)=>Math.max(0,Math.min(m,Math.floor(Number(v)||0)));return {rep:n(raw?.rep),streak:n(raw?.streak,999),best:n(raw?.best,999),wins:n(raw?.wins),losses:n(raw?.losses),cart:n(raw?.cart)};};
const CREWS=['Corner Store','Night Shift','No Hesi','The Uncles','Rim Service','Fourth Floor','Lunch Break','East Side','Bus Stop','Old Heads','The Cousins','Water Fountain','Double Rims','Chain Nets'];
// Who's waiting for you. The longer you hold the main court the better they get.
export function crewFor(run,streak=0,random=Math.random){const k=run.streak?min(9,streak):run.one?min(6,floor(streak/2)):2,rating=76+k*2.4;return {name:CREWS[floor(random()*CREWS.length)],rating:Math.round(rating),sharp:clamp(.22+k*.075,.1,.94),reward:run.streak?260+k*110:run.one?220:200,id:'park'};}
export const repFor=(run,won,streak)=>won?(run.streak?14+min(10,streak)*3:run.one?12:10):3;
// Settles a park game. The streak only lives on the main court.
export function settlePark(park,run,won){const now={...blankPark(),...park},streak=run.streak?won?now.streak+1:0:now.streak;return {...now,wins:now.wins+(won?1:0),losses:now.losses+(won?0:1),streak,best:max(now.best,streak),rep:now.rep+repFor(run,won,now.streak)};}
// ---- walking around ----
export const nextSpot=c=>c.turn?{x:25+c.x,y:42+c.y}:{x:25+c.x,y:51.5+c.y};
export const CART={x:44,y:88.5};
export function createWorld({cards=[],random=Math.random,solids=[]}={}){
 const people=Array.from({length:7},(_,i)=>{const p={x:-60+random()*180,y:58+random()*9,vx:0,vy:0,wait:random()*3,to:null,pose:null};p.to=aimFor(random,i);return p;});
 // Not everybody walks in on the same square foot.
 return {me:{x:PARK.spawn[0]+(random()-.5)*13,y:PARK.spawn[1]+random()*6,vx:0,vy:0,fx:0,fy:-1},people,games:new Map(),cards,random,solids,near:null,t:0};
}
const aimFor=random=>{const r=random();return r<.62?{x:-86+random()*224,y:56+random()*12}:r<.82?{x:20+random()*8,y:62+random()*76}:{x:14+random()*20,y:64+random()*16};};
const blocked=(x,y)=>PARK.courts.some(c=>{const y0=c.turn?47+c.y:c.y,x0=c.x;return x>x0-3.5&&x<x0+53.5&&y>y0-4&&y<y0+(c.turn?47:47);});
// The two courts closest to you have a game on. Everybody else is out of sight anyway.
export const liveCourts=(w,many=2)=>PARK.courts.map((c,i)=>({c,i,d:hypot(courtSpot(c).x-w.me.x,courtSpot(c).y-w.me.y)})).filter(q=>q.d<120).sort((a,b)=>a.d-b.d).slice(0,many);
export function gameOn(w,i){
 let g=w.games.get(i);if(g&&g.s.phase!=='over')return g;if(g&&(g.rest=(g.rest||0)+1)<150)return g;if(w.cards.length<8)return null;const used=new Set(),take=()=>{let card;do card=w.cards[floor(w.random()*w.cards.length)];while(used.has(card.player.id)&&used.size<w.cards.length);used.add(card.player.id);return card;},one=PARK.courts[i].id==='west',n=one?1:3;
 g={s:createCourt({you:Array.from({length:n},take),cpu:Array.from({length:n},take),target:one?7:21,sharp:.55,mateSharp:.55,random:w.random}),heard:0,rest:0};if(!w.games.has(i))for(let k=0;k<900;k++)stepCourt(g.s,1/20,null);g.heard=g.s.events.length;w.games.set(i,g);return g;
}
// stick: {x, y, far} the way the screen sees it. yaw turns it to the way you're looking.
export function stepWorld(w,dt,stick,yaw=0,busy=false){
 if(!(dt>0))return w;w.t+=dt;const m=w.me,k=min(1,hypot(stick.x||0,stick.y||0)),c=cos(yaw),s=sin(yaw),x=(stick.x||0)*c+(stick.y||0)*s,y=-(stick.x||0)*s+(stick.y||0)*c,top=busy?0:(stick.far?15.5:10.5)*k,l=hypot(x,y)||1,ax=(k>.12?x/l*top:0)-m.vx,ay=(k>.12?y/l*top:0)-m.vy,a=hypot(ax,ay),lim=46*dt;
 m.vx+=a>lim?ax/a*lim:ax;m.vy+=a>lim?ay/a*lim:ay;let nx=m.x+m.vx*dt,ny=m.y+m.vy*dt;const [x0,y0,x1,y1]=PARK.bounds;nx=clamp(nx,x0,x1);ny=clamp(ny,y0,y1);
 // Trees and benches push back. You can walk across a court, but nobody's going to stop their game for you.
 for(const [sx,sy,r] of w.solids){const d=hypot(nx-sx,ny-sy);if(d<r+.9){const q=(r+.9)/(d||.1);nx=sx+(nx-sx)*q;ny=sy+(ny-sy)*q;}}m.x=nx;m.y=ny;const v=hypot(m.vx,m.vy);if(v>1){m.fx=m.vx/v;m.fy=m.vy/v;}
 for(const p of w.people){p.wait-=dt;const dx=p.to.x-p.x,dy=p.to.y-p.y,d=hypot(dx,dy);if(p.wait>0||d<1.4){p.vx*=.86;p.vy*=.86;if(p.wait<=0){p.wait=1.5+w.random()*6;p.to=aimFor(w.random);if(blocked(p.to.x,p.to.y))p.to.y=62;}}else{const sp=4.3,near=hypot(p.x-m.x,p.y-m.y);let gx=dx/d*sp,gy=dy/d*sp;if(near<3.2){gx+=(p.x-m.x)/near*3;gy+=(p.y-m.y)/near*3;}p.vx+=(gx-p.vx)*min(1,dt*4);p.vy+=(gy-p.vy)*min(1,dt*4);}p.x+=p.vx*dt;p.y+=p.vy*dt;}
 let near=null;PARK.courts.forEach((q,i)=>{const at=nextSpot(q);if(hypot(at.x-m.x,at.y-m.y)<4.2)near={kind:'court',id:q.id,i};});if(hypot(CART.x-m.x,CART.y-m.y)<5.5)near={kind:'cart'};w.near=near;return w;
}
export function stepGames(w,dt,many=2){const out=[];for(const {c,i} of liveCourts(w,many)){const g=gameOn(w,i);if(!g)continue;if(g.s.phase!=='over')stepCourt(g.s,dt,null);out.push({c,i,g});}return out;}
// A spot on a court, in park feet.
export const onCourt=(c,x,y)=>c.turn?{x:50-x+c.x,y:94-y+c.y}:{x:x+c.x,y:y+c.y};
export const ballOn=s=>({...s.ball,has:holder(s)?.id});
export {PI};
