// Every floor in the game, painted once onto a canvas: one for each NBA team, the 3s court, and the blacktop in the park.
// Feet: x 0-50, y 0-94 on a full floor. Words only, never a team's logo.
import {TEAM_COLORS} from './teamColors.js';
import {teamName} from './cardLibrary.js';
const {PI,sin,cos,max,min,abs,acos,floor}=Math,TAU=PI*2;
const canvasOf=(w,h)=>{const c=document.createElement('canvas');c.width=Math.round(w);c.height=Math.round(h);return c;};
const rgb=color=>{const text=String(color),hex=text.match(/^#([0-9a-f]{6})/i);if(hex){const n=parseInt(hex[1],16);return [n>>16&255,n>>8&255,n&255];}const n=text.match(/[\d.]+/g);return n?n.slice(0,3).map(Number):[128,128,128];};
const lum=c=>(c[0]*299+c[1]*587+c[2]*114)/1000,hexOf=c=>'#'+c.map(v=>Math.round(max(0,min(255,v))).toString(16).padStart(2,'0')).join('');
// Wood tones, light to dark: [base, light board, dark board].
const WOOD={maple:['#d9ab6e','#e6bd85','#c4925a'],honey:['#cf9650','#dfab68','#b87f3f'],amber:['#bd7a3c','#cf8f50','#a2642d'],walnut:['#8a5a34','#9d6c44','#734826'],grey:['#a79e93','#b9b0a5','#918879'],char:['#3b3632','#48423d','#2d2926'],black:['#1b1a1f','#232228','#141317']};
// How each building's floor is put together. lay: strips, parquet or herringbone. arc: what's inside the three-point
// line (a darker stain, a lighter one, or the team's color). lane: the paint, solid or only outlined.
const HOUSES={ATL:['honey','strip','dark'],BOS:['honey','parquet','none'],BKN:['grey','herring','none','#1d1d20'],CHA:['maple','strip','team'],CHI:['maple','strip','none'],CLE:['amber','strip','dark'],DAL:['maple','strip','light'],DEN:['honey','strip','none'],DET:['maple','strip','none'],GSW:['maple','strip','light'],HOU:['maple','strip','dark'],IND:['honey','strip','dark'],LAC:['maple','herring','none'],LAL:['honey','strip','none','#552583'],MEM:['grey','strip','light'],MIA:['amber','strip','none'],MIL:['maple','strip','team'],MIN:['walnut','strip','light'],NOP:['maple','strip','dark'],NYK:['honey','strip','none'],OKC:['maple','strip','team'],ORL:['maple','parquet','none'],PHI:['maple','strip','light'],PHX:['honey','strip','team'],POR:['maple','strip','none'],SAC:['walnut','strip','light'],SAS:['grey','strip','none'],TOR:['maple','herring','dark'],UTA:['amber','strip','light'],WAS:['maple','strip','dark']};
// The floor and lights for a home team. Bright colors come down and black ones up, so white lines and the players always
// stand out against the paint.
export function floorFor(code,base){
 const pair=TEAM_COLORS[code];if(!pair)return {...base,floor:{wood:'maple',lay:'strip',arc:'dark',apron:base.paint,trim:base.you,word:null}};
 const a=rgb(pair[0]),b=rgb(pair[1]);let main=a;if(lum(a)<22&&lum(b)<190&&lum(b)>30)main=b;const now=lum(main),want=max(38,min(92,now)),paint=now<8?[42,44,52]:main.map(v=>v*want/max(8,now)),[wood,lay,arc,lane]=HOUSES[code]||['maple','strip',['none','dark','light'][code.charCodeAt(0)%3]];
 const second=lum(b)>200?'#ffffff':pair[1],trim=abs(lum(rgb(second))-lum(paint))<26?'#ffffff':second,fans=lum(a)>34?pair[0]:lum(b)>60?pair[1]:'#dfe3ea';
 return {...base,paint:hexOf(paint),glow:hexOf(paint.map(v=>v*1.3+12)),fans,fans2:trim==='#111111'?'#ffffff':trim,floor:{wood,lay,arc,apron:hexOf(paint),lane:lane||hexOf(paint),trim,word:teamName(code)}};
}
let seed=9;const roll=()=>{seed=seed*16807%2147483647;return seed/2147483647;};
function boards(g,lay,wood,w,h){
 const [base,light,dark]=WOOD[wood]||WOOD.maple;seed=9;g.fillStyle=base;g.fillRect(0,0,w,h);
 const strip=(x,y,a,b,up)=>{const r=roll();g.globalAlpha=.16+roll()*.42;g.fillStyle=r<.45?light:r<.86?dark:base;g.fillRect(x,y,a,b);g.globalAlpha=.1;g.fillStyle='#2a1608';if(up)g.fillRect(x+a-.035,y,.035,b);else g.fillRect(x,y+b-.035,a,.035);};
 if(lay==='parquet'){for(let x=0;x<w;x+=2.5)for(let y=0;y<h;y+=2.5){const up=(floor(x/2.5)+floor(y/2.5))%2;for(let i=0;i<6;i++)up?strip(x+i*2.5/6,y,2.5/6,2.5,true):strip(x,y+i*2.5/6,2.5,2.5/6,false);g.globalAlpha=.2;g.strokeStyle='#3b2110';g.lineWidth=.05;g.strokeRect(x,y,2.5,2.5);}}
 else if(lay==='herring'){g.save();g.beginPath();g.rect(0,0,w,h);g.clip();for(let y=-4;y<h+4;y+=.62)for(let x=-2;x<w+2;x+=3.4){for(const s of [0,1]){g.save();g.translate(x+s*1.7,y+(s?0:0));g.transform(1,s?-.62:.62,0,1,0,s?1.05:0);strip(0,0,1.7,.62,false);g.restore();}}g.restore();}
 else for(let x=0,i=0;x<w;x+=.42,i++){let y=-roll()*9;while(y<h){const long=5+roll()*7;strip(x,max(0,y),.42,min(long,h-y),true);y+=long;}}
 g.globalAlpha=1;
}
const arcPath=(g,first=true)=>{const a=acos(22/23.75);if(first)g.beginPath();g.moveTo(3,0);g.lineTo(3,5.25+sin(a)*23.75);g.arc(25,5.25,23.75,PI-a,a,true);g.lineTo(47,0);};
const say=(g,text,x,y,size,wide,color,turn=0,edge=null)=>{g.save();g.translate(x,y);g.rotate(turn);g.textAlign='center';g.textBaseline='middle';g.font='italic 800 '+size+'px "Barlow Condensed","Arial Narrow",sans-serif';if(edge){g.lineJoin='round';g.lineWidth=size*.12;g.strokeStyle=edge;g.strokeText(text,0,0,wide);}g.fillStyle=color;g.fillText(text,0,0,wide);g.restore();};
// The lines at one end, basket at the top.
function lines(g,color,wide=.17,{lane=16,ticks=true}={}){
 const x0=25-lane/2;g.strokeStyle=color;g.lineWidth=wide;g.strokeRect(x0,0,lane,19);g.beginPath();g.arc(25,19,6,0,PI);g.stroke();g.save();g.setLineDash([1.1,1.1]);g.beginPath();g.arc(25,19,6,PI,TAU);g.stroke();g.restore();g.beginPath();g.moveTo(21,4);g.lineTo(21,5.25);g.arc(25,5.25,4,PI,0,true);g.lineTo(29,4);g.stroke();arcPath(g);g.stroke();
 if(ticks){g.fillStyle=color;for(const s of [x0-.7,x0+lane+.05])for(const y of [7,8,11,14])g.fillRect(s,y,.65,y<8.5&&y>7?.18:.18);g.fillRect(x0-.7,7,.65,1);g.fillRect(x0+lane+.05,7,.65,1);for(const s of [0,49.5])g.fillRect(s,28,3,.17);}
}
export const AREA={arena:[-12,-14,74,122],threes:[-22,-16,94,96],park:[-7,-7,64,60]};
export function paintFloor(tone,mark,k=14,{tv=false,venue='arena'}={}){
 const [ax,ay,aw,ah]=AREA[venue]||AREA.arena,c=canvasOf(aw*k,ah*k),g=c.getContext('2d');g.scale(k,k);g.translate(-ax,-ay);
 if(venue==='threes')return threes(c,g,tone,mark);if(venue==='park')return blacktop(c,g,tone,mark);
 const f=tone.floor||{wood:'maple',lay:'strip',arc:'dark',apron:tone.paint,trim:tone.you,word:null},lane=f.lane||tone.paint,word=(f.word||mark||'COURTSIDE').toUpperCase();
 g.fillStyle='#131118';g.fillRect(ax,ay,aw,ah);g.fillStyle=f.apron;g.fillRect(-5.2,-6.4,60.4,106.8);g.strokeStyle=f.trim;g.globalAlpha=.85;g.lineWidth=.22;g.strokeRect(-4.6,-5.8,59.2,105.6);g.globalAlpha=1;
 const wood=canvasOf(50*k,94*k),w=wood.getContext('2d');w.scale(k,k);boards(w,f.lay,f.wood,50,94);g.drawImage(wood,0,0,50,94);
 // A little unevenness from years of polish, so it never looks printed.
 for(let i=0;i<26;i++){const x=roll()*50,y=roll()*94,r=6+roll()*12,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,roll()<.5?'#ffffff12':'#2a12000f');q.addColorStop(1,'#0000');g.save();g.beginPath();g.rect(0,0,50,94);g.clip();g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);g.restore();}
 for(const end of [0,1]){g.save();if(end){g.translate(50,94);g.rotate(PI);}
  if(f.arc!=='none'){arcPath(g);g.closePath();g.fillStyle=f.arc==='team'?lane:f.arc==='light'?'#fff4dc':'#5a2d0c';g.globalAlpha=f.arc==='team'?.2:f.arc==='light'?.2:.26;g.fill();g.globalAlpha=1;}
  g.fillStyle=lane;g.fillRect(17,0,16,19);g.globalAlpha=.16;const glow=g.createLinearGradient(0,0,0,19);glow.addColorStop(0,'#000');glow.addColorStop(1,'#fff');g.fillStyle=glow;g.fillRect(17,0,16,19);g.globalAlpha=1;
  g.save();g.beginPath();g.arc(25,19,6,0,PI);g.fillStyle=lane;g.globalAlpha=.34;g.fill();g.restore();
  g.fillStyle=f.trim;g.globalAlpha=.9;g.fillRect(17.35,.35,.16,18.3);g.fillRect(32.49,.35,.16,18.3);g.globalAlpha=1;lines(g,'#fffdf6');
  say(g,word,25,-3.1,3.9,44,'#ffffff',end?PI:0,null);g.restore();}
 g.strokeStyle='#fffdf6';g.lineWidth=.17;g.strokeRect(.09,.09,49.82,93.82);g.beginPath();g.moveTo(0,47);g.lineTo(50,47);g.stroke();
 g.fillStyle=lane;g.beginPath();g.arc(25,47,6,0,TAU);g.fill();g.lineWidth=.5;g.strokeStyle=f.trim;g.beginPath();g.arc(25,47,6.45,0,TAU);g.stroke();g.lineWidth=.17;g.strokeStyle='#fffdf6';g.beginPath();g.arc(25,47,6,0,TAU);g.stroke();
 // The name across center court, big, the way real ones read on TV.
 const size=word.length>9?7.2:word.length>6?8.6:10.5;say(g,word,25,47.2,size,33,'#ffffff',tv?-PI/2:0,hexOf(rgb(lane).map(v=>v*.55)));
 for(const x of [-2.6,52.6])say(g,f.word?mark+' BASKETBALL':'COURTSIDE',x,47,2.1,40,'#ffffffc4',x<0?-PI/2:PI/2);
 return c;
}
// The 3s court: black boards, one basket, light instead of paint.
function threes(c,g,tone,mark){
 const [ax,ay,aw,ah]=AREA.threes,k=c.width/aw,wood=canvasOf(aw*k,ah*k),w=wood.getContext('2d');w.scale(k,k);boards(w,'herring','black',aw,ah);g.drawImage(wood,ax,ay,aw,ah);
 g.fillStyle='#00000066';g.fillRect(ax,ay,aw,ah);const pool=g.createRadialGradient(25,20,4,25,20,46);pool.addColorStop(0,tone.paint);pool.addColorStop(.7,tone.paint+'55');pool.addColorStop(1,'#0000');g.fillStyle=pool;g.fillRect(-10,-10,70,70);
 g.save();g.beginPath();g.rect(0,0,50,47);g.clip();g.globalAlpha=.16;g.strokeStyle=tone.you;g.lineWidth=.9;for(let i=-60;i<110;i+=4.4){g.beginPath();g.moveTo(i,-2);g.lineTo(i+36,50);g.stroke();}g.globalAlpha=1;
 arcPath(g);g.closePath();g.fillStyle='#0b0911c9';g.fill();g.fillStyle=tone.paint;g.fillRect(17,0,16,19);const lane=g.createLinearGradient(0,0,0,19);lane.addColorStop(0,'#0009');lane.addColorStop(1,tone.you+'66');g.fillStyle=lane;g.fillRect(17,0,16,19);g.restore();
 say(g,'3s',25,37.6,15,30,'#ffffff20',0,tone.you+'cc');
 for(const [wide,color] of [[.95,tone.you+'2e'],[.5,tone.you+'66'],[.2,'#ffffff']]){lines(g,color,wide,{ticks:wide<.3});g.strokeRect(0,0,50,47);}
 say(g,'COURTSIDE',25,50.2,2.6,40,'#ffffffb0');for(const x of [-3,53])say(g,mark&&mark!=='COURTSIDE'?mark:'NO DAYS OFF',x,24,2.4,34,tone.you,x<0?-PI/2:PI/2);g.strokeStyle=tone.you;g.lineWidth=.3;g.beginPath();g.arc(25,30,1.6,0,TAU);g.stroke();return c;
}
// Blacktop: painted color over asphalt, worn through where everybody stands.
function blacktop(c,g,tone,mark){
 const [ax,ay,aw,ah]=AREA.park;seed=31;g.fillStyle='#4a4b50';g.fillRect(ax,ay,aw,ah);g.fillStyle=tone.court||'#2f6f7a';g.fillRect(-1.6,-1.6,53.2,50.2);g.save();g.beginPath();g.rect(0,0,50,47);g.clip();
 g.fillStyle=tone.court2||'#e0693a';for(const [x,y,r] of [[-3,49,17],[53,49,17]]){g.beginPath();g.arc(x,y,r,0,TAU);g.fill();}g.fillStyle=tone.court3||'#f0b545';g.beginPath();g.arc(25,56,16,0,TAU);g.fill();
 arcPath(g);g.closePath();g.fillStyle=tone.court4||'#24545e';g.fill();g.fillStyle=tone.court2||'#e0693a';g.fillRect(19,0,12,19);g.beginPath();g.arc(25,19,6,0,PI);g.fillStyle=tone.court3||'#f0b545';g.globalAlpha=.8;g.fill();g.globalAlpha=1;g.restore();
 lines(g,'#f3f0e6',.26,{lane:12,ticks:false});g.lineWidth=.26;g.strokeStyle='#f3f0e6';g.strokeRect(0,0,50,47);say(g,mark||'THE PARK',25,41.6,5.4,34,'#ffffffd8',0,'#00000040');
 // Grit, scuffs and cracks.
 for(let i=0;i<9000;i++){g.globalAlpha=.05+roll()*.13;g.fillStyle=roll()<.62?'#0b0c0f':'#ffffff';g.fillRect(ax+roll()*aw,ay+roll()*ah,.06+roll()*.1,.06+roll()*.1);}
 for(let i=0;i<70;i++){const x=25+(roll()+roll()-1)*22,y=4+roll()*30,r=1.2+roll()*3.6,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'#3a3b40');q.addColorStop(1,'#3a3b4000');g.globalAlpha=.16;g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);}
 g.globalAlpha=.5;g.strokeStyle='#1c1d21';g.lineWidth=.07;for(let i=0;i<9;i++){let x=ax+roll()*aw,y=ay+roll()*ah,a=roll()*TAU;g.beginPath();g.moveTo(x,y);for(let j=0;j<16;j++){a+=(roll()-.5)*1.1;x+=cos(a)*1.3;y+=sin(a)*1.3;g.lineTo(x,y);}g.stroke();}
 g.globalAlpha=1;return c;
}
// Grass, paths and the ground between the courts, for the whole park. Covers a square 300 feet across.
export const GROUND=[-125,-105,300,300];
export function paintGround(park,snow=0){
 const n=1200,c=canvasOf(n,n),g=c.getContext('2d'),k=n/GROUND[2];seed=77;g.fillStyle=park.grass;g.fillRect(0,0,n,n);for(let i=0;i<15000;i++){g.globalAlpha=.05+roll()*.16;g.fillStyle=roll()<.5?'#0c1a08':'#dff0a8';g.fillRect(roll()*n,roll()*n,1+roll()*3,1+roll()*2);}
 g.globalAlpha=1;g.scale(k,k);g.translate(-GROUND[0],-GROUND[1]);const path='#9b9488',edge='#7c766b';g.lineCap='round';g.lineJoin='round';
 for(const [color,extra] of [[edge,1.6],[path,0]]){g.strokeStyle=color;g.fillStyle=color;for(const [wide,...p] of park.paths){g.lineWidth=wide+extra;g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke();}g.beginPath();g.arc(park.plaza[0],park.plaza[1],park.plaza[2]+extra/2,0,TAU);g.fill();}
 g.strokeStyle='#00000018';g.lineWidth=.12;for(let r=3;r<park.plaza[2];r+=3){g.beginPath();g.arc(park.plaza[0],park.plaza[1],r,0,TAU);g.stroke();}
 if(snow){for(let i=0;i<1500;i++){const x=GROUND[0]+roll()*GROUND[2],y=GROUND[1]+roll()*GROUND[3],r=2+roll()*7,q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,'#f4f8ff');q.addColorStop(.6,'#eef4fdb0');q.addColorStop(1,'#eef4fd00');g.globalAlpha=.34*snow;g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);}g.globalAlpha=1;}
 return c;
}
