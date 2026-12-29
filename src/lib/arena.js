import {bodyMesh} from './body.js';
// The court in 3D, drawn with WebGL: the floor, the stands, the hoops, the ball and every player. Names, the shot meter
// and other text go on a second canvas on top with the same camera, so both layers always line up.
// Feet everywhere: x 0-50 left to right, y 0 at the far baseline to 94 at the near one, z up.
export const COURT_LEN=94;
const {PI,cos,sin,tan,hypot,max,min}=Math,TAU=PI*2;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l);};
// eye and look are [x,y,z] in feet.
export function makeCamera(eye,look,fov,w,h){
 const d=unit(sub(look,eye)),r=unit(cross([0,0,1],d)),u=cross(d,r),f=1/tan(fov/2);
 return {eye,d,r,u,f,w,h,to(x,y,z=0){const v=[x-eye[0],y-eye[1],z-eye[2]],zc=max(.5,dot(v,d)),k=f*h/2/zc;return {x:w/2+dot(v,r)*k,y:h/2-dot(v,u)*k,k,far:zc};},
  // How squashed a circle on the floor looks from here.
  flat(x,y){const v=[x-eye[0],y-eye[1],-eye[2]];return min(1,eye[2]/hypot(...v)*1.04);}};
}
const canvasOf=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
// The whole floor, lines and all, painted once. Covers x -12..62 and y -14..108.
export const FLOOR=[-12,-14,74,122];
export function paintCourt(tone,mark,k=14,tv=false){
 const c=canvasOf(FLOOR[2]*k,FLOOR[3]*k),g=c.getContext('2d');g.scale(k,k);g.translate(-FLOOR[0],-FLOOR[1]);
 g.fillStyle='#14111b';g.fillRect(FLOOR[0],FLOOR[1],FLOOR[2],FLOOR[3]);g.fillStyle=tone.paint;g.fillRect(-4.5,-5.5,59,105);
 const wood=g.createLinearGradient(0,0,0,94);wood.addColorStop(0,'#cf9a5b');wood.addColorStop(.5,'#dcaa6b');wood.addColorStop(1,'#cf9a5b');g.fillStyle=wood;g.fillRect(0,0,50,94);
 for(let x=0,i=0;x<50;x+=1.04,i++)for(let y=-(i%5)*4.4,j=0;y<94;y+=11.5,j++){g.fillStyle=['#00000012','#ffffff10','#5a2f0e17','#00000007','#ffffff08'][(i*7+j*3)%5];g.fillRect(x,max(0,y),1.0,min(11.4,94-y));}
 g.lineWidth=.24;g.strokeStyle='#fffdf5';
 for(const end of [0,1]){g.save();if(end){g.translate(50,94);g.rotate(PI);}g.fillStyle=tone.paint;g.fillRect(17,0,16,19);g.strokeRect(17,0,16,19);g.beginPath();g.arc(25,19,6,0,PI);g.stroke();g.save();g.setLineDash([1.1,1.1]);g.beginPath();g.arc(25,19,6,PI,TAU);g.stroke();g.restore();g.beginPath();g.arc(25,5.25,4,0,PI);g.stroke();
  const a=Math.acos(22/23.75);g.beginPath();g.moveTo(3,0);g.lineTo(3,5.25+sin(a)*23.75);g.arc(25,5.25,23.75,PI-a,a,true);g.lineTo(47,0);g.stroke();
  g.fillStyle='#ffffffe0';g.textAlign='center';g.textBaseline='middle';g.font='italic 800 3.6px "Barlow Condensed","Arial Narrow",sans-serif';g.save();g.translate(25,-2.8);if(end)g.rotate(PI);g.fillText(mark,0,0,44);g.restore();g.restore();}
 g.strokeRect(.12,.12,49.76,93.76);g.beginPath();g.moveTo(0,47);g.lineTo(50,47);g.stroke();g.fillStyle=tone.paint;g.beginPath();g.arc(25,47,6,0,TAU);g.fill();g.stroke();g.beginPath();g.arc(25,47,2,0,TAU);g.stroke();
 g.save();g.translate(25,47);if(tv)g.rotate(-PI/2);g.fillStyle='#ffffffd9';g.textAlign='center';g.textBaseline='middle';g.font='italic 800 3.4px "Barlow Condensed","Arial Narrow",sans-serif';g.fillText('COURTSIDE',0,.2,10.6);g.restore();
 return c;
}
const hex=(h,a=1)=>{const text=String(h),m=text.match(/^#([0-9a-f]{6})/i);if(m){const n=parseInt(m[1],16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255,a];}const n=text.match(/[\d.]+/g)||[128,128,128];return [n[0]/255,n[1]/255,n[2]/255,a];};
const DARK='vec3(.03,.026,.045)';
const FLAT_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec2 t;uniform mat4 m;out vec2 uv;out float far;out vec3 w;void main(){gl_Position=m*vec4(p,1.);uv=t;far=gl_Position.w;w=p;}`;
const FLOOR_F=`#version 300 es
precision highp float;in vec2 uv;in float far;in vec3 w;uniform sampler2D s;uniform vec3 glow,eye;uniform float flash,time,show;out vec4 o;
void main(){vec3 c=texture(s,uv).rgb;vec3 v=normalize(eye-w);float shine=pow(1.-max(v.z,0.),2.6);
 float lamps=0.;for(int i=0;i<4;i++){vec2 a=vec2(i<2?12.:38.,(i==0||i==2)?24.:70.);vec2 r=w.xy+reflect(-v,vec3(0,0,1)).xy/max(.12,v.z)*30.*v.z;lamps+=exp(-dot(r-a,r-a)*.012);}
 float edge=smoothstep(70.,16.,distance(w.xy,vec2(25.,eye.y-34.)));c*=.76+.42*edge;c+=glow*shine*.42+vec3(1.,.96,.88)*lamps*.15;c+=flash*.35;
 if(show>0.){float spots=0.;for(int i=0;i<3;i++){float k=float(i)*2.1+time*.7;vec2 a=vec2(25.+sin(k)*20.,47.+cos(k*.8)*30.);spots+=exp(-dot(w.xy-a,w.xy-a)*.02);}c=mix(c,c*.32+glow*spots*.8+c*spots*.7,show);}
 c=mix(c,${DARK},smoothstep(70.,150.,far));o=vec4(c,1.);}`;
const PLAIN_F=`#version 300 es
precision mediump float;in vec2 uv;in float far;in vec3 w;uniform vec4 color;uniform sampler2D s;uniform float use;uniform float slide;out vec4 o;void main(){vec4 c=use>.5?texture(s,vec2(uv.x+slide,uv.y))*color:color;c.rgb=mix(c.rgb,${DARK},smoothstep(60.,150.,far));o=c;}`;
const CROWD_V=`#version 300 es
layout(location=0) in vec2 q;layout(location=1) in vec3 at;layout(location=2) in vec4 look;uniform mat4 m;uniform vec3 right;uniform float time,cheer;uniform vec3 pal[8];out vec2 uv;out vec3 col;out float far;out float seed;
void main(){float j=abs(sin(time*(5.+look.y*3.)+look.x*30.))*cheer*(.4+look.y)*1.5+cheer*.5;vec3 p=at+right*(q.x+sin(time*1.3+look.x*40.)*.03)*1.05+vec3(0.,0.,q.y*2.7+j);gl_Position=m*vec4(p,1.);far=gl_Position.w;uv=vec2((q.x+.5+floor(look.w))/4.,1.-q.y);col=pal[int(look.z)];seed=look.x;}`;
const CROWD_F=`#version 300 es
precision highp float;in vec2 uv;in vec3 col;in float far;in float seed;uniform sampler2D s;uniform float lit,time,cheer;out vec4 o;void main(){vec4 t=texture(s,uv);if(t.a<.5)discard;vec3 c=mix(col,t.rgb,t.r>.9?0.:.75)*(.5+lit*.42);c=mix(c,${DARK},smoothstep(60.,170.,far)*.85);float pop=step(.9975-cheer*.004,fract(sin(seed*91.7+floor(time*9.)*7.13)*43758.5));c=mix(c,vec3(1.),pop*step(.35,cheer)*step(uv.y,.5));o=vec4(c,1.);}`;
// ---- people ----
const BODY_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 k;uniform mat4 m;uniform highp vec4 B[39];uniform highp int mode;uniform float bulk;out vec3 N,W,R;flat out highp int mat;
void main(){int a=int(k.x)*3,b=int(k.y)*3;float puff=k.w>4.5&&k.w<5.5?0.:bulk;vec4 q=vec4(p+n*puff,1.),r0=mix(B[a],B[b],k.z),r1=mix(B[a+1],B[b+1],k.z),r2=mix(B[a+2],B[b+2],k.z);vec3 P=vec3(dot(r0,q),dot(r1,q),dot(r2,q));N=vec3(dot(r0.xyz,n),dot(r1.xyz,n),dot(r2.xyz,n));
 if(mode==1){P.xy-=vec2(.34,-.24)*P.z;P.z=.035;}if(mode==2){P.z=-P.z;N.z=-N.z;}W=P;R=p;mat=int(k.w);gl_Position=m*vec4(P,1.);}`;
const BODY_F=`#version 300 es
precision highp float;in vec3 N,W,R;flat in highp int mat;uniform vec3 eye,glow,C[8];uniform sampler2D face,shirt;uniform float alpha,fire,time,hasFace,shade;uniform highp int mode;out vec4 o;
void main(){if(mode==1){o=vec4(0.,0.,0.,alpha);return;}
 vec3 c=C[mat],n=normalize(N),v=normalize(eye-W);float soft=1.,cloth=0.;
 if(mat==5){vec3 q=(R-vec3(0.,.05,6.12))/vec3(.45,.5,.6);float back=1.-smoothstep(-.15,.42,q.y-max(q.z,0.)*.9);float low=mix(-.02,-.62,smoothstep(.12,-.55,q.y));float hair=back*smoothstep(low,low+.24,q.z);c=mix(C[0],C[5],hair);vec4 t=texture(face,vec2(.5-.5*q.x*1.03,.5-.5*q.z));float front=smoothstep(-.02,.3,q.y)*t.a*hasFace;c=mix(c,t.rgb,front);soft=mix(1.,.38,front);}
 else if(mat==1){bool f=R.y>0.;vec4 t=texture(shirt,vec2((f?.25:.75)+(f?-1.:1.)*R.x/3.,(5.34-R.z)/1.8));if(R.z<5.15)c=mix(c,t.rgb,t.a);float neck=4.98+abs(R.x)*1.2+(f?0.:.2),arm=abs(R.x);if(R.z>neck&&arm<.4)c=C[0];else if(R.z>neck-.075&&arm<.44)c=C[6];float hole=.5+max(0.,5.-R.z)*.35;if(R.z>4.55){if(arm>hole+.055)c=C[0];else if(arm>hole)c=C[6];}if(abs(R.y)<.12&&arm>.42&&R.z<4.6)c=C[6];cloth=1.;}
 else if(mat==2){if(R.z<2.14||abs(R.y)<.12&&abs(R.x)>.5)c=C[6];cloth=1.;}
 else if(mat==3&&R.z<.09)c=vec3(.93);
 vec3 L=normalize(vec3(.32,.42,.85));float d=dot(n,L)*.5+.5,sky=.5+.5*n.z,edge=pow(1.-max(dot(n,v),0.),3.);if(cloth>0.){float fold=sin(R.z*13.+R.x*7.)*sin(R.x*17.+R.z*3.)*.035;d+=fold;}
 vec3 lit=c*(.3+.26*sky+.62*d*d+.08);if(mat==0||mat==7)lit+=pow(max(dot(reflect(-L,n),v),0.),16.)*.13;lit+=edge*(glow*.55+.1);vec3 col=mix(c*(.86+.2*d),lit,soft);
 if(fire>0.){float lick=.5+.5*sin(W.z*7.-time*13.+W.x*5.);col+=vec3(1.,.42,.06)*fire*(edge*1.7+.16*lick);}
 if(shade>0.)col=mix(col,glow*edge*2.6+vec3(1.)*edge*edge*.9+c*.02,shade);
 float a=alpha;if(mode==2)a*=clamp(1.+W.z/6.5,0.,1.);o=vec4(col*a,a);}`;
// ---- the ball ----
const BALL_V=`#version 300 es
layout(location=0) in vec3 p;uniform mat4 m;uniform vec4 at;uniform mat3 turn;uniform highp int mode;out vec3 N,Q,W;void main(){vec3 P=at.xyz+p*at.w;if(mode==1){P.xy-=vec2(.34,-.24)*P.z;P.z=.04;}if(mode==2)P.z=-P.z;N=p;Q=turn*p;W=P;gl_Position=m*vec4(P,1.);}`;
const BALL_F=`#version 300 es
precision highp float;in vec3 N,Q,W;uniform vec3 eye,skin,seam;uniform float alpha,glow;uniform highp int mode;out vec4 o;void main(){if(mode==1){o=vec4(0.,0.,0.,alpha);return;}vec3 n=normalize(N),q=normalize(Q),v=normalize(eye-W);float d=min(min(abs(q.x),abs(q.z)),abs(abs(q.y)-.6)),line=smoothstep(.075,.035,d),l=dot(n,normalize(vec3(.32,.42,.85)))*.5+.5;vec3 c=mix(skin,seam,line)*(.36+.78*l*l);c+=pow(max(dot(reflect(-normalize(vec3(.32,.42,.85)),n),v),0.),20.)*.22;c+=vec3(1.,.5,.1)*glow*(.35+pow(1.-max(dot(n,v),0.),2.));o=vec4(c*alpha,alpha);}`;
// ---- hoops ----
const PROP_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 c;uniform mat4 m;uniform float near,pull;out vec3 N,W;out vec4 col;void main(){vec3 q=p;q.z-=max(0.,q.y-4.55)*pull*step(c.a,2.5)*step(1.5,c.a);vec3 k=n;if(near>.5){q.xy=vec2(50.,94.)-q.xy;k.xy=-k.xy;}N=k;W=q;col=c;gl_Position=m*vec4(q,1.);}`;
const PROP_F=`#version 300 es
precision highp float;in vec3 N,W;in vec4 col;uniform vec3 eye;uniform float fade,lit;out vec4 o;void main(){vec3 n=normalize(N),v=normalize(eye-W);if(dot(n,v)<0.)n=-n;float d=dot(n,normalize(vec3(.32,.42,.85)))*.5+.5,a=min(1.,col.a)*fade;vec3 c=col.rgb*(.42+.66*d);if(col.a<.5){c=col.rgb+pow(1.-abs(dot(n,v)),3.)*.5;}c+=lit*step(1.5,col.a)*vec3(1.,.4,.1);o=vec4(c*a,a);}`;
const NET_V=`#version 300 es
layout(location=0) in vec2 q;uniform mat4 m;uniform vec2 at;uniform vec4 move;out vec2 uv;void main(){float a=q.x*6.28318,v=q.y,r=mix(.8,.46,pow(v,.7))*(1.+move.z*.42*sin(v*3.14159)),drop=move.w*(sin(a)*.8+.75)*(1.-v*.6);vec3 p=vec3(at+vec2(cos(a),sin(a))*r+move.xy*v*v,10.-v*1.6*(1.-move.z*.38*v)-drop);uv=q;gl_Position=m*vec4(p,1.);}`;
const NET_F=`#version 300 es
precision highp float;in vec2 uv;uniform float fade;out vec4 o;void main(){float a=.5-abs(fract(uv.x*11.+uv.y*3.2)-.5),b=.5-abs(fract(uv.x*11.-uv.y*3.2)-.5),line=smoothstep(.15,.07,min(a,b));line=max(line,smoothstep(.955,.985,uv.y));if(line<.12)discard;o=vec4(vec3(.97)*line*fade,line*fade);}`;
// ---- marks on the floor: who you are, who gets the pass, where a rebound lands, who is on fire ----
const MARK_V=`#version 300 es
layout(location=0) in vec2 q;uniform mat4 m;uniform vec3 at;out vec2 u;void main(){u=q;gl_Position=m*vec4(at.xy+q*at.z,.05,1.);}`;
const MARK_F=`#version 300 es
precision highp float;in vec2 u;uniform highp int kind;uniform vec3 color;uniform float amount,time;out vec4 o;float ring(float r,float a,float b){return smoothstep(a-.04,a,r)*smoothstep(b+.04,b,r);}
void main(){float r=length(u),a=atan(u.x,u.y)/6.28318+.5,k=0.;vec3 c=color;
 if(kind==0){k=ring(r,.62,.7);float e=ring(r,.78,.92);c=e>.01?(a<amount?mix(vec3(1.,.42,.36),vec3(.45,1.,.52),smoothstep(.2,.4,amount)):vec3(.0)):color;k=max(k,e*(a<amount?1.:.45));}
 else if(kind==1){k=ring(r,.7,.84)*step(.35,fract(a*8.+time*.6));}
 else if(kind==2){float f=.5+.25*sin(a*44.+time*9.)+.25*sin(a*75.-time*13.);float h=smoothstep(.98,.45,r+f*.32)*smoothstep(.3,.62,r);c=mix(vec3(1.,.28,.02),vec3(1.,.82,.25),h);o=vec4(c*h*amount,h*amount*.55);return;}
 else if(kind==3){float t=fract(time*1.5);k=max(ring(r,.4*t+.3,.4*t+.36)*(1.-t),ring(r,.2,.28));}
 else if(kind==4){k=smoothstep(1.,.2,r)*.42;c=vec3(0.);}
 else if(kind==5){k=smoothstep(1.,0.,r);o=vec4(color*k*amount,0.);return;}
 else{k=ring(r,.8,.93)*amount+smoothstep(.93,.2,r)*.16*amount;}
 if(k<.01)discard;o=vec4(c*k,k);}`;
// ---- light you can see in the air: a soft cone from a lamp to the floor, always turned toward the camera ----
const BEAM_V=`#version 300 es
layout(location=0) in vec2 q;uniform mat4 m;uniform vec3 eye,from,to;uniform vec2 wide;out vec2 u;void main(){float t=q.y*.5+.5;vec3 p=mix(from,to,t);p+=normalize(cross(to-from,eye-p))*q.x*mix(wide.x,wide.y,t);u=vec2(q.x,t);gl_Position=m*vec4(p,1.);}`;
const BEAM_F=`#version 300 es
precision highp float;in vec2 u;uniform vec3 color;out vec4 o;void main(){float side=1.-abs(u.x),k=side*side*(3.-2.*side)*(1.-u.y*.86)*smoothstep(0.,.05,u.y);o=vec4(color*k,0.);}`;
// Four people-shaped stamps. White areas take the shirt color, the rest is skin and hair.
function stampSheet(){const c=canvasOf(256,128),g=c.getContext('2d');[['#6b4630','#1c1512'],['#c99b75','#3a2417'],['#8d5b3c','#0f0c0b'],['#e0b793','#6b4a2a']].forEach(([skin,hair],i)=>{g.save();g.translate(i*64,0);g.fillStyle='#ffffff';g.beginPath();g.roundRect(8,62,48,70,[20,20,0,0]);g.fill();g.fillStyle=skin;g.beginPath();g.ellipse(32,38,14,17,0,0,TAU);g.fill();g.fillRect(26,50,12,14);if(i%2){g.save();g.lineWidth=9;g.lineCap='round';g.strokeStyle=skin;g.beginPath();g.moveTo(11,70);g.lineTo(5,34);g.moveTo(53,70);g.lineTo(59,34);g.stroke();g.restore();}g.fillStyle=hair;g.beginPath();g.ellipse(32,29,15,12,0,PI,TAU);g.fill();g.restore();});return c;}
function ribbon(tone,mark){const c=canvasOf(1024,64),g=c.getContext('2d');g.fillStyle='#07060b';g.fillRect(0,0,1024,64);g.font='italic 800 46px "Barlow Condensed","Arial Narrow",sans-serif';g.textBaseline='middle';g.textAlign='center';[['COURTSIDE','#ffffff'],[mark,tone.you],['MAKE SOME NOISE','#ffffff'],[mark,tone.you]].forEach(([text,color],i)=>{g.fillStyle=color;g.fillText(text,128+i*256,34,236);});return c;}

// Everything that isn't a person, a ball or the floor at one end: the stand, the glass, the rim.
function hoopMesh(tone){
 const solid=[],rim=[],glass=[],put=(list,p,n,c)=>list.push(...p,...n,...c);
 const quad=(list,a,b,c,d,color)=>{const u=b.map((v,i)=>v-a[i]),w=d.map((v,i)=>v-a[i]),n=unit(cross(u,w));for(const p of [a,b,c,a,c,d])put(list,p,n,color);};
 const box=(list,x0,x1,y0,y1,z0,z1,color)=>{const q=(...p)=>quad(list,...p,color);q([x0,y1,z0],[x1,y1,z0],[x1,y1,z1],[x0,y1,z1]);q([x0,y0,z0],[x0,y0,z1],[x1,y0,z1],[x1,y0,z0]);q([x0,y0,z0],[x0,y1,z0],[x0,y1,z1],[x0,y0,z1]);q([x1,y0,z0],[x1,y0,z1],[x1,y1,z1],[x1,y1,z0]);q([x0,y0,z1],[x0,y1,z1],[x1,y1,z1],[x1,y0,z1]);};
 const pad=[...hex(tone.paint).slice(0,3),1],steel=[.17,.16,.2,1],white=[.96,.97,1,1],orange=[1,.36,.14,2];
 box(solid,23.4,26.6,-8.4,-4.4,0,4.4,pad);box(solid,24.2,25.8,-7.4,-5.4,4.4,9.4,steel);
 for(const x of [24.45,25.55]){quad(solid,[x-.18,-6.2,9.6],[x+.18,-6.2,9.6],[x+.18,3.8,11.9],[x-.18,3.8,11.9],steel);quad(solid,[x-.18,-6.2,9],[x-.18,-6.2,9.6],[x-.18,3.8,11.9],[x-.18,3.8,11.4],steel);quad(solid,[x+.18,-6.2,9.6],[x+.18,-6.2,9],[x+.18,3.8,11.4],[x+.18,3.8,11.9],steel);quad(solid,[x-.18,-6.2,9],[x+.18,-6.2,9],[x+.18,3.8,11.4],[x-.18,3.8,11.4],steel);}
 quad(glass,[22,4,9.4],[28,4,9.4],[28,4,13.2],[22,4,13.2],[.72,.8,.95,.2]);
 for(const [x0,x1,z0,z1] of [[21.92,28.08,13.12,13.3],[21.92,22.08,9.4,13.2],[27.92,28.08,9.4,13.2]])box(solid,x0,x1,3.92,4.08,z0,z1,white);box(solid,21.9,28.1,3.86,4.14,9.12,9.44,pad);
 for(const [x0,x1,z0,z1] of [[24,26,11.62,11.74],[24,26,10.06,10.18],[24,24.12,10.06,11.74],[25.88,26,10.06,11.74]])box(solid,x0,x1,4,4.06,z0,z1,white);
 box(rim,24.72,25.28,4.05,4.58,9.86,10.03,orange);const R=.8,r=.062,n=30,k=8,at=(i,j)=>{const a=i/n*TAU,b=j/k*TAU,q=R+cos(b)*r;return [[25+cos(a)*q,5.3+sin(a)*q,9.98+sin(b)*r],[cos(a)*cos(b),sin(a)*cos(b),sin(b)]];};
 for(let i=0;i<n;i++)for(let j=0;j<k;j++)for(const [a,b] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]]){const [p,m]=at(a,b);put(rim,p,m,orange);}
 return {solid,rim,glass};
}
const sphere=(n=18,k=12)=>{const out=[],at=(i,j)=>{const a=i/n*TAU,b=j/k*PI;return [cos(a)*sin(b),sin(a)*sin(b),cos(b)];};for(let i=0;i<n;i++)for(let j=0;j<k;j++)out.push(...at(i,j),...at(i+1,j),...at(i+1,j+1),...at(i,j),...at(i+1,j+1),...at(i,j+1));return new Float32Array(out);};

export function createArena(canvas,tone,mark,{calm=false,light=false,tv=false,people=10}={}){
 let gl=null;try{gl=canvas.getContext('webgl2',{alpha:false,antialias:true,stencil:true,powerPreference:'high-performance'});}catch{/* older device */}if(!gl)return null;
 const make=(v,f)=>{const p=gl.createProgram();for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)||'shader');gl.attachShader(p,s);}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p)||'link');const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name.replace('[0]','');u[n]=gl.getUniformLocation(p,n);}return {p,u};};
 const texture=(source,{repeat=false,mips=true,into=null}={})=>{const t=into||gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);if(source)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));if(mips&&source)gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,mips&&source?gl.LINEAR_MIPMAP_LINEAR:gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);const more=mips&&gl.getExtension('EXT_texture_filter_anisotropic');if(more)gl.texParameterf(gl.TEXTURE_2D,more.TEXTURE_MAX_ANISOTROPY_EXT,min(8,gl.getParameter(more.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));return t;};
 // `parts` is how many numbers each attribute takes.
 const solidOf=(data,parts)=>{const vao=gl.createVertexArray(),size=parts.reduce((a,b)=>a+b,0),list=data instanceof Float32Array?data:new Float32Array(data);gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,list,gl.STATIC_DRAW);let at=0;parts.forEach((n,i)=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,size*4,at*4);at+=n;});gl.bindVertexArray(null);return {vao,n:list.length/size};};
 const mesh=quads=>{const data=[];for(const q of quads){const [a,b,c,d,u=1,v=1]=q;for(const [p,t] of [[a,[0,0]],[b,[u,0]],[c,[u,v]],[a,[0,0]],[c,[u,v]],[d,[0,v]]])data.push(...p,...t);}return solidOf(data,[3,2]);};
 try{
  const floorP=make(FLAT_V,FLOOR_F),plain=make(FLAT_V,PLAIN_F),crowdP=make(CROWD_V,CROWD_F),bodyP=make(BODY_V,BODY_F),ballP=make(BALL_V,BALL_F),propP=make(PROP_V,PROP_F),netP=make(NET_V,NET_F),markP=make(MARK_V,MARK_F),beamP=make(BEAM_V,BEAM_F),[fx,fy,fw,fh]=FLOOR;
  const floorT=texture(paintCourt(tone,mark,light?9:14,tv)),crowdT=texture(stampSheet()),adT=texture(ribbon(tone,mark),{repeat:true});
  const floor=mesh([[[fx,fy,0],[fx+fw,fy,0],[fx+fw,fy+fh,0],[fx,fy+fh,0]]]);
  // Stands on both sides and behind the far basket. The near end is where the camera lives. On TV the camera lives on
  // the near sideline instead, so that side is open and both ends have fans.
  const ROWS=light?7:12,rise=1.75,run=2.7,side=11,back=13,NY=94+13,steps=[];
  for(let i=0;i<ROWS;i++){const z=i*rise+1.6,x0=-side-i*run,x1=50+side+i*run,y0=-back-i*run;const y2=NY+i*run;steps.push([[x0-run,-back,z],[x0,-back,z],[x0,tv?NY:112,z],[x0-run,tv?NY:112,z]],...(tv?[[[-side,y2,z],[50+side,y2,z],[50+side,y2+run,z],[-side,y2+run,z]]]:[[[x1,-back,z],[x1+run,-back,z],[x1+run,112,z],[x1,112,z]]]),[[-side,y0-run,z],[50+side,y0-run,z],[50+side,y0,z],[-side,y0,z]]);}
  const stands=mesh(steps),ads=mesh([[[-side+.2,tv?NY:112,2.6],[-side+.2,-back,2.6],[-side+.2,-back,0],[-side+.2,tv?NY:112,0],6,1],tv?[[50+side,NY-.2,2.6],[-side,NY-.2,2.6],[-side,NY-.2,0],[50+side,NY-.2,0],3,1]:[[50+side-.2,-back,2.6],[50+side-.2,112,2.6],[50+side-.2,112,0],[50+side-.2,-back,0],6,1],[[-side,-back+.2,2.6],[50+side,-back+.2,2.6],[50+side,-back+.2,0],[-side,-back+.2,0],3,1]]),
   // The board over center court. Only drawn when the camera is low enough to look up at it.
   board=mesh([...[[[14,40,40],[36,40,40],[36,40,31],[14,40,31]],[[36,54,40],[14,54,40],[14,54,31],[36,54,31]],[[36,40,40],[36,54,40],[36,54,31],[36,40,31]],[[14,54,40],[14,40,40],[14,40,31],[14,54,31]]].map(q=>[...q,.5,1])]);
  const seats=[],pal=[tone.you,'#e8e2d6','#3a3345','#4a4159','#2f2939','#574c69','#6e2230','#20405e'].flatMap(h=>hex(h).slice(0,3)),shirt=()=>{const r=Math.random();return r<.2?0:r<.32?1:2+Math.floor(Math.random()*6);};
  const seat=(x,y,z)=>{if(Math.random()<.04)return;seats.push(x,y,z,Math.random(),Math.random(),shirt(),Math.floor(Math.random()*4)+.01);};
  for(let i=0;i<ROWS;i++){const z=i*rise+1.6;for(let y=-back;y<(tv?NY:112);y+=light?2.6:1.55){seat(-side-i*run-run*.5,y+(i%2)*.7,z);if(!tv)seat(50+side+i*run+run*.5,y+(i%2)*.7,z);}for(let x=-side;x<50+side;x+=light?2.6:1.55){seat(x+(i%2)*.7,-back-i*run-run*.5,z);if(tv)seat(x+(i%2)*.7,NY+i*run+run*.5,z);}}
  const crowd=gl.createVertexArray(),n=seats.length/7;gl.bindVertexArray(crowd);let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,0,.5,0,.5,1,-.5,0,.5,1,-.5,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(seats),gl.STATIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,28,0);gl.vertexAttribDivisor(1,1);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,28,12);gl.vertexAttribDivisor(2,1);gl.bindVertexArray(null);
  const man=bodyMesh(),body=solidOf(man.data,[3,3,4]);gl.bindVertexArray(body.vao);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,man.index,gl.STATIC_DRAW);gl.bindVertexArray(null);
  const hoop=hoopMesh(tone),frame=solidOf(hoop.solid,[3,3,4]),rimM=solidOf(hoop.rim,[3,3,4]),glass=solidOf(hoop.glass,[3,3,4]),ballM=solidOf(sphere(),[3]),unitQ=solidOf([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1],[2]);
  const netData=[];for(let i=0;i<22;i++)for(let j=0;j<6;j++)for(const [p,q] of [[i,j],[i+1,j],[i+1,j+1],[i,j],[i+1,j+1],[i,j+1]])netData.push(p/22,q/6);const net=solidOf(netData,[2]);
  const wear=Array.from({length:people},()=>({face:texture(null),shirt:texture(null),colors:new Float32Array(24),has:0,bulk:0}));
  const glow=hex(tone.glow),m=new Float32Array(16),still=new Float32Array([1,0,0,0,1,0,0,0,1]);let lost=false;canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;});
  const flat=(program,cam)=>{gl.useProgram(program.p);gl.uniformMatrix4fv(program.u.m,false,m);if(program.u.eye)gl.uniform3f(program.u.eye,...cam.eye);};
  const drawFloor=(cam,flash,time,show)=>{flat(floorP,cam);gl.bindTexture(gl.TEXTURE_2D,floorT);gl.uniform3f(floorP.u.glow,glow[0],glow[1],glow[2]);gl.uniform1f(floorP.u.flash,flash);gl.uniform1f(floorP.u.time,time);gl.uniform1f(floorP.u.show,show);gl.bindVertexArray(floor.vao);gl.drawArrays(gl.TRIANGLES,0,floor.n);};
  // mode 0 is the player himself, 1 his shadow, 2 his reflection in the floor.
  const drawPeople=(cam,list,mode,alpha,time)=>{if(!list.length)return;flat(bodyP,cam);const u=bodyP.u;gl.uniform1i(u.mode,mode);gl.uniform1f(u.alpha,alpha);gl.uniform1f(u.time,time);gl.uniform3f(u.glow,glow[0],glow[1],glow[2]);gl.uniform1i(u.face,0);gl.uniform1i(u.shirt,1);gl.bindVertexArray(body.vao);
   for(const who of list){const w=wear[who.i];gl.uniform4fv(u.B,who.bones);gl.uniform1f(u.bulk,w.bulk);if(mode!==1){gl.uniform3fv(u.C,w.colors);gl.uniform1f(u.hasFace,w.has);gl.uniform1f(u.fire,who.fire||0);gl.uniform1f(u.shade,who.shade||0);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,w.shirt);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,w.face);}gl.drawElements(gl.TRIANGLES,man.index.length,gl.UNSIGNED_SHORT,0);}};
  const drawBalls=(cam,list,mode,alpha)=>{if(!list.length)return;flat(ballP,cam);const u=ballP.u;gl.uniform1i(u.mode,mode);gl.bindVertexArray(ballM.vao);for(const b1 of list){gl.uniform1f(u.alpha,alpha*(b1.alpha??1));gl.uniform1f(u.glow,b1.glow||0);gl.uniform3fv(u.skin,b1.skin||[.86,.4,.13]);gl.uniform3fv(u.seam,b1.seam||[.1,.05,.03]);gl.uniform4f(u.at,b1.x,b1.y,b1.z,b1.r||.46);gl.uniformMatrix3fv(u.turn,false,b1.turn||still);gl.drawArrays(gl.TRIANGLES,0,ballM.n);}};
  return {
   shine:!light,
   get lost(){return lost;},
   // Puts a player's colors, jersey and face on. Called again when his photo arrives or somebody checks in for him.
   dress(i,look){const w=wear[i];if(!w||lost)return;texture(look.shirt,{into:w.shirt});if(look.face)texture(look.face,{into:w.face});w.has=look.face?1:0;w.bulk=look.bulk||0;[look.skin,look.main,look.shorts,look.shoe,look.sock,look.hair,look.trim,look.sleeve||look.skin].forEach((color,k)=>w.colors.set(hex(color).slice(0,3),k*3));},
   // The same building in another mode's colors, with its name on the floor.
   retone(next,word){if(lost)return;texture(paintCourt(next,word,light?9:14,tv),{into:floorT});texture(ribbon(next,word),{repeat:true,into:adT});hex(next.glow).forEach((v,i)=>{glow[i]=v;});hex(next.you).slice(0,3).forEach((v,i)=>{pal[i]=v;});},
   draw(cam,{time=0,cheer=0,flash=0,people:list=[],balls=[],marks=[],beams=[],nets=null,show=0,hoops=true}={}){
    if(lost)return;const {eye,d,r,u,f}=cam,a=cam.w/cam.h,near=.6,far=260,A=(far+near)/(far-near),B=-2*far*near/(far-near),ex=-dot(eye,r),ey=-dot(eye,u),ez=-dot(eye,d);
    for(let i=0;i<3;i++){m[i*4]=r[i]*f/a;m[i*4+1]=u[i]*f;m[i*4+2]=d[i]*A;m[i*4+3]=d[i];}m[12]=ex*f/a;m[13]=ey*f;m[14]=ez*A+B;m[15]=ez;
    gl.viewport(0,0,canvas.width,canvas.height);gl.depthMask(true);gl.colorMask(true,true,true,true);gl.clearColor(.03,.026,.045,1);gl.clearStencil(0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);gl.activeTexture(gl.TEXTURE0);
    const dim=1-show*.6;flat(plain,cam);gl.uniform1f(plain.u.use,0);gl.uniform1f(plain.u.slide,0);gl.uniform4f(plain.u.color,(glow[0]*.2+.035)*dim,(glow[1]*.2+.03)*dim,(glow[2]*.2+.05)*dim,1);gl.bindVertexArray(stands.vao);gl.drawArrays(gl.TRIANGLES,0,stands.n);
    gl.uniform1f(plain.u.use,1);gl.uniform4f(plain.u.color,1,1,1,1);gl.uniform1f(plain.u.slide,calm?0:time*.02);gl.bindTexture(gl.TEXTURE_2D,adT);gl.bindVertexArray(ads.vao);gl.drawArrays(gl.TRIANGLES,0,ads.n);if(eye[2]<14){gl.bindVertexArray(board.vao);gl.drawArrays(gl.TRIANGLES,0,board.n);}
    flat(crowdP,cam);gl.uniform3f(crowdP.u.right,...r);gl.uniform1f(crowdP.u.time,time);gl.uniform1f(crowdP.u.cheer,calm?0:cheer);gl.uniform1f(crowdP.u.lit,min(1,cheer+flash)-show*.8);gl.uniform3fv(crowdP.u.pal,pal);gl.bindTexture(gl.TEXTURE_2D,crowdT);gl.bindVertexArray(crowd);gl.drawArraysInstanced(gl.TRIANGLES,0,6,n);
    drawFloor(cam,flash,time,show);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    if(this.shine&&(list.length||balls.length)){
     // The polish on the floor: everyone upside down under it, faintly.
     gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.BLEND);drawPeople(cam,list,2,.17,time);drawBalls(cam,balls,2,.17);gl.clear(gl.DEPTH_BUFFER_BIT);gl.colorMask(false,false,false,false);gl.disable(gl.BLEND);drawFloor(cam,0,time,0);gl.colorMask(true,true,true,true);
    }
    gl.enable(gl.BLEND);gl.depthMask(false);
    if(marks.length){flat(markP,cam);gl.uniform1f(markP.u.time,time);gl.bindVertexArray(unitQ.vao);for(const q of marks){gl.uniform3f(markP.u.at,q.x,q.y,q.r);gl.uniform1i(markP.u.kind,q.kind);gl.uniform1f(markP.u.amount,q.amount??1);gl.uniform3fv(markP.u.color,hex(q.color||'#ffffff').slice(0,3));gl.drawArrays(gl.TRIANGLES,0,6);}}
    if(list.length||balls.length){gl.enable(gl.STENCIL_TEST);gl.stencilFunc(gl.EQUAL,0,255);gl.stencilOp(gl.KEEP,gl.KEEP,gl.INCR);drawPeople(cam,list,1,.34,time);drawBalls(cam,balls.filter(q=>(q.alpha??1)>.9),1,.4);gl.disable(gl.STENCIL_TEST);}
    gl.depthMask(true);gl.disable(gl.BLEND);
    const ends=hoops?[['far',0],['near',1]]:[],hoopFade=end=>nets?.[end]?.fade??1,props=(which,end,k,see)=>{flat(propP,cam);gl.uniform1f(propP.u.near,k);gl.uniform1f(propP.u.fade,see);gl.uniform1f(propP.u.pull,nets?.[end]?.pull||0);gl.uniform1f(propP.u.lit,nets?.[end]?.lit||0);gl.bindVertexArray(which.vao);gl.drawArrays(gl.TRIANGLES,0,which.n);};
    for(const [end,k] of ends)if(hoopFade(end)>=1){props(frame,end,k,1);props(rimM,end,k,1);}
    drawPeople(cam,list,0,1,time);gl.enable(gl.BLEND);drawBalls(cam,balls,0,1);
    for(const [end,k] of ends){const see=hoopFade(end),q=nets?.[end]||{};if(see<=0)continue;if(see<1){gl.depthMask(false);props(frame,end,k,see);props(rimM,end,k,see*1.4>1?1:see*1.4);}gl.depthMask(false);props(glass,end,k,see);flat(netP,cam);gl.uniform2f(netP.u.at,25,k?88.7:5.3);gl.uniform4f(netP.u.move,q.x||0,q.y||0,q.flick||0,k?0:q.pull||0);gl.uniform1f(netP.u.fade,see<1?see*1.3:.95);gl.bindVertexArray(net.vao);gl.drawArrays(gl.TRIANGLES,0,net.n);gl.depthMask(true);}
    if(beams.length){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);flat(beamP,cam);gl.bindVertexArray(unitQ.vao);for(const q of beams){const c=hex(q.color||'#ffffff'),k=q.power??.3;gl.uniform3f(beamP.u.from,...q.from);gl.uniform3f(beamP.u.to,...q.to);gl.uniform2f(beamP.u.wide,q.top??.35,q.wide??4);gl.uniform3f(beamP.u.color,c[0]*k,c[1]*k,c[2]*k);gl.drawArrays(gl.TRIANGLES,0,6);}gl.depthMask(true);gl.disable(gl.BLEND);}
    gl.bindVertexArray(null);
   },
   // Hands the graphics memory straight back once the screen is gone.
   close(){setTimeout(()=>{if(!canvas.isConnected)gl.getExtension('WEBGL_lose_context')?.loseContext();},0);},
  };
 }catch(error){console.warn('3D arena is not available on this device, using the flat court.',error.message||error);return null;}
}
// Without WebGL the same floor is drawn with plain lines, so the game still plays the same.
export function flatFloor(c,cam,tone){
 const path=points=>{c.beginPath();points.forEach(([x,y],i)=>{const p=cam.to(x,y);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);});},box=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]],arc=(x,y,r,a,b)=>Array.from({length:25},(_,i)=>[x+cos(a+(b-a)*i/24)*r,y+sin(a+(b-a)*i/24)*r]);
 c.fillStyle='#08070b';c.fillRect(0,0,cam.w,cam.h);c.fillStyle=tone.paint;path(box(-4,-5,58,104));c.fill();c.fillStyle='#d3a062';path(box(0,0,50,94));c.fill();c.strokeStyle='#fffdf5';c.lineWidth=2;
 for(const e of [0,1]){const t=l=>e?l.map(([x,y])=>[50-x,94-y]):l;c.fillStyle=tone.paint;path(t(box(17,0,16,19)));c.fill();c.stroke();path(t(arc(25,19,6,0,PI)));c.stroke();const a=Math.acos(22/23.75);path(t([[3,0],...arc(25,5.25,23.75,PI-a,a),[47,0]]));c.stroke();}
 path(box(0,0,50,94));c.stroke();path([[0,47],[50,47]]);c.stroke();path(arc(25,47,6,0,TAU));c.stroke();
}
