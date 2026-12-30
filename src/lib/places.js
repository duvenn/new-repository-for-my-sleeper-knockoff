// The places you walk around in with other people: the park, the boardwalk, the rec and your own court. Where every court,
// spot and door is, in feet, and how somebody gets from one to the next. Nothing here touches the screen.
const {abs,cos,hypot,max,min,sin}=Math,clamp=(v,a,b)=>max(a,min(b,v));
export const WIDE=50,LONG=94;
export const lengthOf=c=>c.half?47:LONG;
// Every court is laid out the same way round, so a game on it needs no turning. x and y are its far left corner. `gate` is
// the side you walk up from, and that's where the spots are: your three on the left, theirs on the right.
export const PLACES={
 // Eight full courts around a big square. Winter from December to March, with the tree up until the first week of January.
 park:{name:'The Park',spawn:[0,50],bounds:[-216,-206,216,206],plaza:58,courts:[
  {id:'main',name:'Main Stage',x:-25,y:-180,each:3,to:21,gate:'south',stay:true,text:'Winner stays on. Every win in a row pays more.'},
  {id:'pine',name:'Evergreen',x:-137,y:-180,each:3,to:15,gate:'south',text:'Three on three, full court.'},
  {id:'candy',name:'Candy Lane',x:87,y:-180,each:3,to:15,gate:'south',text:'Three on three, full court.'},
  {id:'frost',name:'Frostbite',x:-190,y:-23.5,each:1,to:7,half:true,gate:'east',text:'One on one, half court. Your card against theirs.'},
  {id:'cocoa',name:'Cocoa Corner',x:140,y:-23.5,each:0,to:0,half:true,gate:'west',contest:true,text:'The three-point contest. Five racks, two deep balls.'},
  {id:'two',name:'Snowplow',x:-137,y:86,each:2,to:11,gate:'north',text:'Two on two, full court.'},
  {id:'pole',name:'North Pole',x:-25,y:86,each:5,to:21,gate:'north',text:'Five on five. Bring people.'},
  {id:'sleigh',name:'Sleigh Bells',x:87,y:86,each:3,to:15,gate:'north',text:'Three on three, full court.'}],
  extras:[{id:'gift',kind:'gift',name:'Santa',x:9,y:30,r:6.5}]},
 // Road to the Ring: the ocean at sunset, four courts on the sand, the rec on one side and your own place on the other.
 pier:{name:'The Boardwalk',spawn:[0,64],bounds:[-176,-150,176,104],plaza:34,courts:[
  {id:'main',name:'Sunset Court',x:-56,y:-140,each:3,to:21,gate:'south',stay:true,text:'Winner stays on. Every win in a row pays more.'},
  {id:'tide',name:'High Tide',x:6,y:-140,each:3,to:15,gate:'south',text:'Three on three, full court.'},
  {id:'palm',name:'Two Palms',x:-124,y:-140,each:2,to:11,gate:'south',text:'Two on two, full court.'},
  {id:'solo',name:'Lifeguard',x:74,y:-93,each:1,to:7,half:true,gate:'south',text:'One on one, half court.'}],
  doors:[{id:'rec',name:'The Rec',text:'Five on five, indoors, with whoever is here.',x:-86,y:34,r:7},{id:'home',name:'Your Court',text:'Your own gym. Shoot alone or have people over.',x:86,y:34,r:7}]},
 rec:{name:'The Rec',spawn:[0,70],bounds:[-84,-57,84,82],plaza:0,inside:true,courts:[
  {id:'one',name:'Court One',x:-68,y:-49,each:5,to:21,gate:'south',text:'Five on five, first to 21.'},
  {id:'two',name:'Court Two',x:18,y:-49,each:5,to:21,gate:'south',text:'Five on five, first to 21.'}],
  doors:[{id:'out',name:'Boardwalk',text:'Back outside.',x:0,y:80,r:5}]},
 home:{name:'Your Court',spawn:[0,62],bounds:[-40,-56,40,78],plaza:0,inside:true,courts:[
  {id:'home',name:'Your Court',x:-25,y:-49,each:5,to:15,gate:'south',any:true,text:'Your floor, your rules.'}],
  doors:[{id:'out',name:'Boardwalk',text:'Back outside.',x:0,y:77,r:4.5}]},
};
export const courtOf=(place,id)=>PLACES[place].courts.find(c=>c.id===id);
export const middleOf=c=>({x:c.x+WIDE/2,y:c.y+lengthOf(c)/2});
// Where you stand to get in a game. `each` can be less than the court has room for: your own court plays any size, on the
// same circles, starting from the middle.
export function spotsOf(c,each=c.each){
 const out=[],n=c.any?c.each:each,gap=n>3?4.7:6.4,first=n>3?3.2:n>1?4.4:6,len=lengthOf(c),OUT=7;
 for(const [team,way] of [['you',-1],['cpu',1]])for(let k=0;k<min(n,each);k++){const a=way*(first+k*gap),at=c.gate==='south'?[c.x+WIDE/2+a,c.y+len+OUT]:c.gate==='north'?[c.x+WIDE/2+a,c.y-OUT]:c.gate==='east'?[c.x+WIDE+OUT,c.y+len/2+a]:[c.x-OUT,c.y+len/2+a];out.push({x:at[0],y:at[1],team,k});}
 return out;
}
// The one spot at a court with nobody to play against.
export const deskOf=c=>c.gate==='west'?{x:c.x-7,y:c.y+lengthOf(c)/2}:c.gate==='east'?{x:c.x+WIDE+7,y:c.y+lengthOf(c)/2}:c.gate==='south'?{x:c.x+WIDE/2,y:c.y+lengthOf(c)+7}:{x:c.x+WIDE/2,y:c.y-7};
// Standing room beside a court, for somebody who just finished or who came by the map.
export const besideOf=c=>{const d=deskOf(c),out=7;return c.gate==='south'?{x:d.x,y:d.y+out}:c.gate==='north'?{x:d.x,y:d.y-out}:c.gate==='east'?{x:d.x+out,y:d.y}:{x:d.x-out,y:d.y};};
// The best place to watch a game from: the sideline, a little in front of half court.
export const watchFrom=c=>({x:c.x+WIDE+7,y:c.y+lengthOf(c)*.62,yaw:Math.PI/2});
export const onSlab=(c,x,y,pad=2.6)=>x>c.x-pad&&x<c.x+WIDE+pad&&y>c.y-pad&&y<c.y+lengthOf(c)+pad;
// ---- walking ----
export const JOG=11.5,RUN=19;
export const createWalker=(place,random=Math.random)=>{const p=PLACES[place];return {x:p.spawn[0]+(random()-.5)*(p.inside?14:22),y:p.spawn[1]+(random()-.5)*4,vx:0,vy:0,fx:0,fy:-1,near:null,t:0};};
// Out of a box by the shortest way.
const push=(x,y,x0,y0,x1,y1)=>{if(x<=x0||x>=x1||y<=y0||y>=y1)return [x,y];const l=x-x0,r=x1-x,t=y-y0,b=y1-y,m=min(l,r,t,b);return m===l?[x0,y]:m===r?[x1,y]:m===t?[x,y0]:[x,y1];};
// Keeps anybody (you or somebody you see) out of walls, trees and courts with a game on.
export function settle(place,x,y,{solids=[],busy=null}={}){
 const p=PLACES[place],[x0,y0,x1,y1]=p.bounds;x=clamp(x,x0,x1);y=clamp(y,y0,y1);
 for(const s of solids){if(s.length===3){const d=hypot(x-s[0],y-s[1]),r=s[2]+.9;if(d<r){const q=r/(d||.01);x=s[0]+(x-s[0])*q;y=s[1]+(y-s[1])*q;}}else [x,y]=push(x,y,s[0]-.9,s[1]-.9,s[2]+.9,s[3]+.9);}
 if(busy)for(const c of p.courts)if(busy.has(c.id))[x,y]=push(x,y,c.x-2.8,c.y-3.4,c.x+WIDE+2.8,c.y+lengthOf(c)+3.4);
 return [x,y];
}
// stick: {x, y, far} the way the screen sees it. yaw turns it to the way you're looking.
export function stepWalker(me,dt,stick,yaw,place,{solids=[],busy=null,still=false,each=null}={}){
 if(!(dt>0))return me;me.t+=dt;const k=min(1,hypot(stick.x||0,stick.y||0)),c=cos(yaw),s=sin(yaw),x=(stick.x||0)*c+(stick.y||0)*s,y=-(stick.x||0)*s+(stick.y||0)*c,l=hypot(x,y)||1,top=still||k<.12?0:(stick.far?RUN:JOG)*k,ax=x/l*top-me.vx,ay=y/l*top-me.vy,a=hypot(ax,ay),lim=(top?52:64)*dt;
 me.vx+=a>lim?ax/a*lim:ax;me.vy+=a>lim?ay/a*lim:ay;const [nx,ny]=settle(place,me.x+me.vx*dt,me.y+me.vy*dt,{solids,busy});
 // Walking into something stops you instead of jogging on the spot.
 const mx=(nx-me.x)/dt,my=(ny-me.y)/dt;if(hypot(mx,my)<hypot(me.vx,me.vy)*.6){me.vx=mx;me.vy=my;}me.x=nx;me.y=ny;const v=hypot(me.vx,me.vy);if(v>1){me.fx=me.vx/v;me.fy=me.vy/v;}
 me.near=nearOf(place,me.x,me.y,busy,each);return me;
}
// What you're standing at: a spot, a door, or something to do.
export function nearOf(place,x,y,busy=null,each=null){
 const p=PLACES[place];let best=null,d0=1e9;
 for(const c of p.courts){if(abs(x-c.x-25)>70||abs(y-c.y-47)>100)continue;const list=c.contest?[{...deskOf(c),team:null,k:0}]:spotsOf(c,c.any&&each?each:c.each);for(const s of list){const d=hypot(s.x-x,s.y-y);if(d<2.7&&d<d0){d0=d;best={kind:busy?.has(c.id)?'busy':c.contest?'contest':'spot',court:c.id,team:s.team,k:s.k};}}
  if(!best&&busy?.has(c.id)&&onSlab(c,x,y,16))best={kind:'busy',court:c.id};}
 for(const q of [...(p.doors||[]),...(p.extras||[])]){const d=hypot(q.x-x,q.y-y);if(d<(q.r||4.5)&&d<d0){d0=d;best={kind:q.kind||'door',id:q.id};}}
 return best;
}
// ---- what a run is worth ----
export const RANKS=[[0,'New face'],[60,'Regular'],[180,'Problem'],[420,'Neighborhood name'],[900,'Park favorite'],[1800,'Landlord'],[3200,'Folk hero'],[5200,'Untouchable']];
export const rankOf=rep=>{let i=0;while(i<RANKS.length-1&&rep>=RANKS[i+1][0])i++;const [from,name]=RANKS[i],next=RANKS[i+1];return {name,level:i+1,next:next?.[1]||null,part:next?(rep-from)/(next[0]-from):1,left:next?next[0]-rep:0};};
export const blankPark=()=>({rep:0,streak:0,best:0,wins:0,losses:0,cart:0});
export const cleanPark=raw=>{const n=(v,m=1e6)=>max(0,min(m,Math.floor(Number(v)||0)));return {rep:n(raw?.rep),streak:n(raw?.streak,999),best:n(raw?.best,999),wins:n(raw?.wins),losses:n(raw?.losses),cart:n(raw?.cart)};};
// Real people are worth more than a crew the CPU runs. `people` is how many of the ten (or six, or four) were real.
export function repFor(court,won,streak,people=1){const real=min(4,max(0,people-1));return won?(court.stay?14+min(10,streak)*3:court.each===1?12:court.each===5?18:12)+real*6:3+real;}
export function settlePark(park,court,won,people=1){const now={...blankPark(),...park},streak=court.stay?won?now.streak+1:0:now.streak,rep=repFor(court,won,now.streak,people);return {park:{...now,wins:now.wins+(won?1:0),losses:now.losses+(won?0:1),streak,best:max(now.best,streak),rep:now.rep+rep},rep};}
export const payFor=(court,won,streak,people=1)=>Math.round(((court.stay?260+min(9,streak)*110:court.each===1?220:court.each===5?320:220)+(people>1?160:0))*(won?1:.15));
const CREWS=['Corner Store','Night Shift','No Hesi','The Uncles','Rim Service','Fourth Floor','Lunch Break','East Side','Bus Stop','Old Heads','The Cousins','Water Fountain','Double Rims','Chain Nets'];
// Who the CPU brings when nobody real wants it. The longer you hold the main court, the better they get.
export function crewFor(court,streak=0,random=Math.random){const k=court.stay?min(9,streak):2,rating=76+k*2.4;return {name:CREWS[Math.floor(random()*CREWS.length)],rating:Math.round(rating),sharp:clamp(.22+k*.075,.1,.94)};}
