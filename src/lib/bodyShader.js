// How a player is drawn: skin, cloth, shoes, eyes, a face and hair, all lit the same way. See man.js for the body and
// skeleton.js for what moves it. `R` is always the point on the body standing still, so everything painted on him stays put.
import {BONES} from './skeleton.js';
import {FACE,HEAD} from './man.js';
const v3=list=>'vec3('+list.map(n=>Number(n).toFixed(4)).join(',')+')',f=n=>Number(n).toFixed(4);
export const COLORS=['skin','main','trim','shorts','shortsTrim','shoe','accent','sole','sock','hair','band','sleeve','top','topTrim','pants','eye'];
const SKIN=`mat4x3 bone(int i){int k=i*3;return mat4x3(vec3(B[k].x,B[k+1].x,B[k+2].x),vec3(B[k].y,B[k+1].y,B[k+2].y),vec3(B[k].z,B[k+1].z,B[k+2].z),vec3(B[k].w,B[k+1].w,B[k+2].w));}`;
const EDGES=`
// How far inside the neck and the armholes of the jersey a point is. Both the shirt and the skin under it use these.
float neckAt(vec3 r,float style){float x=abs(r.x)/.30;float front=style<.5?5.40+.29*pow(x,2.1):style<1.5?5.235+.46*pow(x,1.2):style<2.5?5.28+.41*pow(x,3.2):5.42+.26*x*x;float zn=r.y>.02?front:5.61+.10*x*x;return max(abs(r.x)-.30,zn-r.z);}
float holeAt(vec3 r){if(r.z<4.8)return 1.;float z=r.z,w=z<4.89?mix(.92,.735,(z-4.8)/.09):z<4.99?mix(.735,.625,(z-4.89)/.1):z<5.11?mix(.625,.545,(z-4.99)/.12):z<5.29?mix(.545,.500,(z-5.11)/.18):z<5.5?mix(.500,.480,(z-5.29)/.21):.480;return w-abs(r.x);}`;
const NOISE=`
float hash(vec3 p){p=fract(p*vec3(.1031,.11369,.13787));p+=dot(p,p.yzx+19.19);return fract((p.x+p.y)*p.z);}
float ns(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
const JAW=`float jawAt(vec3 r,float style){float x=abs(r.x);float low=smoothstep(6.175,6.13,r.z-.42*max(0.,x-.12)*step(.12,x)-.9*max(0.,x-.17))*smoothstep(.10,.17,r.y);
 float lip=smoothstep(.017,.008,abs(r.z-6.165+.10*x))*smoothstep(.095,.08,x)*step(.4,r.y),mouth=smoothstep(1.25,.95,length(vec2(x/.09,(r.z-6.113)/.034)))*step(.4,r.y),chin=smoothstep(.085,.06,x)*smoothstep(6.085,6.06,r.z)*step(.35,r.y),side=smoothstep(.014,.006,abs(x-.088-.02*(6.14-r.z)))*step(r.z,6.165)*step(6.02,r.z)*step(.35,r.y),neck=smoothstep(-.018,.018,r.z-mix(6.075,5.935,smoothstep(.15,.40,r.y)));
 float full=max(low,lip);if(style<1.5)return full*(1.-mouth)*neck;if(style<2.5)return max(max(lip,chin),side)*(1.-mouth)*neck;if(style<3.5)return full*(1.-mouth)*neck;return lip*(1.-mouth);}`;
// Where hair grows, 0 to 1. A hairline in front, a line around the ears, and down to the neck at the back.
const HAIRLINE=`const vec3 HC=${v3(HEAD.at)},HR=${v3(HEAD.r)};
float hairAt(vec3 r,float line){float x=abs(r.x),front=line+6.6-1.15*x*x-.55*x*smoothstep(.12,.24,x);
 float side=mix(6.40,front,smoothstep(.34,.46,r.y)),ear=smoothstep(.26,.19,r.y)*smoothstep(.06,.14,r.y);side=mix(side,6.44,ear);side=mix(side,6.10,smoothstep(.10,.0,r.y));
 float burn=smoothstep(.20,.235,r.y)*smoothstep(.315,.275,r.y)*smoothstep(.19,.22,x);side=mix(side,6.27,burn);return smoothstep(side-.022,side+.022,r.z);}`;
const LIGHT=`
uniform highp sampler2DShadow shadowMap;uniform mat4 shadowM;uniform float shadowOn;
float lightAt(vec3 w,vec3 n){if(shadowOn<.5)return 1.;vec4 q=shadowM*vec4(w+n*.05,1.);vec3 p=q.xyz*.5+.5;if(p.x<.01||p.y<.01||p.x>.99||p.y>.99||p.z>1.)return 1.;float s=0.,t=1./1024.;p.z-=.0016;for(int i=0;i<4;i++){vec2 o=vec2(float(i&1)*2.-1.,float(i>>1)*2.-1.)*t*.85;s+=texture(shadowMap,vec3(p.xy+o,p.z));}return s*.25;}
const vec3 KEY=normalize(vec3(.32,.42,.85)),BACK=normalize(vec3(-.55,-.62,.56));
// Light that comes from everywhere: the roof above, the dark seats around, the warm floor below.
vec3 around(vec3 n){float up=.5+.5*n.z;return mix(sky*vec3(.60,.47,.38)*.60,sky,up*up*(3.-2.*up));}
// What a shiny surface sees when it looks that way: a row of lamps over the court, not much at the sides, the floor.
vec3 seen(vec3 r,float rough){float lamps=smoothstep(.55-rough*.7,.95,r.z)*(.65+.35*smoothstep(-.2,.2,sin(r.x*9.)*(1.-rough))),low=smoothstep(.15,-.7,r.z);return sun*lamps*(1.05-rough*.5)+sky*.42*(.5+.5*r.z)+sky*vec3(.75,.52,.34)*low*.42;}
// How film takes it: soft in the brights, deep in the darks.
vec3 film(vec3 c){c*=.80;float l=max(dot(c,vec3(.3,.59,.11)),1e-4);vec3 a=c*(2.36*c+.10)/(c*(2.20*c+.58)+.13);float k=(l*(2.36*l+.10)/(l*(2.20*l+.58)+.13))/l;return mix(a,min(c*k,vec3(1.2)),.68);}`;
// The little things up close: knit, pores, grain. Two small tiles that repeat, painted once when the game starts, take the
// place of math that used to run for every dot of every player (see tiles.js).
const DETAIL=`
uniform sampler2D clothT,shoeT,fiberT,grainT;
// Leans a normal the way a picture says, without needing anything stored in the model: how the picture sits on the surface
// is read off how both change from one dot of the screen to the next.
vec3 lean(vec3 n,vec2 q,vec2 dx,vec2 dy){vec3 a=dFdx(W),b=dFdy(W),x=cross(b,n),y=cross(n,a);float s=dot(cross(a,b),n)<0.?-1.:1.;vec3 T=x*dx.x+y*dy.x,B=x*dx.y+y*dy.y;float k=s*inversesqrt(max(max(dot(T,T),dot(B,B)),1e-14));return normalize(T*k*q.x+B*k*q.y+n*sqrt(max(.05,1.-dot(q,q))));}
// Round a body or a limb once and down it. Fills in how fast both change, which has no jump at the seam.
vec2 wrapAt(vec2 xy,vec2 dX,vec2 dY,float v,float vx,float vy,float turns,out vec2 dx,out vec2 dy){float d=dot(xy,xy)+1e-6;vec2 g=vec2(-xy.y,xy.x)/(d*6.28319)*turns;dx=vec2(dot(g,dX),vx);dy=vec2(dot(g,dY),vy);return vec2(.5-atan(xy.x,xy.y)/6.28319,v);}
vec4 tileAt(sampler2D s,vec2 uv,vec2 dx,vec2 dy,vec4 box){vec2 q=clamp(uv,vec2(.004),vec2(.996));return textureGrad(s,box.xy+q*box.zw,dx*box.zw,dy*box.zw);}`;
export const BODY_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 r;layout(location=3) in vec4 extra;layout(location=4) in vec4 bi;layout(location=5) in vec4 bw;
uniform mat4 m;uniform highp vec4 B[${BONES*3}];uniform highp int mode;uniform float time;uniform vec4 gear,wear,style;uniform vec3 sway;
out vec3 N,W,R;out vec4 E;flat out highp int mat;out float palm,front;
${SKIN}${EDGES}
void main(){
 mat=int(extra.y*255.+.5);float limb=extra.z*3.4;vec3 q=p;R=r;bool arm=abs(r.x)>.62&&r.z>3.3&&r.z<5.75;
 // Under clothes the skin is pulled in a little, and what is worn on the skin sits on top of it.
 if(mat==0){if(arm){if(wear.x>.5&&limb<wear.y+.12)q-=n*.03;else if(gear.x>.5&&r.x>0.&&limb>.28&&limb<1.86)q+=n*.010;else if(gear.y>.5&&r.x<0.&&limb>1.72&&limb<1.93)q+=n*.016;}
  else if(wear.w>.5&&r.z>3.9&&r.z<5.8&&abs(r.x)<.72){float d=min(neckAt(r,style.x),holeAt(r));q-=n*.060*smoothstep(-.055,.035,d);}
  else if(r.z<2.6&&r.z>.2){if(wear.z>.5)q-=n*.02;else if(r.z<gear.w)q+=n*.012*smoothstep(.0,.03,gear.w-r.z);else if(gear.z>.5&&(r.x>0.||gear.z>1.5)&&r.z<2.75&&r.z>1.45)q+=n*.011;}}
 // The one man here with a belly like that.
 if(mat==7&&wear.x>4.5){if(!arm){float b=exp(-pow((r.z-4.08)/.52,2.)),side=smoothstep(-.25,.35,r.y);q.y+=.46*b*side;q.x*=1.+.20*b;q.xy+=n.xy*.05*smoothstep(3.74,3.62,r.z);}else if(limb>1.66&&limb<1.93)q+=n*.045;}
 if(mat==3){q+=n*.022*smoothstep(4.75,5.05,r.z);q.z-=.045*smoothstep(.36,.50,abs(r.x))*smoothstep(5.38,5.55,r.z);}
 if(mat==8&&wear.z>2.5&&r.z<1.62)q+=n*(r.z>1.44?.055:.012);
 ivec4 b=ivec4(bi*255.+.5);mat4x3 M=bone(b.x)*bw.x+bone(b.y)*bw.y+bone(b.z)*bw.z+bone(b.w)*bw.w;vec3 P=M*vec4(q,1.);N=mat3(M)*n;
 // Loose cloth trails behind him and flaps a little.
 if(mat==4){float hem=smoothstep(3.35,2.42,r.z);hem*=hem;P.xy-=sway.xy*hem*(1.+.35*sin(time*13.+r.y*7.+r.x*5.));P.z+=length(sway.xy)*hem*.22;}
 else if(mat==3){float hem=smoothstep(5.,4.3,r.z)*smoothstep(4.02,4.3,r.z)*.3;P.xy-=sway.xy*hem;}
 else if(mat==7){float hem=smoothstep(4.6,3.6,r.z)*.4*step(abs(r.x),.8);P.xy-=sway.xy*hem;}
 if(mode==1){P.xy-=vec2(.376,.494)*P.z;P.z=.035;}if(mode==2){P.z=-P.z;N.z=-N.z;}
 palm=arm&&limb>2.02?smoothstep(.15,.75,dot(n,normalize(vec3(-sign(r.x)*.78,-.04,-.62)))):0.;
 front=n.y;E=vec4(extra.x,limb,arm?1.:0.,extra.w);W=P;gl_Position=m*vec4(P,1.);}`;
export const BODY_F=`#version 300 es
precision highp float;precision highp int;in vec3 N,W,R;in vec4 E;flat in highp int mat;in float palm,front;
uniform vec3 eye,glow,C[${COLORS.length}],sun,sky;uniform sampler2D face,kit;uniform float alpha,fire,time,shade,wet,line,blink;uniform vec4 gear,wear,style,hair,ink;uniform vec2 gaze;uniform highp int mode;out vec4 o;
${EDGES}${HAIRLINE}${LIGHT}${DETAIL}
void main(){
 if(mode==1){o=vec4(0.,0.,0.,alpha);return;}
 vec3 n=normalize(N),v=normalize(eye-W);float in1=1.;if(!gl_FrontFacing==(mode!=2)){n=-n;in1=.42;}
 vec3 c=C[0],Rx=dFdx(R),Ry=dFdy(R),soft=n;float rough=.5,shine=0.,cloth=0.,ao=mix(.18,1.,E.x),limb=E.y,skin=0.,fuzz=0.,far=length(eye-W);bool arm=E.z>.5,fine=mode==0&&far<34.;vec2 dx,dy;
 vec4 grain=texture(grainT,vec2(R.x*.62+R.y*.55,R.z*.62-R.y*.12));
 if(mat<2){
  skin=1.;shine=.028;rough=.46;
  // Skin is never one color: warmer where blood is close, lighter on the palms, a bit uneven everywhere, darker in creases.
  vec3 tone=vec3(.90+.20*grain.r)*mix(vec3(1.),vec3(1.05,.96,.93),grain.g*.7);c*=tone;
  if(mat==1){
   vec2 uv=vec2(.5-R.x/${f(FACE.wide*2*HEAD.r[0])},(${f(HEAD.at[2]+FACE.top*HEAD.r[2])}-R.z)/${f((FACE.top-FACE.low)*HEAD.r[2])});vec4 t=texture(face,uv);float on=smoothstep(.24,.36,R.y+.1*(1.-abs(R.x)*4.))*smoothstep(.02,.30,front)*smoothstep(5.93,5.985,R.z)*t.a;c=mix(c,t.rgb*tone,on);
   float grows=hairAt(R,line);c=mix(c,C[9]*(.50+.35*grain.b)+C[0]*.10,grows*hair.w*(1.-on*.35));shine=mix(.036,.014,grows);rough=mix(.40,.7,grows);
   if(gear.w<0.)discard;
   if(style.w>.5&&R.z>6.475+.10*(R.y-.2)&&R.z<6.565+.10*(R.y-.2)&&R.z>6.2){c=C[10]*(.86+.14*grain.b);skin=0.;cloth=.5;shine=0.;}
  }else{
   c=mix(c,mix(c,vec3(.88,.66,.55),.62),palm);if(limb>2.45&&arm)c=mix(c,c*vec3(1.05,.93,.9),.6);
   if(!arm&&abs(R.z-2.22)<.16&&R.y>.15)c*=vec3(1.,.95,.93);if(arm&&abs(limb-1.)<.10&&R.y<0.)c*=vec3(.94,.90,.88);
   if(arm&&(R.x>0.?ink.x:ink.y)>0.&&limb<1.95){// Ink goes round the arm and stops at the wrist.
    vec3 q=vec3(abs(R.x),R.yz)-vec3(.62,.02,5.33);vec2 xy=vec2(dot(q,vec3(.732,0.,.681)),dot(q,vec3(.028,-.999,-.030)));float a=atan(xy.x,xy.y)/6.28319+.5,g=texture(grainT,vec2(a*.98+.01,limb*.48+(R.x>0.?0.:.5)+ink.z)).a;float amount=R.x>0.?ink.x:ink.y,k=smoothstep(.42,.58,g)*smoothstep(1.95,1.86,limb)*smoothstep(2.-2.*amount,2.06-2.*amount,limb+.0001);c=mix(c,c*vec3(.30,.33,.36)+vec3(.006,.010,.014),k*.78);}
   if(arm&&wear.x<.5){if(gear.x>.5&&R.x>0.&&limb>.28&&limb<1.86){c=C[11]*(.93+.07*grain.b);skin=0.;shine=.03;cloth=.2;rough=.5;fuzz=.35;if(limb<.33||limb>1.82)c*=.8;}if(gear.y>.5&&R.x<0.&&limb>1.72&&limb<1.93){c=C[10];skin=0.;shine=0.;cloth=.5;fuzz=.8;}}
   else if(!arm&&wear.z<.5){float s=gear.w;if(R.z<s){c=C[8];skin=0.;shine=0.;cloth=.55;fuzz=.6;float rib=sin(atan(abs(R.x)-.70,R.y-.05)*46.);c*=.94+.06*rib;ao*=.93+.07*rib;if(R.z>s-.05)c*=.95;else if(R.z>s-.16&&R.z<s-.11)c=mix(c,C[2],.85);}
    else if(gear.z>.5&&(R.x>0.||gear.z>1.5)&&R.z<2.75&&R.z>1.45){c=C[11]*(.93+.07*grain.b);skin=0.;shine=.03;cloth=.2;rough=.5;fuzz=.35;float knee=smoothstep(.34,.30,length(vec2((abs(R.x)-.62)*1.25,R.z-2.04)))*step(.05,R.y);ao*=1.-.16*knee*(1.-knee)*4.;if(R.z>2.70||R.z<1.50)c*=.82;}}
   if(wear.w>.5){float d=min(neckAt(R,style.x),holeAt(R));if(abs(R.x)<.72&&R.z>4.3)ao*=.42+.58*smoothstep(.03,-.10,d);}
  }
 }else if(mat==2){
  // A real eye: it turns, the lids come down over it, and the top lid throws a shadow on it.
  vec3 q=R-vec3(sign(R.x)*.1075,.398,6.3565);vec2 g=q.xz-vec2(gaze.x,gaze.y)*.02;float d=length(g*vec2(1.,1.04));c=vec3(.70,.67,.645);c=mix(c,vec3(.62,.36,.31),smoothstep(.024,.05,abs(q.x))*.45);
  float ring=smoothstep(.0186,.0168,d);c=mix(c,C[15]*(.55+.9*smoothstep(.0,.017,d))*(.8+.4*texture(grainT,vec2(atan(g.x,g.y)*.6,.3)).b),ring);c=mix(c,C[15]*.18,ring*smoothstep(.0138,.0178,d));c=mix(c,vec3(.008),smoothstep(.0082,.0068,d));
  c*=.32+.68*smoothstep(.020,-.006,q.z);shine=.05;rough=.10;ao=.9;if(blink>0.&&q.z>.017-blink*.036){c=C[0]*.80;shine=.03;rough=.5;}
 }else if(mat==3||mat==4){
  // The uniform. What's printed on it goes by where the cloth was before it was hung, so it bends with every fold.
  cloth=1.;fuzz=.75;shine=.045;rough=.50;vec4 t=texture(kit,vec2(.5-atan(R.x/(mat==3?.62:.70),(R.y-.1)/.42)/6.28319,(5.86-R.z)/3.55));c=t.rgb;
  if(mat==3){float neck=neckAt(R,style.x),hole=holeAt(R),d=min(neck,hole);if(d<0.)discard;
   // Three bands round the neck and the arms, with a seam under them.
   float w1=.058+style.y*.012;if(d<w1){c=C[2];float in2=smoothstep(.016,.019,d)*smoothstep(w1-.016,w1-.019,d);if(style.y>.5)c=mix(c,C[1],in2);else c=mix(c,C[4],in2);}
   ao*=mix(.62,1.,smoothstep(0.,.030,d))*(1.-.30*exp(-pow((d-w1)/.006,2.)));
  }else if(R.z>4.02){float rib=sin((atan(R.x/.70,(R.y-.1)/.42))*150.);ao*=.90+.10*rib;c*=.96+.05*rib;ao*=1.-.35*exp(-pow((R.z-4.02)/.012,2.));fuzz=.5;}
  if(fine){vec2 uv;vec4 k;if(mat==3){uv=wrapAt(vec2(R.x/.62,(R.y-.1)/.42),Rx.xy/vec2(.62,.42),Ry.xy/vec2(.62,.42),(5.80-R.z)/1.85,-Rx.z/1.85,-Ry.z/1.85,1.,dx,dy);k=tileAt(clothT,uv,dx,dy,vec4(0.,0.,.5,.5));}
   else{float s=R.x<0.?-1.:1.;uv=wrapAt(vec2((abs(R.x)-.40)/.36,(R.y-.10)/.40),Rx.xy*vec2(s,1.)/vec2(.36,.40),Ry.xy*vec2(s,1.)/vec2(.36,.40),(4.16-R.z)/1.76,-Rx.z/1.76,-Ry.z/1.76,1.,dx,dy);k=tileAt(clothT,vec2(uv.x*.5+(s>0.?.5:0.),uv.y),dx*vec2(.5,1.),dy*vec2(.5,1.),vec4(.5,0.,.5,.5));dx.x*=.5;dy.x*=.5;}
   n=lean(n,(k.xy*2.-1.)*1.25,dx,dy);ao*=min(1.12,k.z*1.36);}
 }else if(mat==5||mat==6){
  // Shoes: panels, laces, stitches and tread come from one picture every pair shares. The colors are his own.
  vec3 q=vec3(abs(R.x),R.y,R.z);float s=R.x<0.?-1.:1.;vec4 k;vec3 m;
  if(mat==5){vec2 xy=vec2(q.x-.725,q.z-.14),X=vec2(Rx.x*s,Rx.z),Y=vec2(Ry.x*s,Ry.z);float d=dot(xy,xy)+1e-6,a=atan(xy.y,xy.x);if(a<-1.77)a+=6.28319;vec2 g=vec2(-xy.y,xy.x)/d/3.6416;dx=vec2(Rx.y/1.30,dot(g,X));dy=vec2(Ry.y/1.30,dot(g,Y));vec2 uv=vec2((q.y+.36)/1.30,(a+.25)/3.6416);k=tileAt(shoeT,uv,dx,dy,vec4(0.,0.,.5,.8));m=tileAt(shoeT,uv,dx,dy,vec4(.5,0.,.5,.8)).rgb;
   vec3 lace=dot(C[5],vec3(.33))>.45?mix(C[5],vec3(1.),.4):vec3(.93,.92,.9);c=mix(C[5],C[6],smoothstep(.75,.9,m.r));c=mix(c,mix(C[5],C[6],.22)*.92,smoothstep(.2,.34,m.r)*(1.-smoothstep(.75,.9,m.r)));c=mix(c,mix(C[5],C[6],.55)*.62,smoothstep(.35,.6,m.g));c=mix(c,lace,smoothstep(.4,.6,m.b));shine=mix(.030,.05,smoothstep(.2,.8,m.r));rough=mix(.62,.34,smoothstep(.2,.8,m.r));fuzz=.3*(1.-m.r);if(q.z>.60)ao*=.85;}
  else{vec2 uv=wrapAt(vec2((q.x-.728)/.19,(q.y-.285)/.62),Rx.xy*vec2(s,1.)/vec2(.19,.62),Ry.xy*vec2(s,1.)/vec2(.19,.62),(q.z+.02)/.20,Rx.z/.20,Ry.z/.20,1.,dx,dy);k=tileAt(shoeT,uv,dx,dy,vec4(0.,.8,.5,.2));m=tileAt(shoeT,uv,dx,dy,vec4(.5,.8,.5,.2)).rgb;c=C[7];c=mix(c,mix(C[6],vec3(dot(C[6],vec3(.33))),.15)*.86,smoothstep(.4,.6,m.r));c=mix(c,mix(C[7],C[6],.8),smoothstep(.3,.6,m.g));shine=.045;rough=.42;}
  if(fine)n=lean(n,(k.xy*2.-1.)*1.1,dx,dy);ao*=min(1.1,k.z*1.36);
 }else if(mat==7){
  // A tee, a hoodie, a suit jacket or a referee's shirt on the same cut.
  cloth=.9;fuzz=1.;float k=wear.x,neck=neckAt(R,3.);if(arm&&limb>wear.y)discard;if(k<2.5&&R.z>5.54-.35*step(.02,R.y)*max(0.,.30-abs(R.x)))if(abs(R.x)<.3&&R.y>.02&&R.z>5.60+.2*abs(R.x))discard;c=C[12];float x=abs(R.x);bool chest=R.y>.05;
  if(k<1.5){if(neck<.05&&R.z>5.3)c=mix(C[13],C[12],.25);if(arm&&limb>wear.y-.05)c*=.86;}
  else if(k<2.5){if(neck<.09&&R.z>5.3)c*=.72;if(chest&&x<.36&&R.z<4.32&&R.z>3.86)c*=x>.335||R.z>4.30?.6:.93;if(chest&&abs(x-.07)<.010&&R.z>4.95&&R.z<5.5)c=vec3(.92);if(arm&&limb>1.86||R.z<3.72){float rib=sin((R.x+R.y)*210.);c*=.84;ao*=.92+.08*rib;}}
  else if(k<3.5){fuzz=.5;if(chest){float open=(R.z-4.45)*.27;if(R.z>4.45&&x<open){c=C[13];float knot=.026+.026*smoothstep(5.4,4.6,R.z);if(x<knot)c=C[10];if(R.z>5.42)c=C[13]*.95;}else if(R.z>4.45&&x<open+.10-.02*step(5.05,R.z)*step(R.z,5.1))c=C[12]*1.4+.01;else if(x<.012&&R.z<4.45)c=C[12]*.4;if(R.z<4.45&&abs(R.z-4.3)<.018&&x<.03)c=C[12]*.3;if(R.x<-.2&&R.x>-.36&&abs(R.z-5.0)<.012)c=C[13];}if(arm&&limb>1.93)c=C[13];}
  // Red wool, white fur, a black belt and a brass buckle.
  else if(k>4.5){float wool=texture(grainT,R.xz*2.1+R.y).b,fur=.80+.32*wool,trim=0.;if(arm)trim=step(1.68,limb);else{trim=max(step(R.z,3.73),step(neck,.10)*step(5.2,R.z));if(chest&&x<.075)trim=1.;}c*=.88+.2*wool;if(trim>.5){c=C[13]*fur;rough=.9;}if(!arm&&abs(R.z-4.02)<.085){c=vec3(.035);shine=.05;rough=.4;cloth=.1;fuzz=0.;if(chest){float bx=abs(R.x),bz=abs(R.z-4.02);if(bx<.15&&bz<.12&&(bx>.095||bz>.055))c=vec3(.86,.62,.18);}}}
  else{float s=step(.5,fract(R.x*6.2+.25));if(!arm)c=mix(vec3(.06),vec3(.9),s);else c=mix(vec3(.06),vec3(.9),step(.5,fract((R.x*.68-R.z*.73)*6.2)));if(neck<.05&&R.z>5.3)c=vec3(.05);}
  if(fine&&k<4.6){vec4 q;if(arm){float s=R.x<0.?-1.:1.;vec3 p=vec3(abs(R.x),R.yz)-vec3(.62,.02,5.33),X=vec3(Rx.x*s,Rx.yz),Y=vec3(Ry.x*s,Ry.yz);const vec3 e1=vec3(.732,0.,.681),e2=vec3(.028,-.999,-.030),ax=vec3(.680,.041,-.732);vec2 uv=wrapAt(vec2(dot(p,e1),dot(p,e2)),vec2(dot(X,e1),dot(X,e2)),vec2(dot(Y,e1),dot(Y,e2)),dot(p,ax)/1.9545,dot(X,ax)/1.9545,dot(Y,ax)/1.9545,1.,dx,dy);q=tileAt(clothT,uv,dx,dy,vec4(.75,.5,.25,.5));}
   else{vec2 uv=wrapAt(vec2(R.x/.70,(R.y-.1)/.45),Rx.xy/vec2(.70,.45),Ry.xy/vec2(.70,.45),(5.86-R.z)/2.31,-Rx.z/2.31,-Ry.z/2.31,1.,dx,dy);q=tileAt(clothT,uv,dx,dy,vec4(0.,.5,.5,.5));}
   n=lean(n,(q.xy*2.-1.)*(k>2.5&&k<3.5?.6:1.3),dx,dy);ao*=min(1.12,q.z*1.36);}
 }else{cloth=.9;fuzz=.9;c=C[14];if(wear.z>2.5){if(R.z<1.44){c=vec3(.045);cloth=.1;shine=.05;rough=.45;fuzz=0.;}else if(R.z<1.62)c=C[13]*(.80+.32*texture(grainT,R.xz*2.1).b);}else if(wear.z>1.5){float s=abs(R.y-.06);if(abs(R.x)>.42&&s<.03)c=C[13];if(R.z<.42)c*=.86;}else if(abs(abs(R.x)-mix(.47,.72,smoothstep(3.,.3,R.z)))<.008&&R.y>.15)c*=.75;
  if(fine){float s=R.x<0.?-1.:1.;vec2 uv=wrapAt(vec2((abs(R.x)-.52)/.30,(R.y-.08)/.36),Rx.xy*vec2(s,1.)/vec2(.30,.36),Ry.xy*vec2(s,1.)/vec2(.30,.36),(3.72-R.z)/3.60,-Rx.z/3.60,-Ry.z/3.60,1.,dx,dy);vec4 q=tileAt(clothT,uv,dx,dy,vec4(.5,.5,.25,.5));n=lean(n,(q.xy*2.-1.)*(wear.z<1.5?.7:1.2),dx,dy);ao*=min(1.12,q.z*1.36);}}
 if(skin>.5){float l=dot(c,vec3(.33));c=mix(vec3(l),c,.80)*mix(.66,.92,smoothstep(.12,.62,l));}
 // Up close: the knit of a jersey, or pores.
 if(mode==0&&far<13.&&mat!=2){float near=smoothstep(13.,5.,far);if(cloth>.15&&skin<.5){vec2 p=vec2((abs(n.x)>.7?R.y:R.x),R.z)*(mat==3||mat==4?11.:16.),px=dFdx(p),py=dFdy(p);vec4 t=textureGrad(fiberT,p,px,py);n=lean(n,(t.xy*2.-1.)*.55*near,px,py);}
  else if(skin>.5){vec2 p=vec2(R.x+R.y*.8,R.z)*7.5,px=dFdx(p),py=dFdy(p);vec4 t=textureGrad(fiberT,p,px,py);n=lean(n,(t.zw*2.-1.)*.30*near,px,py);}}
 float lit=lightAt(W,soft),ng=dot(soft,KEY),nl=dot(n,KEY);lit=mix(lit,1.,smoothstep(.1,-.35,ng)*.5);float nv=max(.03,dot(n,v)),shadow=mix(.24,1.,lit);
 vec3 hf=normalize(KEY+v);float nh=max(0.,dot(n,hf)),vh=max(0.,dot(hf,v)),fres=pow(1.-vh,5.);vec3 d;
 if(skin>.5){// Light goes a little way into skin and comes out red, so red sees the smooth shape and blue sees every pore.
  float r1=max(0.,(ng+.34)/1.34),g1=max(0.,(mix(ng,nl,.55)+.18)/1.18),b1=max(0.,(nl+.09)/1.09);d=vec3(r1*sqrt(r1)*1.04,g1*g1*.3+g1*.72,b1*b1*.35+b1*.66)*mix(vec3(.34,.22,.20),vec3(1.),shadow);}
 else{float w1=max(0.,(nl+.10*cloth)/(1.+.10*cloth));d=vec3(w1)*shadow;}
 float back=max(0.,dot(n,BACK));vec3 crease=mix(vec3(ao),pow(vec3(max(ao,.02)),vec3(.72,1.05,1.15)),skin);
 vec3 col=c*(around(n)*crease*.92+sun*d*mix(vec3(1.),crease,.45)*1.02+(glow*.40+sky*.12)*back*ao);
 // Two shines at once: a wide soft one and, on wet skin, a tight one on top of it.
 float a1=rough*rough;a1*=a1;float D=a1/(3.14159*pow(nh*nh*(a1-1.)+1.,2.)),F=shine+(1.-shine)*fres,G=.25/max(.08,mix(max(0.,nl)*nv,1.,.35));vec3 spec=sun*min(4.,D*G)*F*max(0.,nl)*lit;
 float beads=skin*wet*(.55+.75*grain.g);if(beads>0.){float a2=.055;float D2=a2*a2/(3.14159*pow(nh*nh*(a2*a2-1.)+1.,2.));spec+=sun*min(6.,D2*G)*(.022+fres)*max(0.,nl)*lit*beads*.9;}
 float edge=pow(1.-nv,4.);vec3 r2=reflect(-v,n);spec+=seen(r2,rough)*(shine+edge*.32*(1.-rough*.55))*ao*(skin>.5?.75+.8*wet:mat==2?2.2:1.);col+=spec*mix(1.,ao,.6);
 vec3 h2=normalize(BACK+v);col+=(glow*.55+sky*.4)*pow(max(0.,dot(n,h2)),skin>.5?20.+26.*wet:16.)*(shine*4.+.06*fuzz)*ao;
 // Cloth catches light along its edges, the way a peach does.
 float rim=pow(1.-nv,3.);col+=c*(around(n)*.9+sun*.5*max(0.,ng+.3))*fuzz*rim*.55*ao+(glow*.26+sky*.13)*rim*ao*(mat==2?0.:1.);
 if(in1<1.)col*=in1;
 col=film(max(col,0.));
 if(fire>0.){float lick=.5+.5*sin(W.z*7.-time*13.+W.x*5.);col+=vec3(1.,.42,.06)*fire*(rim*1.7+.14*lick);}
 if(shade>0.)col=mix(col,glow*rim*2.6+vec3(1.)*rim*rim*.9+c*.004,shade);
 float a=alpha;if(mode==2)a*=clamp(1.+W.z/6.5,0.,1.);o=vec4(col*a,a);}`;
// ---- hair ----
// Layers of the scalp, each a little further out and a little emptier than the one before, so short hair, curls and an
// afro have real depth. `hair` is how far it stands up, how far out at the sides, the cut, and how dark the scalp is.
export const HAIR_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 r;layout(location=3) in vec4 extra;layout(location=4) in vec4 bi;layout(location=5) in vec4 bw;
uniform mat4 m;uniform highp vec4 B[${BONES*3}];uniform vec4 hair,beard;uniform vec3 sway;uniform float layers,line,time;uniform highp int mode;out vec3 N,W,R,Q;out float T;out float ao;
${SKIN}${HAIRLINE}
${JAW}
void main(){float t=(float(gl_InstanceID)+1.)/layers;if(hair.z>2.5&&hair.z<4.5&&beard.x<.5)t=mix(hair.z<3.5?.35:.12,1.,t);R=r;T=t;float up=smoothstep(6.36,6.62,r.z),head=hairAt(r,line),tall=mix(hair.y,hair.x,up);
 float cut=hair.z;vec3 dir=normalize(n*vec3(1.,1.,1.)+vec3(0.,0.,cut>2.5&&cut<3.5?.6*up:0.));vec3 q=p+dir*tall*t;
 if(cut>2.5&&cut<3.5){float top=6.74+hair.x;q.z=min(q.z,top);}
 if(beard.x>.5){q=p+n*beard.y*t;}Q=q;
 ivec4 b=ivec4(bi*255.+.5);mat4x3 M=bone(b.x)*bw.x+bone(b.y)*bw.y+bone(b.z)*bw.z+bone(b.w)*bw.w;vec3 P=M*vec4(q,1.);if(cut>3.5&&cut<4.5||cut>7.5)P.xy-=sway.xy*t*.25;N=mat3(M)*dir;ao=extra.x;if(mode==2){P.z=-P.z;N.z=-N.z;}W=P;gl_Position=m*vec4(P,1.);}`;
export const HAIR_F=`#version 300 es
precision highp float;precision highp int;in vec3 N,W,R,Q;in float T,ao;uniform vec3 eye,glow,C[${COLORS.length}],sun,sky;uniform vec4 hair,beard,style;uniform float alpha,shade,fire,layers,line;uniform highp int mode;out vec4 o;
${NOISE}${HAIRLINE}${JAW}${LIGHT}
void main(){bool head=beard.x<.5;float ragged=(ns(R*70.)-.5)*.014,G=head?hairAt(R+vec3(0.,0.,ragged),line):0.,J=head?0.:jawAt(R+vec3(0.,0.,ragged*.6),beard.x);if(max(G,J)<.05)discard;if(style.w>.5&&head&&R.z<6.565+.10*(R.y-.2)&&R.z>6.475+.10*(R.y-.2))discard;
 float cut=hair.z,k;vec3 q=R*vec3(1.,1.,1.);
 if(!head){k=hash(floor(q*150.))*.55+ns(q*60.)*.45;if(k<T*.86+.10*(1.-J)||J<.3+.4*T)discard;}
 else{float edge=smoothstep(.25,.9,G);
  if(cut<1.5)k=hash(floor(q*170.));
  else if(cut<2.5)k=hash(floor(q*125.))*.45+ns(q*48.)*.65;
  else if(cut<3.5)k=T<.62?1.:.62+ns(Q*34.)*.55-(T-.6)*.35;
  else if(cut<4.5){float lump=ns(Q*17.)*.6+ns(Q*41.)*.4;k=T<.6?1.:.70+lump*.72-(T-.6)*.55;}
  else if(cut<5.5){vec2 c0=vec2(0.,.06);float d=length((q.xy-c0)*vec2(1.,.8)),w=.5+.5*sin(d*95.+(6.7-q.z)*38.+ns(q*9.)*3.);k=.25+.62*w+.18*hash(floor(q*150.));}
  else if(cut<6.5){float x=q.x*1.15+(q.y<.1?0.:0.),l=abs(fract(x*15.+.5)-.5)*2.,braid=.5+.5*sin(q.y*95.+(6.7-q.z)*80.+step(.5,fract(x*7.5))*3.);k=smoothstep(.10,.42,1.-l)*(.72+.35*braid);}
  else if(cut<7.5){float lump=ns(Q*26.)*.7+ns(Q*60.)*.3;k=.30+lump*.95;}
  else k=.4+ns(q*vec3(60.,22.,9.))*.6;
  k*=mix(.35,1.,edge);if(k<T)discard;}
 vec3 n=normalize(N+(vec3(ns(q*46.),ns(q*46.+9.),ns(q*46.+17.))-.5)*1.1),v=normalize(eye-W);float pale=smoothstep(.45,.85,dot(C[9],vec3(.333)));vec3 c=C[9]*mix(.40+.75*T,.86+.22*T,pale)*(.8+.35*k);float lit=lightAt(W,n),d=max(0.,dot(n,KEY)*.62+.38)*mix(.35,1.,lit),rim=pow(1.-max(0.,dot(n,v)),3.);
 vec3 h=normalize(KEY+v);vec3 col=c*(around(n)*mix(.35,1.,max(T,pale*.85))*mix(mix(.5,.9,pale),1.,ao)+sun*d*d*.95)+(sun*.10+C[9]*.4)*pow(max(0.,dot(n,h)),14.)*.5*T+(glow*.16+sky*.06)*rim;
 if(fire>0.)col+=vec3(1.,.42,.06)*fire*rim*1.2;if(shade>0.)col=mix(col,glow*rim*2.2+vec3(1.)*rim*rim*.6,shade);float a=alpha;if(mode==2)a*=clamp(1.+W.z/6.5,0.,1.);o=vec4(col*a,a);}`;
// Only how far things are from the lamp. Shadows are read off this.
export const DEPTH_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=4) in vec4 bi;layout(location=5) in vec4 bw;uniform mat4 m;uniform highp vec4 B[${BONES*3}];
${SKIN}
void main(){ivec4 b=ivec4(bi*255.+.5);mat4x3 M=bone(b.x)*bw.x+bone(b.y)*bw.y+bone(b.z)*bw.z+bone(b.w)*bw.w;gl_Position=m*vec4(M*vec4(p,1.),1.);}`;
export const DEPTH_F=`#version 300 es
precision lowp float;void main(){}`;
