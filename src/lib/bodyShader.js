// How a player is drawn: skin, cloth, shoes, eyes, a face and hair, all lit the same way. See man.js for the body and
// skeleton.js for what moves it. `R` is always the point on the body standing still, so everything painted on him stays put.
import {BONES} from './skeleton.js';
import {FACE,HEAD} from './man.js';
const v3=list=>'vec3('+list.map(n=>Number(n).toFixed(4)).join(',')+')',f=n=>Number(n).toFixed(4);
export const COLORS=['skin','main','trim','shorts','shortsTrim','shoe','accent','sole','sock','hair','band','sleeve','top','topTrim','pants','eye'];
const SKIN=`mat4x3 bone(int i){int k=i*3;return mat4x3(vec3(B[k].x,B[k+1].x,B[k+2].x),vec3(B[k].y,B[k+1].y,B[k+2].y),vec3(B[k].z,B[k+1].z,B[k+2].z),vec3(B[k].w,B[k+1].w,B[k+2].w));}`;
const EDGES=`
// How far inside the neck and the armholes of the jersey a point is. Both the shirt and the skin under it use these.
float neckAt(vec3 r,float style){float x=abs(r.x)/.30;float front=style<.5?5.40+.29*pow(x,2.1):style<1.5?5.17+.52*pow(x,1.15):style<2.5?5.28+.41*pow(x,3.2):5.42+.26*x*x;float zn=r.y>.02?front:5.61+.10*x*x;return max(abs(r.x)-.30,zn-r.z);}
float holeAt(vec3 r){if(r.z<4.8)return 1.;float z=r.z,w=z<4.89?mix(.92,.735,(z-4.8)/.09):z<4.99?mix(.735,.625,(z-4.89)/.1):z<5.11?mix(.625,.565,(z-4.99)/.12):z<5.29?mix(.565,.53,(z-5.11)/.18):z<5.5?.53:mix(.53,.55,(z-5.5)/.2);return w-abs(r.x);}`;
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
// Light that comes from everywhere: the roof above, the warm floor below.
vec3 around(vec3 n){float up=.5+.5*n.z;return mix(sky*vec3(.62,.50,.42)*.62,sky,up);}`;
export const BODY_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec3 r;layout(location=3) in vec4 extra;layout(location=4) in vec4 bi;layout(location=5) in vec4 bw;
uniform mat4 m;uniform highp vec4 B[${BONES*3}];uniform highp int mode;uniform float time;uniform vec4 gear,wear;uniform vec3 sway;
out vec3 N,W,R;out vec4 E;flat out highp int mat;out float palm,front;
${SKIN}${EDGES}
void main(){
 mat=int(extra.y*255.+.5);float limb=extra.z*3.4;vec3 q=p;R=r;bool arm=abs(r.x)>.62&&r.z>3.3&&r.z<5.75;
 // Under clothes the skin is pulled in a little, and what is worn on the skin sits on top of it.
 if(mat==0){if(arm){if(wear.x>.5&&limb<wear.y+.12)q-=n*.03;else if(gear.x>.5&&r.x>0.&&limb>.28&&limb<1.86)q+=n*.010;else if(gear.y>.5&&r.x<0.&&limb>1.72&&limb<1.93)q+=n*.016;}
  else if(r.z<2.6&&r.z>.2){if(wear.z>.5)q-=n*.02;else if(r.z<gear.w)q+=n*.012*smoothstep(.0,.03,gear.w-r.z);else if(gear.z>.5&&(r.x>0.||gear.z>1.5)&&r.z<2.75&&r.z>1.45)q+=n*.011;}}
 // The one man here with a belly like that.
 if(mat==7&&wear.x>4.5){if(!arm){float b=exp(-pow((r.z-4.08)/.52,2.)),side=smoothstep(-.25,.35,r.y);q.y+=.46*b*side;q.x*=1.+.20*b;q.xy+=n.xy*.05*smoothstep(3.74,3.62,r.z);}else if(limb>1.66&&limb<1.93)q+=n*.045;}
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
uniform vec3 eye,glow,C[${COLORS.length}],sun,sky;uniform sampler2D face,kit;uniform float alpha,fire,time,shade,wet,line,blink;uniform vec4 gear,wear,style,hair;uniform vec2 gaze;uniform highp int mode;out vec4 o;
${EDGES}${NOISE}${HAIRLINE}${LIGHT}
// Round the body once, 0 to 1, with the middle of the chest at .5.
float around1(vec3 r,vec2 size,float mid){return .5-atan(r.x/size.x,(r.y-mid)/size.y)/6.28319;}
void main(){
 if(mode==1){o=vec4(0.,0.,0.,alpha);return;}
 vec3 n=normalize(N),v=normalize(eye-W);float in1=1.;if(!gl_FrontFacing==(mode!=2)){n=-n;in1=.42;}
 vec3 c=C[0];float rough=.5,shine=.0,cloth=0.,ao=mix(.25,1.,E.x),limb=E.y,skin=0.,sheen=0.;bool arm=E.z>.5;
 if(mat<2){
  skin=1.;shine=.034;rough=.52;
  // Skin is never one color: warmer where blood is close, lighter on the palms, a bit uneven everywhere.
  float un=ns(R*9.)*.6+ns(R*23.)*.4;c*=.93+.14*un;
  if(mat==1){
   vec2 uv=vec2(.5-R.x/${f(FACE.wide*2*HEAD.r[0])},(${f(HEAD.at[2]+FACE.top*HEAD.r[2])}-R.z)/${f((FACE.top-FACE.low)*HEAD.r[2])});vec4 t=texture(face,uv);float on=smoothstep(.24,.36,R.y+.1*(1.-abs(R.x)*4.))*smoothstep(.02,.30,front)*smoothstep(5.93,5.985,R.z)*t.a;c=mix(c,t.rgb*(.95+.10*un),on);
   float grows=hairAt(R,line);c=mix(c,C[9]*(.55+.3*un)+C[0]*.12,grows*hair.w*(1.-on*.35));shine=mix(.05,.02,grows);rough=mix(.44,.7,grows);
   if(gear.w<0.)discard;
   if(style.w>.5&&R.z>6.475+.10*(R.y-.2)&&R.z<6.565+.10*(R.y-.2)&&R.z>6.2){c=C[10];skin=0.;cloth=.5;shine=0.;}
  }else{
   c=mix(c,mix(c,vec3(.88,.66,.55),.62),palm);if(limb>2.45&&arm)c=mix(c,c*vec3(1.05,.93,.9),.6);
   if(!arm&&abs(R.z-2.22)<.16&&R.y>.15)c*=vec3(1.,.95,.93);
   if(arm&&wear.x<.5){if(gear.x>.5&&R.x>0.&&limb>.28&&limb<1.86){c=C[11];skin=0.;shine=.012;cloth=.25;rough=.6;}if(gear.y>.5&&R.x<0.&&limb>1.72&&limb<1.93){c=C[10];skin=0.;shine=0.;cloth=.5;}}
   else if(!arm&&wear.z<.5){float s=gear.w;if(R.z<s){c=C[8];skin=0.;shine=0.;cloth=.55;c*=.93+.07*sin(R.z*150.);if(R.z>s-.05)c*=.97;else if(R.z>s-.16&&R.z<s-.11)c=mix(c,C[2],.85);}
    else if(gear.z>.5&&(R.x>0.||gear.z>1.5)&&R.z<2.75&&R.z>1.45){c=C[11];skin=0.;shine=.012;cloth=.25;rough=.6;}}
   if(wear.w>.5){float d=min(neckAt(R,style.x),holeAt(R));if(abs(R.x)<.72&&R.z>4.3)ao*=.42+.58*smoothstep(.03,-.10,d);}
  }
 }else if(mat==2){
  // A real eye: it turns, and the lids come down over it.
  vec3 q=R-vec3(sign(R.x)*.1075,.398,6.3565);vec2 g=q.xz-vec2(gaze.x,gaze.y)*.02;float d=length(g*vec2(1.,1.04));c=vec3(.80,.77,.74);c=mix(c,vec3(.72,.42,.36),smoothstep(.028,.05,abs(q.x))*.35);
  float ring=smoothstep(.0182,.0166,d);c=mix(c,C[15]*(.65+.7*smoothstep(.0,.017,d))*(.85+.3*ns(vec3(atan(g.x,g.y)*5.,0.,1.))),ring);c=mix(c,C[15]*.25,ring*smoothstep(.0140,.0176,d));c=mix(c,vec3(.012),smoothstep(.0080,.0068,d));
  c*=.45+.55*smoothstep(.022,-.004,q.z);shine=.55;rough=.16;ao=1.;if(blink>0.&&q.z>.017-blink*.036){c=C[0]*.86;shine=.03;rough=.5;}
 }else if(mat==3){
  cloth=1.;float neck=neckAt(R,style.x),hole=holeAt(R);if(neck<0.||hole<0.)discard;
  vec4 t=texture(kit,vec2(around1(R,vec2(.62,.42),.1),(5.86-R.z)/3.55));c=t.rgb;float w1=.034+style.y*.02;
  if(neck<w1||hole<w1)c=C[2];if(style.y>.5){float a=min(neck,hole);if(a>w1&&a<w1+.016)c=C[1]*.8;if(a>w1+.016&&a<w1+.032)c=C[2];}
  if(R.z<4.13)c*=.7;ao*=mix(.72,1.,smoothstep(.0,.05,min(neck,hole)));
 }else if(mat==4){
  cloth=1.;vec4 t=texture(kit,vec2(around1(R,vec2(.70,.42),.1),(5.86-R.z)/3.55));c=t.rgb;if(R.z>4.055){c=C[4];ao*=.96;c*=.9+.1*sin(R.x*160.+R.y*160.);}ao*=mix(.55,1.,smoothstep(.02,.2,abs(R.x)+max(0.,R.z-3.3)));
 }else if(mat==5){
  // The upper: a toe, a tongue with laces, a stripe of its own and a heel.
  vec3 q=vec3(abs(R.x)-.728,R.y,R.z);float top=q.z-(.62-.62*q.y);c=C[5];shine=.05;rough=.42;float mesh=.5+.5*sin(q.y*190.)*sin(q.x*190.+q.z*120.);c*=.93+.07*mesh;
  float tongue=smoothstep(.062,.052,abs(q.x+.004))*step(.09,q.y)*step(q.y,.47)*step(.17,q.z);if(tongue>.5){c=mix(C[5]*.86,C[6],.12);float lace=step(.52,fract(q.y*14.+abs(q.x)*2.6))*step(.12,q.y);c=mix(c,dot(C[5],vec3(.33))>.6?C[6]*.9:vec3(.93,.92,.9),lace*.95);}
  else if(abs(abs(q.x+.004)-.07)<.011&&q.y>.09&&q.y<.47&&q.z>.17)c=C[6];
  float cup=smoothstep(-.10,-.13,q.y-.35*(q.z-.2));if(cup>.5)c=mix(C[6],C[5],.18);float swipe=(q.z-.17)-.42*(q.y-.02);if(abs(q.x)>.095&&q.y>-.06&&q.y<.36&&abs(swipe)<.026+.05*(q.y+.06))c=C[6];
  if(q.y>.66&&q.z<.20)c*=.9;if(q.z>.43&&q.y<.1)c=C[6]*.9;
 }else if(mat==6){c=C[7];shine=.06;rough=.4;if(R.z<.028)c=mix(C[6],vec3(.6),.25)*.8;else if(R.y<.06&&R.z>.05&&R.z<.105&&fract(R.y*16.)>.25)c=mix(C[7],C[6],.8);}
 else if(mat==7){
  // A tee, a hoodie, a suit jacket or a referee's shirt on the same cut.
  cloth=.85;float k=wear.x,neck=neckAt(R,3.);if(arm&&limb>wear.y)discard;if(k<2.5&&R.z>5.54-.35*step(.02,R.y)*max(0.,.30-abs(R.x)))if(abs(R.x)<.3&&R.y>.02&&R.z>5.60+.2*abs(R.x))discard;c=C[12];float x=abs(R.x);bool front=R.y>.05;
  if(k<1.5){if(neck<.05&&R.z>5.3)c=C[13];if(arm&&limb>wear.y-.05)c=mix(c,c*.8,.7);}
  else if(k<2.5){if(neck<.09&&R.z>5.3)c*=.72;if(front&&x<.36&&R.z<4.32&&R.z>3.86)c*=x>.335||R.z>4.30?.6:.93;if(front&&abs(x-.07)<.010&&R.z>4.95&&R.z<5.5)c=vec3(.92);if(arm&&limb>1.86||R.z<3.72)c*=.84;}
  else if(k<3.5){if(front){float open=(R.z-4.45)*.27;if(R.z>4.45&&x<open){c=C[13];float knot=.026+.026*smoothstep(5.4,4.6,R.z);if(x<knot)c=C[10];if(R.z>5.42)c=C[13]*.95;}else if(R.z>4.45&&x<open+.10-.02*step(5.05,R.z)*step(R.z,5.1))c=C[12]*1.4+.01;else if(x<.012&&R.z<4.45)c=C[12]*.4;if(R.z<4.45&&abs(R.z-4.3)<.018&&x<.03)c=C[12]*.3;if(R.x<-.2&&R.x>-.36&&abs(R.z-5.0)<.012)c=C[13];}if(arm&&limb>1.93)c=C[13];}
  // Red wool, white fur, a black belt and a brass buckle.
  else if(k>4.5){float fur=.86+.20*ns(R*26.),trim=0.;if(arm)trim=step(1.68,limb);else{trim=max(step(R.z,3.73),step(neck,.10)*step(5.2,R.z));if(front&&x<.075)trim=1.;}c*=.90+.12*ns(R*9.);if(trim>.5){c=C[13]*fur;rough=.9;}if(!arm&&abs(R.z-4.02)<.085){c=vec3(.035);shine=.05;rough=.4;cloth=.1;if(front){float bx=abs(R.x),bz=abs(R.z-4.02);if(bx<.15&&bz<.12&&(bx>.095||bz>.055))c=vec3(.86,.62,.18);}}}
  else{float s=step(.5,fract(R.x*6.2+.25));if(!arm)c=mix(vec3(.06),vec3(.9),s);else c=mix(vec3(.06),vec3(.9),step(.5,fract((R.x*.68-R.z*.73)*6.2)));if(neck<.05&&R.z>5.3)c=vec3(.05);}
 }else{cloth=.85;c=C[14];if(wear.z>2.5){if(R.z<1.44){c=vec3(.045);cloth=.1;shine=.05;rough=.45;}else if(R.z<1.62)c=C[13]*(.86+.20*ns(R*26.));}else if(wear.z>1.5){float s=abs(R.y-.06);if(abs(R.x)>.42&&s<.03)c=C[13];if(R.z<.42)c*=.86;}else if(abs(abs(R.x)-mix(.47,.72,smoothstep(3.,.3,R.z)))<.008&&R.y>.15)c*=.75;}
 // Folds in the cloth: long and soft, pulled along the body. They bend the light, not the shape.
 float far=length(eye-W);
 if(cloth>0.){vec3 q=vec3(R.x*4.6+R.y*2.,R.y*4.6-R.x*1.5,R.z*1.55+.35*sin(R.x*5.));if(mat==4||mat==8)q=vec3(R.x*5.4,R.y*5.4,R.z*.95);float e=.16,a=ns(q)*.65+ns(q*2.3+4.)*.35,dx=ns(q+vec3(e,0,0))*.65+ns((q+vec3(e,0,0))*2.3+4.)*.35-a,dz=ns(q+vec3(0,0,e))*.65+ns((q+vec3(0,0,e))*2.3+4.)*.35-a;vec3 side=normalize(cross(n,vec3(0.,0.,1.)+vec3(.001)));n=normalize(n-cloth*(side*dx*1.5+vec3(0,0,1)*dz*.8));ao*=.9+.16*a;sheen=.10*cloth;rough=.85;
  if(far<11.&&mat!=8){float weave=sin(R.x*330.)*sin(R.z*330.+R.y*330.);c*=1.+.05*weave*smoothstep(11.,5.,far);}}
 else if(mat==0&&far<9.){float a=ns(R*70.);n=normalize(n+(a-.5)*.10);}
 float lit=lightAt(W,n),nl=dot(n,KEY),wrap=skin>.5?.28:.10,d=max(0.,(nl+wrap)/(1.+wrap));lit=mix(lit,1.,smoothstep(.1,-.35,nl)*.5);d*=mix(.32,1.,lit);
 float d2=max(0.,dot(n,BACK));vec3 h=normalize(KEY+v);float nv=max(.02,dot(n,v)),nh=max(0.,dot(n,h)),a2=rough*rough;a2*=a2;float D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)),F=shine+(1.-shine)*pow(1.-max(0.,dot(h,v)),5.);
 vec3 hot=vec3(1.);if(skin>.5){// Light travels a little way under skin, so the edge of a shadow glows red.
  float edge=smoothstep(.0,.34,d)*smoothstep(.75,.2,d);hot+=vec3(.42,.06,.0)*edge*.55;}
 vec3 col=c*(around(n)*ao*.98+sun*d*hot*.94*mix(1.,ao,.35)+(glow*.34+sky*.10)*d2*ao);
 float wetK=skin*wet;col+=sun*min(3.,D*F)*(shine>0.?1.:0.)*max(0.,nl)*lit*(.5+1.7*wetK)*mix(1.,ao,.6);
 vec3 h2=normalize(BACK+v);float s2=pow(max(0.,dot(n,h2)),skin>.5?18.+30.*wetK:24.);col+=(glow*.5+sky*.35)*s2*shine*mix(3.,7.,wetK)*ao;
 float rim=pow(1.-nv,3.4);col+=(glow*.30+sky*.16)*rim*ao*(mat==2?0.:1.)+c*sheen*rim*2.;
 if(in1<1.)col*=in1;
 col=mix(col,1.-exp(-col*1.28),.62);col=mix(col,col*col*(3.-2.*min(col,vec3(1.))),.22);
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
