// The places you play: the arena, the 3s court and the park. Each one is a list of shapes, where the fans are, and the
// light. arena.js draws them. Feet everywhere, basket at the top (x 25, y 5.3).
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
// A black room with one basket, a cage, and people right up against it.
export function threesVenue(tone,{light=false}={}){
 const r=dice(11),s=shapes(),roof=shapes(),crowd=[],you=paint(tone.you,3),hot=k=>[you[0]*k,you[1]*k,you[2]*k,3],wall=[.055,.052,.068,1],pad=[.085,.08,.105,1],fan=()=>{const v=r();return v<.2?0:2+floor(r()*6);};
 // Walls with panels and strips of light, a low riser of people behind the cage on three sides.
 s.quad([-21,-15,0],[71,-15,0],[71,-15,30],[-21,-15,30],wall);s.quad([-21,75,0],[-21,-15,0],[-21,-15,30],[-21,75,30],wall);s.quad([71,-15,0],[71,75,0],[71,75,30],[71,-15,30],wall);
 for(let x=-18;x<70;x+=8.8){s.box(x,x+.35,-14.9,-14.6,0,29,hot(.75+.5*((x/8.8|0)%2)));}for(const x of [-20.9,70.9])for(let y=-8;y<74;y+=11)s.box(x-.12,x+.12,y,y+.35,0,29,hot(.8));
 for(let i=0;i<3;i++){const z=.9+i*1.5,d=i*2.4;s.box(-14,64,-8.4-d-2.4,-8.4-d,0,z,pad);s.box(-10.4-d-2.4,-10.4-d,-9,70,0,z,pad);s.box(60.4+d,60.4+d+2.4,-9,70,0,z,pad);const step=light?2.6:1.75,rows=[[],[],[]];for(let x=-13;x<63;x+=step)rows[0].push(x,-9.9-d,z,PI/2,r(),fan(),0,r()<.05?2:0);for(let y=-7;y<69;y+=step){rows[1].push(-11.9-d,y,z,0,r(),fan(),0,r()<.05?2:0);rows[2].push(61.9+d,y,z,PI,r(),fan(),0,r()<.05?2:0);}for(const list of rows)crowd.push({list});}
 // The cage: posts and rails here, the wire itself is a see-through sheet.
 const post=[.2,.19,.24,1],fence=[];for(let x=-8;x<=58.1;x+=11)s.post([x,-7.4,0],[x,-7.4,12],.13,.13,post,6);for(const x of [-8,58])for(let y=3.6;y<=59;y+=11)s.post([x,y,0],[x,y,9],.13,.13,post,6);s.post([-8,-7.4,12],[58,-7.4,12],.1,.1,post,5);for(const x of [-8,58])s.post([x,-7.4,9],[x,59,9],.1,.1,post,5);
 fence.push([[-8,-7.4,12],[58,-7.4,12],[58,-7.4,0],[-8,-7.4,0],44,8],[[-8,59,9],[-8,-7.4,9],[-8,-7.4,0],[-8,59,0],44,6],[[58,-7.4,9],[58,59,9],[58,59,0],[58,-7.4,0],44,6]);
 // One big ring of light over the floor.
 const bar=(x0,x1,y0,y1)=>roof.box(x0,x1,y0,y1,33.4,33.9,hot(1.9),pad);bar(4,46,2,2.9);bar(4,46,42,42.9);bar(4,4.9,2,42.9);bar(45.1,46,2,42.9);for(const [x,y] of [[4,2],[46,2],[4,42.9],[46,42.9]])roof.post([x,y,33.6],[x,y,38],.08,.08,post,4);
 return {solid:s.list,near:[],roof:roof.list,crowd,ads:[],nearAds:[],board:[],fence,fenceColor:[.62,.6,.72,.5],fog:[.022,.02,.034,60,170],sun:[1.02,.98,1.02],sky:[.36,.34,.44],gloss:1.35,far:230,hoops:[{x:0,y:0,flip:false}],stand:'cage'};
}
// ---- the park ----
// Five half courts, paths, trees, benches and a city behind it. Everything here has a real place, because you walk it.
export const PARK={courts:[{id:'main',name:'Main court',x:0,y:0,turn:false},{id:'east',name:'East court',x:76,y:0,turn:false},{id:'west',name:'West court',x:-76,y:0,turn:false},{id:'north',name:'Back court',x:40,y:42,turn:true},{id:'south',name:'Pond court',x:-42,y:42,turn:true}],plaza:[24,72,13],spawn:[25,77],
 paths:[[9,-92,62,142,62],[7,24,60,24,190],[6,-92,62,-92,-40],[6,142,62,142,-40],[5,24,82,-88,150],[5,24,82,136,150]],bounds:[-100,-6,150,142]};
// Where the middle of a court and its rim are, in park feet.
export const courtSpot=c=>c.turn?{x:25+c.x,y:70.5+c.y,rim:[25+c.x,88.7+c.y]}:{x:25+c.x,y:23.5+c.y,rim:[25+c.x,5.3+c.y]};
export function parkTime(date=new Date()){const h=date.getHours()+date.getMinutes()/60,m=date.getMonth();return {night:h<6.2||h>=18.2,dusk:h>=16.4&&h<18.2||h>=6.2&&h<7.6,snow:m===11||m<2?1:0,fall:m>=8&&m<=10};}
export function parkVenue(tone,{light=false,time=parkTime()}={}){
 const r=dice(23),s=shapes(),folk=[],{night,dusk,snow,fall}=time,busy=[...PARK.courts.map(courtSpot).map(c=>[c.x,c.y,36]),[24,72,18]],open=(x,y,room=6)=>busy.every(([a,b,d])=>Math.hypot(x-a,y-b)>d+room)&&!(y>54&&y<70&&x>-95&&x<146)&&!(x>18&&x<30&&y>60);
 const bark=[.24,.17,.12,1],leaf=()=>snow?[[.17,.27,.2,1],[.14,.24,.19,1],[.22,.3,.22,1]][floor(r()*3)]:fall?[[.62,.3,.1,1],[.7,.44,.12,1],[.5,.2,.1,1],[.34,.38,.14,1]][floor(r()*4)]:[[.2,.38,.14,1],[.16,.32,.12,1],[.27,.44,.17,1]][floor(r()*3)];
 const tree=(x,y,k)=>{if(snow&&r()<.55){s.post([x,y,0],[x,y,4*k],.42*k,.34*k,bark,5);for(let i=0;i<4;i++)s.post([x,y,(2.6+i*3.1)*k],[x,y,(7.4+i*3.1)*k],(4.6-i*.95)*k,.1,dim(leaf(),1-i*.03),8);return;}
  const h=(8+r()*4)*k;s.post([x,y,0],[x+r()-.5,y+r()-.5,h],.55*k,.34*k,bark,6);const n=light?3:5;for(let i=0;i<n;i++){const a=i*2.4+r(),d=(i?2.5:0)*k;s.ball(x+cos(a)*d,y+sin(a)*d,h+(1+r()*3.2)*k,(3.4+r()*1.3)*k,(3.4+r()*1.3)*k,(2.8+r())*k,leaf(),7,5,.16);}};
 let made=0;for(let i=0;i<900&&made<(light?34:74);i++){const x=-118+r()*286,y=-46+r()*230;if(!open(x,y)||y<-8&&r()<.3)continue;tree(x,y,.8+r()*.6);made++;busy.push([x,y,3]);}
 // Street lamps along the paths. They come on after dark.
 const pole=[.13,.14,.16,1],bulb=night||dusk?[1.9,1.62,1.15,3]:[.86,.87,.85,1];for(const [x,y] of [[-60,55],[-14,55],[64,55],[108,55],[-60,70],[-6,70],[56,70],[108,70],[13,96],[35,96],[13,128],[35,128]]){s.post([x,y,0],[x,y,13],.24,.16,pole,6);s.ball(x,y,13.6,.75,.75,.8,bulb,8,6);}
 for(const c of PARK.courts){const w=c.turn?47+c.y:c.y,x=c.x;for(const [a,b] of [[-9,-3],[59,-3],[-9,50],[59,50]]){const px=x+a,py=w+b;s.post([px,py,0],[px,py,22],.3,.2,pole,6);s.box(px-1.7,px+1.7,py-.35,py+.35,21.6,22.5,night?[1.9,1.85,1.7,3]:[.8,.82,.85,1]);}}
 const wood=[.5,.33,.19,1],iron=[.12,.12,.14,1],bench=(x,y,t)=>{s.at(x,y,0,t).box(-2.6,2.6,-.6,.6,1.35,1.52,wood).box(-2.6,2.6,.5,.66,1.7,2.9,wood).box(-2.3,-2.1,-.5,.5,0,1.4,iron).box(2.1,2.3,-.5,.5,0,1.4,iron).at(0,0);};
 for(const [x,y,t] of [[-6.5,14,-PI/2],[-6.5,30,-PI/2],[56.5,14,PI/2],[56.5,30,PI/2],[69.5,20,-PI/2],[132.5,20,PI/2],[-82.5,20,-PI/2],[-19.5,20,PI/2],[12,82,2.4],[36,82,-2.4],[11,63,.7],[37,63,-.7]])bench(x,y,t);
 // A few people on the benches and along the lines, watching.
 const watch=(x,y,z=.05,a=null)=>{const near=PARK.courts.map(courtSpot).sort((p,q)=>Math.hypot(p.x-x,p.y-y)-Math.hypot(q.x-x,q.y-y))[0];folk.push(x,y,z,a??Math.atan2(near.y-y,near.x-x),r(),1+floor(r()*7),0,1);};for(const c of PARK.courts){const y0=c.turn?47+c.y:c.y,n=c.id==='main'?18:9;for(let i=0;i<n;i++){const side2=r()<.5?-1:1;watch(c.x+(side2<0?-4.4-r()*2.4:54.4+r()*2.4),y0+2+r()*40);}for(let i=0;i<(c.id==='main'?9:4);i++)watch(c.x+2+r()*46,c.turn?y0-3-r()*2:y0+50+r()*2);}
 for(let i=0;i<16;i++)watch(-80+r()*210,57+r()*10);
 // Stone around the plaza, a food cart, a ball rack, the way in.
 for(let i=0;i<26;i++){const a=i/26*PI*2;if(abs2(cos(a))>.86||sin(a)>.9||sin(a)<-.8)continue;s.at(24+cos(a)*14.4,72+sin(a)*14.4,0,a).box(-.5,.5,-1.6,1.6,0,1.3,[.52,.5,.47,1],snow?[.9,.93,.98,1]:[.6,.58,.54,1]).at(0,0);}
 s.at(45,84,0,-.5).box(-3,3,-1.8,1.8,1,4,paint(tone.court2||'#e0693a')).box(-3.4,3.4,-2.2,2.2,7.6,8,[.95,.93,.88,1]).post([-2.8,-1.6,4],[-2.8,-1.6,7.6],.08,.08,iron,4).post([2.8,-1.6,4],[2.8,-1.6,7.6],.08,.08,iron,4).post([-2.8,1.6,4],[-2.8,1.6,7.6],.08,.08,iron,4).post([2.8,1.6,4],[2.8,1.6,7.6],.08,.08,iron,4).at(0,0);watch(45.5,86.5);
 s.post([14,138,0],[14,138,15],1,.9,[.42,.3,.24,1],6).post([34,138,0],[34,138,15],1,.9,[.42,.3,.24,1],6).box(12.6,35.4,137.4,138.6,15,18.6,[.16,.15,.17,1]);
 // The city, past the trees.
 const town=night?[[.07,.075,.12,1],[.09,.09,.15,1],[.055,.065,.11,1]]:dusk?[[.42,.32,.38,1],[.36,.29,.38,1],[.48,.36,.37,1]]:[[.55,.62,.71,1],[.62,.67,.74,1],[.48,.56,.66,1]];
 for(let i=0;i<(light?30:58);i++){const a=-PI*.98+i/58*PI*1.96*(light?2:1),d=205+r()*60,x=25+sin(a)*d,y=40-cos(a)*d,w=11+r()*15,h=(26+r()*78)*(cos(a)>.2?1.15:.7),t=town[floor(r()*3)];s.box(x-w/2,x+w/2,y-w/2,y+w/2,0,h,t,dim(t,1.12));
  if(night||dusk)for(let q=0;q<(light?8:26);q++){const z=4+floor(r()*(h-8)/4)*4,u=(floor(r()*(w/2.4))+.3)*2.4-w/2,f=[1.25,1.0+r()*.2,.55+r()*.4,3];const n=[25-x,40-y];if(Math.abs(n[1])>Math.abs(n[0])){const yy=y+Math.sign(n[1])*(w/2+.12);s.quad([x+u,yy,z],[x+u+1.3,yy,z],[x+u+1.3,yy,z+2],[x+u,yy,z+2],f);}else{const xx=x+Math.sign(n[0])*(w/2+.12);s.quad([xx,y+u,z],[xx,y+u+1.3,z],[xx,y+u+1.3,z+2],[xx,y+u,z+2],f);}}}
 // Fences behind each basket.
 const fence=[],rail=[.3,.32,.35,1];for(const c of PARK.courts){const y=c.turn?99.5+c.y:c.y-5.6,x0=c.x-6,x1=c.x+56;fence.push([[x0,y,11],[x1,y,11],[x1,y,0],[x0,y,0],41,7]);for(let x=x0;x<=x1+.1;x+=10.33)s.post([x,y,0],[x,y,11],.12,.12,rail,5);s.post([x0,y,11],[x1,y,11],.09,.09,rail,5);}
 const skyTop=night?[.012,.018,.055]:dusk?[.2,.2,.42]:[.2,.42,.76],skyLow=night?[.07,.075,.15]:dusk?[.95,.52,.32]:[.7,.82,.93];
 return {solid:s.list,near:[],roof:[],crowd:[{list:folk,chairs:false}],ads:[],nearAds:[],board:[],fence,fenceColor:night?[.5,.53,.6,.55]:[.78,.8,.84,.6],ground:{grass:snow?'#7d8f72':fall?'#7a7a34':'#4f7d35',paths:PARK.paths,plaza:PARK.plaza,snow},courts:PARK.courts,fog:[...skyLow.map(v=>v*(night?.8:.96)),night?90:150,night?330:420],sun:night?[1.0,.96,.96]:dusk?[1.16,.88,.68]:[1.12,1.06,.94],sky:night?[.36,.38,.52]:dusk?[.42,.36,.44]:[.5,.56,.68],gloss:0,far:620,dome:{top:skyTop,low:skyLow,sun:dusk?[-.35,-.9,.12]:night?[.42,-.8,.5]:[.3,-.6,.75],night:night?1:0,warm:dusk?1:0},snow,crowdLit:night?.7:1,hoops:PARK.courts.map(c=>({x:c.x,y:c.y,flip:c.turn})),stand:'street'};
}
const abs2=v=>v<0?-v:v;
