// Builds a player's face out of a scan. A landmark model finds 468 points on a headshot (see dev/FaceLab.jsx, which loads
// it). This lines them up with our own 3D head, works out which shapes of the head explain the differences, and reads the
// colors off the picture. What comes out is a recipe (faceRecipe.js) and the points themselves, so when the 3D models are
// remade the same scans build the new faces. No picture is kept, and none is ever put on a player.
import {COUNT,DATA} from '../data/faceMarks.js';
import {META} from '../data/man.js';
import {FACE_SHAPES,man} from './man.js';
import {cleanRecipe,hexColor} from './faceRecipe.js';
const {abs,hypot,max,min,round,sqrt}=Math,clamp=(v,a,b)=>max(a,min(b,v));
// What a picture of a face can tell us, how far each shape may go, and which ones only go one way.
const SKIP=new Set(['af','as','ca','neck','earS','earW','age','bags','epi','smile']),ONEWAY=new Set(['round','square','long','oval','diamond']),LOOSE={wide:.8,tall:.6,deep:.35,fat:.7,foreF:.4,jawF:.5,browF:.5,noseD:.5,cheekV:.6,hump:.5,temple:.6,round:.5,square:.6,long:.5,oval:.5,diamond:.45,tipZ:.6,browA:.6,bridge:.7};
let kit=null;
const bytes=text=>{if(typeof atob==='undefined')return new Uint8Array(Buffer.from(text,'base64'));const s=atob(text),out=new Uint8Array(s.length);for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out;};
export function marks(){
 if(kit)return kit;const raw=bytes(DATA),n=COUNT,view=new DataView(raw.buffer,raw.byteOffset),m=man(),tri=[],bar=[],avg=new Float32Array(n*3),twin=new Uint16Array(n),base=new Float32Array(n*3),nor=new Float32Array(n*3);
 for(let i=0;i<n;i++){const t=[0,1,2].map(k=>view.getUint16((i*3+k)*2,true)),a=raw[n*6+i*2]/255,b=raw[n*6+i*2+1]/255,c=[a,b,max(0,1-a-b)];tri.push(t);bar.push(c);for(let k=0;k<3;k++){avg[i*3+k]=view.getInt16(n*8+(i*3+k)*2,true)/20000+(k===2?6.25:0);for(let j=0;j<3;j++){base[i*3+k]+=m.pos[t[j]*3+k]*c[j];nor[i*3+k]+=m.nor[t[j]*3+k]*c[j];}}twin[i]=view.getUint16(n*14+i*2,true);}
 const field=index=>{const out=new Float32Array(n*3),k0=META.faces[index][1]/127,from=index*m.head*3;for(let i=0;i<n;i++)for(let k=0;k<3;k++)for(let j=0;j<3;j++){const v=tri[i][j];if(v<m.head)out[i*3+k]+=m.faces[from+k*m.head+v]*k0*bar[i][j];}return out;};
 const names=FACE_SHAPES.filter(id=>!SKIP.has(id)),fields=names.map(id=>field(FACE_SHAPES.indexOf(id)));
 // Two things that aren't his face but what he was doing with it: smiling, and an open mouth.
 const open=new Float32Array(n*3);for(let i=0;i<n;i++){const y=base[i*3+1],z=base[i*3+2],x=abs(base[i*3]),k=clamp((6.121-z)/.012,0,1)*clamp(1-(x-.02)/.26,0,1)*clamp((y-.2)/.2,0,1);open[i*3+2]=-.055*k;open[i*3+1]=-.018*k;}
 names.push('smile','open');fields.push(field(FACE_SHAPES.indexOf('smile')),open);
 // Points crowd around the eyes and the lips. A cheek should count for as much as a lip does.
 const space=new Float32Array(n);let sum=0;for(let i=0;i<n;i++){const d=[];for(let j=0;j<n;j++)if(j!==i)d.push(hypot(avg[i*3]-avg[j*3],avg[i*3+1]-avg[j*3+1],avg[i*3+2]-avg[j*3+2]));d.sort((a,b)=>a-b);space[i]=(d[0]+d[1]+d[2]+d[3])/4;sum+=space[i];}for(let i=0;i<n;i++)space[i]*=n/sum;
 return kit={n,tri,bar,avg,twin,base,nor,names,fields,space};
}
// The turn, the size and the shift that lay one set of points over another (Horn's way, with quaternions).
export function layOver(from,to,weight){
 const n=weight.length,a=[0,0,0],b=[0,0,0];let W=0;for(let i=0;i<n;i++){W+=weight[i];for(let k=0;k<3;k++){a[k]+=from[i*3+k]*weight[i];b[k]+=to[i*3+k]*weight[i];}}for(let k=0;k<3;k++){a[k]/=W;b[k]/=W;}
 const S=[0,0,0,0,0,0,0,0,0];let spread=0;for(let i=0;i<n;i++){const w=weight[i];for(let j=0;j<3;j++){const p=from[i*3+j]-a[j];spread+=w*p*p;for(let k=0;k<3;k++)S[j*3+k]+=w*p*(to[i*3+k]-b[k]);}}
 const [xx,xy,xz,yx,yy,yz,zx,zy,zz]=S,N=[[xx+yy+zz,yz-zy,zx-xz,xy-yx],[yz-zy,xx-yy-zz,xy+yx,zx+xz],[zx-xz,xy+yx,-xx+yy-zz,yz+zy],[xy-yx,zx+xz,yz+zy,-xx-yy+zz]],shift=sqrt(N.flat().reduce((s,v)=>s+v*v,0))+1e-9;let q=[1,.01,.02,.03];
 for(let i=0;i<400;i++){const r=N.map((row,j)=>row.reduce((s,v,k)=>s+v*q[k],0)+shift*q[j]),l=hypot(...r);q=r.map(v=>v/l);}
 const [w,x,y,z]=q,R=[1-2*(y*y+z*z),2*(x*y-w*z),2*(x*z+w*y),2*(x*y+w*z),1-2*(x*x+z*z),2*(y*z-w*x),2*(x*z-w*y),2*(y*z+w*x),1-2*(x*x+y*y)];let top=0;for(let j=0;j<3;j++)for(let k=0;k<3;k++)top+=R[k*3+j]*S[j*3+k];const s=top/(spread||1),t=[0,1,2].map(k=>b[k]-s*(R[k*3]*a[0]+R[k*3+1]*a[1]+R[k*3+2]*a[2]));
 return {s,R,t,put(p,out=new Float32Array(p.length)){for(let i=0;i<p.length;i+=3)for(let k=0;k<3;k++)out[i+k]=s*(R[k*3]*p[i]+R[k*3+1]*p[i+1]+R[k*3+2]*p[i+2])+t[k];return out;}};
}
// Points as a landmark model gives them (0 to 1 across and down the picture, z smaller when closer), turned the way our
// heads stand: his right is +x, forward is +y, up is +z.
export const standUp=(list,w,h)=>{const out=new Float32Array(COUNT*3);for(let i=0;i<COUNT;i++){const p=list[i];out[i*3]=-p.x*w;out[i*3+1]=-p.z*w;out[i*3+2]=-p.y*h;}return out;};
// How much he differs from the average face at every point, in feet, once his head is turned to face us. `usual` is how much
// everybody differs (see middleOf), so one model's habits don't end up on every player.
export function fitPoints(points,{usual=null,strict=1,rounds=6}={}){
 const {n,avg,twin,nor,names,fields,space}=marks(),K=names.length,w=new Float32Array(K),at=new Float32Array(n*3),goal=new Float32Array(n*3),weight=new Float32Array(n).fill(1);let fit=null,view=[0,1,0];
 const ref=i=>avg[i]+(usual?usual[i]:0);
 for(let round1=0;round1<rounds;round1++){
  for(let i=0;i<n*3;i++){let v=ref(i);for(let k=0;k<K;k++)v+=fields[k][i]*w[k];goal[i]=v;}
  for(let i=0;i<n;i++){const facing=nor[i*3]*view[0]+nor[i*3+1]*view[1]+nor[i*3+2]*view[2];weight[i]=space[i]*(.04+.96*clamp((facing+.05)/.45,0,1));}
  fit=layOver(points,goal,weight);fit.put(points,at);view=[fit.R[1],fit.R[4],fit.R[7]];
  // Straight at the camera is the one direction a photo knows least about.
  const DEEP=.10,A=Array.from({length:K},()=>new Float64Array(K)),b=new Float64Array(K),turned=fields.map(f=>{const out=new Float32Array(n*3);for(let i=0;i<n;i++){const d=(1-DEEP)*(f[i*3]*view[0]+f[i*3+1]*view[1]+f[i*3+2]*view[2]);for(let k=0;k<3;k++)out[i*3+k]=(f[i*3+k]-d*view[k])*weight[i];}return out;});
  for(let j=0;j<K;j++){for(let k=j;k<K;k++){let v=0;const f=turned[j],g=fields[k];for(let i=0;i<n*3;i++)v+=f[i]*g[i];A[j][k]=A[k][j]=v;}let v=0;const f=turned[j];for(let i=0;i<n*3;i++)v+=f[i]*(at[i]-ref(i));b[j]=v;}
  const hold=k=>{const id=names[k],loose=id==='smile'||id==='open'?1.6:LOOSE[id]??1;return .0018*strict/(loose*loose);},lim=id=>id==='open'?[-.2,1.6]:id==='smile'?[-.4,1.3]:ONEWAY.has(id)?[0,1]:[-1.15,1.15];
  for(let sweep=0;sweep<160;sweep++)for(let k=0;k<K;k++){let v=b[k];for(let j=0;j<K;j++)if(j!==k)v-=A[k][j]*w[j];const [lo,hi]=lim(names[k]);w[k]=clamp(v/(A[k][k]+hold(k)),lo,hi);}
 }
 // Both sides of his face say the same thing. The side turned to the camera says it louder.
 const off=new Float32Array(n*3);for(let i=0;i<n;i++){const j=twin[i],a=weight[i]/space[i],b=weight[j]/space[j],k=a/(a+b+1e-6);for(let c=0;c<3;c++){const sign=c===0?-1:1;off[i*3+c]=(at[i*3+c]-avg[i*3+c])*k+sign*(at[j*3+c]-avg[j*3+c])*(1-k);}}
 let miss=0,sum=0;for(let i=0;i<n;i++){let e=0;for(let c=0;c<3;c++){let v=ref(i*3+c);for(let k=0;k<K;k++)v+=fields[k][i*3+c]*w[k];e+=(at[i*3+c]-v)**2*(c===1?.2:1);}miss+=sqrt(e)*weight[i];sum+=weight[i];}
 const shape={},mood={};names.forEach((id,k)=>{if(id==='smile'||id==='open')mood[id]=round(w[k]*100)/100;else if(abs(w[k])>=.03)shape[id]=round(w[k]*1000)/1000;});
 return {shape,mood,off,turn:Math.atan2(view[0],view[1])*180/Math.PI,tilt:Math.asin(clamp(view[2],-1,1))*180/Math.PI,miss:miss/sum,size:fit.s};
}
// What everybody has in common, from a pile of scans: the middle value at every point.
export function middleOf(list){const n=COUNT*3,out=new Float32Array(n),row=new Float32Array(list.length);for(let i=0;i<n;i++){for(let j=0;j<list.length;j++)row[j]=list[j][i];const s=[...row].sort((a,b)=>a-b);out[i]=s.length?s.length%2?s[s.length>>1]:(s[s.length/2-1]+s[s.length/2])/2:0;}return out;}
// The points, small enough to keep: a step is a hundredth of an inch.
const STEP=.0009;
export function packPoints(off){let s='';for(let i=0;i<off.length;i++)s+=String.fromCharCode(clamp(round(off[i]/STEP),-127,127)&255);return typeof btoa==='undefined'?Buffer.from(s,'latin1').toString('base64'):btoa(s);}
export function openPoints(text){const b=bytes(text);if(b.length!==COUNT*3)return null;const out=new Float32Array(b.length);for(let i=0;i<b.length;i++)out[i]=(b[i]>127?b[i]-256:b[i])*STEP;return out;}
// The same fit from points that were packed away before.
export const fitAgain=(off,options)=>{const {avg}=marks(),p=new Float32Array(off.length);for(let i=0;i<p.length;i++)p[i]=avg[i]+off[i];return fitPoints(p,options);};
// ---- colors, brows, beard, hairline and hair ----
// All of it is read at points the scan found, so it's always his cheek and never the background. His right side is first
// in every pair, and each side is only ever compared with its own cheek, because the light is never even.
const SIDES=[{cheek:[50,101,205,36,117,118],jaw:[138,135,214,192,213,215,177]},{cheek:[280,330,425,266,346,347],jaw:[367,364,434,416,433,435,401]}],BROWLINE=[151,108,337,9,6,197],CHIN=[199,200,201,421,194,418,208,428,175],UPPER=[167,393,165,391,92,322,164],LIPS=[16,15,85,315,86,316,17],IRIS=[468,473],TALL=.578,lum=c=>c[0]*.3+c[1]*.59+c[2]*.11;
// Colors hair really comes in: black, gray, brown, red-brown, blond. A headband or a red shirt behind him isn't one.
const hairy=c=>{const hi=max(...c),lo=min(...c),s=hi?(hi-lo)/hi:0;if(hi<34||s<.16)return true;return c[0]>=c[1]&&c[1]>=c[2]*.92&&s<.66&&(c[1]-c[2]*.92)/(c[0]-lo+1)>.16;};
export function readSkin(d,w,h,list){
 const px=i=>[list[i].x*w,list[i].y*h],eyes=hypot(px(33)[0]-px(263)[0],px(33)[1]-px(263)[1]),up=(([a,b],[c,e])=>{const x=c-a,y=e-b,l=hypot(x,y)||1;return [x/l,y/l,l];})(px(152),px(10)),mid=l=>{const s=[...l].sort((a,b)=>a-b);return s.length?s[s.length>>1]:0;},r=max(1,round(eyes*.045)),small=max(1,r>>1);
 // The middle color of a little patch. Anything see-through doesn't count.
 const patch=(x,y,r0)=>{const out=[[],[],[]];for(let j=-r0;j<=r0;j++)for(let i=-r0;i<=r0;i++){const X=round(x+i),Y=round(y+j);if(X<0||Y<0||X>=w||Y>=h||i*i+j*j>r0*r0)continue;const k=(Y*w+X)*4;if(d[k+3]<200)continue;for(let c=0;c<3;c++)out[c].push(d[k+c]);}return out[0].length>2?out.map(mid):null;},at=ids=>ids.filter(i=>list[i]).map(i=>patch(...px(i),r)).filter(Boolean),middle=rows=>rows.length?[0,1,2].map(c=>mid(rows.map(v=>v[c]))):null;
 // Shine on one side and shadow on the other both lie, so the extremes don't get a vote.
 const all=at([...SIDES[0].cheek,...SIDES[1].cheek,...BROWLINE]).sort((a,b)=>lum(a)-lum(b)),skin=middle(all.slice(Math.floor(all.length*.25),Math.ceil(all.length*.85)))||[150,105,75],base=lum(skin),cheeks=SIDES.map(s=>{const rows=at(s.cheek);return rows.length?mid(rows.map(lum)):base;}),dark=(ids,to)=>{const rows=at(ids);return rows.length?1-mid(rows.map(lum))/max(1,to):0;};
 const darkest=(ids,to)=>{const s=at(ids).map(lum).sort((a,b)=>a-b);return s.length?1-s[Math.floor(s.length*.25)]/max(1,to):0;},jaws=SIDES.map((s,i)=>dark(s.jaw,cheeks[i])).sort((a,b)=>a-b),both=(cheeks[0]+cheeks[1])/2,beard={jaw:jaws[0]+(jaws[1]-jaws[0])*.35,chin:dark(CHIN,both),upper:darkest(UPPER,both)};
 // Brows: how dark they are against the skin around them, and how tall.
 let brow=0,tall=0,count=0;for(const i of [105,334,66,296,63,293]){const [x,y]=px(i);let low=1e9,n=0,rows=0;for(let k=-6;k<=8;k++){const s=k/6*eyes*.09,c=patch(x-up[0]*s,y-up[1]*s,small);if(!c)continue;const v=lum(c);low=min(low,v);rows++;if(v<base*.76)n++;}if(rows){brow+=1-low/max(1,base);tall+=n/rows;count++;}}brow/=count||1;tall/=count||1;
 // Up the forehead until the hair starts, on three lines. No hair at all is an answer too.
 const step=max(1,up[2]*.01),lines=[],found=[];for(const i of [10,109,338]){const [fx,fy]=px(i),pick=s=>patch(fx+up[0]*s,fy+up[1]*s,small),dark1=c=>c&&lum(c)<base*.62;for(let s=-up[2]*.12;s<up[2]*.32;s+=step){const c=pick(s);if(!c)break;if(dark1(c)&&dark1(pick(s+step*2)||c)){lines.push(s/up[2]);for(let q=2;q<9;q++){const c2=pick(s+up[2]*.02*q);if(c2&&lum(c2)<base*.85&&hairy(c2))found.push(c2);}break;}}}
 return {skin,lips:middle(at(LIPS)),eye:middle(at(IRIS)),hair:middle(found),line:lines.length>1?mid(lines):null,brow,tall,beard,base};
}
// The outline of his hair, when the picture is cut out: how far it stands off the skull on top and at the sides, in feet,
// and whether it hangs down past his ears.
export function readMane(d,w,h,list){
 const solid=(x,y)=>{const X=round(x),Y=round(y);return X>=0&&Y>=0&&X<w&&Y<h&&d[(Y*w+X)*4+3]>128;};let holes=0;for(const [x,y] of [[2,2],[w-3,2],[w>>1,1],[2,h>>2],[w-3,h>>2]])if(!solid(x,y))holes++;if(holes<3)return null;
 const px=i=>[list[i].x*w,list[i].y*h],[bx,by]=px(152),[tx,ty]=px(10),l=hypot(tx-bx,ty-by),u=[(tx-bx)/l,(ty-by)/l],s=[-u[1],u[0]],feet=TALL/l;
 let top=0;for(let k=0;k<l;k++){if(!solid(tx+u[0]*k,ty+u[1]*k)&&!solid(tx+u[0]*(k+3),ty+u[1]*(k+3)))break;top=k;}
 const out=(from,limit=.7)=>[-1,1].map(way=>{let k=l*.12;for(;k<l*limit;k++)if(!solid(from[0]+s[0]*way*k,from[1]+s[1]*way*k)&&!solid(from[0]+s[0]*way*(k+3),from[1]+s[1]*way*(k+3)))break;return k*feet;}),at=k=>[bx+u[0]*l*k,by+u[1]*l*k],wide=k=>{const [a,b]=out(at(k));return (a+b)/2;},side=wide(.80)-.252,low=wide(.12),[ex,ey]=[168,6].map(px).reduce((s,q)=>[s[0]+q[0]/2,s[1]+q[1]/2],[0,0]),above=((tx-ex)*u[0]+(ty-ey)*u[1])*feet+top*feet;
 // The top of the skull is found twice, from the hairline and from between the eyes, and the two are averaged.
 return {up:(top*feet-.185+above-.395)/2,side,hang:low>.33};
}
// Everything together: what the landmark model found, the picture it looked at, and what the outline of his hair said.
// Small differences are what make a face his, so they're turned up a little.
const TURN_UP=1.3;
export function shapeUp(shape){const out={};for(const [id,v] of Object.entries(shape)){const x=clamp(v*TURN_UP,ONEWAY.has(id)?0:-1.15,1.15);if(abs(x)>=.04)out[id]=round(x*1000)/1000;}return out;}
export function cutFrom(mane,c){
 if(!mane)return {};const up=clamp(mane.up,0,.4),side=clamp(mane.side,0,.3),bare=c.line===null&&!c.hair;if(mane.hang&&up>.02)return {cut:side>.05?'locs':'long',up:max(.05,up),side:max(.05,side)};if(bare&&up<.03)return {cut:'bald'};if(up<.026)return {cut:side<.02?'buzz':'waves'};if(up<.062)return {cut:side<.022?'short':'waves',up,side:max(.012,side)};
 if(side<.05)return up>.17?{cut:'hightop',up,side:max(.012,side)}:{cut:'fade',up,side:max(.012,side)};return up>.10&&side>.10?{cut:'afro',up,side}:{cut:up>.12?'twists':'curls',up,side};
}
// Two steps, because the second one wants to know what everybody has in common. First: read one picture.
export function lookAt({list,pixels,w,h}){
 const fit=fitPoints(standUp(list,w,h)),colors=readSkin(pixels,w,h,list);return {off:fit.off,turn:round(fit.turn),tilt:round(fit.tilt),miss:fit.miss,mood:fit.mood,colors,mane:readMane(pixels,w,h,list)};
}
// Second: his shape, next to everybody else's. Half of what they all share is real, and half is a habit of the model.
export const shapeOf=(off,usual=null)=>shapeUp(fitAgain(off,{usual:usual?usual.map(v=>v*.5):null}).shape);
export function recipeFrom(look,usual=null){
 const {colors:c,mane}=look,{chin,jaw,upper}=c.beard,soft=v=>hexColor(v.map(x=>x*.95)),full=jaw>.42&&chin>.42,beard=full?3:chin>.55||chin>.30&&upper>.30&&jaw<.26?2:chin>.32||jaw>.33||chin>.24&&upper>.30?1:upper>.36?4:0,long=full?clamp(.006+(jaw-.42)*.045,.006,.024):beard===2?clamp(.006+(chin-.30)*.014,.006,.014):.008;
 const lip=c.lips&&lum(c.lips)<c.base*1.12?hexColor(c.lips.map((v,i)=>v*.6+c.skin[i]*.4)):null,light=c.hair&&lum(c.hair)>70;
 return cleanRecipe({from:'scan',skin:soft(c.skin),hair:c.hair?hexColor(c.hair.map(v=>light?v:min(v,46))):'#17110e',eye:c.eye&&lum(c.eye)<150?hexColor(c.eye.map(v=>v*.8)):undefined,lips:lip,shape:shapeOf(look.off,usual),cut:'short',...cutFrom(mane,c),beard,long,brows:c.brow>.42&&c.tall>.42?2:c.brow<.20||c.tall<.16?0:1,line:c.line===null?0:clamp(c.line*TALL-.03,-.05,.05)});
}
