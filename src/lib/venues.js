// The places you play indoors: the arena and the 3s court. Each one is a list of shapes, where the fans are, and the
// light. arena.js draws them. Feet everywhere, basket at the top (x 25, y 5.3). Everywhere you walk is in worldVenues.js.
import {dim,paint,shapes} from './shapes.js';
const {sin,cos,floor,PI}=Math;
const dice=(seed=5)=>()=>{seed=seed*16807%2147483647;return seed/2147483647;};
// Where each team sits along the left side: from here to here.
export const BENCH=[[19,38.6],[55.4,75]];
const min2=(a,b)=>a<b?a:b,max2=(a,b)=>a>b?a:b;
// ---- the arena ----
// Two decks with a ribbon of light between them, a row of chairs on the floor, the scorer's table, and a roof full of
// lamps and banners. The near end is its own piece, because that's where the camera usually stands.
export function arenaVenue(tone,{light=false,tv=false}={}){
 const r=dice(7),s=shapes(),near=shapes(),roof=shapes(),crowd=[],nearCrowd=[],glow=paint(tone.glow),conc=[.115,.105,.14,1],riser=[.075,.068,.095,1],fan=()=>{const v=r();return v<.38?0:v<.5?1:2+floor(r()*6);},LOW=light?7:9,HIGH=light?0:6,rise=1.55,run=2.55,side=12.5,back=15,NY=108,GAP=5.5;
 // One seat: where, which way it faces, and who is in it. A few are always empty.
 const seat=(list,x,y,z,a,own)=>{list.push(x,y,z,a,r(),own??fan(),0,r()<.045?2:0);};
 // One stand along a wall. `line` says where the front of it is and which way it climbs.
 const stand=(to,groups,axis,front,way,a,b)=>{const step=light?2.6:1.72,turn=axis==='x'?way>0?PI:0:way>0?-PI/2:PI/2;let z=1.7,at=front;
  for(const deck of [LOW,HIGH]){const low=[],rest=[];if(deck)groups.push({list:low},{list:rest});for(let i=0;i<deck;i++){const x0=at+way*i*run,x1=x0+way*run,tint=dim(conc,1-i*.012),q=(u,v,h)=>axis==='x'?[u,v,h]:[v,u,h];to.quad(q(x0,a,z),q(x0,b,z),q(x1,b,z),q(x1,a,z),tint);to.quad(q(x0,a,z-rise),q(x0,b,z-rise),q(x0,b,z),q(x0,a,z),riser);for(let u=a+r()*step;u<b;u+=step){if((floor((u+400)/22)+i*0)%1===0&&((u+400)%27)<2.4)continue;const list=deck===LOW&&i<3?low:rest;axis==='x'?seat(list,x0+way*run*.62,u,z,turn):seat(list,u,x0+way*run*.62,z,turn);}z+=rise;}at+=way*(deck*run);if(deck===LOW&&HIGH){z+=GAP;at+=way*1.5;const x=at-way*1.5,q=(u,v,h)=>axis==='x'?[u,v,h]:[v,u,h];to.quad(q(x,a,z-GAP-rise),q(x,b,z-GAP-rise),q(x,b,z-rise),q(x,a,z-rise),[.05,.046,.066,1]);to.quad(q(x-way*.06,a,z-GAP+.4),q(x-way*.06,b,z-GAP+.4),q(x-way*.06,b,z-GAP+.75),q(x-way*.06,a,z-GAP+.75),[glow[0]*1.7,glow[1]*1.7,glow[2]*1.7,3]);}}};
 stand(s,crowd,'x',-side,-1,-back,NY+14);if(!tv)stand(s,crowd,'x',50+side,1,-back,NY+14);stand(s,crowd,'y',-back,-1,-side,50+side);stand(near,nearCrowd,'y',NY+1,1,-side,50+side);
 // On the floor: chairs with people in them, the benches in team colors, and the table.
 // The benches are left open: arena people fill them (see bench.js).
 const court=[];for(const x of tv?[-8.9]:[-8.9,58.9])for(let y=1;y<93;y+=light?3.2:2.15){if(x<0&&(y>42&&y<52||y>BENCH[0][0]-2.2&&y<BENCH[0][1]+2.2||y>BENCH[1][0]-2.2&&y<BENCH[1][1]+2.2))continue;seat(court,x,y,0,x<0?0:PI);}
 s.box(-9.4,-7.6,42.4,51.6,0,2.5,[.07,.065,.09,1],[.14,.13,.18,1]);s.quad([-7.55,42.4,.2],[-7.55,51.6,.2],[-7.55,51.6,2.4],[-7.55,42.4,2.4],[glow[0]*1.3,glow[1]*1.3,glow[2]*1.3,3]);
 // Chairs for the two teams, in their own colors.
 for(const [from,to] of BENCH){const n=light?4:8,tone1=dim(paint(tone.fans||tone.paint),.5);for(let k=0;k<n;k++){const y=from+(to-from)*(k+.5)/n,x=-8.9;s.box(x-.55,x+.95,y-.72,y+.72,1.4,1.58,tone1,dim(tone1,1.2)).box(x-.8,x-.6,y-.72,y+.72,1.5,3.2,tone1);for(const [a,b] of [[-.4,-.6],[-.4,.6],[.8,-.6],[.8,.6]])s.box(x+a-.06,x+a+.06,y+b-.06,y+b+.06,0,1.4,[.32,.32,.36,1]);}s.box(-9.9,-9.6,from-1,to+1,0,.5,dim(tone1,.6));}
 // Towels and water, because somebody always leaves them there.
 for(const [from,to] of BENCH)for(let k=0;k<4;k++){const y=from+2+k*(to-from-3)/3.4,x=-7.3+(k%2)*.3;s.post([x,y,0],[x,y,.62],.11,.11,[.25,.55,.95,1],6);if(k%2)s.box(x-.5,x+.1,y+.4,y+1.1,0,.09,[.93,.93,.95,1]);}
 // The scorer's table: five people, their screens, and the arrow.
 for(let i=0;i<5;i++){const y=43.5+i*1.75;court.push(-10.6,y,0,0,r(),6,0,0);if(i%2===0)s.box(-9.1,-8.9,y-.55,y+.55,2.5,3.3,[.05,.05,.06,1]).box(-9.2,-9.1,y-.5,y+.5,2.55,3.25,[.55,.7,.95,3]);}
 // People with cameras behind each basket.
 for(const [row,y,a] of [[court,-8.8,PI/2],[null,102.8,-PI/2]])for(const x of [4,8.5,13,37,41.5,46]){const list=row||(nearCrowd.sit??=[]);list.push(x,y,-.55,a,r(),6+floor(r()*2),0,0);const at=y+(a>0?1.25:-1.25),to=row?s:near;to.box(x-.28,x+.28,min2(at,at+(a>0?.5:-.5)),max2(at,at+(a>0?.5:-.5)),3.0,3.45,[.06,.06,.07,1]).post([x,at,3.2],[x,at+(a>0?.95:-.95),3.2],.16,.2,[.1,.1,.12,1],7);}
 crowd.push({list:court});if(nearCrowd.sit)nearCrowd.push({list:nearCrowd.sit,chairs:false});
 // The roof: a truss, rows of lamps and what the team has won.
 const steel=[.1,.1,.125,1];for(const y of [6,28,66,88]){roof.box(-14,64,y-.35,y+.35,39,39.7,steel);for(let x=-10;x<=60;x+=5)roof.box(x-.9,x+.9,y-.6,y+.6,38.5,38.95,[1.6,1.55,1.45,3]);}for(const x of [-10,12,38,60])roof.box(x-.3,x+.3,-6,100,39.6,40.2,steel);
 const cloth=paint(tone.fans||tone.paint);for(let i=0;i<8;i++){const x=-7+i*8.4;roof.box(x,x+4.6,-9.1,-9,27,34.5,dim(cloth,.92));roof.box(x+.5,x+4.1,-8.98,-8.95,33.2,33.5,[.92,.92,.95,1]);roof.box(x+1.1,x+3.5,-8.98,-8.95,29.4,31.8,[.92,.92,.95,1]);}
 // Screens: the boards along the floor and the big one over center court.
 const ads=[[[-side+.25,NY+14,2.4],[-side+.25,-back,2.4],[-side+.25,-back,.1],[-side+.25,NY+14,.1],7,1],...(tv?[]:[[[50+side-.25,-back,2.4],[50+side-.25,NY+14,2.4],[50+side-.25,NY+14,.1],[50+side-.25,-back,.1],7,1]]),[[-side,-back+.25,2.4],[50+side,-back+.25,2.4],[50+side,-back+.25,.1],[-side,-back+.25,.1],3,1]],nearAds=[[[50+side,NY+.8,2.4],[-side,NY+.8,2.4],[-side,NY+.8,.1],[50+side,NY+.8,.1],3,1]];
 const board=[[[14,40,38],[36,40,38],[36,40,29.5],[14,40,29.5]],[[36,54,38],[14,54,38],[14,54,29.5],[36,54,29.5]],[[36,40,38],[36,54,38],[36,54,29.5],[36,40,29.5]],[[14,54,38],[14,40,38],[14,40,29.5],[14,54,29.5]]].map(q=>[...q,1,1]);roof.box(13.6,36.4,39.6,54.4,38,38.6,steel).box(13.6,36.4,39.6,54.4,28.9,29.5,steel);for(const [x,y] of [[14,40],[36,40],[14,54],[36,54]])roof.post([x,y,38.6],[x,y,46],.12,.12,steel,4);
 return {solid:s.list,near:near.list,roof:roof.list,crowd,nearCrowd,ads,nearAds,board,fog:[.03,.026,.045,70,165],sun:[1.04,1.0,.94],sky:[.44,.43,.49],gloss:1,far:270,hoops:[{x:0,y:0,flip:false},{x:0,y:0,flip:true}],stand:'pro'};
}
// ---- the 3s court ----
// A black room, a cage around a full court, and people right up against it.
export function threesVenue(tone,{light=false}={}){
 const r=dice(11),s=shapes(),near=shapes(),roof=shapes(),crowd=[],nearCrowd=[],you=paint(tone.you,3),hot=k=>[you[0]*k,you[1]*k,you[2]*k,3],wall=[.055,.052,.068,1],pad=[.085,.08,.105,1],fan=()=>{const v=r();return v<.2?0:2+floor(r()*6);},END=118;
 // Walls with panels and strips of light, a low riser of people behind the cage on every side.
 s.quad([-21,-15,0],[71,-15,0],[71,-15,30],[-21,-15,30],wall);s.quad([-21,END,0],[-21,-15,0],[-21,-15,30],[-21,END,30],wall);s.quad([71,-15,0],[71,END,0],[71,END,30],[71,-15,30],wall);near.quad([71,END,0],[-21,END,0],[-21,END,30],[71,END,30],wall);
 for(let x=-18;x<70;x+=8.8){s.box(x,x+.35,-14.9,-14.6,0,29,hot(.75+.5*((x/8.8|0)%2)));near.box(x,x+.35,END-.4,END-.1,0,29,hot(.8));}for(const x of [-20.9,70.9])for(let y=-8;y<END-2;y+=11)s.box(x-.12,x+.12,y,y+.35,0,29,hot(.8));
 for(let i=0;i<3;i++){const z=.9+i*1.5,d=i*2.4;s.box(-14,64,-8.4-d-2.4,-8.4-d,0,z,pad);s.box(-10.4-d-2.4,-10.4-d,-9,103,0,z,pad);s.box(60.4+d,60.4+d+2.4,-9,103,0,z,pad);near.box(-14,64,102.4+d,102.4+d+2.4,0,z,pad);const step=light?2.6:1.75,rows=[[],[],[],[],[]],back=[],put=(list,x,y,a)=>list.push(x,y,z,a,r(),fan(),0,r()<.05?2:0);for(let x=-13;x<63;x+=step){put(rows[0],x,-9.9-d,PI/2);put(back,x,103.9+d,-PI/2);}for(let y=-7;y<102;y+=step){put(rows[y<47?1:3],-11.9-d,y,0);put(rows[y<47?2:4],61.9+d,y,PI);}for(const list of rows)crowd.push({list});nearCrowd.push({list:back});}
 // The cage: posts and rails here, the wire itself is a see-through sheet.
 const post=[.2,.19,.24,1],fence=[];for(let x=-8;x<=58.1;x+=11)s.post([x,-7.4,0],[x,-7.4,12],.13,.13,post,6);for(const x of [-8,58])for(let y=3.4;y<=101.5;y+=10.9)s.post([x,y,0],[x,y,9],.13,.13,post,6);s.post([-8,-7.4,12],[58,-7.4,12],.1,.1,post,5);for(const x of [-8,58])s.post([x,-7.4,9],[x,101.4,9],.1,.1,post,5);
 fence.push([[-8,-7.4,12],[58,-7.4,12],[58,-7.4,0],[-8,-7.4,0],44,8],[[-8,101.4,9],[-8,-7.4,9],[-8,-7.4,0],[-8,101.4,0],72,6],[[58,-7.4,9],[58,101.4,9],[58,101.4,0],[58,-7.4,0],72,6]);
 // A big ring of light over each half.
 const bar=(x0,x1,y0,y1)=>roof.box(x0,x1,y0,y1,33.4,33.9,hot(1.9),pad);for(const y of [2,51]){bar(4,46,y,y+.9);bar(4,46,y+40,y+40.9);bar(4,4.9,y,y+40.9);bar(45.1,46,y,y+40.9);for(const [a,b] of [[4,y],[46,y],[4,y+40.9],[46,y+40.9]])roof.post([a,b,33.6],[a,b,38],.08,.08,post,4);}
 return {solid:s.list,near:near.list,roof:roof.list,crowd,nearCrowd,ads:[],nearAds:[],board:[],fence,fenceColor:[.62,.6,.72,.5],fog:[.022,.02,.034,70,190],sun:[1.02,.98,1.02],sky:[.36,.34,.44],gloss:1.35,far:260,hoops:[{x:0,y:0,flip:false},{x:0,y:0,flip:true}],stand:'cage'};
}
