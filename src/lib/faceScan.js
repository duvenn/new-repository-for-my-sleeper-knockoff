// Face scans. Finds the eyes, nose, mouth and chin in a photo, works out the shape of the head and the hair from the
// outline, and lays the photo out so each feature lands on the same feature of the 3D head (see body.js). It is all
// arithmetic on pixels: nothing is downloaded, and a photo never leaves the device.
import {FACE,HEAD} from './body.js';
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
export function paintFace({skin='#a47350',hair='#231a16',eye='#3a2214',beard=0,brows=1,seed=7}={}){
 const [W,H]=FACE_SIZE,c=sheet(W,H),g=c.getContext('2d'),span=FACE.top-FACE.low,X=x=>W/2+x/(FACE.wide*2)*W,Y=z=>(FACE.top-z)/span*H,ux=W/(FACE.wide*2),uy=H/span,dark=shade(skin,.55),deep=shade(skin,.3),lit=shade(skin,1.18,6);
 const blob=(x,z,rx,rz,color,a)=>{g.save();g.translate(X(x),Y(z));g.scale(rx*ux,rz*uy);const f=g.createRadialGradient(0,0,0,0,0,1);f.addColorStop(0,color);f.addColorStop(1,'#0000');g.globalAlpha=a;g.fillStyle=f;g.fillRect(-1,-1,2,2);g.restore();};
 g.fillStyle=skin;g.fillRect(0,0,W,H);blob(0,.45,.7,.3,lit,.28);blob(0,-.18,.12,.34,lit,.45);
 for(const s of [-1,1]){
  blob(s*.62,-.2,.3,.22,lit,.26);blob(s*.4,.02,.3,.15,dark,.62);blob(s*.17,.04,.09,.12,dark,.4);blob(s*.36,-.32,.1,.2,dark,.22);
  // The eye: white, iris, pupil, a light, lids.
  g.save();g.translate(X(s*.4),Y(-.005));g.beginPath();g.moveTo(-.185*ux,.012*uy);g.quadraticCurveTo(-.02*ux,-.115*uy,.185*ux,(s>0?-.01:.012)*uy);g.quadraticCurveTo(.02*ux,.085*uy,-.185*ux,.012*uy);g.fillStyle='#e9e3dc';g.fill();g.save();g.clip();g.fillStyle=eye;g.beginPath();g.arc(0,-.012*uy,.082*uy,0,7);g.fill();g.fillStyle='#0a0605';g.beginPath();g.arc(0,-.012*uy,.04*uy,0,7);g.fill();g.fillStyle='#ffffffd0';g.beginPath();g.arc(.024*uy,-.04*uy,.015*uy,0,7);g.fill();const lid=g.createLinearGradient(0,-.1*uy,0,.02*uy);lid.addColorStop(0,'#000000a0');lid.addColorStop(1,'#0000');g.fillStyle=lid;g.fillRect(-.25*ux,-.12*uy,.5*ux,.14*uy);g.restore();
  g.strokeStyle=shade(skin,.18);g.lineWidth=.024*uy;g.lineCap='round';g.beginPath();g.moveTo(-.19*ux,.012*uy);g.quadraticCurveTo(-.02*ux,-.12*uy,.19*ux,-.002*uy);g.stroke();g.globalAlpha=.35;g.lineWidth=.014*uy;g.beginPath();g.moveTo(-.17*ux,.03*uy);g.quadraticCurveTo(.02*ux,.1*uy,.17*ux,.02*uy);g.stroke();g.restore();
  g.save();g.strokeStyle=shade(hair,1);g.globalAlpha=.86;g.lineCap='round';g.lineWidth=[.04,.062,.088][brows]*uy;g.beginPath();g.moveTo(X(s*.17),Y(.165));g.quadraticCurveTo(X(s*.4),Y(.285),X(s*.64),Y(.15));g.stroke();g.restore();
  blob(s*.095,-.375,.06,.036,deep,.85);blob(s*.2,-.33,.06,.09,dark,.45);
 }
 blob(0,-.45,.12,.06,dark,.4);const lip=css(parse(skin).map((v,i)=>v*[.82,.6,.58][i]));g.save();g.translate(X(0),Y(-.6));g.fillStyle=lip;g.globalAlpha=.85;g.beginPath();g.moveTo(-.29*ux,.004*uy);g.quadraticCurveTo(-.12*ux,-.075*uy,0,-.045*uy);g.quadraticCurveTo(.12*ux,-.075*uy,.29*ux,.004*uy);g.quadraticCurveTo(0,.125*uy,-.29*ux,.004*uy);g.fill();g.globalAlpha=.8;g.strokeStyle=shade(skin,.2);g.lineWidth=.016*uy;g.beginPath();g.moveTo(-.29*ux,.004*uy);g.quadraticCurveTo(0,.028*uy,.29*ux,.004*uy);g.stroke();g.restore();blob(0,-.665,.15,.03,lit,.35);blob(0,-.76,.2,.045,dark,.45);
 if(beard){const speck=(test,many,a)=>{let n=seed*7919+1;const roll=()=>{n=n*16807%2147483647;return n/2147483647;};g.fillStyle=hair;for(let i=0;i<many;i++){const x=(roll()*2-1)*1.05,z=-.36-roll()*.74;if(!test(x,z))continue;g.globalAlpha=a*(.5+roll()*.5);g.fillRect(X(x),Y(z),1.6,2.4);}g.globalAlpha=1;},mouth=(x,z)=>(x/.3)**2+((z+.6)/.075)**2<1,lipUp=(x,z)=>abs(x)<.34&&z>-.56&&z<-.44,chin=(x,z)=>abs(x)<.3&&z<-.68,jaw=(x,z)=>z<-.74+.42*x*x*(abs(x)>.55?1.15:.4)||abs(x)>.62&&z<-.36;
  if(beard===1)speck((x,z)=>!mouth(x,z)&&(jaw(x,z)||lipUp(x,z)||chin(x,z)),2600,.42);else if(beard===2){blob(0,-.86,.3,.2,hair,.9);blob(0,-.505,.34,.05,hair,.75);for(const s of [-1,1])blob(s*.32,-.68,.07,.2,hair,.7);speck((x,z)=>!mouth(x,z)&&(lipUp(x,z)||chin(x,z)),1500,.8);}
  else if(beard===3){speck((x,z)=>!mouth(x,z)&&(jaw(x,z)||lipUp(x,z)||chin(x,z)),9000,.85);blob(0,-.9,.5,.2,hair,.85);blob(0,-.505,.36,.05,hair,.8);for(const s of [-1,1])blob(s*.74,-.62,.22,.34,hair,.75);}
  else{blob(0,-.505,.34,.055,hair,.92);speck((x,z)=>lipUp(x,z),900,.9);}}
 return keepFace(g,c);
}
export const beardAmount=style=>[0,.3,.25,1,0][style]||0;
