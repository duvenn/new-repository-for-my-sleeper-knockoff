// The build-up before a good card. Each tier has its own moment, and every one gives the clues in the same order:
// rating, then team, then position, then the player. Drawn on one canvas from a clock, so any frame can be checked.
const {sin,cos,abs,min,max,PI,floor,hypot}=Math,TAU=PI*2,clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>1-(1-clamp(t))**3,back=t=>{t=clamp(t);return 1+2.4*(t-1)**3+1.4*(t-1)**2;};
export const SCENES={
 neon:{end:3.6,beats:[.35,1.25,2.15],sounds:[[.35,'tab'],[1.25,'tab'],[2.15,'tab'],[3.2,'whoosh']]},
 ice:{end:3.7,beats:[.4,1.35,2.3],sounds:[[.4,'flip'],[1.35,'flip'],[2.3,'flip'],[3.2,'block']]},
 aurora:{end:4.1,beats:[.5,1.5,2.5],sounds:[[.1,'whoosh'],[1.5,'whoosh'],[2.5,'whoosh'],[3.6,'rare']]},
 eclipse:{end:4.6,beats:[.5,1.6,2.7],sounds:[[.1,'whoosh'],[2.7,'whoosh'],[3.7,'boom']]},
 // These three are played out in 3D by a real player on the floor (see Walkout.jsx).
 dunkout:{end:4.6,beats:[.35,1.35,2.35],show:true,sounds:[[.2,'crowd'],[1.2,'squeak'],[2.4,'bounce'],[3.0,'bounce'],[3.95,'dunk']]},
 walkout:{end:5.4,beats:[.6,1.9,3.1],show:true,sounds:[[.1,'whoosh'],[.6,'tom'],[1.9,'tom'],[3.1,'tom'],[4.7,'boom']]},
 throne:{end:6.4,beats:[.7,2.1,3.5],show:true,sounds:[[.1,'whoosh'],[.7,'boom'],[2.1,'boom'],[3.5,'boom'],[5.2,'rare'],[6,'boom']]},
 board:{end:2.5,beats:[.25,.85,1.45],sounds:[[.25,'squeak'],[.85,'squeak'],[1.45,'squeak'],[2.2,'whistle']]},
 flaps:{end:2.75,beats:[.2,.7,1.2],sounds:[[.2,'tab'],[.45,'tab'],[.7,'tab'],[.95,'tab'],[1.2,'tab'],[1.45,'tab'],[2.35,'whoosh']]},
 fire:{end:3.15,beats:[.55,1.25,1.95],sounds:[[.1,'whoosh'],[.55,'bounce'],[1.25,'bounce'],[1.95,'bounce'],[2.45,'whoosh']]},
 jumbo:{end:3.6,beats:[.45,1.3,2.15],sounds:[[.4,'tab'],[.95,'whoosh'],[1.8,'whoosh'],[2.65,'whoosh'],[3.3,'boom']]},
 clock:{end:1.9,beats:[.15,.7,1.25],sounds:[[.15,'tab'],[.7,'tab'],[1.25,'tab'],[1.72,'buzzer']]},
 banners:{end:3.7,beats:[.35,1.3,2.25],sounds:[[.3,'whoosh'],[1.25,'whoosh'],[2.2,'whoosh'],[3.35,'boom']]},
 glass:{end:4.3,beats:[.4,1.4,2.4],sounds:[[.4,'tab'],[1.4,'tab'],[2.4,'tab'],[3.25,'bounce'],[3.55,'bounce'],[4.02,'dunk']]},
 lights:{end:6.6,beats:[.9,3.7,4.7],sounds:[[.2,'whoosh'],[3.2,'rare'],[3.7,'boom'],[4.7,'boom'],[5.6,'whoosh']]},
 film:{end:5.4,beats:[.5,2,3.5],sounds:[[.5,'tab'],[2,'tab'],[3.5,'tab'],[4.6,'whoosh']]},
};
// Which build-up a card gets. Blacktop and Steel are dealt straight to you. Stars from before 1980 get the film.
const BY_RANK=[null,null,'clock','board','flaps','fire','jumbo','neon','ice','banners','aurora','eclipse','glass','dunkout','walkout','throne'];
export const sceneFor=(card,rank)=>rank>=7&&rank<11&&card.player?.season<1980?'film':BY_RANK[rank]||null;
// One scene for each rarity in a pack, on its best card, so a big pack never plays the same one twice in a row.
// Aurora and up always get theirs. Cards come in worst to best.
export const scenesFor=(cards,rankOf)=>cards.map((card,i)=>{const rank=rankOf(card);return rank>=10||!cards.slice(i+1).some(other=>rankOf(other)===rank)?sceneFor(card,rank):null;});
const type=(size,style='italic ')=>style+'800 '+Math.max(1,size)+'px "Barlow Condensed","Arial Narrow",sans-serif';
const sheet=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return [c,c.getContext('2d')];};
const fitText=(c,text,size,room,style)=>{c.font=type(size,style);const wide=c.measureText(text).width;if(wide>room)c.font=type(size*room/wide,style);};
// info: {ovr, team, nick, position, main, trim, tier, legend}
export function createScene(id,info,random=Math.random){
 const words=[String(info.ovr),info.nick.toUpperCase(),info.position],{beats,end}=SCENES[id];
 const at=t=>t<beats[0]?-1:t<beats[1]?0:t<beats[2]?1:2;
 const make={
  // Midnight: a wet street, a brick wall, and three signs buzzing on one at a time.
  neon(){
   const [wall,g]=sheet(480,900);g.fillStyle='#0a0d1f';g.fillRect(0,0,480,900);for(let y=0,r=0;y<900;y+=22,r++)for(let x=r%2?-24:0;x<480;x+=48){const v=random();g.fillStyle=`hsl(${226+v*14} ${30+v*14}% ${9+v*5}%)`;g.fillRect(x+1,y+1,46,20);}
   const inks=[info.tier,'#ff6fae','#ffd35c'],signs=words.map((word,i)=>{const [s,q]=sheet(720,280);q.textAlign='center';q.textBaseline='middle';q.lineJoin='round';fitText(q,word,i===1?170:230,640);const [o,z]=sheet(720,280);z.textAlign='center';z.textBaseline='middle';z.lineJoin='round';z.font=q.font;z.strokeStyle='#39406b';z.lineWidth=7;z.strokeText(word,360,146);q.strokeStyle=inks[i];for(const [wide,a] of [[54,.05],[38,.08],[24,.16],[14,.34],[8,1]]){q.globalAlpha=a;q.lineWidth=wide;q.strokeText(word,360,146);}q.globalAlpha=1;q.strokeStyle='#fff';q.lineWidth=2.6;q.strokeText(word,360,146);return {on:s,off:o};}),rain=Array.from({length:70},()=>[random(),random(),.5+random()]);
   return (c,w,h,t)=>{
    const k=max(w/480,h/900);c.drawImage(wall,w/2-240*k,h/2-450*k,480*k,900*k);const sw=min(w*.98,h*.62),sh=sw*280/720,y0=h*.16,surge=clamp((t-3.15)/.4);
    beats.forEach((b,i)=>{const y=y0+i*sh*.92,d=t-b,on=d>0&&(d>.42||sin(d*75+i)>-.15),x=w/2-sw/2;c.globalAlpha=.8;c.drawImage(signs[i].off,x,y,sw,sh);if(on){const v=c.createRadialGradient(w/2,y+sh/2,0,w/2,y+sh/2,sw*.62);v.addColorStop(0,inks[i]+'3d');v.addColorStop(1,inks[i]+'00');c.fillStyle=v;c.globalAlpha=1;c.fillRect(0,y-sh,w,sh*3);c.drawImage(signs[i].on,x,y,sw,sh);c.save();c.translate(0,h*1.79-y*.62);c.scale(1,-.55);c.globalAlpha=.2+.05*sin(t*7+i);c.drawImage(signs[i].on,x+sin(t*3)*2,0,sw,sh);c.restore();}});
    c.globalAlpha=1;const wet=c.createLinearGradient(0,h*.78,0,h);wet.addColorStop(0,'#05071200');wet.addColorStop(1,'#050712d9');c.fillStyle=wet;c.fillRect(0,h*.78,w,h*.22);c.strokeStyle='#b9c6ff';c.lineWidth=1.2;for(const [x,y,v] of rain){const yy=((y+t*1.5*v)%1.1)*h,xx=x*w-yy*.06;c.globalAlpha=.1+.16*v;c.beginPath();c.moveTo(xx,yy);c.lineTo(xx-2,yy+h*.035*v);c.stroke();}
    c.globalAlpha=surge*surge;c.fillStyle='#dfe6ff';c.fillRect(0,0,w,h);c.globalAlpha=1;};
  },
  // Glacier: every clue freezes solid, the ice cracks a little more each time, and then it lets go.
  ice(){
   const [frost,g]=sheet(520,900);const bg=g.createRadialGradient(260,380,20,260,430,620);bg.addColorStop(0,'#c9f7ff');bg.addColorStop(.42,'#4cb5c9');bg.addColorStop(1,'#06222c');g.fillStyle=bg;g.fillRect(0,0,520,900);g.strokeStyle='#ffffff';
   const branch=(x,y,a,l,n)=>{if(n<0||l<5)return;const x2=x+cos(a)*l,y2=y+sin(a)*l;g.globalAlpha=.07+.05*n;g.lineWidth=.6+n*.55;g.beginPath();g.moveTo(x,y);g.lineTo(x2,y2);g.stroke();branch(x2,y2,a+(random()-.5)*.35,l*.86,n-1);if(random()<.85)branch(x2,y2,a+.75+random()*.3,l*.55,n-1);if(random()<.85)branch(x2,y2,a-.75-random()*.3,l*.55,n-1);};for(let i=0;i<26;i++){const e=random()*4|0,p=random();branch(e%2?(e>2?520:0):p*520,e%2?p*900:e?900:0,random()*TAU,34+random()*36,5);}
   const ice=words.map((word,i)=>{const [s,q]=sheet(560,250);q.textAlign='center';q.textBaseline='middle';fitText(q,word,i===1?170:232,520);const v=q.createLinearGradient(0,20,0,230);v.addColorStop(0,'#ffffff');v.addColorStop(.48,'#d5fbff');v.addColorStop(.52,'#6fdcef');v.addColorStop(1,'#f4ffff');q.lineJoin='round';q.strokeStyle='#0b3a48';q.lineWidth=15;q.strokeText(word,280,130);q.fillStyle=v;q.fillText(word,280,130);q.globalCompositeOperation='source-atop';q.strokeStyle='#ffffffb8';for(let n=0;n<9;n++){q.lineWidth=1+random()*2;q.beginPath();let x=random()*560,y=random()*250;q.moveTo(x,y);for(let m=0;m<4;m++){x+=(random()-.5)*110;y+=(random()-.5)*90;q.lineTo(x,y);}q.stroke();}return s;});
   const cracks=beats.map(()=>Array.from({length:7},()=>{const pts=[];let a=random()*TAU,r=0;for(let i=0;i<9;i++){pts.push([cos(a)*r,sin(a)*r]);r+=.05+random()*.1;a+=(random()-.5)*.5;}return pts;})),hits=[[.32,.3],[.7,.5],[.42,.72]];
   const shards=Array.from({length:15},(_,i)=>{const a=i/15*TAU,b=(i+1)/15*TAU;return {a,b,spin:(random()-.5)*2.6,fall:.5+random()};});
   return (c,w,h,t)=>{
    const go=max(0,t-3.18),jolt=beats.reduce((n,b)=>t>=b?max(n,1-(t-b)/.2):n,0)*7,paintAll=()=>{const k=max(w/520,h/900);c.drawImage(frost,w/2-260*k,h/2-450*k,520*k,900*k);const iw=min(w*.96,h*.56),ih=iw*250/560;beats.forEach((b,i)=>{const p=clamp((t-b)/.34);if(!p)return;const y=h*.2+i*ih*.98;c.save();c.globalAlpha=min(1,p*1.6);c.beginPath();c.rect(0,y+ih*(1-ease(p)),w,ih);c.clip();c.drawImage(ice[i],w/2-iw/2,y,iw,ih);c.restore();});
     c.strokeStyle='#ffffff';c.lineJoin='round';cracks.forEach((set,i)=>{const p=ease((t-beats[i])/.22);if(p<=0)return;const [x,y]=[hits[i][0]*w,hits[i][1]*h],r=max(w,h);for(const pts of set)for(const [wide,al] of [[4.5,.22],[1.6,.9]]){c.globalAlpha=al;c.lineWidth=wide;c.beginPath();pts.slice(0,1+Math.ceil((pts.length-1)*p)).forEach(([a,b],n)=>n?c.lineTo(x+a*r,y+b*r):c.moveTo(x+a*r,y+b*r));c.stroke();}});c.globalAlpha=1;};
    c.fillStyle='#04141b';c.fillRect(0,0,w,h);c.save();c.translate(sin(t*120)*jolt,cos(t*101)*jolt);
    if(!go)paintAll();else{const R=hypot(w,h);for(const s of shards){c.save();const m=(s.a+s.b)/2,push=go*go*h*1.5;c.translate(w/2+cos(m)*push*.8,h*.45+sin(m)*push*.5+go*go*h*2.6*s.fall);c.rotate(s.spin*go*2.4);c.translate(-w/2,-h*.45);c.beginPath();c.moveTo(w/2,h*.45);c.lineTo(w/2+cos(s.a)*R,h*.45+sin(s.a)*R);c.lineTo(w/2+cos(s.b)*R,h*.45+sin(s.b)*R);c.clip();paintAll();c.restore();}}
    c.restore();};
  },
  // Aurora: the sky opens up and writes it out in light.
  aurora(){
   const strip=(top,low)=>{const [s,q]=sheet(4,256),v=q.createLinearGradient(0,0,0,256);v.addColorStop(0,top+'00');v.addColorStop(.3,top+'88');v.addColorStop(.78,low+'dd');v.addColorStop(.86,'#ffffffaa');v.addColorStop(1,low+'00');q.fillStyle=v;q.fillRect(0,0,4,256);return s;},bands=[strip('#7a4dff','#2bffb0'),strip('#ff5fd0','#38f0ff'),strip('#3a6bff','#a6ff5f')],stars=Array.from({length:120},()=>[random(),random()*.8,random()]),hills=Array.from({length:26},(_,i)=>random()*.05+.045*sin(i*.9)+.09);
   return (c,w,h,t)=>{
    const sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,'#050316');sky.addColorStop(.6,'#0a1836');sky.addColorStop(1,'#0e3a44');c.fillStyle=sky;c.fillRect(0,0,w,h);c.fillStyle='#fff';for(const [x,y,v] of stars){c.globalAlpha=(.25+.6*v)*(.6+.4*sin(t*3+v*40));c.fillRect(x*w,y*h,1+v*1.6,1+v*1.6);}
    const pull=ease((t-3.4)/.7);c.globalCompositeOperation='lighter';bands.forEach((band,n)=>{const cols=46;for(let i=0;i<cols;i++){const u=i/(cols-1),x=lerp(u*w*1.1-w*.05,w/2+(u-.5)*w*.12,pull),wave=sin(u*7+t*(.8+n*.23)+n*2)+.6*sin(u*15-t*1.1+n),tall=h*(.42+.12*sin(u*9+t+n))*(1+pull*.8),y=h*(.06+n*.1)+wave*h*.04;c.globalAlpha=clamp(t*1.4)*(.2+.17*sin(u*22+t*2.6+n*3)+.12)*(1+pull*1.4);c.drawImage(band,x,y,w*1.1/cols+1.5,tall);}});c.globalCompositeOperation='source-over';
    c.textAlign='center';c.textBaseline='middle';beats.forEach((b,i)=>{const p=clamp((t-b)/.55);if(!p)return;const y=h*(.3+i*.165)-(1-ease(p))*-28,size=min(w*.3,h*.15)*(i===1?.62:1);fitText(c,words[i],size,w*.88);const v=c.createLinearGradient(w*.1,0,w*.9,0),s=.5+.5*sin(t*1.8+i);v.addColorStop(0,'#7dffc8');v.addColorStop(.25+.5*s,'#ffffff');v.addColorStop(1,'#c79bff');c.globalAlpha=p*.24*(1-pull);c.strokeStyle='#7dffc8';c.lineWidth=size*.24;c.lineJoin='round';c.strokeText(words[i],w/2,y);c.globalAlpha=p*(1-pull);c.fillStyle=v;c.fillText(words[i],w/2,y);});
    c.globalAlpha=1;c.fillStyle='#02060b';c.beginPath();c.moveTo(0,h);hills.forEach((v,i)=>c.lineTo(i/(hills.length-1)*w,h*(1-v)));c.lineTo(w,h);c.fill();c.globalAlpha=ease((t-3.8)/.3);c.fillStyle='#eafff6';c.fillRect(0,0,w,h);c.globalAlpha=1;};
  },
  // Eclipse: the moon crosses the sun, the clues come up as the light goes, and then the ring.
  eclipse(){
   const rays=Array.from({length:90},()=>[random()*TAU,.25+random()*.9,.3+random()]),stars=Array.from({length:90},()=>[random(),random(),random()]);
   return (c,w,h,t)=>{
    const R=min(w*.36,h*.2),x=w/2,y=h*.4,p=ease(t/3.6),mx=x+(1-p)*R*2.6,dark=clamp((t-.6)/2.8),full=clamp((t-3.45)/.25),sky=c.createLinearGradient(0,0,0,h);sky.addColorStop(0,`rgb(${lerp(196,5,dark)},${lerp(92,4,dark)},${lerp(30,12,dark)})`);sky.addColorStop(1,`rgb(${lerp(255,34,dark)},${lerp(170,12,dark)},${lerp(80,18,dark)})`);c.fillStyle=sky;c.fillRect(0,0,w,h);
    c.fillStyle='#fff';for(const [a,b,v] of stars){c.globalAlpha=dark*dark*v*.8;c.fillRect(a*w,b*h,1.4,1.4);}c.globalAlpha=1;
    const glow=c.createRadialGradient(x,y,R*.8,x,y,R*(2.7+full));glow.addColorStop(0,'#ffe2a0');glow.addColorStop(.3,'#ff9a2ea0');glow.addColorStop(1,'#ff5a0000');c.fillStyle=glow;c.globalAlpha=lerp(.95,.55,dark)+full*.45;c.fillRect(0,0,w,h);c.globalAlpha=1;c.fillStyle='#fff3cf';c.beginPath();c.arc(x,y,R,0,TAU);c.fill();
    if(full){c.save();c.translate(x,y);c.globalCompositeOperation='lighter';for(const [a,l,v] of rays){c.globalAlpha=full*v*.55;c.strokeStyle='#ffc46b';c.lineWidth=1.5+v*3;c.beginPath();c.moveTo(cos(a+t*.05)*R,sin(a+t*.05)*R);c.lineTo(cos(a+t*.05)*R*(1+l*full),sin(a+t*.05)*R*(1+l*full));c.stroke();}c.restore();}
    c.fillStyle='#07040a';c.beginPath();c.arc(mx,y,R*1.012,0,TAU);c.fill();
    if(p>.93){const q=clamp((p-.93)/.06),fx=x-R*.72,fy=y-R*.7,f=c.createRadialGradient(fx,fy,0,fx,fy,R*(.5+q));f.addColorStop(0,'#ffffff');f.addColorStop(.25,'#fff0c0aa');f.addColorStop(1,'#ff9a2e00');c.globalAlpha=q*(1-full*.5);c.fillStyle=f;c.fillRect(0,0,w,h);c.globalAlpha=1;}
    c.textAlign='center';c.textBaseline='middle';beats.forEach((b,i)=>{const q=clamp((t-b)/.4);if(!q)return;const yy=i?y+R*(1.95+(i-1)*.95):y,size=i?R*(i===1?.62:.8):R*1.05;c.globalAlpha=q*(i?1:lerp(1,1,q));fitText(c,words[i],size,w*.9);c.fillStyle=i?'#fff0d0':dark>.55||mx-x<R*1.2?'#ffb54a':'#5b2205';c.fillText(words[i],x,yy+(1-ease(q))*18);});
    c.globalAlpha=ease((t-4.2)/.35);c.fillStyle='#fff6df';c.fillRect(0,0,w,h);c.globalAlpha=1;};
  },
  // Emerald: he gets drawn up on the coach's board, in chalk.
  board(){
   const W=600,H=1180,chalk=(draw,rough=.32)=>{const [s,g]=sheet(W,H);g.strokeStyle=g.fillStyle='#eafff2';g.lineCap=g.lineJoin='round';g.textAlign='center';g.textBaseline='middle';draw(g);g.globalCompositeOperation='destination-out';for(let i=0;i<5200;i++){g.globalAlpha=random()*rough+.12;g.fillRect(random()*W,random()*H,1+random()*2.6,1+random()*2.2);}return s;};
   const [slate,g]=sheet(W,H),bg=g.createRadialGradient(W/2,H*.4,40,W/2,H*.45,W);bg.addColorStop(0,'#1d6a47');bg.addColorStop(1,'#0a2b1d');g.fillStyle=bg;g.fillRect(0,0,W,H);
   for(let i=0;i<46;i++){g.globalAlpha=.025+random()*.045;g.fillStyle='#d9ffe9';g.beginPath();g.ellipse(random()*W,random()*H,60+random()*170,10+random()*34,random()*3,0,TAU);g.fill();}
   const court=chalk(c=>{c.globalAlpha=.42;c.lineWidth=5;c.strokeRect(34,30,W-68,H+40);c.strokeRect(W/2-86,30,172,250);c.beginPath();c.arc(W/2,280,72,0,PI);c.stroke();c.beginPath();c.arc(W/2,76,20,0,TAU);c.stroke();c.beginPath();c.moveTo(74,30);c.lineTo(74,150);c.bezierCurveTo(90,470,W-90,470,W-74,150);c.lineTo(W-74,30);c.stroke();});
   const rows=[[W*.5,H*.3,310],[W*.5,H*.52,150],[W*.5,H*.69,190]],text=words.map((word,i)=>chalk(c=>{fitText(c,word,rows[i][2],W*.7,'');c.fillText(word,rows[i][0],rows[i][1]);},.26));
   const marks=[[70,H*.41,'O'],[W-72,H*.39,'X'],[74,H*.64,'X'],[W-76,H*.62,'O'],[W*.5,H*.86,'O']],xo=chalk(c=>marks.forEach(([x,y,k])=>{c.lineWidth=8;c.beginPath();if(k==='O')c.arc(x,y,22,0,TAU);else{c.moveTo(x-18,y-18);c.lineTo(x+18,y+18);c.moveTo(x+18,y-18);c.lineTo(x-18,y+18);}c.stroke();}));
   const routes=[[[W*.45,H*.84],[W*.04,H*.8],[70,H*.45]],[[70,H*.375],[W*.12,H*.1],[W*.6,H*.115]],[[W-76,H*.59],[W*1.02,H*.36],[W*.84,H*.19]]];
   return (c,w,h,t)=>{
    const out=ease((t-2.22)/.28);c.fillStyle='#04120b';c.fillRect(0,0,w,h);c.save();c.translate(w/2,h/2-out*h*1.05);c.rotate(out*-.05);const f=w/h>W/H*1.25?h/H:max(w/W,h/H);c.scale(f,f);c.translate(-W/2,-H/2);
    c.drawImage(slate,0,0);c.drawImage(court,0,0);c.globalAlpha=clamp(t*5);c.drawImage(xo,0,0);c.globalAlpha=1;
    // Each clue is written left to right, then the play moves on to the next spot.
    beats.forEach((b,i)=>{const p=clamp((t-b)/.3);if(p<=0)return;const reach=W*.04+W*.92*p;c.save();c.beginPath();c.rect(0,0,reach,H);c.clip();c.drawImage(text[i],0,0);c.restore();
     if(p<1){c.fillStyle='#fff';c.beginPath();c.roundRect(reach-7,rows[i][1]+sin(t*70)*rows[i][2]*.3-9,26,17,5);c.fill();}
     const q=clamp((t-b-.18)/.34);if(q>0){const [A,B,C]=routes[i],pt=u=>[(1-u)**2*A[0]+2*u*(1-u)*B[0]+u*u*C[0],(1-u)**2*A[1]+2*u*(1-u)*B[1]+u*u*C[1]];c.strokeStyle='#ffe27ad9';c.lineWidth=7;c.setLineDash([22,15]);c.beginPath();for(let n=0;n<=20;n++){const [x,y]=pt(n/20*q);if(n)c.lineTo(x,y);else c.moveTo(x,y);}c.stroke();c.setLineDash([]);const [x,y]=pt(q),[x0,y0]=pt(max(0,q-.06)),an=Math.atan2(y-y0,x-x0);c.beginPath();for(const s of [-.55,.55]){c.moveTo(x,y);c.lineTo(x-cos(an+s)*28,y-sin(an+s)*28);}c.stroke();}});
    const ring=clamp((t-1.86)/.3);if(ring){c.strokeStyle='#ffe27a';c.lineWidth=11;c.beginPath();c.ellipse(W/2,H*.3,W*.34,H*.125,-.06,-PI*.6,-PI*.6+TAU*1.04*ring);c.stroke();}
    c.strokeStyle='#6b4526';c.lineWidth=22;c.strokeRect(-9,-9,W+18,H+18);c.restore();
   };
  },
  // Sapphire: the arrivals board flips over, letter by letter, until it says who is landing.
  flaps(){
   const LET='ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789',COL=8,lines=[words[0],words[1].slice(0,14),words[2]],rows=[];
   lines.forEach((line,i)=>{const cols=max(COL,line.length),pad=floor((cols-line.length)/2);rows.push({cols,cells:Array.from({length:cols},(_,n)=>({to:line[n-pad]||' ',stop:beats[i]+.12+n*.045+random()*.07,seed:floor(random()*36)}))});});
   const LABEL=['RATING','TEAM','POSITION'];
   const face=(c,ch,x,y,bw,bh,top,squash,ink)=>{c.save();c.beginPath();if(top)c.rect(x,y+bh/2*(1-squash),bw,bh/2*squash);else c.rect(x,y+bh/2,bw,bh/2*squash);c.clip();c.fillStyle=top?'#1b2434':'#141b28';c.fillRect(x,y,bw,bh);if(ch!==' '){c.translate(x+bw/2,y+bh/2);c.scale(1,squash);c.font=type(bh*.86,'');c.fillStyle=ink;c.fillText(ch,0,bh*.045);}c.restore();};
   return (c,w,h,t)=>{
    const bg=c.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#0c1a38');bg.addColorStop(1,'#04070f');c.fillStyle=bg;c.fillRect(0,0,w,h);const fall=max(0,t-2.35);c.textAlign='center';c.textBaseline='middle';
    const wide=min(w*.9,560),x0=w/2-wide/2,big=[1.75,1,1.35],rh=min(h*.115,84),gap=rh*.62,total=(big[0]+big[1]+big[2])*rh+gap*3.2;let y=h*.44-total/2+gap*.5;
    if(!fall){c.fillStyle='#0a0e17';c.beginPath();c.roundRect(x0-12,y-gap*1.05,wide+24,total+gap*.5,16);c.fill();}
    rows.forEach((row,i)=>{const bh=rh*big[i],bw=min(wide/row.cols,bh*.74),x1=w/2-bw*row.cols/2,ink=i===1?'#ffffff':info.tier;
     if(!fall){c.font=type(gap*.42,'');c.textAlign='left';c.fillStyle='#8fb4ff';c.fillText(LABEL[i],x0+4,y-gap*.36);c.textAlign='center';c.fillStyle=t>row.cells.at(-1).stop?'#5dff9b':'#ffb14a';c.beginPath();c.arc(x0+wide-10,y-gap*.38,gap*.13,0,TAU);c.fill();}
     row.cells.forEach((cell,n)=>{const step=.055,left=cell.stop-t,k=left>0?floor(left/step):0,at=k?LET[(cell.seed+k)%36]:cell.to,was=left>-step?LET[(cell.seed+k+1)%36]:cell.to,f=left>-step?1-((left%step+step)%step)/step:1,on=t>beats[i]-.05;
      const drop=max(0,fall-(cell.seed%7)*.022),px=x1+n*bw+1.5,py=y+drop*drop*h*7;if(py>h)return;c.save();if(drop){c.translate(px+bw/2,py+bh/2);c.rotate(drop*((cell.seed%11)-5)*.9);c.translate(-px-bw/2,-py-bh/2);}
      if(!on){face(c,' ',px,py,bw-3,bh,true,1,ink);face(c,' ',px,py,bw-3,bh,false,1,ink);}
      else{face(c,at,px,py,bw-3,bh,true,1,ink);face(c,was,px,py,bw-3,bh,false,1,ink);if(f<.5)face(c,was,px,py,bw-3,bh,true,1-f*2,ink);else face(c,at,px,py,bw-3,bh,false,f*2-1,ink);}
      c.fillStyle='#04070f';c.fillRect(px,py+bh/2-1,bw-3,2);c.restore();});
     y+=bh+gap;});
   };
  },
  // Ruby: the ball is so hot it brands the floor every time it lands, and then the floor goes up.
  fire(){
   const [floorArt,g]=sheet(480,800);for(let x=0;x<480;x+=40){let y=-random()*200;while(y<800){const l=150+random()*190,v=random();g.fillStyle=`hsl(${24+v*5} ${46+v*8}% ${24+v*8}%)`;g.fillRect(x,y,39,l-1.5);g.globalAlpha=.16;g.strokeStyle='#1c0d05';for(let n=0;n<4;n++){const gx=x+4+random()*32;g.beginPath();g.moveTo(gx,y);g.bezierCurveTo(gx+5,y+l*.3,gx-5,y+l*.6,gx+2,y+l);g.stroke();}g.globalAlpha=1;y+=l;}}
   const brand=words.map((word,i)=>{const [s,q]=sheet(560,240);q.textAlign='center';q.textBaseline='middle';q.fillStyle='#fff';fitText(q,word,i===1?190:230,530,'');q.fillText(word,280,126);return s;}),tint=(src,color)=>{const [s,q]=sheet(src.width,src.height);q.drawImage(src,0,0);q.globalCompositeOperation='source-in';q.fillStyle=color;q.fillRect(0,0,s.width,s.height);return s;},hot=brand.map(s=>tint(s,'#fff3b8')),warm=brand.map(s=>tint(s,'#ff6a1e')),char=brand.map(s=>tint(s,'#160602'));
   const embers=Array.from({length:90},()=>({a:random()*TAU,v:.3+random(),l:.4+random()*.7,s:1+random()*2.6})),at3=[.24,.5,.74];
   return (c,w,h,t)=>{
    const k=max(w/480,h/800);c.fillStyle='#120503';c.fillRect(0,0,w,h);const hit=beats.reduce((n,b)=>t>=b?max(n,1-(t-b)/.22):n,0),jolt=hit>0?hit*hit*9:0;c.save();c.translate(sin(t*110)*jolt,cos(t*97)*jolt);c.drawImage(floorArt,w/2-240*k,h/2-400*k,480*k,800*k);
    const v=c.createRadialGradient(w/2,h*.45,h*.1,w/2,h*.45,h*.72);v.addColorStop(0,'#12050300');v.addColorStop(1,'#120503e6');c.fillStyle=v;c.fillRect(-20,-20,w+40,h+40);
    const bw=min(w*.92,h*.62),bh=bw*240/560;
    beats.forEach((b,i)=>{const d=t-b;if(d<0)return;const x=w/2-bw/2,y=h*at3[i]*.9-bh/2,cool=clamp(d/.75);c.globalAlpha=1;c.drawImage(char[i],x,y,bw,bh);c.globalCompositeOperation='lighter';for(const [dx,dy] of [[-3,0],[3,0],[0,-3],[0,3]]){c.globalAlpha=(1-cool)*.55+.34;c.drawImage(warm[i],x+dx,y+dy,bw,bh);}c.globalAlpha=max(0,1-d/.42);c.drawImage(hot[i],x,y,bw,bh);c.globalCompositeOperation='source-over';c.globalAlpha=1;
     for(const e of embers){const q=d/e.l;if(q>1)continue;const far=ease(q)*e.v*bw*.62;c.globalAlpha=1-q;c.fillStyle=e.s>2.2?'#fff0b0':'#ff8a3e';c.fillRect(w/2+cos(e.a)*far,y+bh/2+sin(e.a)*far*.62-q*h*.05,e.s,e.s);}c.globalAlpha=1;});
    // The ball, seen from above: it falls away from you and comes back up.
    const next=beats.findIndex(b=>t<b),from=next>0?beats[next-1]:0,to=next<0?null:beats[next];if(to!==null){const q=clamp((t-from)/(to-from)),y=h*lerp(next?at3[next-1]:.1,at3[next],q)*.9,r=min(w,h)*.1*(1+(next?1-(2*q-1)**2:(1-q)**1.4*1.6)*1.1);c.fillStyle='#0007';c.beginPath();c.ellipse(w/2,y+r*.5,r*.9,r*.5,0,0,TAU);c.fill();const halo=c.createRadialGradient(w/2,y,r*.6,w/2,y,r*2.1);halo.addColorStop(0,'#ff7a1ed0');halo.addColorStop(1,'#ff2d1e00');c.fillStyle=halo;c.beginPath();c.arc(w/2,y,r*2.1,0,TAU);c.fill();const b=c.createRadialGradient(w/2-r*.3,y-r*.35,1,w/2,y,r);b.addColorStop(0,'#fff3b8');b.addColorStop(.4,'#ff9a3e');b.addColorStop(1,'#a81e0c');c.fillStyle=b;c.beginPath();c.arc(w/2,y,r,0,TAU);c.fill();c.save();c.translate(w/2,y);c.rotate(t*8);c.strokeStyle='#4a0f04';c.lineWidth=max(2,r*.06);c.beginPath();c.moveTo(-r,0);c.lineTo(r,0);c.moveTo(0,-r);c.lineTo(0,r);c.stroke();c.beginPath();c.ellipse(0,0,r*.5,r,0,0,TAU);c.stroke();c.restore();}
    c.restore();
    // The floor burns away from the bottom up, and the card is what's under it.
    const rise=clamp((t-2.35)/.8);if(rise){const top=h*(1.1-rise*1.3),n=70,edge=Array.from({length:n+1},(_,i)=>{const u=i/n;return [u*w,top+h*(.035*sin(u*9+t*2)+.02*sin(u*23+1.7)+.013*sin(u*61+t*5)+.007*sin(u*131)+.05*(u-.5)**2*4)];}),path=off=>{c.beginPath();edge.forEach(([x,y],i)=>i?c.lineTo(x,y+off):c.moveTo(x,y+off));};
     path(0);c.lineTo(w+40,h+40);c.lineTo(-40,h+40);c.closePath();c.fillStyle='#0d0305';c.fill();const under=c.createLinearGradient(0,top,0,top+h*.6);under.addColorStop(0,'#ff4d2e8c');under.addColorStop(.3,'#c21e3a4d');under.addColorStop(1,'#0d030500');c.fillStyle=under;c.fill();
     c.lineJoin='round';for(const [wide,color,off] of [[h*.07,'#1a0502b0',-h*.022],[h*.03,'#ff5a1e80',0],[h*.014,'#ff9a3e',0],[h*.005,'#fff3b8',0]]){path(off);c.strokeStyle=color;c.lineWidth=wide;c.stroke();}
     for(const e of embers){const q=((t*1.5*e.v+e.a)%1),x=(e.a/TAU*w+sin(t*3+e.a*9)*9)%w,y=top-q*h*.34;c.globalAlpha=(1-q)*.95;c.fillStyle=e.s>2.2?'#fff0b0':'#ff8a3e';c.fillRect(x,y,e.s*1.5,e.s*1.5);}c.globalAlpha=1;}
   };
  },
  // Amethyst: the big screen over center court turns, one clue on every side.
  jumbo(){
   const FW=420,FH=300,faces=[...words,null].map((word,i)=>{const [s,g]=sheet(FW,FH),bg=g.createLinearGradient(0,0,FW,FH);bg.addColorStop(0,i===1?info.main:'#5a2fb0');bg.addColorStop(1,i===1?'#0d0818':'#1a0b36');g.fillStyle=bg;g.fillRect(0,0,FW,FH);g.textAlign='center';g.textBaseline='middle';if(word){g.fillStyle='#ffffff24';fitText(g,word,520,900);g.fillText(word,FW/2+20,FH/2);fitText(g,word,i===1?170:220,FW*.88);g.fillStyle=i===1?info.trim:'#fff';g.fillText(word,FW/2,FH*.5);g.font=type(30,'');g.fillStyle='#ffffffc0';g.fillText(['OVERALL','TEAM','POSITION'][i],FW/2,FH*.88);}else{g.fillStyle='#f4eaff';g.fillRect(0,0,FW,FH);}g.fillStyle='#0003';for(let y=0;y<FH;y+=4)g.fillRect(0,y,FW,1.2);return s;});
   const crowd=Array.from({length:240},()=>[random(),random(),random()]);
   return (c,w,h,t)=>{
    const bg=c.createLinearGradient(0,0,0,h);bg.addColorStop(0,'#07040f');bg.addColorStop(.6,'#1c0e38');bg.addColorStop(1,'#07040f');c.fillStyle=bg;c.fillRect(0,0,w,h);
    for(const [x,y,v] of crowd){c.globalAlpha=.12+.3*v*(.5+.5*sin(t*3+v*50));c.fillStyle=v>.94?'#ffffff':'#8f6ad8';const s=1.5+y*3;c.fillRect(((x+t*.012)%1)*w,h*(.56+y*.44),s,s);}c.globalAlpha=1;
    // Which side faces you. It swings round between clues and rings past a little.
    let turn=0;for(const b of [beats[1],beats[2],3])turn+=back((t-b+.42)/.52);const zoom=ease((t-3.02)/.56),drop=back(t/.42),half=min(w*.415,h*.25)*(1+zoom*zoom*7),cx=w/2,cy=h*.42-(1-drop)*h*.7,tall=half*2*FH/FW*1.04;
    c.strokeStyle='#3a2c5c';c.lineWidth=3;for(const s of [-1,1]){c.beginPath();c.moveTo(cx+s*half*.5,cy-tall*.6);c.lineTo(cx+s*half*.26,-10);c.stroke();}
    const list=faces.map((art,i)=>({art,a:(i-turn)*PI/2})).filter(f=>cos(f.a)>.12).sort((a,b)=>cos(a.a)-cos(b.a));
    const D=3.4,point=(a,u)=>{const x=cos(a)*u*1+sin(a),z=cos(a)-sin(a)*u,p=D/(D-z)*.72;return [cx+x*half*p*1.0,p];};
    for(const {art,a} of list){const n=48;for(let k=0;k<n;k++){const [x0,p0]=point(a,k/n*2-1),[x1]=point(a,(k+1)/n*2-1);if(x1<=x0)continue;const hh=tall*p0;c.drawImage(art,k*FW/n,0,FW/n,FH,x0,cy-hh/2,x1-x0+.9,hh);}
     const dim=1-cos(a);if(dim>.02){const [x0,p0]=point(a,-1),[x1,p1]=point(a,1);c.fillStyle='#07040f';c.globalAlpha=min(.75,dim);c.beginPath();c.moveTo(x0,cy-tall*p0/2);c.lineTo(x1,cy-tall*p1/2);c.lineTo(x1,cy+tall*p1/2);c.lineTo(x0,cy+tall*p0/2);c.fill();c.globalAlpha=1;}
     for(const s of [-1,1]){const [x0,p0]=point(a,-1),[x1,p1]=point(a,1);c.strokeStyle='#d9c2ff';c.lineWidth=max(3,half*.035);c.beginPath();c.moveTo(x0,cy+s*tall*p0/2);c.lineTo(x1,cy+s*tall*p1/2);c.stroke();}}
    // The ribbon ring underneath
    if(!zoom)for(let i=0;i<44;i++){const a=i/44*TAU+t*1.6,z=sin(a);c.globalAlpha=.35+.4*(z+1)/2;c.fillStyle=i%4?'#b48cff':'#fff';c.beginPath();c.arc(cx+cos(a)*half*1.02,cy+tall*.62+z*half*.13,2+z*1.1,0,TAU);c.fill();}c.globalAlpha=1;
    const white=clamp((t-3.34)/.24);if(white){c.globalAlpha=white;c.fillStyle='#f4eaff';c.fillRect(0,0,w,h);c.globalAlpha=1;}
   };
  },
  // Gold: the shot clock is running out, and it is spelling out who is coming.
  clock(){
   const dots=words.map(word=>{const H=20,ruler=sheet(1,1)[1];ruler.font=type(21,'');const wide=[...word].map(letter=>Math.ceil(ruler.measureText(letter).width)+1),W=max(34,wide.reduce((a,b)=>a+b,3)),[s,g]=sheet(W,H);g.fillStyle='#fff';g.textBaseline='middle';g.font=type(21,'');let at=(W-wide.reduce((a,b)=>a+b,-1))/2;[...word].forEach((letter,i)=>{g.fillText(letter,at,H/2+1);at+=wide[i];});const data=g.getImageData(0,0,W,H).data,list=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)list.push([x,y,data[(y*W+x)*4+3]>110]);void s;return {W,H,list};});
   return (c,w,h,t)=>{
    const i=max(0,at(t)),{W,H,list}=dots[i],bw=min(w*.86,h*.62,470),step=bw/(W+4),bh=step*(H+5),x0=w/2-bw/2,y0=h*.44-bh/2,out=clamp((t-1.72)/.18),pulse=.5+.5*sin(t*26);
    c.fillStyle='#050408';c.fillRect(0,0,w,h);c.save();c.translate(sin(t*90)*out*5,0);
    c.fillStyle='#17141d';c.beginPath();c.roundRect(x0-16,y0-16,bw+32,bh+32,18);c.fill();c.fillStyle='#08070b';c.beginPath();c.roundRect(x0,y0,bw,bh,8);c.fill();
    const lit=clamp((t-beats[i])*9)*(t<beats[0]?0:1),r=step*.4;
    for(const [x,y,on] of list){const sweep=clamp(lit*(W+6)-x);c.fillStyle=on&&sweep>0?out?'#ff3b30':info.tier:'#ffffff0d';c.fillRect(x0+(x+2)*step-r+step/2,y0+(y+2.5)*step-r+step/2,r*2,r*2);}
    const left=max(0,1.72-t),bar=left/1.72;c.fillStyle='#ffffff1c';c.fillRect(x0,y0+bh+30,bw,7);c.fillStyle=left<.6?'#ff3b30':info.tier;c.fillRect(x0,y0+bh+30,bw*bar,7);c.restore();
    if(out){c.strokeStyle='#ff3b30';c.globalAlpha=.55+.45*pulse;c.lineWidth=14;c.strokeRect(7,7,w-14,h-14);c.globalAlpha=1;}
   };
  },
  // Diamond: three banners drop out of the rafters.
  banners(){
   const BW=220,BH=460,look=[['#16323a',info.tier],[info.main,info.trim],['#16323a',info.tier]],labels=['OVERALL',info.nick.toUpperCase(),'POSITION'],big=[words[0],info.team||words[1],words[2]];
   const art=words.map((_,i)=>{const [s,g]=sheet(BW,BH),[bg,ink]=look[i];g.beginPath();g.moveTo(0,0);g.lineTo(BW,0);g.lineTo(BW,BH-46);g.lineTo(BW/2,BH);g.lineTo(0,BH-46);g.closePath();g.fillStyle=bg;g.fill();g.save();g.clip();g.strokeStyle=ink;g.lineWidth=9;g.strokeRect(13,-20,BW-26,BH-44);g.restore();g.fillStyle=ink;g.textAlign='center';g.textBaseline='middle';fitText(g,labels[i],34,BW-50,'');g.fillText(labels[i],BW/2,BH*.68);fitText(g,big[i],190,BW-44);g.fillText(big[i],BW/2,BH*.38);return s;});
   const dust=Array.from({length:50},()=>[random(),random(),random()]);
   return (c,w,h,t)=>{
    c.fillStyle='#04060a';c.fillRect(0,0,w,h);const off=t>end-.32?0:1;if(!off)return;
    const bw=min(w*.305,230),bh=bw*BH/BW,gap=bw*1.06;
    for(let i=0;i<3;i++){const p=clamp((t-beats[i]+.1)/.3);if(!p)continue;const x=w/2+(i-1)*gap,g=c.createLinearGradient(0,-40,0,h*.86);g.addColorStop(0,'#ffffff'+(i===at(t)?'59':'30'));g.addColorStop(1,'#ffffff00');c.globalAlpha=p;c.fillStyle=g;c.beginPath();c.moveTo(x-10,-30);c.lineTo(x+10,-30);c.lineTo(x+bw*.95,h*.9);c.lineTo(x-bw*.95,h*.9);c.fill();c.globalAlpha=1;}
    for(const [x,y,v] of dust){c.fillStyle='#ffffff'+(v>.5?'40':'22');c.fillRect((x*w+t*12*v)%w,(y*h*.8+t*9)%(h*.8),1.6,1.6);}
    for(let i=0;i<3;i++){const d=t-beats[i];if(d<0)continue;const roll=back(d/.5),n=22,sh=BH/n,top=h*.17,x0=w/2+(i-1)*gap-bw/2,shown=clamp(roll,0,1.06);
     c.fillStyle='#5d5a66';c.fillRect(x0-6,top-5,bw+12,5);for(let k=0;k<n;k++){const u=k/n;if(u>shown)break;const wave=sin(t*3.2+u*5+i)*u*7+sin(d*20)*max(0,.5-d)*u*22;c.drawImage(art[i],0,k*sh,BW,sh+1,x0+wave,top+u*bh,bw,bh/n+1);}
    }
   };
  },
  // Galaxy: a full-speed ball through the backboard.
  glass(){
   const N=11,R=[0,.2,.46,.8,1.5],pieces=[];
   for(let ring=0;ring<R.length-1;ring++)for(let i=0;i<N;i++){const a=(j,r)=>{const q=(j/N)*TAU+sin(j*7.3+r*9)*.16;return [cos(q)*R[r],sin(q)*R[r]];},pts=[a(i,ring),a(i+1,ring),a(i+1,ring+1),a(i,ring+1)],mx=(pts[0][0]+pts[2][0])/2,my=(pts[0][1]+pts[2][1])/2;pieces.push({pts,mx,my,v:.7+random()*1.5,s:(random()-.5)*9,up:random()*1.1});}
   return (c,w,h,t)=>{
    const hit=4.02,cx=w/2,cy=h*.42,bw=min(w*.86,h*.72,560),bh=bw*.62,hx=cx,hy=cy+bh*.1,k=t-hit,glow=c.createRadialGradient(cx,cy,10,cx,cy,max(w,h)*.75);
    // Once it breaks there is nothing left but light and falling glass, so the card shows through.
    if(k>0)c.clearRect(0,0,w,h);else{c.fillStyle='#07040d';c.fillRect(0,0,w,h);}glow.addColorStop(0,k>0?'#ffffff':info.tier+(t>3?'70':'38'));glow.addColorStop(.35,k>0?info.tier:info.tier+'14');glow.addColorStop(1,'#07040d00');c.fillStyle=glow;c.globalAlpha=k>0?clamp(1-k*1.9):1;c.fillRect(0,0,w,h);c.globalAlpha=1;
    c.save();const shake=k>0?max(0,.4-k)*40:0;c.translate((random()-.5)*shake,(random()-.5)*shake);
    if(k<0){
     c.fillStyle='#ffffff17';c.fillRect(cx-bw/2,cy-bh/2,bw,bh);c.fillStyle='#ffffff12';c.beginPath();c.moveTo(cx-bw*.36,cy-bh/2);c.lineTo(cx-bw*.12,cy-bh/2);c.lineTo(cx-bw*.34,cy+bh/2);c.lineTo(cx-bw/2,cy+bh/2);c.lineTo(cx-bw/2,cy-bh*.1);c.fill();
     c.strokeStyle='#fff';c.lineWidth=max(4,bw*.016);c.strokeRect(cx-bw/2,cy-bh/2,bw,bh);c.strokeStyle='#ff5a3c';c.lineWidth=max(3,bw*.012);c.strokeRect(cx-bw*.13,cy+bh*.06,bw*.26,bh*.3);c.fillStyle='#ff5a3c';c.fillRect(cx-bw*.13,cy+bh*.42,bw*.26,bw*.022);
     const i=at(t);if(i>=0){const d=t-beats[i],p=ease(d/.22);c.save();c.translate(cx,cy-bh*.14);c.scale(lerp(1.7,1,p),lerp(1.7,1,p));c.globalAlpha=p;c.textAlign='center';c.textBaseline='middle';fitText(c,words[i],bh*.62,bw*.86);c.lineJoin='round';c.strokeStyle=info.tier;c.lineWidth=bw*.02;c.strokeText(words[i],0,0);c.fillStyle='#fff';c.fillText(words[i],0,0);c.restore();}
     // Two dribbles, then it leaves the floor and comes at the glass.
     if(t>2.95){const q=t-2.95,far=clamp((q-.6)/.47),x=lerp(cx-w*.3,hx,far),y=far?lerp(h*.98,hy,far)-sin(far*PI)*h*.16:h*.98-abs(sin(q*PI/.3))*h*.13,r=lerp(w*.15,bw*.075,far);c.save();c.translate(x,y);c.rotate(q*7);const g=c.createRadialGradient(-r*.3,-r*.35,1,0,0,r);g.addColorStop(0,'#ffb56b');g.addColorStop(1,'#b84d14');c.fillStyle=g;c.beginPath();c.arc(0,0,r,0,TAU);c.fill();c.strokeStyle='#3a1606';c.lineWidth=max(2,r*.06);c.beginPath();c.moveTo(-r,0);c.lineTo(r,0);c.moveTo(0,-r);c.lineTo(0,r);c.stroke();c.beginPath();c.ellipse(0,0,r*.5,r,0,0,TAU);c.stroke();c.restore();}
    }else for(const s of pieces){const f=bw*.62,grow=1+k*s.v*1.5,x=hx+s.mx*f*grow,y=hy+s.my*f*grow+k*k*h*1.05-k*s.up*h*.4;c.save();c.translate(x,y);c.rotate(k*s.s);c.globalAlpha=clamp(1.7-k*1.35);c.beginPath();s.pts.forEach(([px,py],i)=>{const a=(px-s.mx)*f,b=(py-s.my)*f*cos(k*s.s*1.3);if(i)c.lineTo(a,b);else c.moveTo(a,b);});c.closePath();c.fillStyle=(s.s>0?'#ffffff':info.tier)+'4d';c.fill();c.strokeStyle='#ffffffe6';c.lineWidth=1.6;c.stroke();c.restore();}
    c.restore();
   };
  },
  // 99: the building goes dark, every phone comes out, and the scoreboard counts up.
  lights(){
   const phones=Array.from({length:300},(_,i)=>{const row=i%10;return {x:random(),row,v:random(),y:.36+row*.066+random()*.02};});
   return (c,w,h,t)=>{
    c.fillStyle='#030308';c.fillRect(0,0,w,h);const pull=ease((t-5.6)/.95),cx=w/2,cy=h*.42,wash=clamp((t-beats[1])/.5);
    if(wash&&!pull){const g=c.createRadialGradient(cx,cy,10,cx,cy,max(w,h)*.8);g.addColorStop(0,info.main+'b0');g.addColorStop(1,info.main+'00');c.globalAlpha=wash;c.fillStyle=g;c.fillRect(0,0,w,h);c.globalAlpha=1;}
    const on=clamp(t/2.4);for(const p of phones){if(p.v>on*1.05)continue;const sway=sin(t*2.1+p.row*.7)*9,bend=(p.x-.5)**2*h*.16,x0=p.x*w*1.1-w*.05+sway,y0=p.y*h+bend,x=lerp(x0,cx,pull),y=lerp(y0,cy,pull),r=lerp(1.3+p.row*.22,3.4,pull),tw=.55+.45*sin(t*5+p.v*40);c.fillStyle=wash>p.v?(p.v>.5?info.trim:'#ffffff'):'#fdf6dc';c.globalAlpha=tw*.22;c.beginPath();c.arc(x,y,r*3.4,0,TAU);c.fill();c.globalAlpha=tw;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();}
    c.globalAlpha=1;if(pull){const r=ease((t-6)/.6)*max(w,h)*.5;if(r>0){const g=c.createRadialGradient(cx,cy,1,cx,cy,r);g.addColorStop(0,'#fff');g.addColorStop(.3,'#fff1a8');g.addColorStop(1,'#fff1a800');c.fillStyle=g;c.fillRect(0,0,w,h);}return;}
    // An odometer from 90 to 99 that slows as it gets there.
    const i=at(t),size=min(w*.52,h*.34);c.textAlign='center';c.textBaseline='middle';
    if(i===0){const p=clamp((t-beats[0])/2.2),n=90+9*(1-(1-p)**2.1),a=floor(n),f=n-a,s=ease((n-a-.55)/.45)*(f>.55?1:0),box=size*.92;c.save();c.beginPath();c.rect(0,cy-box/2,w,box);c.clip();c.font=type(size);c.fillStyle='#fff';c.fillText(a,cx,cy-s*box);if(a<99)c.fillText(a+1,cx,cy+box-s*box);c.restore();if(p>=1){const z=ease((t-beats[0]-2.2)/.3);c.font=type(size*(1+.16*(1-z)));c.fillStyle='#ffe98a';c.fillText('99',cx,cy);}c.font=type(size*.17,'');c.fillStyle='#ffffffb0';c.fillText('OVERALL',cx,cy+size*.52);}
    else if(i>0){const d=ease((t-beats[i])/.24);c.save();c.translate(cx,cy);c.scale(lerp(2.4,1,d),lerp(2.4,1,d));c.globalAlpha=d;fitText(c,words[i],size,w*.9);c.lineJoin='round';c.lineWidth=size*.05;c.strokeStyle='#000a';c.strokeText(words[i],0,0);c.fillStyle='#fff';c.fillText(words[i],0,0);c.restore();}
   };
  },
  // Legends: an old reel starts up, counts down, and burns through to the card.
  film(){
   const spots=Array.from({length:26},()=>[random(),random(),random()]),edge=Array.from({length:48},()=>.86+random()*.28);
   return (c,w,h,t)=>{
    const tick=floor(t*18),r2=n=>{const x=sin(tick*12.9898+n*78.233)*43758.5453;return x-floor(x);},jx=(r2(1)-.5)*4,jy=(r2(2)-.5)*5,cx=w/2+jx,cy=h*.43+jy,R=min(w*.4,h*.27),i=at(t),burn=clamp((t-4.6)/.8);
    c.fillStyle='#d8c59b';c.fillRect(0,0,w,h);const g=c.createRadialGradient(cx,cy,R*.4,cx,cy,max(w,h)*.72);g.addColorStop(0,'#fff3d000');g.addColorStop(1,'#3b2a12e8');c.fillStyle=g;c.fillRect(0,0,w,h);
    const lap=i<0?clamp(t/.5):(t-beats[i])/(i===2?1.1:1.5);c.fillStyle='#4a3a1e3d';c.beginPath();c.moveTo(cx,cy);c.arc(cx,cy,max(w,h),-PI/2,-PI/2+TAU*clamp(lap));c.fill();
    c.strokeStyle='#2a1e0d';c.lineWidth=2.5;c.beginPath();c.moveTo(0,cy);c.lineTo(w,cy);c.moveTo(cx,0);c.lineTo(cx,h);c.stroke();c.lineWidth=5;for(const k of [1,1.14]){c.beginPath();c.arc(cx,cy,R*k,0,TAU);c.stroke();}
    if(i>=0){c.fillStyle='#1d1407';c.textAlign='center';c.textBaseline='middle';fitText(c,words[i],R*1.35,R*1.78,'');c.fillText(words[i],cx,cy+R*.05);}
    c.fillStyle='#120c05';const hole=max(22,w*.055),sh=hole*1.5,run=(t*900)%(sh);for(const x of [0,w-hole]){c.fillRect(x,0,hole,h);c.fillStyle='#e9dcb8';for(let y=-sh+run;y<h;y+=sh){c.beginPath();c.roundRect(x+hole*.25,y,hole*.5,sh*.5,3);c.fill();}c.fillStyle='#120c05';}
    for(const [x,y,v] of spots){if(r2(v*90)>.35)continue;c.globalAlpha=.5;c.beginPath();c.arc(r2(x*50)*w,r2(y*70)*h,1+v*2.6,0,TAU);c.fill();}c.globalAlpha=.3;for(let n=0;n<3;n++)c.fillRect(r2(n+20)*w,0,1.2,h);c.globalAlpha=1;
    if(burn){const far=(burn**1.5)*hypot(w,h)*.68;for(const [k,color] of [[1.12,'#3a1204'],[1.05,'#ff8a1e'],[1,'#0b0703']]){c.fillStyle=color;c.beginPath();edge.forEach((e,n)=>{const a=n/edge.length*TAU,rr=far*k*lerp(1,e,.7);if(n)c.lineTo(cx+cos(a)*rr,cy+sin(a)*rr);else c.moveTo(cx+cos(a)*rr,cy+sin(a)*rr);});c.closePath();c.fill();}}
   };
  },
 };
 const draw=make[id]();return {end,draw};
}
