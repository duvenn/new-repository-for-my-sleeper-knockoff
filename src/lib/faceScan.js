// Face scans. Finds the eyes, nose, mouth and chin in a photo, works out the shape of the head and the hair from the
// outline, and lays the photo out so each feature lands on the same feature of the 3D head (see body.js). It is all
// arithmetic on pixels: nothing is downloaded, and a photo never leaves the device.
import {FACE,HEAD} from './man.js';
const {min,max,abs,round,exp}=Math,clamp=(v,a,b)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
// Eye line to chin, in feet, on the head everyone starts from, and that length against half its width.
const LONG=-FACE.chin*HEAD.r[2],TALL=LONG/HEAD.r[0],EARS=1.09;
// Finds the head in a cut-out photo: it widens to the ears, narrows at the neck, and then the shoulders open up.
export function headBox(alpha,w,h){
 const solid=(x,y)=>alpha[y*w+x]>110;if(solid(2,2)&&solid(w-3,2))return {x:w*.35,y:h*.06,w:w*.3,h:h*.62,solid:true};
 const rows=[];for(let y=0;y<h;y++){let a=-1,b=-1;for(let x=0;x<w;x++)if(solid(x,y)){if(a<0)a=x;b=x;}rows.push(a<0?null:[a,b]);}
 const wide=y=>rows[y]?rows[y][1]-rows[y][0]+1:0;let top=0;while(top<h&&wide(top)<w*.05)top++;if(top>h*.5)return null;
 let ears=0,at=top,end=h-1;for(let y=top;y<h;y++){const n=wide(y);if(y>top+h*.24&&n>ears*1.45){end=y;break;}if(n>ears&&y<top+h*.5){ears=n;at=y;}}
 let neck=min(h-1,end);for(let y=at;y<end;y++)if(wide(y)<wide(neck)||neck===end)neck=y;
 const tall=min(neck-top,ears*1.44);if(ears<w*.12||ears>w*.6||tall<h*.2)return null;
 let mid=0,n=0;for(let y=round(top+tall*.25);y<top+tall*.75;y++)if(rows[y]){mid+=(rows[y][0]+rows[y][1])/2;n++;}mid/=n||1;return {x:mid-ears*.53,y:top-1,w:ears*1.06,h:tall+2,solid:false,rows,top,neck,ears,mid};
}
// The features themselves. Eyes, brows, nostrils and lips are all dark lines that run side to side, always in the same
// order and about the same distance apart, so the best fit of that whole ladder is where the face is. `light` is
// brightness 0-255, cx the middle of the face, half its half width at the ears, and low the lowest the chin can be.
export function findFeatures(light,w,h,{cx,half,top,low}){
 const usual=TALL*half/EARS,at=(x,y)=>light[clamp(round(y),0,h-1)*w+clamp(round(x),0,w-1)];
 const valley=(y,d,x0,x1)=>{let sum=0,n=0;for(const s of [-1,1])for(let k=0;k<7;k++){const x=cx+s*half*lerp(x0,x1,k/6);sum+=max(0,(at(x,y-d)+at(x,y+d))/2-at(x,y));n++;}return sum/n;};
 let best=null,mean=0,count=0;for(let y=round(top+usual*.6);y<low;y+=3)for(let k=-5;k<=5;k++){mean+=at(cx+k*half*.12,y);count++;}mean=max(20,mean/max(1,count));
 for(let u=usual*.82;u<=usual*1.2;u+=usual*.03)for(let y=top+usual*.42;y<=low-u*.86;y+=max(.75,half*.02)){
  const d=u*.085,eyes=valley(y,d,.24,.52),brows=valley(y-u*.19,d*.8,.2,.55),nose=valley(y+u*.42,d*.7,.03,.2),mouth=valley(y+u*.615,d*.8,0,.27),chin=valley(y+u,d,0,.22);
  const off=(u/usual-1)/.13,where=(y+u-low)/(u*.17),score=(min(eyes,mean*.5)*1.25+min(brows,mean*.4)*.7+min(nose,mean*.4)*.5+min(mouth,mean*.4)+min(chin,mean*.3)*.25)/mean*exp(-.5*off*off)*exp(-.5*where*where);
  if(!best||score>best.score)best={score,eye:y,u};
 }
 if(!best)return null;const {eye,u}=best,tune=(from,span,d,x0,x1)=>{let at2=from,top2=-1;for(let k=-6;k<=6;k++){const y=from+k/6*span,v=valley(y,d,x0,x1)*(1-.05*abs(k)/2);if(v>top2){top2=v;at2=y;}}return at2;};
 const mouth=tune(eye+u*.615,u*.08,u*.07,0,.27);return {eye,nose:clamp(tune(eye+u*.42,u*.06,u*.06,.03,.2),eye+u*.33,mouth-u*.12),mouth,chin:eye+u,sure:best.score};
}
const sheet=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const css=c=>'rgb('+c.map(v=>round(v)).join(',')+')';
export const FACE_SIZE=[256,256];
// Lays a photo out on the head, one row at a time. f: {cx, half, eye, nose, mouth, chin, top, jaw} in the picture's pixels.
// `oval` keeps only the face itself, for photos that still have a background.
export function layOut(img,f,{oval=false}={}){
 const [W,H]=FACE_SIZE,c=sheet(W,H),g=c.getContext('2d'),u=f.chin-f.eye,span=FACE.top-FACE.low,ih=img.naturalHeight||img.height;
 const rowOf=Z=>Z>.6?lerp(f.eye-.6*u/-FACE.chin,f.top,clamp((Z-.6)/.4,0,1.1)):Z>=0?f.eye-Z*u/-FACE.chin:Z>FACE.nose?lerp(f.eye,f.nose,Z/FACE.nose):Z>FACE.mouth?lerp(f.nose,f.mouth,(Z-FACE.nose)/(FACE.mouth-FACE.nose)):lerp(f.mouth,f.chin,(Z-FACE.mouth)/(FACE.chin-FACE.mouth));
 for(let r=0;r<H;r+=1){const Z=FACE.top-(r+.5)/H*span,low=clamp((-.05-Z)/.95,0,1),half=f.half*FACE.wide*(1+((f.jaw||1)-1)*low*low*(3-2*low)),y=rowOf(Z),y2=rowOf(Z-span/H),sh=max(1,abs(y2-y));if(y<0||y>=ih)continue;g.drawImage(img,f.cx-half,min(y,ih-sh),half*2,sh,0,r,W,1.5);}
 g.globalCompositeOperation='source-over';return oval?keepFace(g,c):c;
}
// Only the face itself, from the hairline to the chin. What's around it is the head's own skin and hair.
function keepFace(g,c){
 const [W,H]=FACE_SIZE,span=FACE.top-FACE.low;g.globalCompositeOperation='destination-in';g.save();g.translate(W/2,H*(FACE.top+.24)/span);g.scale(W/2*.8,H*.4);const fade=g.createRadialGradient(0,0,.76,0,0,1);fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');g.fillStyle=fade;g.fillRect(-3,-3,6,6);g.restore();g.globalCompositeOperation='source-over';return c;
}
// A whole scan of a cut-out photo. Returns the face laid out, skin and hair color, and the shape of the head and hair.
export function scanCutout(img){
 const w=260,h=round(w*img.naturalHeight/img.naturalWidth),small=sheet(w,h),g=small.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h);const d=g.getImageData(0,0,w,h).data;return readPixels(d,w,h,img);
}
export function readPixels(d,w,h,img=null){
 const alpha=new Uint8Array(w*h),light=new Float32Array(w*h);for(let i=0;i<alpha.length;i++){alpha[i]=d[i*4+3];light[i]=alpha[i]<128?150:d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;}
 const box=headBox(alpha,w,h);if(!box)return null;const cx=box.solid?box.x+box.w/2:box.mid,ears=box.solid?box.w:box.ears,half=ears/2,topY=box.solid?box.y:box.top,low=box.solid?box.y+box.h:min(box.neck+half*.1,topY+ears*1.62);
 const f=findFeatures(light,w,h,{cx,half,top:topY,low});if(!f)return null;const u=f.chin-f.eye,feet=LONG/u,rowsAt=y=>{const r=box.rows?.[round(y)];return r?(r[1]-r[0]+1)/2:null;};
 const mean=(x0,x1,y0,y1,least=0)=>{let r=0,gg=0,b=0,n=0;for(let y=round(y0);y<y1;y++)for(let x=round(cx+x0*half);x<cx+x1*half;x++){const i=(y*w+x)*4;if(d[i+3]<200)continue;const l=light[y*w+x];if(l<least)continue;r+=d[i];gg+=d[i+1];b+=d[i+2];n++;}return n>4?[r/n,gg/n,b/n]:null;};
 const cheek=mean(-.62,.62,f.eye+u*.16,f.nose,46)||[164,115,80],crown=mean(-.3,.3,topY+1,topY+max(3,u*.12)),lum=c=>c[0]*.3+c[1]*.59+c[2]*.11,apart=(a,b)=>abs(a[0]-b[0])+abs(a[1]-b[1])+abs(a[2]-b[2]);
 const faceHalf=half/EARS,width=clamp(faceHalf*feet/HEAD.r[0],.9,1.1),jawAt=rowsAt(f.mouth),jaw=box.solid||!jawAt?1:clamp(jawAt/faceHalf/.655,.9,1.25);
 const up=clamp((f.eye-topY)*feet-HEAD.r[2],0,.42),sideAt=rowsAt(f.eye-u*.55),side=box.solid||!sideAt?.02:clamp(sideAt*feet-HEAD.r[0]*.86*width,0,.32),shaved=!crown||apart(crown,cheek)<70||lum(crown)>lum(cheek)*.86;
 const under=mean(-.42,.42,f.mouth+u*.1,f.chin-u*.04),beard=under?clamp((1-lum(under)/max(1,lum(cheek))-.14)/.34,0,1):0;
 const cut=up<.035&&side<.05?shaved?0:1:up>.14&&side>.1?4:up>.14&&side<.05?3:shaved&&up<.05?0:2,hair=crown&&!shaved?crown:cheek.map(v=>v*.24);
 const k=img?img.naturalWidth/w:1,out={features:f,cx,half:faceHalf,top:topY,skin:css(cheek),hair:css(hair),shape:[width,jaw,1,1],mane:[max(.012,up),max(.01,min(side,.3)),cut,.6],beard};
 if(img)out.face=layOut(img,{cx:cx*k,half:faceHalf*k,eye:f.eye*k,nose:f.nose*k,mouth:f.mouth*k,chin:f.chin*k,top:topY*k,jaw});return out;
}
// ---- a face nobody photographed ----
// For players without a photo and for ones you make: painted in the same layout, with real eyes, brows and lips.
const parse=color=>{const text=String(color),hex=text.match(/^#([0-9a-f]{6})/i);if(hex){const n=parseInt(hex[1],16);return [n>>16&255,n>>8&255,n&255];}const n=text.match(/[\d.]+/g);return n?n.slice(0,3).map(Number):[128,128,128];};
const shade=(color,k,add=0)=>css(parse(color).map(v=>clamp(v*k+add,0,255)));
export const BEARDS=['None','Stubble','Goatee','Full','Mustache'],BROWS=['Thin','Regular','Thick'],EYES=['#3a2214','#6b4423','#5d7a4a','#4a7393','#1f1410'];
// The eyes, the nose and the lips are really there on the head, so this only adds what paint does better: brows, the color
// of the lips, lashes, the shadow round the eyes, and stubble. Everything is a shade of his own skin.
export function paintFace({skin='#a47350',hair='#231a16',beard=0,brows=1,browZ=0,seed=7,age=0,lips=null}={},size=FACE_SIZE[0]){
 const W=size,H=size,c=sheet(W,H),g=c.getContext('2d'),span=FACE.top-FACE.low,X=x=>W/2+x/(FACE.wide*2)*W,Y=z=>(FACE.top-z)/span*H,ux=W/(FACE.wide*2),uy=H/span,dark=shade(skin,.6),deep=shade(skin,.32),lit=shade(skin,1.13,5),tone=parse(skin),pale=clamp((tone[0]*.3+tone[1]*.59+tone[2]*.11-70)/120,0,1);
 let n=seed*7919+1;const roll=()=>{n=n*16807%2147483647;return n/2147483647;};
 const blob=(x,z,rx,rz,color,a)=>{g.save();g.translate(X(x),Y(z));g.scale(rx*ux,rz*uy);const f=g.createRadialGradient(0,0,0,0,0,1),[r1,g1,b1]=parse(color);f.addColorStop(0,'rgba('+[r1,g1,b1].join(',')+',1)');f.addColorStop(.55,'rgba('+[r1,g1,b1].join(',')+',.45)');f.addColorStop(1,'rgba('+[r1,g1,b1].join(',')+',0)');g.globalAlpha=a;g.fillStyle=f;g.fillRect(-1,-1,2,2);g.restore();};
 g.fillStyle=skin;g.fillRect(0,0,W,H);const blood=css(tone.map((v,i)=>v*[1.02,.74,.72][i]));
 blob(0,.5,.8,.3,lit,.22);blob(0,-.2,.14,.3,lit,.22);blob(0,-.33,.26,.12,blood,.20+.14*pale);
 for(const s of [-1,1]){
  blob(s*.62,-.24,.34,.24,blood,.12+.2*pale);blob(s*.43,.03,.30,.13,dark,.42);blob(s*.40,-.10,.26,.07,dark,.24+age*.3);blob(s*.2,.0,.09,.1,dark,.25);blob(s*.36,-.45,.10,.18,dark,.10+age*.35);
  // Lashes and the crease of the lid.
  g.save();g.lineCap='round';g.strokeStyle=shade(skin,.14);g.globalAlpha=.78;g.lineWidth=.017*uy;g.beginPath();g.moveTo(X(s*.275),Y(-.012));g.quadraticCurveTo(X(s*.42),Y(.082),X(s*.605),Y(.002));g.stroke();g.globalAlpha=.32;g.lineWidth=.011*uy;g.beginPath();g.moveTo(X(s*.29),Y(-.024));g.quadraticCurveTo(X(s*.44),Y(-.055),X(s*.59),Y(-.012));g.stroke();g.globalAlpha=.30;g.lineWidth=.012*uy;g.beginPath();g.moveTo(X(s*.27),Y(.055));g.quadraticCurveTo(X(s*.44),Y(.135),X(s*.64),Y(.05));g.stroke();g.restore();
  // A brow is a lot of short hairs, thick by the nose and thin at the end.
  const wide=[.022,.033,.046][brows]??.033;for(let i=0;i<9;i++){const t=(i+.5)/9;blob(s*lerp(.175,.64,t),.158+.050*Math.sin(min(1,t*1.05)*2.6)-.045*t*t+browZ,.075,wide*(1.9-1.0*t),hair,.42-.16*t);}g.save();g.strokeStyle=shade(hair,1);g.lineCap='round';g.lineWidth=max(.8,W/340);for(let i=0;i<260;i++){const t=roll(),x=lerp(.155,.69,t),mid=.152+.050*Math.sin(min(1,t*1.05)*2.6)-.045*t*t+browZ,thick=wide*(t<.12?.55+t*3.7:1-.72*((t-.12)/.88)**1.7),z=mid+(roll()*2-1)*thick,lean=lerp(.5,1.5,t),long=lerp(.020,.032,roll());g.globalAlpha=.22+.34*roll();g.beginPath();g.moveTo(X(s*x),Y(z));g.lineTo(X(s*(x+Math.sin(lean)*long*1.5)),Y(z+Math.cos(lean)*long));g.stroke();}g.restore();
  blob(s*.115,-.375,.055,.03,deep,.55);
 }
 // Lips, on the lips.
 const lip=lips||css(tone.map((v,i)=>v*lerp([.80,.60,.60][i],[.90,.62,.62][i],pale))),half=.335;g.save();g.fillStyle=lip;g.globalAlpha=.72;g.beginPath();g.moveTo(X(-half),Y(-.608));g.quadraticCurveTo(X(-.17),Y(-.556),X(-.055),Y(-.540));g.quadraticCurveTo(X(0),Y(-.556),X(.055),Y(-.540));g.quadraticCurveTo(X(.17),Y(-.556),X(half),Y(-.608));g.quadraticCurveTo(X(.16),Y(-.732),X(0),Y(-.728));g.quadraticCurveTo(X(-.16),Y(-.732),X(-half),Y(-.608));g.fill();g.globalAlpha=.7;g.strokeStyle=shade(skin,.22);g.lineWidth=.013*uy;g.beginPath();g.moveTo(X(-half),Y(-.610));g.quadraticCurveTo(X(0),Y(-.622),X(half),Y(-.610));g.stroke();g.restore();blob(0,-.672,.17,.03,lit,.35);blob(0,-.775,.2,.04,dark,.28);
 if(beard){// Under the beard itself the skin is darker, and stubble is nothing but this.
  const mouth=(x,z)=>(x/.36)**2+((z+.635)/.105)**2<1,lipUp=(x,z)=>abs(x)<.36&&z>-.535&&z<-.445,chin=(x,z)=>abs(x)<.33&&z<-.74,side=(x,z)=>abs(abs(x)-.37)<.05&&z<-.5&&z>-.86,jaw=(x,z)=>z<-.80+.30*x*x&&z>-1.14||abs(x)>.60&&z<-.30-.25*(1-min(1,(abs(x)-.6)/.35)),on=beard===1||beard===3?(x,z)=>jaw(x,z)||lipUp(x,z)||chin(x,z)||side(x,z):beard===2?(x,z)=>lipUp(x,z)||chin(x,z)||side(x,z):lipUp;
  g.fillStyle=hair;const dot=max(1,W/300),many=(beard===1?5200:7600)*(W/256)**2*.55;for(let i=0;i<many;i++){const x=(roll()*2-1)*1.15,z=-.28-roll()*.86;if(mouth(x,z)||!on(x,z))continue;g.globalAlpha=(beard===1?.24:.5)*(.5+roll()*.5);g.fillRect(X(x),Y(z),dot,dot*1.5);}g.globalAlpha=1;}
 return c;
}
export const beardAmount=style=>[0,.3,.25,1,0][style]||0;
