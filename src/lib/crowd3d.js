// Everybody in the building who isn't on a team: real 3D people in real seats. Each one sits, claps, gets up and jumps on
// his own time, worked out on the graphics card, so a full house costs about as much as ten players.
import {CROWD,POINTS} from '../data/crowd.js';
import {rgb} from './kitArt.js';
const {max,hypot}=Math;
const bytes=text=>{if(typeof atob==='undefined')return new Uint8Array(Buffer.from(text,'base64'));const s=atob(text),out=new Uint8Array(s.length);for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i);return out;};
const SKINS=['#6b4630','#c99b75','#8d5b3c','#e0b793','#4f3324','#b57f57'],HAIRS=['#1c1512','#3a2417','#0f0c0b','#6b4a2a','#26180f','#8d8a88'],PANTS=['#23283a','#2c2b30','#4a4438','#1c1d24'];
const FOG='uniform vec3 fog;uniform vec2 fogD;',list=(name,colors)=>`const vec3 ${name}[${colors.length}]=vec3[${colors.length}](${colors.map(c=>'vec3('+rgb(c).map(v=>(v/255).toFixed(3)).join(',')+')').join(',')});`;
const V=`#version 300 es
layout(location=0) in vec3 sit;layout(location=1) in vec3 clap;layout(location=2) in vec3 up;layout(location=3) in vec3 stand;layout(location=4) in vec3 n0;layout(location=5) in vec3 n1;layout(location=6) in vec3 f;layout(location=7) in vec2 c;layout(location=8) in vec4 at;layout(location=9) in vec4 look;
uniform mat4 m;uniform float time,cheer;uniform vec3 pal[8],seat;out vec3 col,N,W;out vec3 face;out float ao,far,skin;
${list('SKINS',SKINS)}${list('HAIRS',HAIRS)}${list('PANTS',PANTS)}
void main(){
 int k=int(c.x*255.+.5),kind=int(look.w+.5);float s=look.x,a=fract(s*7.31),b=fract(s*3.77),d=fract(s*11.9);vec3 P,n;const float K=1./4000.;vec3 S0=sit*K,S1=clap*K,S2=up*K,S3=stand*K;
 // How loud it is decides how many of them are on their feet. Everybody has a different breaking point.
 float rise=kind==1?0.:smoothstep(0.,1.,clamp((cheer-.12-a*.72)*3.6,0.,1.)),hands=step(.52,fract(b+floor(time*.13+a*6.)*.391))*clamp(.35+cheer*1.6,0.,1.);
 float beat=.5+.5*sin(time*(8.+d*3.)+s*60.);
 if(kind==1){float wave=clamp(cheer*1.5-a,0.,1.);P=mix(S3,S2,wave*beat);n=mix(n0,n1,wave);}
 else{P=mix(mix(S0,S1,beat*hands),S2,rise);P.z+=rise*abs(sin(time*(5.2+d*2.)+s*30.))*.34;n=mix(n0,n1,rise);}
 if(k==5){P=S0;n=n0;}else if(kind==2)P=vec3(0.,0.,-50.);
 else{float tall=.93+.13*b;P*=tall;float sway=sin(time*(.7+d*.6)+s*40.);P.x+=sway*.035*P.z*(1.-.4*rise);P.y+=.03*P.z*sin(time*.5+s*17.);}
 float q=cos(at.w),r=sin(at.w);W=vec3(-r*P.x+q*P.y,q*P.x+r*P.y,P.z)+at.xyz;N=vec3(-r*n.x+q*n.y,q*n.x+r*n.y,n.z);gl_Position=m*vec4(W,1.);far=gl_Position.w;
 skin=k==0?1.:0.;ao=c.y;face=f;col=k==0?SKINS[int(a*5.99)]:k==1?pal[int(look.y+.5)]*(.82+.3*d):k==2?PANTS[int(b*3.99)]:k==3?(d>.5?vec3(.85,.84,.82):vec3(.12,.12,.14)):k==4?HAIRS[int(fract(s*5.3)*5.99)]:seat;}`;
const F=`#version 300 es
precision highp float;in vec3 col,N,W;in vec3 face;in float ao,far,skin;uniform vec3 eye,sun,sky;uniform float lit,detail;${FOG}out vec4 o;
void main(){vec3 n=normalize(N),v=normalize(eye-W);if(dot(n,v)<-.2)n=-n;vec3 c=col;
 if(detail>.5&&skin>.5&&face.x>-1.&&face.z>.25){float x=abs(face.x),y=face.y;c*=1.-.72*smoothstep(1.,.55,length(vec2((x-.36)/.13,(y-.01)/.045)));c*=1.-.6*smoothstep(1.,.5,length(vec2((x-.37)/.19,(y-.15)/.035)));c*=1.-.45*smoothstep(1.,.4,length(vec2(x/.30,(y+.46)/.035)));}
 float d=max(0.,dot(n,normalize(vec3(.32,.42,.85)))*.62+.38),r=pow(1.-max(0.,dot(n,v)),3.);c=c*(sky*(.5+.3*n.z)+sun*d*d*.85)*mix(.45,1.,ao)*lit+sky*r*.12*lit;c=mix(c,fog,smoothstep(fogD.x*.8,fogD.y*1.05,far)*.92);o=vec4(c,1.);}`;
// Cameras going off in the dark.
const FLASH_V=`#version 300 es
layout(location=8) in vec4 at;layout(location=9) in vec4 look;uniform mat4 m;uniform float time,cheer,px;out float on;void main(){float t=floor(time*8.);on=step(.9982-cheer*.0045,fract(sin(look.x*917.3+t*7.13)*43758.5));vec4 q=m*vec4(at.xyz+vec3(0.,0.,4.6),1.);gl_Position=on>.5?q:vec4(2.,2.,2.,1.);gl_PointSize=clamp(px*1.5/max(1.,q.w),2.,26.);}`;
const FLASH_F=`#version 300 es
precision mediump float;in float on;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p),k=smoothstep(1.,0.,r);k=k*k+.6*smoothstep(.12,0.,min(abs(p.x),abs(p.y)))*smoothstep(1.,.2,r);o=vec4(vec3(1.,.98,.94)*k,0.);}`;
const box=(x0,x1,y0,y1,z0,z1)=>{const q=[],f=(a,b,c,d,n)=>{for(const p of [a,b,c,a,c,d])q.push([p,n]);};f([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1],[0,1,0]);f([x0,y0,z0],[x0,y0,z1],[x1,y0,z1],[x1,y0,z0],[0,-1,0]);f([x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1],[-1,0,0]);f([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0],[1,0,0]);f([x0,y0,z1],[x0,y1,z1],[x1,y1,z1],[x1,y0,z1],[0,0,1]);return q;};
export function createCrowd(gl,{make}){
 const show=make(V,F),flash=make(FLASH_V,FLASH_F),n=CROWD.n,raw=bytes(POINTS),chair=[...box(-.72,.72,-.55,.95,1.42,1.6),...box(-.72,.72,-.78,-.58,1.5,3.15)],total=n+chair.length,data=new ArrayBuffer(total*36),i16=new Int16Array(data),i8=new Int8Array(data),u8=new Uint8Array(data);let at=0;const take=size=>{const part=raw.subarray(at,at+size);at+=size;return part;},pos=take(n*24),nor=new Int8Array(take(n*6).slice().buffer),uv=new Int8Array(take(n*2).slice().buffer),fr=new Int8Array(take(n).slice().buffer),col=take(n),ao=take(n);
 for(let i=0;i<n;i++){const o=i*36;for(let b=0;b<24;b++)u8[o+b]=pos[i*24+b];for(let b=0;b<6;b++)i8[o+24+b]=nor[i*6+b];i8[o+30]=uv[i*2];i8[o+31]=uv[i*2+1];i8[o+32]=fr[i];u8[o+33]=col[i];u8[o+34]=ao[i];}
 chair.forEach(([p,m],k)=>{const o=(n+k)*36;for(let v=0;v<4;v++)for(let c=0;c<3;c++)i16[(o>>1)+v*3+c]=Math.round(p[c]*CROWD.scale);for(let v=0;v<2;v++)for(let c=0;c<3;c++)i8[o+24+v*3+c]=m[c]*127;i8[o+30]=-128;u8[o+33]=5;u8[o+34]=200;});
 const near=new Uint16Array(take(CROWD.near*2).slice().buffer),farI=new Uint16Array(take(CROWD.far*2).slice().buffer),sit=Uint16Array.from(chair.map((_,k)=>n+k)),index=new Uint16Array(near.length+sit.length+farI.length+sit.length);index.set(near,0);index.set(sit,near.length);index.set(farI,near.length+sit.length);index.set(sit,near.length+sit.length+farI.length);
 const vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
 const near0=[0,near.length+sit.length,near.length],far0=[near.length+sit.length,farI.length+sit.length,farI.length];let first=true;
 return {
  // places: a flat list of [x, y, z, which way he faces, seed, shirt (0-7), 0, kind]. kind 0 has a seat, 1 is standing around, 2 is an empty seat.
  group(places,{chairs=true}={}){if(!places.length)return null;const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);const on=(i,size,type,norm,off)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,size,type,norm,36,off);};for(let v=0;v<4;v++)on(v,3,gl.SHORT,false,v*6);on(4,3,gl.BYTE,true,24);on(5,3,gl.BYTE,true,27);on(6,3,gl.BYTE,true,30);on(7,2,gl.UNSIGNED_BYTE,true,33);
   const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(places),gl.STATIC_DRAW);for(const [i,off] of [[8,0],[9,16]]){gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.FLOAT,false,32,off);gl.vertexAttribDivisor(i,1);}gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);if(first){gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,index,gl.STATIC_DRAW);first=false;}gl.bindVertexArray(null);
   const count=places.length/8;let x=0,y=0,z=0;for(let i=0;i<places.length;i+=8){x+=places[i];y+=places[i+1];z+=places[i+2];}x/=count;y/=count;z/=count;let r=0;for(let i=0;i<places.length;i+=8)r=max(r,hypot(places[i]-x,places[i+1]-y,places[i+2]-z));return {vao,count,x,y,z,r:r+5,chairs};},
  draw(cam,groups,{use,time,cheer=0,lit=1,pal,seat=[.1,.095,.13],light=false,flashes=true,tall=800}){
   const seen=groups.filter(g=>{if(!g)return false;const dx=g.x-cam.eye[0],dy=g.y-cam.eye[1],dz=g.z-cam.eye[2],ahead=dx*cam.d[0]+dy*cam.d[1]+dz*cam.d[2];return ahead>-g.r;});if(!seen.length)return;
   const u=use(show,cam);gl.uniform1f(u.time,time);gl.uniform1f(u.cheer,cheer);gl.uniform1f(u.lit,lit);gl.uniform3fv(u.pal,pal);gl.uniform3f(u.seat,...seat);
   for(const g of seen){const d=hypot(g.x-cam.eye[0],g.y-cam.eye[1],g.z-cam.eye[2])-g.r*.6,close=!light&&d<46,[from,all,body]=close?near0:far0;gl.uniform1f(u.detail,close?1:0);gl.bindVertexArray(g.vao);gl.drawElementsInstanced(gl.TRIANGLES,g.chairs?all:body,gl.UNSIGNED_SHORT,from*2,g.count);}
   if(flashes&&cheer>.05){const q=use(flash,cam);gl.uniform1f(q.time,time);gl.uniform1f(q.cheer,cheer);gl.uniform1f(q.px,cam.f*tall/2);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);for(const g of seen){gl.bindVertexArray(g.vao);gl.drawArraysInstanced(gl.POINTS,0,1,g.count);}gl.depthMask(true);gl.disable(gl.BLEND);}
   gl.bindVertexArray(null);},
 };
}
