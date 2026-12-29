// Your own face on your own player. A scan is the picture, cropped, plus where the eyes, nose, mouth and chin are. It is
// made on this device and never leaves it: it is not uploaded and not part of the cloud save.
import {FACE,HEAD} from './body.js';
import {findFeatures} from './faceScan.js';
const keyFor=(userId,who='road')=>who==='road'?'courtside-road-face:'+(userId||'local'):'courtside-face:'+who,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const good=scan=>typeof scan==='string'?scan.startsWith('data:image/'):Boolean(scan&&typeof scan.src==='string'&&scan.src.startsWith('data:image/')&&scan.points&&['cx','half','eye','nose','mouth','chin','top'].every(k=>Number.isFinite(scan.points[k])));
export function readFace(userId,who){try{const value=localStorage.getItem(keyFor(userId,who));if(!value)return null;const scan=value.startsWith('data:')?value:JSON.parse(value);return good(scan)?scan:null;}catch{return null;}}
export function writeFace(userId,scan,who){try{if(scan)localStorage.setItem(keyFor(userId,who),typeof scan==='string'?scan:JSON.stringify(scan));else localStorage.removeItem(keyFor(userId,who));return true;}catch{return false;}}
export const facePicture=scan=>!scan?null:typeof scan==='string'?scan:scan.src;
// Red over green over blue, not too gray and not too loud. True for every skin tone, false for walls, shirts and sky.
export const isSkin=(r,g,b)=>r>g&&g>=b*.92&&r-b>10&&r-b<150&&r>42&&(r-g)/r>.06&&(r-g)/r<.52;
export const CROP=[320,400];
// The part of the photo inside the frame. view: {x, y, k} is where the photo sits in a w by h frame.
export function cropPhoto(img,view,w,h){const c=document.createElement('canvas');[c.width,c.height]=CROP;const g=c.getContext('2d',{willReadFrequently:true}),s=CROP[0]/w;g.drawImage(img,view.x*s,view.y*s,img.naturalWidth*view.k*s,img.naturalHeight*view.k*s);return c;}
// Finds the face in a photo of any size: the box with the most skin in it and the least around it. Returns it in the
// photo's own pixels, or null when nothing stands out.
export function findFace(img){
 const w=120,h=Math.max(40,Math.round(w*img.naturalHeight/img.naturalWidth)),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h);let d;try{d=g.getImageData(0,0,w,h).data;}catch{return null;}const box=skinBox(d,w,h),k=img.naturalWidth/w;return box&&{x:box.x*k,y:box.y*k,w:box.w*k,h:box.h*k};
}
export function skinBox(d,w,h){
 const S=new Float32Array((w+1)*(h+1)),sum=(x0,y0,x1,y1)=>{x0=clamp(Math.round(x0),0,w);x1=clamp(Math.round(x1),0,w);y0=clamp(Math.round(y0),0,h);y1=clamp(Math.round(y1),0,h);const n=(x1-x0)*(y1-y0);return n<=0?[0,0]:[S[y1*(w+1)+x1]-S[y0*(w+1)+x1]-S[y1*(w+1)+x0]+S[y0*(w+1)+x0],n];};
 for(let y=0;y<h;y++){let row=0;for(let x=0;x<w;x++){const i=(y*w+x)*4;row+=isSkin(d[i],d[i+1],d[i+2])?1:0;S[(y+1)*(w+1)+x+1]=S[y*(w+1)+x+1]+row;}}
 let best=null;for(let bw=w*.16;bw<=w*.86;bw*=1.09){const bh=bw*1.28;if(bh>h)break;const e=bw*.16,step=Math.max(1,bw*.06);for(let y=0;y+bh<=h;y+=step)for(let x=0;x+bw<=w;x+=step){const [a,n]=sum(x,y,x+bw,y+bh),fill=a/n;if(fill<.42)continue;const around=[sum(x-e,y+bh*.15,x,y+bh*.8),sum(x+bw,y+bh*.15,x+bw+e,y+bh*.8),sum(x,y-e,x+bw,y)],m=around.reduce((q,r)=>q+r[1],0),ring=m?around.reduce((q,r)=>q+r[0],0)/m:.5,score=(fill-ring*1.15)*Math.sqrt(bw);if(!best||score>best.score)best={score,fill,ring,x,y,w:bw,h:bh};}}
 return best&&best.fill-best.ring>.2?best:null;
}
// Where the photo goes so the face fills the oval, chin at the bottom.
export function fitFace(img,box,w,h){const least=Math.max(w/img.naturalWidth,h/img.naturalHeight),k=clamp(w*.72/box.w,least,least*6);return {k,x:w/2-(box.x+box.w/2)*k,y:h*.9-(box.y+box.h)*k};}
// How far the skin goes to each side of the middle, on the rows between the eyes and the mouth.
export function sidesOf(d,W,H,cx,y0,y1){
 const l=[],r=[];for(let y=Math.round(y0);y<y1;y+=3)for(const [s,list] of [[-1,l],[1,r]]){let gap=0,edge=0;for(let n=0;n<W*.48;n++){const x=Math.round(cx+s*n);if(x<1||x>=W-1)break;const i=(y*W+x)*4;if(isSkin(d[i],d[i+1],d[i+2])){gap=0;edge=n;}else if(++gap>W*.075)break;}list.push(edge);}
 const mid=list=>[...list].sort((a,b)=>a-b)[Math.floor(list.length*.45)]||0,a=mid(l),b=mid(r);if(a+b<W*.36)return null;return {cx:cx+(b-a)/2,half:clamp((a+b)/2,W*.2,W*.47)};
}
// The first guess: where everything sits when a face fills the oval, corrected by what the pixels say.
// Read at half size, so grain and freckles don't pass for eyebrows.
export function scanPhoto(canvas){const [W,H]=CROP,c=document.createElement('canvas');c.width=W/2;c.height=H/2;const g=c.getContext('2d',{willReadFrequently:true});g.imageSmoothingQuality='high';g.drawImage(canvas,0,0,W/2,H/2);const f=readFeatures(g.getImageData(0,0,W/2,H/2).data,W/2,H/2);return Object.fromEntries(Object.entries(f).map(([k,v])=>[k,v*2]));}
const soften=(a,W,H)=>{const s=a.slice();for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){const i=y*W+x;a[i]=(s[i]*4+(s[i-1]+s[i+1]+s[i-W]+s[i+W])*2+s[i-W-1]+s[i-W+1]+s[i+W-1]+s[i+W+1])/16;}};
export function readFeatures(d,W,H){
 const light=new Float32Array(W*H);for(let i=0;i<light.length;i++)light[i]=d[i*4]*.3+d[i*4+1]*.59+d[i*4+2]*.11;for(let n=0;n<2;n++)soften(light,W,H);const base={cx:W*.5,half:W*.36,eye:H*.44,nose:H*.62,mouth:H*.715,chin:H*.9,top:H*.08},side=sidesOf(d,W,H,base.cx,base.eye,base.mouth);if(side)Object.assign(base,side);
 const f=findFeatures(light,W,H,{cx:base.cx,half:base.half*1.09,top:Math.max(0,H*.9-base.half*3.3),low:H*.96});return f&&f.sure>.05?{...base,eye:f.eye,nose:f.nose,mouth:f.mouth,chin:f.chin,top:Math.max(2,f.eye-(f.chin-f.eye)*1.02)}:base;
}
// Skin color from the cheeks and nose, so his neck and arms match. Only pixels that could be skin count.
export function skinFrom(canvas,p){
 const [W,H]=CROP,g=canvas.getContext('2d'),low=(p.eye+p.nose)/2+(p.nose-p.eye)*.18;let r=0,gg=0,b=0,n=0,all=0;try{for(const [x,y] of [[p.cx-p.half*.52,low],[p.cx+p.half*.52,low],[p.cx,p.eye+(p.nose-p.eye)*.5]]){const d=g.getImageData(clamp(x-13,0,W-26),clamp(y-13,0,H-26),26,26).data;for(let i=0;i<d.length;i+=4){all++;if(!isSkin(d[i],d[i+1],d[i+2]))continue;r+=d[i];gg+=d[i+1];b+=d[i+2];n++;}}}catch{return null;}
 return n>all*.45?'#'+[r,gg,b].map(v=>Math.round(v/n).toString(16).padStart(2,'0')).join(''):null;
}
// Turns the picture and the lines on it into a head: how wide it is for its length, and whatever you changed by hand.
export function makeScan(canvas,points,tune={}){const feet=-FACE.chin*HEAD.r[2]/Math.max(20,points.chin-points.eye),width=clamp(points.half*feet/HEAD.r[0],.86,1.14);return {src:canvas.toDataURL('image/jpeg',.86),points:Object.fromEntries(Object.entries(points).map(([k,v])=>[k,Math.round(v*10)/10])),shape:[width,clamp(tune.jaw??1,.8,1.25),clamp(tune.nose??1,.5,1.7),clamp(tune.chin??1,.7,1.4)]};}
// A made player's look with his scan on, if this device has it.
export const dressed=p=>p?.look?{...p.look,...(p.height?{tall:p.height/80}:{}),face:readFace(null,p.id)||undefined}:null;
