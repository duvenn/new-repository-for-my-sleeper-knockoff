// Draws a whole place at once: the sky, the ground, every court, everything standing on them, the little lights and the
// snow. arena.js calls it when the scene is somewhere you can walk around (see worldVenues.js for what's in each one).
// `org` is which spot of the world sits at 0,0 right now, so a game on any court can be played in its own feet.
import {paintSlab,slabRect} from './courts.js';
import {reach} from './worldVenues.js';
const {PI,cos,sin,abs,ceil,floor,hypot,max,min}=Math,TAU=PI*2,BRIGHT=1.5;
const canvasOf=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const FOG='uniform vec3 fog;uniform vec2 fogD;',NOISE=`float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}`;
// ---- the ground and the courts ----
const GROUND_V=`#version 300 es
layout(location=0) in vec2 q;uniform mat4 m;uniform vec4 rect;uniform vec3 org;out vec3 w,p;out float far;void main(){w=vec3(rect.xy+rect.zw*(q*.5+.5),org.z);p=vec3(w.xy-org.xy,org.z);gl_Position=m*vec4(p,1.);far=gl_Position.w;}`;
const GROUND_F=`#version 300 es
precision highp float;in vec3 w,p;in float far;uniform sampler2D mask,glowT,slab;uniform vec4 area,rect;uniform vec3 eye,sun,sky,grass,low;uniform vec2 sunDir;uniform highp int base;uniform float time,lampK,shore,flash,shine;${FOG}out vec4 o;
uniform highp sampler2DShadow shadowMap;uniform mat4 shadowM;uniform float shadowOn;
float dark(){vec4 q=shadowM*vec4(p,1.);vec3 s=q.xyz*.5+.5;if(s.x<.004||s.y<.004||s.x>.996||s.y>.996)return 0.;float a=0.,t=1./1024.;s.z-=.0008;for(int i=0;i<9;i++){vec2 k=vec2(float(i%3)-1.,float(i/3)-1.)*t*1.5;a+=texture(shadowMap,vec3(s.xy+k,s.z));}float e=max(abs(q.x),abs(q.y));return (1.-a/9.)*smoothstep(1.,.86,e);}
${NOISE}
vec3 snowAt(vec2 g,float fine,float b){float big=ns(g*.045)*.6+ns(g*.13)*.4;vec3 c=mix(vec3(.70,.77,.90),vec3(.95,.97,1.),big*.62+b*.38);vec2 s=floor(g*7.);c+=step(.9965,h1(s))*fine*(.35+.65*abs(sin(time*1.4+h1(s+3.)*40.)))*.5;return c;}
void main(){
 vec2 g=w.xy;vec3 v=normalize(eye-p),c;float fine=smoothstep(150.,24.,far),grain=smoothstep(70.,14.,far),spec=0.,bump=mix(.5,ns(g*.6)*.5+ns(g*1.9)*.5,fine);
 if(base==9){c=texture(slab,(g-rect.xy)/rect.zw).rgb;c*=.94+.12*mix(.5,ns(g*14.),grain);spec=shine;}
 else{
  vec4 k=texture(mask,(g-area.xy)/area.zw);
  if(base==0||base==1){
   c=base==0?snowAt(g,fine,bump):mix(grass*.62,grass*1.2,ns(g*.09)*.5+bump*.5)*(.9+.2*mix(.5,h1(floor(g*9.)),grain));
   // Brick paths, swept but not perfectly.
   vec2 b=g/vec2(1.9,.95);float row=floor(b.y);b.x+=mod(row,2.)*.5;vec2 f=fract(b),e=min(f,1.-f)*vec2(1.9,.95);float gap=smoothstep(.03,.1,min(e.x,e.y)),t=h1(floor(b)+7.);vec3 brick=mix(vec3(.40,.345,.33),mix(vec3(.31,.27,.28),vec3(.52,.43,.38),t)*mix(.6,1.04,gap),fine);
   float on=smoothstep(.44,.58,k.r+(bump-.5)*.4);if(base==0)on*=1.-smoothstep(.60,.78,ns(g*.19+4.))*.62*smoothstep(1.,.86,k.r);c=mix(c,brick,on);
   if(k.g>.02){float ice=smoothstep(.42,.56,k.g+(bump-.5)*.1),q=abs(ns(g*.11)-.5)+.03*step(.46,ns(g*.31+5.)),r=abs(ns(g*.27+9.)-.5)+.03*step(.4,ns(g*.4));vec3 i=mix(vec3(.46,.66,.80),vec3(.72,.86,.95),ns(g*.11));i=mix(i,vec3(.93,.97,1.),max(smoothstep(.010,0.,q),smoothstep(.009,0.,r)*.6)*.5*fine+.10*smoothstep(.62,.8,ns(g*.5))*fine);i+=(low*.5+.12)*pow(1.-max(v.z,0.),2.4);c=mix(c,i,ice);}
  }else if(base==2){
   float edge=shore+sin(g.x*.03+time*.18)*2.6+ns(vec2(g.x*.06,time*.12))*5.;float wet=smoothstep(edge+9.,edge,g.y);
   vec3 sand=mix(vec3(.80,.63,.43),vec3(.93,.78,.57),ns(g*.05)*.6+bump*.4);sand*=.93+.14*mix(.5,sin(g.y*1.7+ns(g*.22)*9.)*.5+.5,fine);sand=mix(sand,sand*vec3(.58,.54,.56),wet);c=sand;
   vec2 b=vec2(g.x/11.,g.y/.8);float row=floor(b.y);b.x+=h1(vec2(row,3.));vec2 f=fract(b);float gap=min(smoothstep(.0,.09,min(f.y,1.-f.y)),smoothstep(0.,.008,min(f.x,1.-f.x))),t=h1(vec2(row,floor(b.x)));vec3 wood=mix(vec3(.42,.28,.19),mix(vec3(.34,.22,.15),vec3(.54,.38,.26),t)*mix(.5,1.,gap)*(.93+.14*ns(vec2(g.x*.8,g.y*9.))),fine);c=mix(c,wood,smoothstep(.45,.55,k.b));
   vec2 d=g-vec2(0.,26.);float r=length(d),a=atan(d.y,d.x),q=floor(r/3.4),n=floor((a/6.28318+.5)*(8.+q*8.)+.5*mod(q,2.));vec3 tile=mod(n+q,3.)<1.?vec3(.90,.42,.33):mod(n+q,3.)<2.?vec3(.95,.88,.76):vec3(.13,.46,.52);tile*=.86+.2*h1(vec2(n,q));tile*=mix(.95,mix(.6,1.,smoothstep(0.,.06,min(fract(r/3.4),1.-fract(r/3.4)))),fine);c=mix(c,tile,smoothstep(.45,.55,k.r));
   if(g.y<edge){vec2 n1=(vec2(ns(g*.11+time*.22),ns(g*.11+7.-time*.19))-.5)*.9+(vec2(ns(g*.42+time*.6),ns(g*.42-time*.55))-.5)*.6*fine;vec3 N=normalize(vec3(n1*.42,1.)),R=reflect(-v,N);float fr=pow(1.-max(dot(v,N),0.),3.);vec3 sea=mix(vec3(.05,.17,.26),low*.95,.18+.72*fr);float s=max(0.,dot(normalize(R),normalize(vec3(sunDir,.09))));sea+=vec3(1.,.62,.34)*(pow(s,26.)*.42+pow(s,220.)*2.2);float foam=smoothstep(3.4,0.,edge-g.y)*step(.35,ns(g*.7+time*.3))+smoothstep(.93,1.,sin((edge-g.y)*.34-time*.9)*.5+.5)*smoothstep(26.,3.,edge-g.y)*step(.42,ns(vec2(g.x*.22,time*.2)));sea=mix(sea,vec3(.97,.90,.86),clamp(foam,0.,1.)*.75);float fogk=smoothstep(fogD.x*1.2,fogD.y*1.5,far);o=vec4(mix(sea,low*1.02,fogk*.9),1.);return;}
  }else if(base==3){
   vec2 b=vec2(g.x/.52,g.y/7.);float col=floor(b.x);b.y+=h1(vec2(col,1.));vec2 f=fract(b);float t=h1(vec2(col,floor(b.y))),gap=min(smoothstep(0.,.1,min(f.x,1.-f.x)),smoothstep(0.,.01,min(f.y,1.-f.y)));vec3 maple=mix(vec3(.76,.55,.33),mix(vec3(.68,.47,.27),vec3(.85,.64,.41),t)*mix(.8,1.,gap),fine);vec3 mat=vec3(.16,.20,.27)*(.85+.3*mix(.5,h1(floor(g*5.)),grain));c=mix(maple,mat,smoothstep(.45,.55,k.g));spec=1.-k.g;
  }else{float big=ns(g*.07)*.5+ns(g*.24)*.5;c=mix(vec3(.30,.285,.285),vec3(.45,.43,.42),big)*(.93+.14*bump);vec2 f=abs(fract(g/14.+.5)-.5)*14.;c*=mix(.62,1.,smoothstep(.02,.09,min(f.x,f.y)));spec=.8;}
 }
 vec3 L=texture(glowT,(g-area.xy)/area.zw).rgb*${BRIGHT.toFixed(1)}*lampK;c*=sun*.70+sky*.46+L;if(shadowOn>0.)c*=1.-shadowOn*dark();
 if(spec>0.){float f=pow(1.-max(v.z,0.),3.);vec2 r=g+reflect(-v,vec3(0,0,1)).xy/max(.16,v.z)*20.*v.z;c+=(L*.12+sky*.10)*f*spec+vec3(1.,.95,.86)*pow(.5+.5*cos(r.y*.285),34.)*pow(.5+.5*cos(r.x*.24),10.)*.13*spec*smoothstep(170.,30.,far);}
 c+=flash*.3;c=mix(c,fog,smoothstep(fogD.x,fogD.y,far));o=vec4(c,1.);}`;
// ---- the sky ----
const SKY_V=`#version 300 es
layout(location=0) in vec2 q;uniform vec3 right,upward,ahead;uniform vec2 lens;out vec3 ray;void main(){ray=ahead+right*q.x*lens.x+upward*q.y*lens.y;gl_Position=vec4(q,.9999,1.);}`;
const SKY_F=`#version 300 es
precision highp float;in vec3 ray;uniform vec3 top,low,orb;uniform float night,warm,time,aurora;out vec4 o;${NOISE}
void main(){vec3 d=normalize(ray);float z=max(d.z,0.);vec3 c=mix(low,top,pow(z,.55));vec3 s=normalize(orb);float near=max(dot(d,s),0.);
 if(night>.5){c+=vec3(.95,.94,.86)*smoothstep(.99925,.99945,near)*(.82+.18*ns(d.xz*60.))+vec3(.2,.22,.3)*pow(near,60.);vec2 q=d.xy/(.3+z)*70.,g=floor(q),f=fract(q)-.5-(vec2(h1(g+2.),h1(g+5.))-.5)*.5;c+=vec3(.86,.9,1.)*step(.988,h1(g))*smoothstep(.16+.1*h1(g+9.),.02,length(f))*smoothstep(.03,.3,z)*(.55+.45*sin(time*2.+h1(g+7.)*40.));
  if(aurora>0.){vec2 a=d.xy/(z+.22);float u=a.x*1.3+ns(vec2(a.y*1.6,time*.05))*1.7,band=0.;for(int i=0;i<3;i++){float f=float(i),x=u+f*1.3+sin(a.y*1.1+time*.07+f*2.)*.6;band+=pow(max(0.,1.-abs(fract(x*.36)-.5)*3.2),3.)*(.55+.45*ns(vec2(a.x*9.+f*5.,time*.4)));}c+=mix(vec3(.10,.95,.55),vec3(.55,.25,.95),smoothstep(.1,.75,z))*band*smoothstep(.07,.3,z)*smoothstep(1.02,.45,z)*.34*aurora;}}
 else c+=vec3(1.,.80,.52)*(smoothstep(.9978,.9990,near)*1.1+pow(near,mix(90.,12.,warm))*mix(.35,.62,warm));
 if(z>.015){vec2 p=d.xy/(z+.16)*1.5+time*.008;float n=ns(p*vec2(.7,1.3))*.5+ns(p*2.1)*.3+ns(p*4.3)*.2;float k=smoothstep(.5,.8,n)*smoothstep(.015,.2,z);vec3 lit=mix(vec3(1.),low*1.25,.3+.5*warm);lit=mix(lit,vec3(1.,.62,.42),warm*pow(near,3.)*.6);c=mix(c,lit*(night>.5?.2:1.),k*(night>.5?.4:.66));}
 o=vec4(c,1.);}`;
// ---- little lights, and snow ----
const BULB_V=`#version 300 es
layout(location=0) in vec4 a;layout(location=1) in vec4 b;uniform mat4 m;uniform vec3 org;uniform float time,px,cut;uniform vec2 fogD;out vec3 c;void main(){vec3 p=a.xyz-org;vec4 q=m*vec4(p,1.);gl_Position=cut>0.&&p.y>cut&&p.z>2.?vec4(2.,2.,2.,1.):q;float w=max(1.,q.w),tw=.7+.3*sin(time*(1.2+fract(b.w*7.13)*2.6)+b.w*44.);c=b.rgb*tw*(1.-smoothstep(fogD.x,fogD.y*1.1,w)*.8);gl_PointSize=clamp(px*a.w*2.1/w,2.,90.);}`;
const BULB_F=`#version 300 es
precision mediump float;in vec3 c;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float r=length(p);if(r>1.)discard;float g=1.-r;o=vec4(c*(g*g*.55)+mix(c,vec3(1.),.65)*smoothstep(.34,.16,r),0.);}`;
const FALL_V=`#version 300 es
layout(location=0) in vec4 s;uniform mat4 m;uniform vec3 eye;uniform float time,px;out float a;void main(){const vec3 box=vec3(96.,96.,52.);vec3 p=s.xyz*box;p.z-=time*(4.2+s.w*4.6);p.xy+=vec2(sin(time*.7+s.w*40.),cos(time*.55+s.w*31.))*1.7+vec2(time*2.1,time*.7);p=mod(p-eye+box*.5,box)-box*.5+eye;vec4 q=m*vec4(p,1.);gl_Position=q;float w=max(.5,q.w);gl_PointSize=clamp(px*(.10+.10*s.w)/w,1.3,16.);a=smoothstep(48.,30.,length(p-eye))*smoothstep(1.2,6.,w)*(.5+.5*s.w)*step(0.,p.z);}`;
const FALL_F=`#version 300 es
precision mediump float;in float a;uniform vec3 color;out vec4 o;void main(){vec2 p=gl_PointCoord*2.-1.;float k=smoothstep(1.,.25,length(p))*a;o=vec4(color*k,k);}`;
const SIGN_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec2 t;uniform mat4 m;uniform vec3 org;uniform float cut;out vec2 uv;out float far;void main(){vec3 q=p-org;gl_Position=cut>0.&&q.y>cut?vec4(2.,2.,2.,1.):m*vec4(q,1.);uv=t;far=gl_Position.w;}`;
const SIGN_F=`#version 300 es
precision mediump float;in vec2 uv;in float far;uniform sampler2D s;${FOG}out vec4 o;void main(){vec4 c=texture(s,uv);if(c.a<.02)discard;float k=smoothstep(fogD.x*1.3,fogD.y*1.3,far);o=vec4(mix(c.rgb,fog,k)*c.a,c.a);}`;

// A list of triangles cut into squares of ground, so the ones behind you are never drawn.
function chunks(list,cell){
 const out=new Map(),N=30;for(let i=0;i<list.length;i+=N){const x=(list[i]+list[i+10]+list[i+20])/3,y=(list[i+1]+list[i+11]+list[i+21])/3,key=floor(x/cell)+','+floor(y/cell);let q=out.get(key);if(!q)out.set(key,q={at:[],x0:1e9,x1:-1e9,y0:1e9,y1:-1e9,z1:0});q.at.push(i);for(const o of [0,10,20]){q.x0=min(q.x0,list[i+o]);q.x1=max(q.x1,list[i+o]);q.y0=min(q.y0,list[i+o+1]);q.y1=max(q.y1,list[i+o+1]);q.z1=max(q.z1,list[i+o+2]);}}
 return [...out.values()].map(q=>{const data=new Float32Array(q.at.length*N);q.at.forEach((at,k)=>{for(let j=0;j<N;j++)data[k*N+j]=list[at+j];});return {data,y0:q.y0,y1:q.y1,x:(q.x0+q.x1)/2,y:(q.y0+q.y1)/2,z:q.z1/2,r:hypot(q.x1-q.x0,q.y1-q.y0,q.z1)/2};});
}
// Where the paths, the ice and the boards are, as a picture: red is paved, green is the second kind of floor, blue is planks.
function paintMask(place){
 const [x0,y0,w,h]=place.area,g0=place.ground,n=1024,c=canvasOf(n,n),g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,n,n);g.scale(n/w,n/h);g.translate(-x0,-y0);g.lineCap='round';g.lineJoin='round';g.globalCompositeOperation='lighter';
 const road=(list,color)=>{g.strokeStyle=color;for(const [wide,...p] of list||[]){g.lineWidth=wide;g.beginPath();g.moveTo(p[0],p[1]);for(let i=2;i<p.length;i+=2)g.lineTo(p[i],p[i+1]);g.stroke();}};
 g.globalCompositeOperation='source-over';road(g0.paths,'#f00');for(const [a,b,r] of g0.discs||[]){g.fillStyle='#f00';g.beginPath();g.arc(a,b,r,0,TAU);g.fill();}for(const [a,b,r] of g0.holes||[]){g.fillStyle='#000';g.beginPath();g.arc(a,b,r,0,TAU);g.fill();}
 if(g0.base!=='sand')for(const [a,b,c1,d] of g0.pads||[]){g.fillStyle='#f00';g.fillRect(a-1.5,b-1.5,c1-a+3,d-b+3);}g.globalCompositeOperation='lighter';for(const [a,b,rx,ry] of g0.second||[]){g.fillStyle='#0f0';g.beginPath();g.ellipse(a,b,rx,ry,0,0,TAU);g.fill();}if(g0.lobby){const [a,b,c1,d]=g0.lobby;g.fillStyle='#0f0';g.fillRect(a,b,c1-a,d-b);}road(g0.planks,'#00f');
 // One soft pass over the whole picture, not one for every path. Nine copies, a step apart.
 const soft=canvasOf(n,n),q=soft.getContext('2d');let k=0;for(const x of [-1.5,0,1.5])for(const y of [-1.5,0,1.5]){q.globalAlpha=1/++k;q.drawImage(c,x,y);}return soft;
}
function paintGlow(place){
 const [x0,y0,w,h]=place.area,n=512,c=canvasOf(n,n),g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,n,n);g.scale(n/w,n/h);g.translate(-x0,-y0);g.globalCompositeOperation='lighter';
 for(const [x,y,r,...rgb] of place.lamps){const q=g.createRadialGradient(x,y,0,x,y,r);for(let i=0;i<=8;i++){const k=reach(i/8)/BRIGHT;q.addColorStop(i/8,'rgb('+rgb.map(v=>Math.round(max(0,min(1,v*k))*255)).join(',')+')');}g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2);}return c;
}
// Every word in the place, on one sheet.
function* signSteps(signs){
 const W=2048,rows=ceil(signs.length/2),RH=min(128,floor(2048/max(1,rows))),c=canvasOf(W,max(1,rows*RH)),g=c.getContext('2d'),uv=[];g.textAlign='center';g.textBaseline='middle';
 for(const [i,q] of signs.entries()){if(i%4===3)yield 'sign';const x=(i%2)*W/2,y=floor(i/2)*RH,w=W/2;if(q.bg){g.fillStyle=q.bg;g.beginPath();g.roundRect(x+6,y+4,w-12,RH-8,RH*.16);g.fill();}let size=RH*(q.big?.86:.72);g.font='italic 800 '+size+'px "Barlow Condensed","Arial Narrow",sans-serif';const wide=g.measureText(q.text).width;if(wide>w*.9){size*=w*.9/wide;g.font='italic 800 '+size+'px "Barlow Condensed","Arial Narrow",sans-serif';}const cx=x+w/2,cy=y+RH*.53;if(q.glow&&!q.plain){g.save();g.shadowColor=q.glow;g.shadowBlur=RH*.22;g.fillStyle=q.glow;for(let k=0;k<3;k++)g.fillText(q.text,cx,cy);g.restore();g.lineWidth=RH*.05;g.lineJoin='round';g.strokeStyle=q.glow;g.strokeText(q.text,cx,cy);}g.fillStyle=q.color;g.fillText(q.text,cx,cy);uv.push([x/W,y/(rows*RH),(x+w)/W,(y+RH)/(rows*RH)]);}
 return {canvas:c,uv};
}
const paintSigns=signs=>{const g=signSteps(signs);let q;do q=g.next();while(!q.done);return q.value;};
const BASES={snow:0,grass:1,sand:2,gym:3,loft:4};

// Built one piece at a time: every yield is a place where the page can take a breath (see openArena in arena.js).
export function* createWorldScene(gl,{make,texture,solidOf,place,light,calm,unitQ}){
 const ground=make(GROUND_V,GROUND_F),skyP=place.dome?make(SKY_V,SKY_F):null,bulbP=place.bulbs.length?make(BULB_V,BULB_F):null,fallP=place.fall?make(FALL_V,FALL_F):null,signP=place.signs.length?make(SIGN_V,SIGN_F):null;
 yield 'world';const maskT=texture(paintMask(place),{mips:false});yield 'mask';const glowT=texture(paintGlow(place),{mips:false});yield 'glow';const parts=chunks(place.solid,light?130:95).map(q=>({...q,mesh:solidOf(q.data,[3,3,4]),data:null}));yield 'parts';
 const cast=new Map(),movers=place.movers.map(q=>{if(!cast.has(q.list))cast.set(q.list,solidOf(q.list,[3,3,4]));return {...q,mesh:cast.get(q.list)};});
 const bulbs=bulbP?solidOf(place.bulbs,[4,4]):null,flakes=fallP?solidOf(Float32Array.from({length:(light?420:1300)*4},()=>Math.random()),[4]):null;
 let signs=null,signT=null;if(signP){const {canvas,uv}=yield* signSteps(place.signs),data=[];place.signs.forEach((q,i)=>{const [a,b,c,d]=q.quad,[u0,v0,u1,v1]=uv[i];for(const [p,t] of [[a,[u0,v0]],[b,[u1,v0]],[c,[u1,v1]],[a,[u0,v0]],[c,[u1,v1]],[d,[u0,v1]]])data.push(...p,...t);});signs=solidOf(data,[3,2]);signT=texture(canvas);}yield 'signs';
 // Courts far away are painted small. The one you're walking up to gets the good paint, and the one you play on the best.
 const LOW=light?3.4:4.4,MID=light?7:10,HIGH=light?9:14,slabs=[];for(const c of place.courts){slabs.push({c,rect:slabRect(c),k:LOW,t:texture(paintSlab(c,LOW,{snow:place.snow,word:place.word}))});yield 'court';}
 const sharpen=(q,k)=>{if(q.k>=k)return false;q.k=k;texture(paintSlab(q.c,k,{snow:place.snow,word:place.word}),{into:q.t});return true;};
 const seen=(cam,x,y,z,r,org)=>{const v=[x-org[0]-cam.eye[0],y-org[1]-cam.eye[1],z-cam.eye[2]],d=v[0]*cam.d[0]+v[1]*cam.d[1]+v[2]*cam.d[2];if(d<-r)return false;const side=abs(v[0]*cam.r[0]+v[1]*cam.r[1]),wide=max(0,d)*cam.w/cam.h/cam.f+r*1.5;return side<wide;};
 const lens={},fogTo=u=>{gl.uniform3f(u.fog,place.fog[0],place.fog[1],place.fog[2]);gl.uniform2f(u.fogD,place.fog[3],place.fog[4]);};
 return {
  glowT,parts:parts.length,lights:u=>{gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,glowT);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.glowT,3);gl.uniform4f(u.area,...place.area);gl.uniform1f(u.lampK,place.lampK*BRIGHT);},
  // Gets a court ready to be looked at closely. best: somebody is about to play on it.
  sharpen(id,best=false){const q=slabs.find(q=>q.c.id===id);return q?sharpen(q,best?HIGH:MID):false;},
  // Whose place this is, once we know: the name on the wall and on the floor, in his colors.
  reword(id,word,[main='#5b2a86']=[]){if(place.signs[0]&&signT){place.signs[0]={...place.signs[0],text:String(word).toUpperCase().slice(0,14),glow:main};texture(paintSigns(place.signs).canvas,{into:signT});}this.repaint(id,{lane:main,word});},
  // Somebody changed what's painted on his own floor.
  repaint(id,art){const q=slabs.find(q=>q.c.id===id);if(!q)return;q.c={...q.c,art:{...q.c.art,...art}};const k=q.k;q.k=0;sharpen(q,k);},
  sky(cam,time,a){if(!skyP)return;const o=place.dome,{d,r,u,f}=cam;gl.useProgram(skyP.p);gl.depthMask(false);gl.uniform3f(skyP.u.right,...r);gl.uniform3f(skyP.u.upward,...u);gl.uniform3f(skyP.u.ahead,...d);gl.uniform2f(skyP.u.lens,a/f,1/f);gl.uniform3f(skyP.u.top,...o.top);gl.uniform3f(skyP.u.low,...o.low);gl.uniform3f(skyP.u.orb,...o.sun);gl.uniform1f(skyP.u.night,o.night);gl.uniform1f(skyP.u.warm,o.warm);gl.uniform1f(skyP.u.aurora,o.aurora||0);gl.uniform1f(skyP.u.time,calm?0:time);gl.bindVertexArray(unitQ.vao);gl.drawArrays(gl.TRIANGLES,0,6);gl.depthMask(true);},
  floor(cam,{use,time,flash,org,M,shadowTo}){
   // At most one court gets repainted in a frame, so walking around never stutters twice.
   let busy=false;for(const q of slabs){const x=max(0,abs(q.rect[0]+36-org[0]-cam.eye[0])-36),y=max(0,abs(q.rect[1]+q.rect[3]/2-org[1]-cam.eye[1])-q.rect[3]/2);if(!busy&&q.k<MID&&hypot(x,y)<46)busy=sharpen(q,MID);}
   const u=use(ground,cam);fogTo(u);shadowTo(u,M,.44);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,maskT);gl.activeTexture(gl.TEXTURE3);gl.bindTexture(gl.TEXTURE_2D,glowT);gl.activeTexture(gl.TEXTURE0);gl.uniform1i(u.slab,0);gl.uniform1i(u.mask,1);gl.uniform1i(u.glowT,3);gl.uniform4f(u.area,...place.area);gl.uniform3f(u.sun,...place.sun);gl.uniform3f(u.sky,...place.sky);gl.uniform3f(u.grass,...(place.ground.grass||[.27,.44,.17]));gl.uniform3f(u.low,...(place.dome?.low||[.4,.4,.4]));gl.uniform2f(u.sunDir,...(place.ground.sun||[0,-1]));gl.uniform1f(u.shore,place.ground.shore??-9999);gl.uniform1f(u.time,calm?0:time);gl.uniform1f(u.lampK,place.lampK);gl.uniform1f(u.flash,flash);gl.uniform1f(u.shine,place.room?1:0);
   gl.bindVertexArray(unitQ.vao);const [ax,ay,aw,ah]=place.area,grow=place.room?0:420;gl.uniform1i(u.base,BASES[place.ground.base]);gl.uniform3f(u.org,org[0],org[1],0);gl.uniform4f(u.rect,ax-grow,ay-grow,aw+grow*2,ah+grow*2);gl.drawArrays(gl.TRIANGLES,0,6);
   gl.uniform1i(u.base,9);gl.uniform3f(u.org,org[0],org[1],.04);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-1,-2);for(const q of slabs){if(!seen(cam,q.rect[0]+36,q.rect[1]+q.rect[3]/2,0,q.rect[3]*.62,org))continue;gl.bindTexture(gl.TEXTURE_2D,q.t);gl.uniform4f(u.rect,...q.rect);gl.drawArrays(gl.TRIANGLES,0,6);}gl.disable(gl.POLYGON_OFFSET_FILL);
  },
  // cut: while a game is on, nothing past this line may stand between the camera and the court.
  props(cam,{drawProps,time,power,org,cut=0}){
   for(const q of parts)if(seen(cam,q.x,q.y,q.z,q.r,org)){const from=q.y0-org[1],to=q.y1-org[1];if(cut&&from>cut&&q.z>1.4)continue;drawProps(cam,q.mesh,{x:-org[0],y:-org[1],power,cut:cut&&to>cut?cut:0});}
   const t=calm?0:time;for(const q of movers){const p=q.at(t);if(seen(cam,p.x,p.y,p.z,40,org))drawProps(cam,q.mesh,{...p,x:p.x-org[0],y:p.y-org[1],power});}
  },
  signs(cam,{use,org,cut=0}){if(!signs)return;const u=use(signP,cam);gl.uniform1f(u.cut,cut);fogTo(u);gl.uniform3f(u.org,org[0],org[1],0);gl.bindTexture(gl.TEXTURE_2D,signT);gl.bindVertexArray(signs.vao);gl.drawArrays(gl.TRIANGLES,0,signs.n);},
  // Drawn last, on top of everything solid.
  air(cam,{use,time,org,tall,cut=0}){
   gl.depthMask(false);gl.enable(gl.BLEND);const px=cam.f*tall/2;
   if(bulbs){gl.blendFunc(gl.ONE,gl.ONE);const u=use(bulbP,cam);gl.uniform1f(u.cut,cut);gl.uniform3f(u.org,org[0],org[1],0);gl.uniform1f(u.time,calm?0:time);gl.uniform1f(u.px,px);gl.uniform2f(u.fogD,place.fog[3],place.fog[4]);gl.bindVertexArray(bulbs.vao);gl.drawArrays(gl.POINTS,0,bulbs.n);}
   gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);if(flakes&&!calm){const u=use(fallP,cam);gl.uniform1f(u.time,time);gl.uniform1f(u.px,px);const k=place.dome.night?.86:1;gl.uniform3f(u.color,k,k,k*1.03);gl.bindVertexArray(flakes.vao);gl.drawArrays(gl.POINTS,0,flakes.n);}
   gl.disable(gl.BLEND);gl.depthMask(true);
  },
 };
}
