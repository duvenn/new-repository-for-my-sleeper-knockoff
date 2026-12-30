// Every floor in the game, painted once onto a canvas: one for each NBA team, the 3s court, and every court out in the park.
// Feet: x 0-50, y 0-94 on a full floor. Words only, never a team's logo.
import {TEAM_COLORS} from './teamColors.js';
import {teamName} from './cardLibrary.js';
import {deskOf,spotsOf} from './places.js';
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
 else if(lay==='herring'){
  // One patch of it, made so every side carries on into the opposite one, laid out over the whole floor.
  const W=20.4,H=18.6,k=g.getTransform().a||1,pw=Math.round(W*k),ph=Math.round(H*k),patch=canvasOf(pw,ph),q=patch.getContext('2d');q.scale(pw/W,ph/H);q.fillStyle=base;q.fillRect(0,0,W,H);
  for(let y=0;y<H-.01;y+=.62)for(let x=0;x<W-.01;x+=1.7){const s=Math.round(x/1.7)%2,r=roll(),a=.16+roll()*.42,paint=r<.45?light:r<.86?dark:base;for(const ox of [0,-W])for(const oy of [0,-H]){if(ox&&x+1.7<W-.01||oy&&y+1.7<H)continue;q.save();q.translate(x+ox,y+oy);q.transform(1,s?-.62:.62,0,1,0,s?1.05:0);q.globalAlpha=a;q.fillStyle=paint;q.fillRect(0,0,1.7,.62);q.globalAlpha=.1;q.fillStyle='#2a1608';q.fillRect(0,.585,1.7,.035);q.restore();}}
  const all=g.createPattern(patch,'repeat');g.save();g.globalAlpha=1;g.scale(W/pw,H/ph);g.fillStyle=all;g.fillRect(0,0,w*pw/W,h*ph/H);g.restore();}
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
export const AREA={arena:[-12,-14,74,122],threes:[-22,-16,94,126]};
export function paintFloor(tone,mark,k=14,{tv=false,venue='arena'}={}){
 const [ax,ay,aw,ah]=AREA[venue]||AREA.arena,c=canvasOf(aw*k,ah*k),g=c.getContext('2d');g.scale(k,k);g.translate(-ax,-ay);
 if(venue==='threes')return threes(c,g,tone,mark);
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
// The 3s court: black boards end to end, light instead of paint.
function threes(c,g,tone,mark){
 const [ax,ay,aw,ah]=AREA.threes,k=c.width/aw,wood=canvasOf(aw*k,ah*k),w=wood.getContext('2d');w.scale(k,k);boards(w,'herring','black',aw,ah);g.drawImage(wood,ax,ay,aw,ah);
 g.fillStyle='#00000066';g.fillRect(ax,ay,aw,ah);for(const y of [20,74]){const pool=g.createRadialGradient(25,y,4,25,y,46);pool.addColorStop(0,tone.paint);pool.addColorStop(.7,tone.paint+'55');pool.addColorStop(1,'#0000');g.fillStyle=pool;g.fillRect(-10,y<47?-10:47,70,y<47?57:62);}
 g.save();g.beginPath();g.rect(0,0,50,94);g.clip();g.globalAlpha=.16;g.strokeStyle=tone.you;g.lineWidth=.9;for(let i=-110;i<110;i+=4.4){g.beginPath();g.moveTo(i,-2);g.lineTo(i+72,98);g.stroke();}g.globalAlpha=1;
 for(const end of [0,1]){g.save();if(end){g.translate(50,94);g.rotate(PI);}arcPath(g);g.closePath();g.fillStyle='#0b0911c9';g.fill();g.fillStyle=tone.paint;g.fillRect(17,0,16,19);const lane=g.createLinearGradient(0,0,0,19);lane.addColorStop(0,'#0009');lane.addColorStop(1,tone.you+'66');g.fillStyle=lane;g.fillRect(17,0,16,19);g.restore();}g.restore();
 for(const [wide,color] of [[.95,tone.you+'2e'],[.5,tone.you+'66'],[.2,'#ffffff']]){for(const end of [0,1]){g.save();if(end){g.translate(50,94);g.rotate(PI);}lines(g,color,wide,{ticks:wide<.3});g.restore();}g.strokeRect(0,0,50,94);g.beginPath();g.moveTo(0,47);g.lineTo(50,47);g.stroke();g.beginPath();g.arc(25,47,6,0,TAU);g.stroke();}
 say(g,'3s',25,47.4,17,34,'#ffffff24',0,tone.you+'cc');
 for(const end of [0,1]){g.save();if(end){g.translate(50,94);g.rotate(PI);}say(g,'COURTSIDE',25,-3.2,2.6,40,'#ffffffb0',PI*end);g.restore();}for(const x of [-3,53])say(g,mark&&mark!=='COURTSIDE'&&mark!=='3s'?mark:'NO DAYS OFF',x,47,2.4,34,tone.you,x<0?-PI/2:PI/2);return c;
}
// ---- courts out in the world ----
// What a painted court covers, with room around it for the spots you stand on. [x, y, wide, long] in the place's own feet.
export const slabRect=c=>[c.x-11,c.y-12,72,(c.half?47:94)+24];
const ART={
 flakes(g,h,ink){g.strokeStyle=ink;for(let i=0;i<16;i++){const x=roll()*50,y=roll()*h,r=1.6+roll()*3.4,t=roll();g.lineWidth=.28;g.globalAlpha=.16+roll()*.14;for(let a=0;a<6;a++){const q=t+a*PI/3,u=cos(q),v=sin(q);g.beginPath();g.moveTo(x,y);g.lineTo(x+u*r,y+v*r);for(const k of [.45,.72]){for(const s of [-1,1]){const z=q+s*.9;g.moveTo(x+u*r*k,y+v*r*k);g.lineTo(x+u*r*k+cos(z)*r*.32,y+v*r*k+sin(z)*r*.32);}}g.stroke();}}},
 pines(g,h,ink){g.fillStyle=ink;for(let i=0;i<26;i++){const x=roll()*50,y=roll()*h,r=2+roll()*3;g.globalAlpha=.09+roll()*.1;for(let k=0;k<3;k++){const w=r*(1-k*.26),t=y-k*r*.62;g.beginPath();g.moveTo(x-w,t);g.lineTo(x+w,t);g.lineTo(x,t-r*1.1);g.fill();}}},
 stripes(g,h,ink,a){g.globalAlpha=.9;g.strokeStyle=a.zone;g.lineWidth=2.6;for(let i=-h;i<60;i+=7.2){g.beginPath();g.moveTo(i,0);g.lineTo(i+h,h);g.stroke();}},
 shards(g,h,ink){for(let i=0;i<46;i++){const x=roll()*50,y=roll()*h,r=2+roll()*7;g.fillStyle=roll()<.5?ink:'#04263a';g.globalAlpha=.05+roll()*.12;g.beginPath();for(let k=0;k<4;k++){const q=k/4*TAU+roll()*1.1;g.lineTo(x+cos(q)*r*(.4+roll()),y+sin(q)*r*(.4+roll()));}g.fill();}},
 rings(g,h,ink){g.strokeStyle=ink;g.lineWidth=1.5;for(let r=5;r<70;r+=5){g.globalAlpha=.13;g.beginPath();g.arc(25,h/2,r,0,TAU);g.stroke();}},
 waves(g,h,ink){g.strokeStyle=ink;g.lineWidth=.9;for(let y=-4;y<h+6;y+=4.4){g.globalAlpha=.10+.08*sin(y);g.beginPath();for(let x=0;x<=50;x+=1)g.lineTo(x,y+sin(x*.34+y*.6)*1.5);g.stroke();}},
 star(g,h,ink){const s=(x,y,r,o)=>{g.globalAlpha=o;g.fillStyle=ink;g.beginPath();for(let k=0;k<10;k++){const q=k/10*TAU-PI/2,d=k%2?r*.42:r;g.lineTo(x+cos(q)*d,y+sin(q)*d);}g.fill();};s(25,h/2,19,.09);for(let i=0;i<34;i++)s(roll()*50,roll()*h,.35+roll()*.9,.2+roll()*.4);},
 diag(g,h,ink){g.fillStyle=ink;for(let i=-h;i<60;i+=17){g.globalAlpha=.09;g.beginPath();g.moveTo(i,0);g.lineTo(i+8,0);g.lineTo(i+8+h*.6,h);g.lineTo(i+h*.6,h);g.fill();g.globalAlpha=.16;g.beginPath();g.moveTo(i+10,0);g.lineTo(i+11,0);g.lineTo(i+11+h*.6,h);g.lineTo(i+10+h*.6,h);g.fill();}},
 sun(g,h,ink){g.fillStyle=ink;for(let k=0;k<28;k+=2){g.globalAlpha=.11;g.beginPath();g.moveTo(25,h/2);g.arc(25,h/2,80,k/28*TAU,(k+1)/28*TAU);g.fill();}g.globalAlpha=.16;g.beginPath();g.arc(25,h/2,14,0,TAU);g.fill();},
 wood(){},
};
// One court, painted onto whatever it's on: color, art, lines, its name, and a numbered spot for everybody who can play.
export function paintSlab(court,k=10,{snow=0,word=''}={}){
 const a=court.art,h=court.half?47:94,aw=72,ah=h+24,c=canvasOf(aw*k,ah*k),g=c.getContext('2d'),wood=a.art==='wood',ink=a.ink||'#ffffff';g.scale(k,k);g.translate(11,12);seed=31+court.id.length*7+court.id.charCodeAt(0);
 if(wood){const w=canvasOf(aw*k,ah*k),q=w.getContext('2d');q.scale(k,k);boards(q,'strip','maple',aw,ah);g.drawImage(w,-11,-12,aw,ah);g.fillStyle=a.lane;g.fillRect(-3.4,-3.4,56.8,3.4);g.fillRect(-3.4,h,56.8,3.4);g.fillRect(-3.4,0,3.4,h);g.fillRect(50,0,3.4,h);}
 else{g.fillStyle='#3b3e46';g.fillRect(-11,-12,aw,ah);g.fillStyle=a.zone;g.fillRect(-2.6,-2.6,55.2,h+5.2);g.fillStyle=a.base;g.fillRect(0,0,50,h);g.save();g.beginPath();g.rect(0,0,50,h);g.clip();(ART[a.art]||ART.waves)(g,h,ink,a);g.restore();g.globalAlpha=1;}
 for(const end of court.half?[0]:[0,1]){g.save();if(end){g.translate(50,h);g.rotate(PI);}
  if(!wood){arcPath(g);g.closePath();g.fillStyle=a.zone;g.globalAlpha=.86;g.fill();g.globalAlpha=1;}else{arcPath(g);g.closePath();g.fillStyle='#5a2d0c';g.globalAlpha=.2;g.fill();g.globalAlpha=1;}
  g.fillStyle=a.lane;g.fillRect(17,0,16,19);if(a.art==='stripes'){g.save();g.beginPath();g.rect(17,0,16,19);g.clip();g.strokeStyle='#c9253c';g.lineWidth=1.9;for(let i=-20;i<40;i+=5.2){g.beginPath();g.moveTo(17+i,0);g.lineTo(17+i+19,19);g.stroke();}g.restore();}
  g.beginPath();g.arc(25,19,6,0,PI);g.fillStyle=a.lane;g.globalAlpha=.55;g.fill();g.globalAlpha=1;lines(g,a.line,.24,{ticks:wood});g.restore();}
 g.lineWidth=.24;g.strokeStyle=a.line;g.strokeRect(.12,.12,49.76,h-.24);
 if(!court.half){g.beginPath();g.moveTo(0,h/2);g.lineTo(50,h/2);g.stroke();g.beginPath();g.arc(25,h/2,6,0,TAU);g.fillStyle=wood?a.lane:a.zone;g.fill();g.stroke();}
 const name=String(a.word||court.name).toUpperCase(),y=court.half?39.6:h/2+.3,size=court.half?5.4:name.length>11?6.4:8.4;say(g,name,25,y,size,court.half?34:42,ink,0,a.mark||'#0000008c');if(word&&!wood)for(const x of [-1.3,51.3])say(g,word,x,h/2,1.7,30,ink+'c0',x<0?-PI/2:PI/2);
 // The spots. Yours are filled in, theirs are an outline, and every one has its number.
 const spots=court.contest?[{...deskOf(court),team:'you',k:-1}]:spotsOf(court);for(const s of spots){const x=s.x-court.x,yy=s.y-court.y,us=s.team==='you';g.fillStyle='#14161dd0';g.beginPath();g.arc(x,yy,2.15,0,TAU);g.fill();g.lineWidth=.34;g.strokeStyle=us?'#ffd35c':'#ffffff';g.beginPath();g.arc(x,yy,1.86,0,TAU);g.stroke();if(us){g.globalAlpha=.3;g.fillStyle='#ffd35c';g.fill();g.globalAlpha=1;}say(g,s.k<0?'3':String(s.k+1),x,yy+.16,2.5,3,us?'#ffd35c':'#ffffff',court.gate==='north'?PI:court.gate==='east'?-PI/2:court.gate==='west'?PI/2:0);}
 // Years of shoes and weather, and the snow that blows back in.
 if(!wood){const many=k>8?5200:k>5?2400:700;for(let i=0;i<many;i++){g.globalAlpha=.05+roll()*.12;g.fillStyle=roll()<.62?'#0b0c0f':'#ffffff';const s=.07+roll()*.13;g.fillRect(-11+roll()*aw,-12+roll()*ah,s,s);}
  for(let i=0;i<60;i++){const x=25+(roll()+roll()-1)*22,yy=(court.half||roll()<.5?0:h-30)+roll()*30,r=1.4+roll()*3.8,q=g.createRadialGradient(x,yy,0,x,yy,r);q.addColorStop(0,'#2b2c31');q.addColorStop(1,'#2b2c3100');g.globalAlpha=.13;g.fillStyle=q;g.fillRect(x-r,yy-r,r*2,r*2);}
  g.globalAlpha=.42;g.strokeStyle='#17181c';g.lineWidth=.07;for(let i=0;i<10;i++){let x=-11+roll()*aw,yy=-12+roll()*ah,t=roll()*TAU;g.beginPath();g.moveTo(x,yy);for(let j=0;j<18;j++){t+=(roll()-.5)*1.1;x+=cos(t)*1.4;yy+=sin(t)*1.4;g.lineTo(x,yy);}g.stroke();}g.globalAlpha=1;
  if(snow)for(let i=0;i<(k>8?420:240);i++){const side=floor(roll()*4),u=roll(),d=roll()*roll()*(roll()<.2?5:2.4)-.6,x=side===0?-11+d:side===1?61-d:-11+u*aw,yy=side===2?-12+d:side===3?h+12-d:-12+u*ah;if(['west','east','north','south'][side]===court.gate&&roll()<.8||spots.some(s=>Math.hypot(s.x-court.x-x,s.y-court.y-yy)<4))continue;const r=.5+roll()*1.5,q=g.createRadialGradient(x,yy,0,x,yy,r);q.addColorStop(0,'#eef3fd');q.addColorStop(.62,'#e6eefbd0');q.addColorStop(1,'#e6eefb00');g.fillStyle=q;g.fillRect(x-r,yy-r,r*2,r*2);}}
 g.globalAlpha=1;return c;
}
