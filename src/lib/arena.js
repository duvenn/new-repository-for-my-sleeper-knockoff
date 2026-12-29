import {createPeople} from './people3d.js';
import {AREA,GROUND,paintFloor,paintGround} from './courts.js';
import {arenaVenue,parkVenue,threesVenue} from './venues.js';
import {paint,shapes} from './shapes.js';
// Every scene in 3D, drawn with WebGL: the building or the park, the hoops, the ball and every player. Names, the shot
// meter and other text go on a second canvas on top with the same camera, so both layers always line up.
// Feet everywhere: x 0-50 left to right, y 0 at the far baseline to 94 at the near one, z up.
export const COURT_LEN=94;
const {PI,cos,sin,tan,hypot,max,min}=Math,TAU=PI*2;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l);};
// eye and look are [x,y,z] in feet.
export function makeCamera(eye,look,fov,w,h){
 const d=unit(sub(look,eye)),r=unit(cross([0,0,1],d)),u=cross(d,r),f=1/tan(fov/2);
 return {eye,d,r,u,f,w,h,to(x,y,z=0){const v=[x-eye[0],y-eye[1],z-eye[2]],zc=max(.5,dot(v,d)),k=f*h/2/zc;return {x:w/2+dot(v,r)*k,y:h/2-dot(v,u)*k,k,far:zc,behind:dot(v,d)<.5};},
  // How squashed a circle on the floor looks from here.
  flat(x,y){const v=[x-eye[0],y-eye[1],-eye[2]];return min(1,eye[2]/hypot(...v)*1.04);}};
}
const canvasOf=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const hex=(h,a=1)=>paint(h,a);
const FOG='uniform vec3 fog;uniform vec2 fogD;';
const FLAT_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec2 t;uniform mat4 m;out vec2 uv;out float far;out vec3 w;void main(){gl_Position=m*vec4(p,1.);uv=t;far=gl_Position.w;w=p;}`;
const FLOOR_F=`#version 300 es
precision highp float;in vec2 uv;in float far;in vec3 w;uniform sampler2D s;uniform vec3 glow,eye,sun,sky;uniform float flash,time,show,gloss;${FOG}out vec4 o;uniform highp sampler2DShadow shadowMap;uniform mat4 shadowM;uniform float shadowOn;
float dark(){vec4 q=shadowM*vec4(w,1.);vec3 p=q.xyz*.5+.5;if(p.x<.004||p.y<.004||p.x>.996||p.y>.996)return 0.;float a=0.,t=1./1024.;p.z-=.0008;for(int i=0;i<9;i++){vec2 k=vec2(float(i%3)-1.,float(i/3)-1.)*t*1.5;a+=texture(shadowMap,vec3(p.xy+k,p.z));}float e=max(abs(q.x),abs(q.y));return (1.-a/9.)*smoothstep(1.,.86,e);}
void main(){vec3 c=texture(s,uv).rgb;vec3 v=normalize(eye-w);if(shadowOn>0.)c*=1.-shadowOn*dark();
 if(gloss>0.){float shine=pow(1.-max(v.z,0.),2.6),lamps=0.;for(int i=0;i<6;i++){vec2 a=vec2(i%2==0?10.:40.,i<2?8.:i<4?47.:86.);vec2 r=w.xy+reflect(-v,vec3(0,0,1)).xy/max(.12,v.z)*32.*v.z;vec2 q=(r-a)*vec2(1.,.55);lamps+=exp(-dot(q,q)*.017);}
  float edge=smoothstep(74.,16.,distance(w.xy,vec2(25.,eye.y-34.)));c*=.8+.4*edge;c+=(glow*shine*.36+vec3(1.,.96,.88)*lamps*.13)*gloss;}
 else c*=sun*.72+sky*.46;
 c+=flash*.35;
 if(show>0.){float spots=0.;for(int i=0;i<3;i++){float k=float(i)*2.1+time*.7;vec2 a=vec2(25.+sin(k)*20.,47.+cos(k*.8)*30.);spots+=exp(-dot(w.xy-a,w.xy-a)*.02);}c=mix(c,c*.32+glow*spots*.8+c*spots*.7,show);}
 c=mix(c,fog,smoothstep(fogD.x,fogD.y,far));o=vec4(c,1.);}`;
const PLAIN_F=`#version 300 es
precision mediump float;in vec2 uv;in float far;in vec3 w;uniform vec4 color;uniform sampler2D s;uniform float slide;${FOG}out vec4 o;void main(){vec4 c=texture(s,vec2(uv.x+slide,uv.y))*color;float k=smoothstep(fogD.x,fogD.y,far);if(color.a<.99){if(c.a<.05)discard;o=vec4(mix(c.rgb/max(c.a,.01)*c.a,fog*c.a,k),c.a);return;}c.rgb=mix(c.rgb,fog,k);o=c;}`;
const CROWD_V=`#version 300 es
layout(location=0) in vec2 q;layout(location=1) in vec3 at;layout(location=2) in vec4 look;uniform mat4 m;uniform vec3 right;uniform vec2 body;uniform float time,cheer;uniform vec3 pal[8];out vec2 uv;out vec3 col;out float far;out float seed;
void main(){float up=abs(sin(time*(4.4+look.y*2.6)+look.x*30.)),wild=step(1.-cheer*.95,look.y*.9+.05),j=up*cheer*(.3+look.y)*1.1*wild;vec3 p=at+right*(q.x+sin(time*1.1+look.x*40.)*.025)*body.x+vec3(0.,0.,q.y*body.y*(1.+.05*sin(time*1.6+look.x*20.)*(1.-q.y))+j);gl_Position=m*vec4(p,1.);far=gl_Position.w;uv=vec2((q.x+.5+floor(look.w))/8.,(1.-q.y+wild)/2.);col=pal[int(look.z)];seed=look.x;}`;
const CROWD_F=`#version 300 es
precision highp float;in vec2 uv;in vec3 col;in float far;in float seed;uniform sampler2D s;uniform float lit,time,cheer;uniform vec3 sun;${FOG}out vec4 o;void main(){vec4 t=texture(s,uv);if(t.a<.5)discard;float cloth=step(t.r-t.b,.02)*step(.55,t.r);vec3 c=mix(t.rgb*(.85+.3*fract(seed*7.)),col*t.r*1.08,cloth)*lit*sun;c=mix(c,fog,smoothstep(fogD.x*.8,fogD.y*1.05,far)*.9);float pop=step(.9975-cheer*.004,fract(sin(seed*91.7+floor(time*9.)*7.13)*43758.5));c=mix(c,vec3(1.),pop*step(.35,cheer)*step(fract(uv.y*2.),.5));o=vec4(c,1.);}`;
// ---- the ball ----
const BALL_V=`#version 300 es
layout(location=0) in vec3 p;uniform mat4 m;uniform vec4 at;uniform mat3 turn;uniform highp int mode;out vec3 N,Q,W;void main(){vec3 P=at.xyz+p*at.w;if(mode==1){P.xy-=vec2(.376,.494)*P.z;P.z=.045;}if(mode==2)P.z=-P.z;N=p;Q=turn*p;W=P;gl_Position=m*vec4(P,1.);}`;
const BALL_F=`#version 300 es
precision highp float;in vec3 N,Q,W;uniform vec3 eye,skin,seam,sun,sky;uniform float alpha,glow;uniform highp int mode;out vec4 o;void main(){if(mode==1){o=vec4(0.,0.,0.,alpha);return;}vec3 n=normalize(N),q=normalize(Q),v=normalize(eye-W),L=normalize(vec3(.32,.42,.85));float d=min(min(abs(q.x),abs(q.z)),abs(abs(q.y)-.6)),line=smoothstep(.07,.035,d),pebble=.96+.04*sin(q.x*70.)*sin(q.y*70.)*sin(q.z*70.),l=dot(n,L)*.5+.5;vec3 c=mix(skin*pebble,seam,line)*(sky*.8+sun*.86*l*l);c+=sun*pow(max(dot(n,normalize(L+v)),0.),26.)*.2*(1.-line);c+=vec3(1.,.5,.1)*glow*(.35+pow(1.-max(dot(n,v),0.),2.));o=vec4(c*alpha,alpha);}`;
// ---- shapes that aren't people ----
const PROP_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 c;uniform mat4 m;uniform vec4 spot;uniform float pull;out vec3 N,W;out vec4 col;out float far;void main(){vec3 q=p;q.z-=max(0.,q.y-4.55)*pull*step(c.a,2.5)*step(1.5,c.a);float a=cos(spot.w),b=sin(spot.w);q=vec3(q.x*a-q.y*b,q.x*b+q.y*a,q.z)+spot.xyz;N=vec3(n.x*a-n.y*b,n.x*b+n.y*a,n.z);W=q;col=c;gl_Position=m*vec4(q,1.);far=gl_Position.w;}`;
const PROP_F=`#version 300 es
precision highp float;in vec3 N,W;in vec4 col;in float far;uniform vec3 eye,sun,sky;uniform float fade,lit,snow,power;${FOG}out vec4 o;void main(){vec3 n=normalize(N),v=normalize(eye-W);float f=smoothstep(fogD.x,fogD.y,far);
 if(col.a>2.5){o=vec4(mix(col.rgb*power,fog,f*.6)*fade,fade);return;}
 if(dot(n,v)<0.)n=-n;float d=max(0.,dot(n,normalize(vec3(.32,.42,.85)))*.6+.4),a=min(1.,col.a)*fade;vec3 base=col.rgb;if(snow>0.&&col.a>.5&&col.a<1.5)base=mix(base,vec3(.93,.96,1.),smoothstep(.35,.75,N.z)*snow*.86);
 vec3 c=base*(sky*(.62+.38*n.z)+sun*(.74*d*d+.08));if(col.a<.5)c=col.rgb+pow(1.-abs(dot(n,v)),3.)*.5;c+=lit*step(1.5,col.a)*vec3(1.,.4,.1);c=mix(c,fog,f);o=vec4(c*a,a);}`;
const NET_V=`#version 300 es
layout(location=0) in vec2 q;uniform mat4 m;uniform vec2 at;uniform vec4 move;out vec2 uv;void main(){float a=q.x*6.28318,v=q.y,r=mix(.8,.46,pow(v,.7))*(1.+move.z*.42*sin(v*3.14159)),drop=move.w*(sin(a)*.8+.75)*(1.-v*.6);vec3 p=vec3(at+vec2(cos(a),sin(a))*r+move.xy*v*v,10.-v*1.6*(1.-move.z*.38*v)-drop);uv=q;gl_Position=m*vec4(p,1.);}`;
const NET_F=`#version 300 es
precision highp float;in vec2 uv;uniform float fade;uniform vec3 cord;out vec4 o;void main(){float a=.5-abs(fract(uv.x*11.+uv.y*3.2)-.5),b=.5-abs(fract(uv.x*11.-uv.y*3.2)-.5),line=smoothstep(.15,.07,min(a,b));line=max(line,smoothstep(.955,.985,uv.y));if(line<.12)discard;o=vec4(cord*line*fade,line*fade);}`;
// ---- marks on the floor: who you are, who gets the pass, where a rebound lands, who is on fire, who is guarding a shot ----
const MARK_V=`#version 300 es
layout(location=0) in vec2 q;uniform mat4 m;uniform vec3 at;out vec2 u;void main(){u=q;gl_Position=m*vec4(at.xy+q*at.z,.06,1.);}`;
const MARK_F=`#version 300 es
precision highp float;in vec2 u;uniform highp int kind;uniform vec3 color;uniform float amount,time,turn,cap;out vec4 o;float ring(float r,float a,float b){return smoothstep(a-.04,a,r)*smoothstep(b+.04,b,r);}
void main(){float r=length(u),a=atan(u.x,u.y)/6.28318+.5,k=0.;vec3 c=color;
 if(kind==0){k=ring(r,.62,.7);float e=ring(r,.78,.92);c=e>.01?(a<amount?mix(vec3(1.,.42,.36),vec3(.45,1.,.52),smoothstep(.2,.4,amount)):a>cap?vec3(.35,.12,.12):vec3(.0)):color;k=max(k,e*(a<amount?1.:.45));}
 else if(kind==1){k=ring(r,.7,.84)*step(.35,fract(a*8.+time*.6));}
 else if(kind==2){float f=.5+.25*sin(a*44.+time*9.)+.25*sin(a*75.-time*13.);float h=smoothstep(.98,.45,r+f*.32)*smoothstep(.3,.62,r);c=mix(vec3(1.,.28,.02),vec3(1.,.82,.25),h);o=vec4(c*h*amount,h*amount*.55);return;}
 else if(kind==3){float t=fract(time*1.5);k=max(ring(r,.4*t+.3,.4*t+.36)*(1.-t),ring(r,.2,.28));}
 else if(kind==4){k=smoothstep(1.,.2,r)*amount*.42;c=vec3(0.);}
 else if(kind==5){k=smoothstep(1.,0.,r);o=vec4(color*k*amount,0.);return;}
 else if(kind==7){float off=abs(mod(atan(u.y,u.x)-turn+3.14159,6.28318)-3.14159),half1=.3+amount*1.05;k=ring(r,.9-.3*amount,.95)*smoothstep(half1+.05,half1-.05,off);c=mix(vec3(1.),mix(vec3(1.,.82,.3),vec3(1.,.13,.16),smoothstep(.45,.85,amount)),smoothstep(.12,.4,amount));}
 else{k=ring(r,.8,.93)*amount+smoothstep(.93,.2,r)*.16*amount;}
 if(k<.01)discard;o=vec4(c*k,k);}`;
// ---- light you can see in the air: a soft cone from a lamp to the floor, always turned toward the camera ----
const BEAM_V=`#version 300 es
layout(location=0) in vec2 q;uniform mat4 m;uniform vec3 eye,from,to;uniform vec2 wide;out vec2 u;void main(){float t=q.y*.5+.5;vec3 p=mix(from,to,t);p+=normalize(cross(to-from,eye-p))*q.x*mix(wide.x,wide.y,t);u=vec2(q.x,t);gl_Position=m*vec4(p,1.);}`;
const BEAM_F=`#version 300 es
precision highp float;in vec2 u;uniform vec3 color;out vec4 o;void main(){float side=1.-abs(u.x),k=side*side*(3.-2.*side)*(1.-u.y*.86)*smoothstep(0.,.05,u.y);o=vec4(color*k,0.);}`;
// ---- the sky over the park ----
const SKY_V=`#version 300 es
layout(location=0) in vec2 q;uniform vec3 right,upward,ahead;uniform vec2 lens;out vec3 ray;void main(){ray=ahead+right*q.x*lens.x+upward*q.y*lens.y;gl_Position=vec4(q,.9999,1.);}`;
const SKY_F=`#version 300 es
precision highp float;in vec3 ray;uniform vec3 top,low,orb;uniform float night,warm,time;out vec4 o;
float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
void main(){vec3 d=normalize(ray);float z=max(d.z,0.);vec3 c=mix(low,top,pow(z,.55));vec3 s=normalize(orb);float near=max(dot(d,s),0.);
 if(night>.5){c+=vec3(.95,.94,.86)*smoothstep(.9994,.99955,near)+vec3(.2,.22,.3)*pow(near,60.);vec2 g=floor(d.xy/(.3+z)*90.);c+=vec3(.8,.86,1.)*step(.9965,h(g))*smoothstep(.03,.3,z)*(.6+.4*sin(time*2.+h(g+7.)*40.));}
 else{c+=vec3(1.,.82,.55)*(smoothstep(.9985,.9995,near)+pow(near,mix(90.,14.,warm))*mix(.35,.55,warm));}
 if(z>.02){vec2 p=d.xy/(z+.16)*1.5+time*.008;float n=ns(p)*.5+ns(p*2.1)*.3+ns(p*4.3)*.2;float k=smoothstep(.52,.8,n)*smoothstep(.02,.22,z);c=mix(c,mix(vec3(1.),low*1.15,.35+.3*warm)*(night>.5?.22:1.),k*(night>.5?.45:.72));}
 o=vec4(c,1.);}`;

// Sixteen people, painted once: eight sitting still and the same eight losing their minds. Gray-white areas take the
// shirt color. `whole` also gives them legs, for people standing around the park.
function stampSheet(whole){
 const W=96,H=whole?208:128,c=canvasOf(W*8,H*2),g=c.getContext('2d'),skins=['#6b4630','#c99b75','#8d5b3c','#e0b793','#4f3324','#b57f57','#f0c9a6','#7a4c33'],hairs=['#1c1512','#3a2417','#0f0c0b','#6b4a2a','#120e0c','#26180f','#a5723c','#1a1310'];
 for(let row=0;row<2;row++)for(let i=0;i<8;i++){g.save();g.translate(i*W,row*H);g.beginPath();g.rect(0,0,W,H);g.clip();const x=48,s=.94+((i*37)%7)*.018,skin=skins[i],hair=hairs[i],cloth=(k,p)=>{g.fillStyle='rgb('+[k,k,k].map(v=>Math.round(v*255)).join(',')+')';p();},y=whole?12:10;g.translate(x,y);g.scale(s,s);
  const limb=(pts,wide,color)=>{g.strokeStyle=color;g.lineWidth=wide;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(pts[0],pts[1]);for(let j=2;j<pts.length;j+=2)g.lineTo(pts[j],pts[j+1]);g.stroke();};
  if(whole){limb([-8,104,-9,150,-9,186],14,'#23262f');limb([8,104,9,150,9,186],14,'#1e212a');limb([-9,189,-13,190],8,'#e9e6df');limb([9,189,13,190],8,'#e9e6df');}
  const up=row&&i!==2&&i!==5;if(!up){const bend=whole?96:92;limb([-20,56,-27,78,i%3?-15:-24,bend],11,'#d9d9d9');limb([20,56,27,78,i%3?15:24,bend],11,'#c9c9c9');g.fillStyle=skin;for(const k of [-1,1]){g.beginPath();g.arc(k*(i%3?15:24),bend+3,5,0,TAU);g.fill();}}
  cloth(.94,()=>{g.beginPath();g.moveTo(-9,43);g.quadraticCurveTo(-27,46,-26,64);g.lineTo(-20,112);g.lineTo(20,112);g.lineTo(26,64);g.quadraticCurveTo(27,46,9,43);g.fill();});cloth(.78,()=>{g.beginPath();g.moveTo(6,46);g.quadraticCurveTo(27,46,26,64);g.lineTo(20,112);g.lineTo(9,112);g.fill();});
  if(i%4===1)cloth(.62,()=>{g.beginPath();g.ellipse(0,46,13,8,0,0,TAU);g.fill();});if(i%4===2){g.fillStyle='#22222c';g.fillRect(-10,66,20,13);}
  if(up){const [a,b]=[[-23,30,-14,4],[-29,34,-28,6],[-26,36,-12,14],[-25,32,-22,2],[-30,38,-34,12],[-23,30,-14,4],[-27,34,-20,4],[-28,30,-30,2]][i].reduce((o,v,j)=>(o[j<2?0:1].push(v),o),[[],[]]);limb([-20,54,a[0],a[1]+10],11,'#dcdcdc');limb([20,54,-a[0],a[1]+10],11,'#cccccc');limb([a[0],a[1]+10,b[0],b[1]+2],8.5,skin);limb([-a[0],a[1]+10,-b[0],b[1]+2],8.5,skin);if(i===4){g.fillStyle='#f0f0f0';g.fillRect(-36,-8,34,20);g.fillStyle='#22222c';g.fillRect(-31,-3,24,3);g.fillRect(-31,3,18,3);}}
  g.fillStyle=skin;g.fillRect(-6,34,12,12);g.beginPath();g.ellipse(0,22,12.5,16,0,0,TAU);g.fill();g.fillStyle='#00000026';g.beginPath();g.ellipse(4,24,8,14,0,0,TAU);g.fill();
  g.fillStyle=hair;if(i===3||i===6){g.beginPath();g.ellipse(0,20,16,19,0,PI*.92,TAU+.25);g.lineTo(16,42);g.lineTo(9,40);g.lineTo(10,16);g.lineTo(-10,16);g.lineTo(-9,40);g.lineTo(-16,42);g.fill();}else if(i===1){g.fillStyle='#b32430';g.beginPath();g.ellipse(0,13,13.5,10,0,PI,TAU);g.fill();g.fillRect(-15,12,24,4);}else if(i===4){g.beginPath();g.arc(0,12,17,PI*.88,TAU+.38);g.fill();}else{g.beginPath();g.ellipse(0,14,13.4,12,0,PI,TAU);g.fill();}
  g.fillStyle='#1a100c';g.fillRect(-6.5,20,3.6,2.4);g.fillRect(3,20,3.6,2.4);if(row&&up){g.beginPath();g.ellipse(0,31,4.6,4.2,0,0,TAU);g.fill();}else g.fillRect(-4,30,8,1.6);g.restore();}
 return c;
}
function ribbon(tone,mark){const c=canvasOf(2048,96),g=c.getContext('2d');g.fillStyle='#07060b';g.fillRect(0,0,2048,96);const bar=g.createLinearGradient(0,0,0,96);bar.addColorStop(0,'#ffffff22');bar.addColorStop(.5,'#ffffff00');g.fillStyle=bar;g.fillRect(0,0,2048,96);g.font='italic 800 70px "Barlow Condensed","Arial Narrow",sans-serif';g.textBaseline='middle';g.textAlign='center';[['COURTSIDE','#ffffff'],[mark,tone.fans2||tone.you],['MAKE SOME NOISE','#ffffff'],[mark,tone.fans2||tone.you]].forEach(([text,color],i)=>{g.fillStyle=color;g.fillText(text,256+i*512,51,470);g.fillStyle=tone.fans||tone.you;g.fillRect(i*512,84,512,6);});return c;}
function wire(){const c=canvasOf(64,64),g=c.getContext('2d');g.strokeStyle='#fff';g.lineWidth=5;for(const s of [-64,0,64]){g.beginPath();g.moveTo(s,0);g.lineTo(s+64,64);g.moveTo(s+64,0);g.lineTo(s,64);g.stroke();}return c;}

// One basket: the stand, the board, the glass and the rim. `stand` is pro (a padded arm), cage (hung from a post) or
// street (a pole in the ground and a steel board).
function hoopMesh(tone,stand){
 const s=shapes(),rim=shapes(),glass=shapes(),steel=[.17,.16,.2,1],white=[.96,.97,1,1],orange=[1,.36,.14,2],pad=stand==='cage'?[.1,.095,.12,1]:hex(tone.paint);
 if(stand==='street'){const pole=[.2,.22,.25,1],plate=[.82,.84,.86,1];s.post([25,-1.4,0],[25,-1.4,9.2],.32,.28,pole,8).post([25,-1.4,9],[25,3.8,11.4],.2,.17,pole,7).post([25,-1.4,7],[25,3.8,10],.12,.12,pole,6);s.box(21.6,28.4,3.86,4,9.3,13.2,plate);for(const [a,b,c,d] of [[24,26,11.6,11.8],[24,26,10.05,10.25],[24,24.2,10.05,11.8],[25.8,26,10.05,11.8]])s.box(a,b,4,4.05,c,d,[.93,.36,.16,1]);for(const [a,b,c,d] of [[21.6,28.4,13,13.2],[21.6,28.4,9.3,9.5],[21.6,21.8,9.3,13.2],[28.2,28.4,9.3,13.2]])s.box(a,b,4,4.06,c,d,[.93,.36,.16,1]);}
 else{
  if(stand==='cage')s.post([25,-7,0],[25,-7,11],.42,.36,steel,8).post([25,-7,10.6],[25,3.8,11.4],.24,.2,steel,7).box(24.3,25.7,-7.7,-6.3,0,6,pad);
  else{s.box(23.3,26.7,-9.2,-4.6,0,3.3,pad,steel);s.box(23.9,26.1,-5.4,-4.5,.6,6.6,pad);for(const x of [24.4,25.6]){s.post([x,-7.2,3],[x,-5.2,9.6],.22,.2,steel,6).post([x,-5.2,9.4],[x,3.8,11.5],.17,.15,steel,6).post([x,-6.4,5],[x,3.8,10.1],.11,.1,steel,5);}s.box(22.9,27.1,-9.6,-9.2,0,2.2,pad);}
  glass.quad([22,4,9.4],[28,4,9.4],[28,4,13.2],[22,4,13.2],[.72,.8,.95,.17]);for(const [a,b,c,d] of [[21.92,28.08,13.12,13.3],[21.92,22.08,9.4,13.2],[27.92,28.08,9.4,13.2]])s.box(a,b,3.92,4.08,c,d,white);s.box(21.9,28.1,3.86,4.14,9.1,9.44,pad);for(const [a,b,c,d] of [[24,26,11.62,11.74],[24,26,10.06,10.18],[24,24.12,10.06,11.74],[25.88,26,10.06,11.74]])s.box(a,b,4,4.06,c,d,white);
  s.box(23.2,26.8,3.7,3.9,13.7,15.4,[.05,.05,.06,1]);
 }
 rim.box(24.72,25.28,4.05,4.58,9.86,10.03,orange);const R=.8,r=.062,n=32,k=8,at=(i,j)=>{const a=i/n*TAU,b=j/k*TAU,q=R+cos(b)*r;return [25+cos(a)*q,5.3+sin(a)*q,9.98+sin(b)*r,cos(a)*cos(b),sin(a)*cos(b),sin(b)];};
 for(let i=0;i<n;i++)for(let j=0;j<k;j++)for(const [a,b] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]])rim.list.push(...at(a,b),...orange);
 return {solid:s.list,rim:rim.list,glass:glass.list};
}
const sphere=(n=22,k=14)=>{const out=[],at=(i,j)=>{const a=i/n*TAU,b=j/k*PI;return [cos(a)*sin(b),sin(a)*sin(b),cos(b)];};for(let i=0;i<n;i++)for(let j=0;j<k;j++)out.push(...at(i,j),...at(i+1,j),...at(i+1,j+1),...at(i,j),...at(i+1,j+1),...at(i,j+1));return new Float32Array(out);};
const VENUES={arena:arenaVenue,threes:threesVenue,park:parkVenue};

export function createArena(canvas,tone,mark,{calm=false,light=false,tv=false,people=10,venue='arena',time:clock}={}){
 let gl=null;try{gl=canvas.getContext('webgl2',{alpha:false,antialias:true,stencil:true,powerPreference:'high-performance'});}catch{/* older device */}if(!gl)return null;
 const make=(v,f)=>{const p=gl.createProgram();for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)||'shader');gl.attachShader(p,s);}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p)||'link');const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name.replace('[0]','');u[n]=gl.getUniformLocation(p,n);}return {p,u};};
 const texture=(source,{repeat=false,mips=true,into=null}={})=>{const t=into||gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);if(source)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));if(mips&&source)gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips&&source?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,repeat==='both'?gl.REPEAT:gl.CLAMP_TO_EDGE);const more=mips&&gl.getExtension('EXT_texture_filter_anisotropic');if(more)gl.texParameterf(gl.TEXTURE_2D,more.TEXTURE_MAX_ANISOTROPY_EXT,min(8,gl.getParameter(more.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));return t;};
 // `parts` is how many numbers each attribute takes.
 const solidOf=(data,parts)=>{const vao=gl.createVertexArray(),size=parts.reduce((a,b)=>a+b,0),list=data instanceof Float32Array?data:new Float32Array(data);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,list,gl.STATIC_DRAW);let at=0;parts.forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,size*4,at*4);at+=n;});gl.bindVertexArray(null);return {vao,n:list.length/size};};
 const mesh=quads=>{const data=[];for(const q of quads){const [a,b,c,d,u=1,v=1]=q;for(const [p,t] of [[a,[0,0]],[b,[u,0]],[c,[u,v]],[a,[0,0]],[c,[u,v]],[d,[0,v]]])data.push(...p,...t);}return solidOf(data,[3,2]);};
 try{
  const place=(VENUES[venue]||arenaVenue)(tone,{light,tv,time:clock}),kind=VENUES[venue]?venue:'arena',floorP=make(FLAT_V,FLOOR_F),plain=make(FLAT_V,PLAIN_F),crowdP=make(CROWD_V,CROWD_F),ballP=make(BALL_V,BALL_F),propP=make(PROP_V,PROP_F),netP=make(NET_V,NET_F),markP=make(MARK_V,MARK_F),beamP=make(BEAM_V,BEAM_F),skyP=place.dome?make(SKY_V,SKY_F):null,[ax,ay,aw,ah]=AREA[kind];
  const grid=kind==='threes'?light?8:13:light?9:15,art=(t,word)=>paintFloor(t,word,grid,{tv,venue:kind}),floorT=texture(art(tone,mark)),crowdT=texture(stampSheet(kind==='park')),adT=texture(ribbon(tone,mark),{repeat:true}),wireT=place.fence?texture(wire(),{repeat:'both'}):null,groundT=place.ground?texture(paintGround(place.ground,place.snow)):null;
  const floor=mesh(place.courts?place.courts.map(c=>{const q=[[ax,ay],[ax+aw,ay],[ax+aw,ay+ah],[ax,ay+ah]].map(([x,y])=>c.turn?[50-x+c.x,94-y+c.y,.025]:[x+c.x,y+c.y,.025]);return q;}):[[[ax,ay,0],[ax+aw,ay,0],[ax+aw,ay+ah,0],[ax,ay+ah,0]]]),ground=groundT?mesh([[[GROUND[0],GROUND[1],0],[GROUND[0]+GROUND[2],GROUND[1],0],[GROUND[0]+GROUND[2],GROUND[1]+GROUND[3],0],[GROUND[0],GROUND[1]+GROUND[3],0]]]):null;
  const solid=solidOf(place.solid,[3,3,4]),near=place.near.length?solidOf(place.near,[3,3,4]):null,roof=place.roof.length?solidOf(place.roof,[3,3,4]):null,ads=place.ads.length?mesh(place.ads):null,nearAds=place.nearAds.length?mesh(place.nearAds):null,board=place.board.length?mesh(place.board):null,fence=place.fence?mesh(place.fence):null;
  const pal=[tone.fans||tone.you,tone.fans2||'#e8e2d6','#3f3a4c','#5a5468','#2f2b3a','#8b8496','#6e2230','#2a4a6c'].flatMap(h=>hex(h).slice(0,3)),stamp=new Float32Array([-.5,0,.5,0,.5,1,-.5,0,.5,1,-.5,1]);
  const fans=seats=>{if(!seats.length)return null;const vao=gl.createVertexArray();gl.bindVertexArray(vao);let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,stamp,gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(seats),gl.STATIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,28,0);gl.vertexAttribDivisor(1,1);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,28,12);gl.vertexAttribDivisor(2,1);gl.bindVertexArray(null);return {vao,n:seats.length/7};},crowd=fans(place.seats),nearCrowd=fans(place.nearSeats);
  const folk=createPeople(gl,{make,texture,count:people,light});
  // What the lamps can see: how far everybody is from them, drawn from up there once a frame. What isn't seen is in shadow.
  const SM=1024,shade2d=(size,filter)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texStorage2D(gl.TEXTURE_2D,1,gl.DEPTH_COMPONENT24,size,size);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,filter);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return t;},noShade=shade2d(1,gl.NEAREST);
  const lamp=light?null:(()=>{const t=shade2d(SM,gl.LINEAR),f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;gl.bindFramebuffer(gl.FRAMEBUFFER,null);return ok?{t,f,m:new Float32Array(16)}:null;})();
  const KEY=unit([.32,.42,.85]),SIDE=unit(cross([0,1,0],KEY)),UP=cross(KEY,SIDE);
  const lightUp=(cam,list)=>{
   if(!lamp||!list.length)return null;
   // Only as wide as it has to be to cover everybody the camera is looking at.
   let x0=1e9,x1=-1e9,y0=1e9,y1=-1e9,n=0;for(const p of list){const x=p.bones[3]+p.bones[2]*3.6,y=p.bones[7]+p.bones[6]*3.6,far=hypot(x-cam.eye[0],y-cam.eye[1]);if(far>95||list.length>3&&dot(sub([x,y,3],cam.eye),cam.d)<-6)continue;x0=min(x0,x);x1=max(x1,x);y0=min(y0,y);y1=max(y1,y);n++;}if(!n)return null;
   const c=[(x0+x1)/2,(y0+y1)/2,3.5],r=min(36,max(7,hypot(x1-x0,y1-y0)/2+6)),step=r*2/SM,a=Math.round(dot(c,SIDE)/step)*step,b=Math.round(dot(c,UP)/step)*step,z=dot(c,KEY),M=lamp.m;
   for(let i=0;i<3;i++){M[i*4]=SIDE[i]/r;M[i*4+1]=UP[i]/r;M[i*4+2]=-KEY[i]/40;M[i*4+3]=0;}M[12]=-a/r;M[13]=-b/r;M[14]=z/40;M[15]=1;
   gl.bindFramebuffer(gl.FRAMEBUFFER,lamp.f);gl.viewport(0,0,SM,SM);gl.depthMask(true);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.6,3);folk.depth(M,list);gl.disable(gl.POLYGON_OFFSET_FILL);gl.bindFramebuffer(gl.FRAMEBUFFER,null);return M;
  };
  const shadowOn=M=>{gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,M?lamp.t:noShade);gl.activeTexture(gl.TEXTURE0);},shadowTo=(u,M,power=1)=>{shadowOn(M);gl.uniform1i(u.shadowMap,2);gl.uniform1f(u.shadowOn,M?power:0);if(M)gl.uniformMatrix4fv(u.shadowM,false,M);};
  const hoop=hoopMesh(tone,place.stand),frame=solidOf(hoop.solid,[3,3,4]),rimM=solidOf(hoop.rim,[3,3,4]),glass=hoop.glass.length?solidOf(hoop.glass,[3,3,4]):null,ballM=solidOf(sphere(),[3]),unitQ=solidOf([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1],[2]),extras=new Map();
  const netData=[];for(let i=0;i<22;i++)for(let j=0;j<6;j++)for(const [p,q] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]])netData.push(p/22,q/6);const net=solidOf(netData,[2]);
  const glow=hex(tone.glow),m=new Float32Array(16),flatM=new Float32Array([1,0,0,0,1,0,0,0,1]);let lost=false;canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;});
  const use=(program,cam)=>{const u=program.u;gl.useProgram(program.p);gl.uniformMatrix4fv(u.m,false,m);if(u.eye)gl.uniform3f(u.eye,...cam.eye);if(u.fog){gl.uniform3f(u.fog,place.fog[0],place.fog[1],place.fog[2]);gl.uniform2f(u.fogD,place.fog[3],place.fog[4]);}if(u.sun)gl.uniform3f(u.sun,...place.sun);if(u.sky)gl.uniform3f(u.sky,...place.sky);return u;};
  const drawFloor=(cam,flash,time,show,M=null)=>{const u=use(floorP,cam);shadowTo(u,M,kind==='park'?place.dome.night?.42:.5:.46);gl.bindTexture(gl.TEXTURE_2D,floorT);gl.uniform3f(u.glow,glow[0],glow[1],glow[2]);gl.uniform1f(u.flash,flash);gl.uniform1f(u.time,time);gl.uniform1f(u.show,show);gl.uniform1f(u.gloss,place.gloss);gl.bindVertexArray(floor.vao);gl.drawArrays(gl.TRIANGLES,0,floor.n);};
  // mode 0 is the player himself, 1 his shadow, 2 his reflection in the floor.
  const drawPeople=(cam,list,mode,alpha,time,M=null)=>{if(!list.length)return;shadowOn(M);folk.draw(cam,list,mode,{use,alpha,time,glow:glow.slice(0,3),shadow:M,tall:canvas.height});};
  const drawBalls=(cam,list,mode,alpha)=>{if(!list.length)return;const u=use(ballP,cam);gl.uniform1i(u.mode,mode);gl.bindVertexArray(ballM.vao);for(const b1 of list){gl.uniform1f(u.alpha,alpha*(b1.alpha??1));gl.uniform1f(u.glow,b1.glow||0);gl.uniform3fv(u.skin,b1.skin||[.86,.4,.13]);gl.uniform3fv(u.seam,b1.seam||[.1,.05,.03]);gl.uniform4f(u.at,b1.x,b1.y,b1.z,b1.r||.4);gl.uniformMatrix3fv(u.turn,false,b1.turn||flatM);gl.drawArrays(gl.TRIANGLES,0,ballM.n);}};
  const drawProps=(cam,part,{x=0,y=0,z=0,turn=0,fade=1,pull=0,lit=0,power=1}={})=>{const u=use(propP,cam);gl.uniform4f(u.spot,x,y,z,turn);gl.uniform1f(u.fade,fade);gl.uniform1f(u.pull,pull);gl.uniform1f(u.lit,lit);gl.uniform1f(u.snow,place.snow||0);gl.uniform1f(u.power,power);gl.bindVertexArray(part.vao);gl.drawArrays(gl.TRIANGLES,0,part.n);};
  const drawFans=(cam,group,time,cheer,lit)=>{const u=use(crowdP,cam);gl.uniform3f(u.right,...cam.r);gl.uniform2f(u.body,...(kind==='park'?[2.7,5.9]:[1.9,2.75]));gl.uniform1f(u.time,time);gl.uniform1f(u.cheer,cheer);gl.uniform1f(u.lit,lit);gl.uniform3fv(u.pal,pal);gl.bindTexture(gl.TEXTURE_2D,crowdT);gl.bindVertexArray(group.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,6,group.n);};
  const drawAds=(cam,part,time)=>{const u=use(plain,cam);gl.uniform4f(u.color,1,1,1,1);gl.uniform1f(u.slide,calm?0:time*.014);gl.bindTexture(gl.TEXTURE_2D,adT);gl.bindVertexArray(part.vao);gl.drawArrays(gl.TRIANGLES,0,part.n);};
  // Where each basket is, as a turn and a place. "far" and "near" are the two in a full game.
  const spots=place.hoops.map((q,i)=>({key:kind==='arena'?i?'near':'far':i?'court'+i:'far',x:q.flip?50+q.x:q.x,y:q.flip?94+q.y:q.y,turn:q.flip?PI:0,rim:q.flip?[25+q.x,88.7+q.y]:[25+q.x,5.3+q.y]}));
  return {
   shine:!light&&place.gloss>0,venue:kind,place,
   get lost(){return lost;},
   // Puts a player's colors, jersey, hair and face on. Called again when his photo arrives or somebody checks in for him.
   dress(i,look){if(!lost)folk.dress(i,look);},
   // Anything a scene needs that isn't part of the building: a podium, a rack of balls. Give it shapes, draw it by name.
   prop(name,list){if(!lost)extras.set(name,solidOf(list,[3,3,4]));},
   // The same building in another mode's colors, with its name on the floor.
   retone(next,word){if(lost)return;texture(art(next,word),{into:floorT});texture(ribbon(next,word),{repeat:true,into:adT});hex(next.glow).forEach((v,i)=>{glow[i]=v;});hex(next.fans||next.you).slice(0,3).forEach((v,i)=>{pal[i]=v;});},
   draw(cam,{time=0,cheer=0,flash=0,people:list=[],balls=[],marks=[],beams=[],props=[],nets=null,show=0,hoops=true}={}){
    if(lost)return;const M=lightUp(cam,list),{eye,d,r,u,f}=cam,a=cam.w/cam.h,near0=.6,far=place.far,A=(far+near0)/(far-near0),B=-2*far*near0/(far-near0),ex=-dot(eye,r),ey=-dot(eye,u),ez=-dot(eye,d);
    for(let i=0;i<3;i++){m[i*4]=r[i]*f/a;m[i*4+1]=u[i]*f;m[i*4+2]=d[i]*A;m[i*4+3]=d[i];}m[12]=ex*f/a;m[13]=ey*f;m[14]=ez*A+B;m[15]=ez;
    const inside=kind==='arena',behind=inside&&eye[1]<104,above=roof&&(eye[2]<26||kind==='threes'),dim=1-show*.62,loud=calm?0:min(1,cheer);
    gl.viewport(0,0,canvas.width,canvas.height);gl.depthMask(true);gl.colorMask(true,true,true,true);gl.clearColor(place.fog[0],place.fog[1],place.fog[2],1);gl.clearStencil(0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.activeTexture(gl.TEXTURE0);
    if(skyP){const o=place.dome;gl.useProgram(skyP.p);gl.depthMask(false);gl.uniform3f(skyP.u.right,...r);gl.uniform3f(skyP.u.upward,...u);gl.uniform3f(skyP.u.ahead,...d);gl.uniform2f(skyP.u.lens,a/f,1/f);gl.uniform3f(skyP.u.top,...o.top);gl.uniform3f(skyP.u.low,...o.low);gl.uniform3f(skyP.u.orb,...o.sun);gl.uniform1f(skyP.u.night,o.night);gl.uniform1f(skyP.u.warm,o.warm);gl.uniform1f(skyP.u.time,calm?0:time);gl.bindVertexArray(unitQ.vao);gl.drawArrays(gl.TRIANGLES,0,6);gl.depthMask(true);
     const g=use(floorP,cam);shadowTo(g,M,o.night?.42:.5);gl.bindTexture(gl.TEXTURE_2D,groundT);gl.uniform3f(g.glow,0,0,0);gl.uniform1f(g.flash,0);gl.uniform1f(g.show,0);gl.uniform1f(g.time,0);gl.uniform1f(g.gloss,0);gl.bindVertexArray(ground.vao);gl.drawArrays(gl.TRIANGLES,0,ground.n);}
    const power=dim+flash*.6;drawProps(cam,solid,{power});if(above)drawProps(cam,roof,{power:power*(1-show*.5)});if(behind&&near)drawProps(cam,near,{power});
    if(ads)drawAds(cam,ads,time);if(behind&&nearAds)drawAds(cam,nearAds,time);if(board&&eye[2]<26)drawAds(cam,board,time);
    const seen=(kind==='park'?place.crowdLit:.56+.3*min(1,cheer+flash))*(1-show*.78);if(crowd)drawFans(cam,crowd,time,loud,seen);if(behind&&nearCrowd)drawFans(cam,nearCrowd,time,loud,seen);
    drawFloor(cam,flash,time,show,M);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    if(this.shine&&(list.length||balls.length)){
     // The polish on the floor: everyone upside down under it, faintly.
     gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.BLEND);drawPeople(cam,list,2,.15,time);drawBalls(cam,balls,2,.15);gl.clear(gl.DEPTH_BUFFER_BIT);gl.colorMask(false,false,false,false);gl.disable(gl.BLEND);drawFloor(cam,0,time,0);drawProps(cam,solid);gl.colorMask(true,true,true,true);
    }
    for(const q of props)if(extras.has(q.name))drawProps(cam,extras.get(q.name),{power:1,...q});
    gl.enable(gl.BLEND);gl.depthMask(false);
    if(marks.length){const q1=use(markP,cam);gl.uniform1f(q1.time,time);gl.bindVertexArray(unitQ.vao);for(const q of marks){gl.uniform3f(q1.at,q.x,q.y,q.r);gl.uniform1i(q1.kind,q.kind);gl.uniform1f(q1.amount,q.amount??1);gl.uniform1f(q1.cap,q.cap??1);gl.uniform1f(q1.turn,q.turn||0);gl.uniform3fv(q1.color,hex(q.color||'#ffffff').slice(0,3));gl.drawArrays(gl.TRIANGLES,0,6);}}
    if(list.length||balls.length){gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);const deep=kind==='park'?place.dome.night?.3:.42:.34;if(!M)drawPeople(cam,list,1,deep,time);drawBalls(cam,balls.filter(q=>(q.alpha??1)>.9),1,.4);gl.disable(gl.STENCIL_TEST);}
    gl.depthMask(true);gl.disable(gl.BLEND);
    const ends=hoops?spots:[],state=q=>nets?.[q.key]||{},fadeOf=q=>state(q).fade??1;
    for(const q of ends)if(fadeOf(q)>=1){drawProps(cam,frame,q);drawProps(cam,rimM,{...q,pull:state(q).pull||0,lit:state(q).lit||0});}
    drawPeople(cam,list,0,1,time,M);gl.enable(gl.BLEND);drawBalls(cam,balls,0,1);
    if(fence){gl.depthMask(false);const p=use(plain,cam),[c1,c2,c3,c4]=place.fenceColor;gl.uniform4f(p.color,c1*c4,c2*c4,c3*c4,c4);gl.uniform1f(p.slide,0);gl.bindTexture(gl.TEXTURE_2D,wireT);gl.bindVertexArray(fence.vao);gl.drawArrays(gl.TRIANGLES,0,fence.n);gl.depthMask(true);}
    for(const q of ends){const see=fadeOf(q),s=state(q);if(see<=0)continue;gl.depthMask(false);if(see<1){drawProps(cam,frame,{...q,fade:see});drawProps(cam,rimM,{...q,fade:min(1,see*1.4)});}if(glass)drawProps(cam,glass,{...q,fade:see});const n=use(netP,cam);gl.uniform2f(n.at,...q.rim);gl.uniform4f(n.move,s.x||0,s.y||0,s.flick||0,s.pull||0);gl.uniform1f(n.fade,see<1?see*1.3:.95);gl.uniform3f(n.cord,...(place.stand==='street'?[.66,.68,.72]:[.97,.97,.97]));gl.bindVertexArray(net.vao);gl.drawArrays(gl.TRIANGLES,0,net.n);gl.depthMask(true);}
    if(beams.length){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);const p=use(beamP,cam);gl.bindVertexArray(unitQ.vao);for(const q of beams){const c=hex(q.color||'#ffffff'),k=q.power??.3;gl.uniform3f(p.from,...q.from);gl.uniform3f(p.to,...q.to);gl.uniform2f(p.wide,q.top??.35,q.wide??4);gl.uniform3f(p.color,c[0]*k,c[1]*k,c[2]*k);gl.drawArrays(gl.TRIANGLES,0,6);}gl.depthMask(true);gl.disable(gl.BLEND);}
    gl.bindVertexArray(null);
   },
   // Hands the graphics memory straight back once the screen is gone.
   close(){setTimeout(()=>{if(!canvas.isConnected)gl.getExtension('WEBGL_lose_context')?.loseContext();},0);},
  };
 }catch(error){console.warn('3D is not available on this device, using the flat court.',error.message||error);return null;}
}
// Without WebGL the same floor is drawn with plain lines, so the game still plays the same.
export function flatFloor(c,cam,tone){
 const path=points=>{c.beginPath();points.forEach(([x,y],i)=>{const p=cam.to(x,y);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);});},box=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]],arc=(x,y,r,a,b)=>Array.from({length:25},(_,i)=>[x+cos(a+(b-a)*i/24)*r,y+sin(a+(b-a)*i/24)*r]);
 c.fillStyle='#08070b';c.fillRect(0,0,cam.w,cam.h);c.fillStyle=tone.paint;path(box(-4,-5,58,104));c.fill();c.fillStyle='#d3a062';path(box(0,0,50,94));c.fill();c.strokeStyle='#fffdf5';c.lineWidth=2;
 for(const e of [0,1]){const t=l=>e?l.map(([x,y])=>[50-x,94-y]):l;c.fillStyle=tone.paint;path(t(box(17,0,16,19)));c.fill();c.stroke();path(t(arc(25,19,6,0,PI)));c.stroke();const a=Math.acos(22/23.75);path(t([[3,0],...arc(25,5.25,23.75,PI-a,a),[47,0]]));c.stroke();}
 path(box(0,0,50,94));c.stroke();path([[0,47],[50,47]]);c.stroke();path(arc(25,47,6,0,TAU));c.stroke();
}
