// The build-up before a good card. Each tier has its own moment, and every one gives the clues in the same order:
// rating, then team, then position, then the player. Drawn on one canvas from a clock, so any frame can be checked.
const {sin,cos,abs,min,max,PI,floor,hypot}=Math,TAU=PI*2,clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
const ease=t=>1-(1-clamp(t))**3,back=t=>{t=clamp(t);return 1+2.4*(t-1)**3+1.4*(t-1)**2;};
export const SCENES={
 clock:{end:1.9,beats:[.15,.7,1.25],sounds:[[.15,'tab'],[.7,'tab'],[1.25,'tab'],[1.72,'buzzer']]},
 banners:{end:3.7,beats:[.35,1.3,2.25],sounds:[[.3,'whoosh'],[1.25,'whoosh'],[2.2,'whoosh'],[3.35,'boom']]},
 glass:{end:4.3,beats:[.4,1.4,2.4],sounds:[[.4,'tab'],[1.4,'tab'],[2.4,'tab'],[3.25,'bounce'],[3.55,'bounce'],[4.02,'dunk']]},
 lights:{end:6.6,beats:[.9,3.7,4.7],sounds:[[.2,'whoosh'],[3.2,'rare'],[3.7,'boom'],[4.7,'boom'],[5.6,'whoosh']]},
 film:{end:5.4,beats:[.5,2,3.5],sounds:[[.5,'tab'],[2,'tab'],[3.5,'tab'],[4.6,'whoosh']]},
};
export const sceneFor=(card,ovr,rank)=>card.series==='legend'?'film':ovr>=99?'lights':rank>=4?'glass':rank===3?'banners':rank===2?'clock':null;
const type=(size,style='italic ')=>style+'800 '+Math.max(1,size)+'px "Barlow Condensed","Arial Narrow",sans-serif';
const sheet=(w,h)=>{const c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));return [c,c.getContext('2d')];};
const fitText=(c,text,size,room,style)=>{c.font=type(size,style);const wide=c.measureText(text).width;if(wide>room)c.font=type(size*room/wide,style);};
// info: {ovr, team, nick, position, main, trim, tier, legend}
export function createScene(id,info,random=Math.random){
 const words=[String(info.ovr),info.legend?'LEGEND':info.nick.toUpperCase(),info.position],{beats,end}=SCENES[id];
 const at=t=>t<beats[0]?-1:t<beats[1]?0:t<beats[2]?1:2;
 const make={
  // Gold: the shot clock is running out, and it is spelling out who is coming.
  clock(){
   const dots=words.map(word=>{const W=word.length>3?64:34,H=20,[s,g]=sheet(W,H);g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';fitText(g,word,21,W-2,'');g.fillText(word,W/2,H/2+1);const data=g.getImageData(0,0,W,H).data,list=[];for(let y=0;y<H;y++)for(let x=0;x<W;x++)list.push([x,y,data[(y*W+x)*4+3]>110]);void s;return {W,H,list};});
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
