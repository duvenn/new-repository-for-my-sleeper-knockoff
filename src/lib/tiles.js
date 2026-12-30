// The small pictures that repeat over skin and cloth, painted once and shared by everybody: knit and pores (which way the
// surface leans), and grain (soft blotches, fine speckle and ink). And the two big ones that arrive from the server:
// folds for the clothes and panels for the shoes. Until those are here everything is drawn plain, so nobody waits.
const {sin,cos,floor,min,max,abs,hypot,PI}=Math;
const roll=seed=>()=>{seed=seed*16807%2147483647;return seed/2147483647;};
// Smooth noise that meets itself at the edges.
function cloud(S,cells,seed){
 const r=roll(seed),g=Float32Array.from({length:cells*cells},r),out=new Float32Array(S*S),e=t=>t*t*(3-2*t);
 for(let y=0;y<S;y++){const fy=y/S*cells,j=floor(fy),v=e(fy-j),j1=(j+1)%cells;for(let x=0;x<S;x++){const fx=x/S*cells,i=floor(fx),u=e(fx-i),i1=(i+1)%cells;out[y*S+x]=(g[j*cells+i]*(1-u)+g[j*cells+i1]*u)*(1-v)+(g[j1*cells+i]*(1-u)+g[j1*cells+i1]*u)*v;}}return out;
}
const byte=v=>max(0,min(255,v*255+.5|0));
// Turns heights into leaning, wrapping round at the edges.
function slope(h,S,k){const out=new Float32Array(S*S*2);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const i=y*S+x,l=h[y*S+(x+S-1)%S],r=h[y*S+(x+1)%S],u=h[((y+S-1)%S)*S+x],d=h[((y+1)%S)*S+x];out[i*2]=(l-r)*k;out[i*2+1]=(u-d)*k;}return out;}
export function fiberTile(S=128){
 // A jersey is knitted with rows of little eyelets. Skin is a mesh of fine lines with pores where they cross.
 const knit=new Float32Array(S*S),skin=new Float32Array(S*S),n1=cloud(S,32,11),n2=cloud(S,16,5),r=roll(77),px=S/8;
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){const row=floor(y/px),u=((x+(row%2)*px/2)%px)/px-.5,v=(y%px)/px-.5,d=hypot(u*1.15,v);knit[y*S+x]=min(1,max(0,(d-.16)*4.2))*.8+.2*(.5+.5*cos(u*PI*4));skin[y*S+x]=n1[y*S+x]*.55+n2[y*S+x]*.35;}
 for(let k=0;k<170;k++){const cx=r()*S,cy=r()*S,w=1.1+r()*1.1;for(let j=-4;j<=4;j++)for(let i=-4;i<=4;i++){const x=(floor(cx)+i+S)%S,y=(floor(cy)+j+S)%S,d=hypot(i,j)/w;skin[y*S+x]-=.42*Math.exp(-d*d);}}
 const a=slope(knit,S,.62),b=slope(skin,S,1.5),out=new Uint8Array(S*S*4);for(let i=0;i<S*S;i++){out[i*4]=byte(.5+a[i*2]*.5);out[i*4+1]=byte(.5+a[i*2+1]*.5);out[i*4+2]=byte(.5+b[i*2]*.5);out[i*4+3]=byte(.5+b[i*2+1]*.5);}return {data:out,size:S};
}
export function grainTile(S=256,ink=null){
 const a=cloud(S,6,3),b=cloud(S,14,9),c=cloud(S,40,21),d=cloud(S,90,33),r=roll(5),out=new Uint8Array(S*S*4);
 for(let i=0;i<S*S;i++){out[i*4]=byte(a[i]*.5+b[i]*.32+c[i]*.18);out[i*4+1]=byte(b[i]*.55+c[i]*.45);out[i*4+2]=byte(d[i]*.55+r()*.45);out[i*4+3]=ink?ink[i]:0;}return {data:out,size:S};
}
// Tattoos: our own shapes, bands, script nobody can read, leaves, stars and shading. The arm goes round left to right and
// down top to bottom, one arm in each half.
export function inkTile(S=256){
 const c=document.createElement('canvas');c.width=c.height=S*2;const g=c.getContext('2d',{willReadFrequently:true}),W=S*2,r=roll(41);g.fillStyle='#000';g.fillRect(0,0,W,W);g.strokeStyle='#fff';g.fillStyle='#fff';g.lineCap='round';
 const at=(x,y,run)=>{for(const o of [-W,0,W]){g.save();g.translate(x+o,y);run();g.restore();}};
 const script=(w,h)=>{g.lineWidth=2.2;g.beginPath();g.moveTo(-w,0);for(let x=-w;x<w;x+=5)g.quadraticCurveTo(x+2,(r()-.5)*h*2,x+5,(r()-.5)*h*.5);g.stroke();},leaf=q=>{for(let i=0;i<7;i++){g.save();g.rotate(-1.2+i*.4);g.beginPath();g.moveTo(0,0);g.quadraticCurveTo(q*.3,-q*.5,0,-q);g.quadraticCurveTo(-q*.3,-q*.5,0,0);g.lineWidth=2;g.stroke();if(i%2){g.globalAlpha=.55;g.fill();g.globalAlpha=1;}g.restore();}},star=(q,n)=>{g.beginPath();for(let i=0;i<n*2;i++){const a=i/n*PI,k=i%2?q*.42:q;g[i?'lineTo':'moveTo'](sin(a)*k,-cos(a)*k);}g.closePath();g.fill();},wave=(w,n)=>{g.lineWidth=3;for(let k=0;k<n;k++){g.beginPath();for(let x=-w;x<=w;x+=4)g[x===-w?'moveTo':'lineTo'](x,k*9+sin(x*.09+k)*6);g.stroke();}},fan=q=>{for(let i=0;i<6;i++){g.lineWidth=5-i*.6;g.beginPath();g.arc(0,0,q*(1-i*.15),PI*1.08,PI*1.92);g.stroke();}},cloudy=q=>{const f=g.createRadialGradient(0,0,0,0,0,q);f.addColorStop(0,'#fffc');f.addColorStop(1,'#fff0');g.fillStyle=f;g.fillRect(-q,-q,q*2,q*2);g.fillStyle='#fff';};
 for(const half of [0,W/2]){for(let i=0;i<5;i++)at(r()*W,half+24+r()*(W/2-70),()=>cloudy(26+r()*22));for(let i=0;i<34;i++){const x=r()*W,y=half+14+(i/34)*(W/2-44)+r()*10,k=floor(r()*6),q=16+r()*20;at(x,y,()=>{g.rotate((r()-.5)*.5);if(k===0)script(q*1.5,8);else if(k===1)leaf(q);else if(k===2)star(q*.5,r()<.5?5:8);else if(k===3)wave(q*1.2,3);else if(k===4)fan(q);else{g.lineWidth=2.4;g.strokeRect(-q*.4,-q*.55,q*.8,q*1.1);g.beginPath();g.moveTo(0,-q*.35);g.lineTo(0,q*.35);g.moveTo(-q*.22,-q*.1);g.lineTo(q*.22,-q*.1);g.stroke();}});}
  for(const [y,h] of [[half+W/2-24,7],[half+W/2-13,3]])g.fillRect(0,y,W,h);}
 const s=document.createElement('canvas');s.width=s.height=S;const q=s.getContext('2d',{willReadFrequently:true});q.imageSmoothingQuality='high';q.drawImage(c,0,0,S,S);const d=q.getImageData(0,0,S,S).data,out=new Uint8Array(S*S);for(let i=0;i<S*S;i++)out[i]=d[i*4];return out;
}
// Hair seen end on: red is single hairs, green is curls, blue is how they clump, and alpha is hair lying down in streaks.
export function* hairSteps(S=256){
 const r=roll(19),R1=new Float32Array(S*S),G1=new Float32Array(S*S),B1=new Float32Array(S*S),st=new Float32Array(S*S),stamp=(h,cx,cy,w,run)=>{const k=Math.ceil(w);for(let j=-k;j<=k;j++)for(let i=-k;i<=k;i++){const x=(floor(cx)+i+S)%S,y=(floor(cy)+j+S)%S,d=hypot(i-(cx%1),j-(cy%1)),v=run(d,Math.atan2(j,i));if(v>h[y*S+x])h[y*S+x]=v;}};
 for(let n=0;n<2300;n++){const top=.45+.55*r(),w=3.2+r()*1.6;stamp(R1,r()*S,r()*S,w,d=>top*(1-d/w)**.7||0);if(n%800===799)yield 'hair';}yield 'hair';
 for(let n=0;n<250;n++){const q=7+r()*5,w=2.6+r()*1.6,top=.6+.4*r(),a0=r()*6.28;stamp(G1,r()*S,r()*S,q+w+1,(d,a)=>{const e=abs(d-q*(1+.10*sin(a*2+a0)))/w;return e<1?top*sqrt1(1-e*e)*(.72+.28*sin(a+a0)):0;});}yield 'hair';
 for(let n=0;n<62;n++){const w=20+r()*14,top=.6+.4*r();stamp(B1,r()*S,r()*S,w,d=>top*max(0,1-(d/w)**2));if(n%22===21)yield 'hair';}yield 'hair';
 const g1=Float32Array.from({length:S*6},r),e=t=>t*t*(3-2*t);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const bend=floor(x+5*sin(y/S*6.283*2)+S)%S,fy=y/S*6,j=floor(fy),u=e(fy-j),a=(g1[(j%6)*S+bend]+g1[(j%6)*S+(bend+1)%S])/2,b=(g1[((j+1)%6)*S+bend]+g1[((j+1)%6)*S+(bend+1)%S])/2;st[y*S+x]=a*(1-u)+b*u;}
 const out=new Uint8Array(S*S*4);for(let i=0;i<S*S;i++){out[i*4]=byte(R1[i]);out[i*4+1]=byte(G1[i]);out[i*4+2]=byte(B1[i]);out[i*4+3]=byte(st[i]);}return {data:out,size:S};
}
const sqrt1=Math.sqrt;
// The two that are downloaded, once for the whole app. Any scene that opens later finds them here already.
const coming=new Map(),here=new Map();
export const BIG={cloth:'/tex/cloth.webp',shoe:'/tex/shoe.webp'};
export function fetchTile(name){
 if(!coming.has(name))coming.set(name,(async()=>{for(let i=0;i<3;i++){try{const img=new Image();img.decoding='async';img.src=BIG[name];await img.decode();here.set(name,img);return img;}catch{await new Promise(done=>setTimeout(done,900*(i+1)));}}coming.delete(name);return null;})());
 return coming.get(name);
}
export const tileNow=name=>here.get(name)||null;
