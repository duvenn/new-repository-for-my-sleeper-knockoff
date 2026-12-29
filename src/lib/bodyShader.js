// How a player is drawn: skin, cloth, shoes, hair and a face, all lit the same way. See body.js for the mesh.
import {BONES,FACE,HEAD,MATS} from './body.js';
const v3=list=>'vec3('+list.map(n=>Number(n).toFixed(4)).join(',')+')',f=n=>Number(n).toFixed(4);
const SHARED=`const vec3 HC=${v3(HEAD.at)},HR=${v3(HEAD.r)};
float grain(vec3 q){return sin(q.x*1.7+sin(q.y*2.3))*sin(q.y*1.9+sin(q.z*1.6))*sin(q.z*2.1+sin(q.x*2.7));}
// Where hair grows, 0 to 1: a hairline in front, a line around the ears, and down to the neck at the back.
float hairAt(vec3 d,float line){float side=smoothstep(.92,.25,abs(d.x)),front=smoothstep(-.2,.55,d.y),low=mix(-.42,mix(.12,line-.16*d.x*d.x,side),front),burn=smoothstep(.12,.0,abs(d.y-.12))*smoothstep(.7,.85,abs(d.x))*.32;return smoothstep(low-burn-.05,low-burn+.05,d.z);}`;
// shape: width of the head, jaw, nose, chin. hair: how far it stands up, how far out at the sides, the cut, the hairline.
// Cuts: 0 none, 1 buzz, 2 short, 3 high top, 4 afro, 5 waves, 6 cornrows, 7 locs, 8 long.
// gear: headband, knee pad, wristband, shirt hangs loose. sway: which way loose cloth trails, in feet.
export const BODY_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec3 n;layout(location=2) in vec4 k;
uniform mat4 m;uniform highp vec4 B[${BONES*3}];uniform highp int mode;uniform float bulk,time;uniform vec4 shape,hair,gear;uniform vec3 sway;
out vec3 N,W,R;flat out highp int mat;
${SHARED}
void main(){
 mat=int(k.w+.5);vec3 q=p,nn=n;float share=k.z;
 // Where the neck meets the shoulders two shapes cross. Lighting them the same there hides the line.
 if(mat<2&&p.z>5.2&&p.z<5.8&&abs(p.x)<.5){float w=smoothstep(5.2,5.36,p.z)*smoothstep(5.8,5.6,p.z);nn=normalize(mix(n,normalize(vec3(p.x*2.1,p.y*2.3,mix(.62,.12,smoothstep(5.36,5.62,p.z)))),w));}vec4 r0,r1,r2;
 if(mat==5||mat==9||mat==10||mat==12||mat==14){
  share=0.;vec3 d=(p-HC)/HR;float low=smoothstep(.05,-.95,d.z);
  if(mat==5)q.y+=k.z*.25*shape.z;
  if(mat==9){float up=smoothstep(-.05,.85,d.z),t=mix(hair.y,hair.x,up),lump=grain(d*(hair.z>3.5&&hair.z<4.5?7.:11.));t*=1.+(hair.z>5.5?.05:.13)*lump;t*=smoothstep(-.35,.55,hairAt(d,hair.w)*1.2-.1);if(hair.z<.5)t=-.05;q+=n*t;if(hair.z>2.5&&hair.z<3.5){float top=HC.z+HR.z+hair.x*.86;q.z=min(q.z,top+lump*.006);q.xy=mix(q.xy,HC.xy+(q.xy-HC.xy)*1.06,up);}}
  q.x*=shape.x*(1.+(shape.y-1.)*low);if(d.z<-.3)q.z-=(shape.w-1.)*.3*smoothstep(-.3,-1.,d.z)*step(0.,d.y);
  if(mat==10&&gear.x<.5||mat==12&&(hair.z<6.5||hair.z>8.5)||mat==9&&hair.z<.5)q=HC;
 }else{
  float thick=mat==3||mat==8||mat==4?0.:bulk;if(mat==0&&p.z<3.1&&abs(p.x)>.55)thick*=.3;q+=n*thick;
  // Trousers: the wide legs of the shorts come in, and there is cloth all the way down.
  if(gear.w>.5&&mat==2){vec2 c=vec2(sign(p.x)*.315,0.);float s=smoothstep(3.2,2.1,p.z);if(abs(p.x)>.02)q.xy=c+(q.xy-c)*mix(1.,.63,s);}
  if(gear.w>.5&&(mat==0||mat==11||mat==4)&&p.z<2.4&&p.z>.4&&abs(p.x)<.6)q.xy+=n.xy*mix(.075,.03,smoothstep(.7,2.2,p.z));
  if(mat==13&&gear.z<.5)q-=n*.03;if(mat==11&&gear.y>.5)q+=n*.012;
  if(mat==1){float loose=smoothstep(4.6,3.75,p.z);q+=n*(.012+.016*loose*sin(p.x*9.+p.z*5.));}
 }
 int a=int(k.x+.5)*3,b=int(k.y+.5)*3;r0=mix(B[a],B[b],share);r1=mix(B[a+1],B[b+1],share);r2=mix(B[a+2],B[b+2],share);
 vec4 h=vec4(q,1.);vec3 P=vec3(dot(r0,h),dot(r1,h),dot(r2,h));N=vec3(dot(r0.xyz,nn),dot(r1.xyz,nn),dot(r2.xyz,nn));
 // Loose cloth trails behind him and flaps a little.
 if(mat==2){float hem=smoothstep(3.1,2.1,p.z);hem*=hem;P.xy-=sway.xy*hem*(1.+.35*sin(time*13.+p.y*7.+p.x*5.));P.z+=length(sway.xy)*hem*.25;}
 else if(mat==1){float hem=smoothstep(4.7,3.8,p.z)*.3;P.xy-=sway.xy*hem;}
 else if(mat==12){float hang=smoothstep(6.4,5.5,p.z);P.xy-=sway.xy*hang*1.3;P.z+=length(sway.xy)*hang*.35;}
 if(mode==1){P.xy-=vec2(.34,-.24)*P.z;P.z=.035;}if(mode==2){P.z=-P.z;N.z=-N.z;}
 W=P;R=p;gl_Position=m*vec4(P,1.);}`;
export const BODY_F=`#version 300 es
precision highp float;in vec3 N,W,R;flat in highp int mat;
uniform vec3 eye,glow,C[${MATS}],sun,sky;uniform sampler2D face,shirt;uniform float alpha,fire,time,hasFace,shade,beard,kitStyle;uniform vec4 hair,gear;uniform highp int mode;out vec4 o;
${SHARED}
void main(){
 if(mode==1){o=vec4(0.,0.,0.,alpha);return;}
 vec3 c=C[mat],n=normalize(N),v=normalize(eye-W);if(dot(n,v)<0.)n=-n;float baked=0.,cloth=0.,gloss=0.,dark=1.;
 if(mat==5||mat==9){
  vec3 d=(R-HC)/HR;vec2 uv=vec2(.5-d.x/${f(FACE.wide*2)},(${f(FACE.top)}-d.z)/${f(FACE.top-FACE.low)});vec4 t=texture(face,uv);float grows=hairAt(d,hair.w);
  if(mat==5){
   vec3 skin=C[0],mane=C[9];float shadow=hair.z<.5?.0:hair.z<1.5?.72:1.;c=mix(skin,mane,grows*shadow);
   float jaw=smoothstep(-.16,-.36,d.z)*smoothstep(-.12,.12,d.y)*smoothstep(-1.15,-.9,d.z);c=mix(c,mane*1.15,jaw*beard*.82);
   float front=smoothstep(.12,.5,d.y+.12*(1.-abs(d.x)))*t.a*hasFace;c=mix(c,t.rgb,front);baked=front;gloss=.1;dark=1.-.35*smoothstep(-.7,-1.,d.z)*(1.-front);
  }else{
   if(grows<.3)discard;float cut=hair.z;vec3 q=d*14.;float w=grain(q)*.5+.5;c=C[9];
   if(cut>4.5&&cut<5.5)w=.5+.5*sin(length(d.xy)*34.+d.z*9.+grain(d*4.)*1.5);
   else if(cut>5.5&&cut<6.5){float line=abs(fract(d.x*4.+.5)-.5)*2.;w=smoothstep(.12,.42,1.-line)*(.7+.3*sin(d.y*30.+d.z*22.));c=mix(mix(C[0],C[9],.45),C[9],smoothstep(.08,.24,1.-line));}
   else if(cut>7.5)w=.5+.3*sin(d.x*52.+grain(d*5.)*2.);
   c*=.62+.6*w;float front=smoothstep(.35,.7,d.y)*t.a*hasFace;c=mix(c,t.rgb,front*.75);baked=front*.5;if(grows<.8){float fuzz=fract(sin(dot(floor(R*150.),vec3(12.9,78.2,37.7)))*43758.5);if(fuzz>grows)discard;}
  }
 }else if(mat==12)c=C[9]*(hair.z>7.5?.86+.1*sin(R.x*40.+R.y*33.):.8+.24*sin(R.z*58.+R.x*30.));
 else if(mat==14){c=C[0]*(.86+.1*sin(R.z*40.));gloss=.05;}
 else if(mat==1){
  bool f=R.y>0.;vec4 t=texture(shirt,vec2((f?.25:.75)+(f?-1.:1.)*R.x/3.,(5.34-R.z)/1.8));float arm=abs(R.x),vee=kitStyle>.5&&f?.62:0.;
  float side=smoothstep(.1,.085,abs(R.y))*step(.42,arm);if(kitStyle>1.5)side=smoothstep(.17,.155,abs(R.y)+max(0.,4.4-R.z)*.05)*step(.4,arm);if(R.z<4.78)c=mix(c,C[6],side);
  if(R.z<5.15)c=mix(c,t.rgb,t.a);float neck=(f?4.95:5.16)+arm*(1.1+vee*.9)-vee*.12;
  if(R.z>neck&&arm<.36){c=C[0];gloss=.1;}else if(R.z>neck-.06&&arm<.4)c=C[6];else cloth=1.;
  float hole=.475+max(0.,4.98-R.z)*.3;if(R.z>4.52){if(arm>hole+.05){c=C[0];cloth=0.;gloss=.1;}else if(arm>hole)c=C[6];}
  dark=mix(1.,.72,smoothstep(.4,.62,arm)*smoothstep(4.9,4.4,R.z)*smoothstep(4.0,4.4,R.z));
 }
 else if(mat==2){cloth=1.;float leg=abs(R.x);if(R.z>3.72)c=C[6];else if(R.z<2.2)c=C[6];else if(abs(R.y)<.075+.05*step(1.5,kitStyle)&&leg>.4)c=C[6];dark=mix(1.,.6,smoothstep(.16,.02,leg)*smoothstep(3.3,2.7,R.z));}
 else if(mat==3){gloss=.16;float toe=smoothstep(.3,.42,R.y),lace=step(abs(R.x-sign(R.x)*.31),.07)*step(.06,R.y)*step(R.y,.36)*step(.2,R.z);c=mix(c,c*.82,toe*.6);c=mix(c,mix(vec3(.95),C[6],.3),lace*step(.5,fract(R.y*11.)));if(abs(abs(R.x)-.31)>.1&&R.y>-.2&&R.y<.24&&abs(R.z-.2-R.y*.3)<.035)c=C[6];}
 else if(mat==8){c=mix(vec3(.94,.94,.92),C[3],step(.07,R.z)*.0);gloss=.08;if(R.z<.012)c*=.6;}
 else if(mat==4){cloth=.4;c*=.94+.06*sin(R.z*95.);}
 else if(mat==0||mat==7||mat==11||mat==13){if(mat==0||mat==7&&C[7]==C[0]||mat==11&&gear.y<.5)gloss=.12;else cloth=.5;if(mat==13&&gear.z<.5)c=C[0];
  if(mat==0){if(R.z>5.3&&R.z<5.95&&abs(R.x)<.3)dark=1.-.42*smoothstep(5.55,5.85,R.z)*smoothstep(-.1,.12,R.y);if(abs(R.x)<.6&&R.z>2.1&&R.z<3.)dark=.72;}}
 // Off the court: a suit (1) or a hoodie and sweats (2) on the same body.
 if(gear.w>.5&&mat!=5&&mat!=9&&mat!=12&&mat!=14&&mat!=8&&mat!=10){float ax=abs(R.x);bool arm=ax>.44&&R.z>3.04,hand=ax>.5&&R.z<=3.04&&R.z>2.2,leg=ax<.6&&R.z<3.5;bool f=R.y>0.;
  if(mat==3){c=gear.w>1.5?C[3]:vec3(.07,.06,.07);gloss=.2;cloth=0.;}
  else if(mat==2||mat==4||mat==11||mat==0&&leg&&!hand){c=C[2];cloth=1.;gloss=0.;dark=1.-.25*smoothstep(.2,.02,ax);if(mat==0&&R.z>5.1)c=C[0];if(mat==2&&gear.w<1.5&&R.z>2.98){c=C[1];if(f&&ax<.02+(3.72-R.z)*.16)c=C[2]*.8;}}
  else if(mat==1||mat==7||mat==13||mat==0&&arm){c=C[1];cloth=.8;gloss=0.;dark=1.;
   if(mat==13)c=gear.w>1.5?C[1]*.8:C[6];
   if(mat==1&&gear.w<1.5&&f){float open=(R.z-4.28)*.3;if(R.z>4.28&&ax<open){c=C[6];float knot=.03+.028*smoothstep(5.1,4.3,R.z);if(ax<knot)c=C[10];}else if(R.z>4.28&&ax<open+.085)c=C[1]*1.35;else if(ax<.012&&R.z<4.28)c=C[1]*.5;}
   if(mat==1&&gear.w>1.5){if(R.z>5.28)c=C[1]*.72;if(f&&R.z<4.12&&R.z>3.72&&ax<.34)c=C[1]*(ax>.32||R.z>4.1?.6:.9);if(f&&abs(ax-.09)<.012&&R.z>4.55&&R.z<5.2)c=vec3(.92);}}}
 // Folds in the cloth: bend the light, not the shape.
 if(cloth>0.){vec3 q=R*vec3(5.,5.,3.2)+vec3(0.,0.,grain(R*3.)*1.4);float e=.12,a=grain(q),dx=grain(q+vec3(e,0,0))-a,dz=grain(q+vec3(0,0,e))-a;n=normalize(n+cloth*1.05*(vec3(v.y,-v.x,0.)*dx+vec3(0,0,1)*dz)/1.);c*=1.+.05*a*cloth;}
 else if(mat==0){float a=grain(R*vec3(9.,9.,7.));n=normalize(n+vec3(a*.05));}
 vec3 L=normalize(vec3(.32,.42,.85)),L2=normalize(vec3(-.7,-.35,.45));float d=max(0.,dot(n,L)*.62+.38),d2=max(0.,dot(n,L2)),up=.5+.5*n.z,rim=pow(1.-max(dot(n,v),0.),3.5);
 vec3 amb=mix(vec3(.3,.27,.27),sky,up),lit=c*(amb+sun*(.78*d*d+.1)+glow*.12*d2);
 if(gloss>0.){vec3 h=normalize(L+v);float s=pow(max(dot(n,h),0.),mat==3?30.:22.);lit+=sun*s*gloss*(1.6-c.r*.6);if(mat!=3&&mat!=8)lit+=c*vec3(.5,.13,.06)*(1.-d)*.28*up;}
 lit+=rim*(glow*.42+sun*.1)*dark*(mat==9||mat==14||mat==5?.35:1.);lit*=dark;
 vec3 col=mix(lit,c*(.8+.26*d)*mix(vec3(1.),sun,.5),baked*.72);
 col=mix(col,col*col*(3.-2.*col),.22);
 if(fire>0.){float lick=.5+.5*sin(W.z*7.-time*13.+W.x*5.);col+=vec3(1.,.42,.06)*fire*(rim*1.7+.16*lick);}
 if(shade>0.)col=mix(col,glow*rim*2.6+vec3(1.)*rim*rim*.9+c*.02,shade);
 float a=alpha;if(mode==2)a*=clamp(1.+W.z/6.5,0.,1.);o=vec4(col*a,a);}`;
