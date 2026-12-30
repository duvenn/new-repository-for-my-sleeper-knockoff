// What a player does with his body on top of running around: shots, layups, dunks, passes, contact, and how he stands and
// celebrates. Each one bends a pose that is already moving (see actors.js), using recorded movement where there is some
// and reaching for real points in space, like the rim, where there isn't.
import {ANKLE,HANDS,HIPS,J,POSE,ROOT,addTurn,back,getTurn,kneeWay,lay,newPose,palmAt,plantLeg,quat,reachArm,setHand,setTurn,shrug,slerp,spin,times,turnOf,whereIs,wristFor} from './skeleton.js';
import {clip,sample} from './moves.js';
const {sin,cos,abs,min,max,PI,hypot,floor,sqrt}=Math,TAU=PI*2;
export const clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t);return t*t*(3-2*t);},bump=t=>sin(clamp(t)*PI),mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
export const RIM_Z=10,BALL=.4;
const SIDE=h=>h>0?'R':'L',X=[1,0,0],Y=[0,1,0],Z=[0,0,1];
// A path through points: [[moment, x, y, z], ...], smooth all the way.
export function along(path,t){let i=1;while(i<path.length-1&&path[i][0]<t)i++;const a=path[i-1],b=path[i],p=path[max(0,i-2)],n=path[min(path.length-1,i+1)],u=clamp((t-a[0])/max(.0001,b[0]-a[0])),u2=u*u,u3=u2*u,d=b[0]-a[0],m1=k=>(b[k]-p[k])/max(.0001,b[0]-p[0])*d,m2=k=>(n[k]-a[k])/max(.0001,n[0]-a[0])*d;return [1,2,3].map(k=>(2*u3-3*u2+1)*a[k]+(u3-2*u2+u)*m1(k)+(-2*u3+3*u2)*b[k]+(u3-u2)*m2(k));}
// ---- small ways to bend a pose ----
// Keeps both feet where they are while the hips go somewhere else.
export function shiftHips(o,dx,dy,dz){lay(o);const f=['L','R'].map(s=>[whereIs('foot'+s).slice(),turnOf('foot'+s).slice(),kneeWay(s)]);o[ROOT]+=dx;o[ROOT+1]+=dy;o[ROOT+2]+=dz;lay(o);['L','R'].forEach((s,i)=>{const [at,q,pole]=f[i];plantLeg(o,s,at,[pole[0],pole[1]+max(0,-dz)*.4,pole[2]],1,q);});}
export const crouch=(o,by)=>{if(abs(by)>.004)shiftHips(o,0,0,-by);};
export const fingers=(o,h,curl,tip=curl,thumb=.25)=>{const k=HANDS+(h>0?3:0);o[k]=curl;o[k+1]=tip;o[k+2]=thumb;};
// One arm to a point, elbow where you say, palm how you say. All of it can be done part way.
export function arm(o,h,to,{pole=[h*.55,-1,-.25],aim=null,palm=null,part=1,up=true}={}){
 if(part<=0)return;const s=SIDE(h);lay(o);if(up){const high=clamp((to[2]-whereIs('arm'+s)[2]+.4)/1.9);if(high>0){shrug(o,s,high*.42*part,high*.10*part);lay(o);}}
 reachArm(o,s,to,pole,part);if(aim)setHand(o,s,aim,palm||[0,0,-1],part);
}
// One hand on a ball. `on` is the way from the middle of the ball to the palm.
export function palmOn(o,h,ball,on,aim,{pole,part=1,r=BALL}={}){const l=hypot(...on)||1,n=on.map(v=>v/l),palm=n.map(v=>-v),point=[ball[0]+n[0]*r,ball[1]+n[1]*r,ball[2]+n[2]*r];arm(o,h,wristFor(SIDE(h),point,aim,palm),{pole,aim,palm,part});}
// An elbow only folds so far, so a hand can't pass through its own shoulder. When the way up would take it there the ball
// goes round the front instead, and the hand with it. Returns where the ball goes.
export function around(o,h,ball,on,aim,room=1.02,r=BALL){
 const s=SIDE(h),l=hypot(...on)||1,n=on.map(v=>v/l),w=wristFor(s,[ball[0]+n[0]*r,ball[1]+n[1]*r,ball[2]+n[2]*r],aim,n.map(v=>-v)),a=whereIs('arm'+s),d=[w[0]-a[0],w[1]-a[1],w[2]-a[2]],m=hypot(...d);if(m>=room)return ball;
 // Out to arm's room, and the closer it would have come the more it swings to the front and outside.
 const give=(room-m)*1.7,e=[d[0]+h*.5*give,d[1]+.87*give,d[2]],k=room/(hypot(...e)||1);return [ball[0]+e[0]*k-d[0],ball[1]+e[1]*k-d[1],ball[2]+e[2]*k-d[2]];
}
// Two hands on the ball, one on each side, wherever the clip already has them.
export function hold(o,part=1,near=null,r=BALL){
 lay(o);const L=palmAt('L'),R=palmAt('R'),c=near||[(L[0]+R[0])/2,(L[1]+R[1])/2,(L[2]+R[2])/2];
 for(const [h,p] of [[-1,L],[1,R]]){const s=SIDE(h),d=[p[0]-c[0],p[1]-c[1],p[2]-c[2]],l=hypot(...d),dir=l>.12?d.map(v=>v/l):[h,0,0];dir[0]=lerp(dir[0],h,.35);const k=hypot(...dir)||1,to=[c[0]+dir[0]/k*r,c[1]+dir[1]/k*r,c[2]+dir[2]/k*r],w=whereIs('hand'+s);arm(o,h,[w[0]+to[0]-p[0],w[1]+to[1]-p[1],w[2]+to[2]-p[2]],{part,up:false,pole:[h*.9,-.5,-.6]});lay(o);}
 return c;
}
export const grip=(o,ball,part=1,lift=.12)=>{for(const h of [-1,1])palmOn(o,h,ball,[h,-.12,-lift],[h*.05,.62,.72],{part,pole:[h*.9,-.45,-.7]});};
// ---- jump shots ----
// The recorded jump shots, and what each style does to them. go is the moment it leaves his hand.
const SHOTS={smooth:['j1',{}],quick:['j3',{hurry:1.08}],high:['j1',{raise:.22}],classic:['j3',{kick:.35}],set:['j2',{}],lean:['j1',{lean:-.13}],wide:['j2',{wide:.16}],push:['ft',{}],stretch:['j1',{raise:.12,wide:.08}]};
export const shotClip=(form,kind)=>kind==='free'?['ft',{}]:SHOTS[form]||SHOTS.smooth;
const START={j1:.1,j2:.05,j3:.13,ft:.05};
// `f` is how far through the shot he is, 1 at the release point of the meter.
export function shotTime(name,f){const c=clip(name),from=START[name]??0;return lerp(from,c.marks.go,clamp(f,0,1.25));}
export function jumper(o,name,at,mods,h,{fade=0,turn=0,moon=1}={}){
 const feet=sample(name,at,o,h<0),c=clip(name),go=c.marks.go,rise=ease((at-c.marks.dip)/(go-c.marks.dip)),after=ease((at-go)/.28);
 if(moon!==1&&o[ROOT+2]>0)o[ROOT+2]*=moon;
 const back1=(mods.lean||0)*rise*(1-after*.6)-fade*.30*rise*(1-after*.5);if(back1){addTurn(o,'hips',X,back1);addTurn(o,'neck',X,-back1*.5);o[ROOT+1]+=back1*1.6;if(fade){addTurn(o,'thighR',X,.34*fade*rise*(1-after));addTurn(o,'thighL',X,.20*fade*rise*(1-after));}}
 if(mods.kick){addTurn(o,'thigh'+SIDE(h),X,mods.kick*rise*(1-after));}
 if(mods.wide)for(const s of ['L','R'])addTurn(o,'thigh'+s,Y,(s==='R'?-1:1)*mods.wide);
 if(mods.raise){lay(o);const w=whereIs('hand'+SIDE(h));arm(o,h,[w[0]*.9,w[1],w[2]+mods.raise*rise*(1-after*.4)],{part:rise,pole:[h*.5,-.3,-1]});}
 if(turn)addTurn(o,'hips',Z,turn*(1-rise));
 return feet;
}
// ---- at the rim ----
export const LAYUPS=['roll','scoop','high','cradle','reverse','power'];
export const DUNKS=[['one','One hand'],['two','Two hands'],['tomahawk','Tomahawk'],['reverse','Reverse'],['windmill','Windmill'],['cradle','Rock the cradle'],['clutch','Double clutch'],['spin','Three-sixty'],['statue','Statue'],['legs','Between the legs'],['back360','Reverse windmill'],['hammer','Hammer']];
// Where the ball goes on the way up, measured from between his shoulders: across to his good hand, forward, up.
const PATHS={
 one:[[0,.30,1.0,-1.5],[.3,.45,.95,-.5],[.55,.62,.35,1.35],[.78,.58,-.05,1.95]],
 hammer:[[0,.30,1.0,-1.5],[.3,.55,.7,-.3],[.55,.80,-.35,1.2],[.8,.72,-.70,1.65]],
 tomahawk:[[0,.30,1.0,-1.5],[.24,.60,1.0,-.4],[.38,.86,.80,.75],[.52,.72,-.1,1.55],[.78,.62,-.95,1.30]],
 statue:[[0,.30,1.0,-1.5],[.22,.6,1.0,-.4],[.34,.86,.80,.75],[.46,.76,.1,1.6],[.6,.72,-.35,1.95],[.82,.66,-.45,2.0]],
 windmill:[[0,.30,1.0,-1.4],[.2,.45,1.35,-.3],[.36,.72,.55,-1.7],[.52,.95,-1.15,-1.0],[.68,.95,-1.25,.7],[.82,.72,-.55,1.95]],
 back360:[[0,.30,1.0,-1.4],[.22,.6,1.2,-.6],[.4,.95,-.4,-1.6],[.58,1.0,-1.25,-.2],[.76,.85,-.7,1.6]],
 cradle:[[0,.10,1.0,-1.5],[.24,-.62,1.05,-.9],[.44,.55,1.1,-1.45],[.6,1.12,.1,-.4],[.8,.80,-.35,1.7]],
 spin:[[0,.30,1.0,-1.4],[.3,.3,.95,-.6],[.6,.45,.5,.9],[.82,.55,.05,1.9]],
 two:[[0,0,1.05,-1.5],[.3,0,1.05,-.3],[.55,0,.45,1.35],[.8,0,-.35,1.75]],
 reverse:[[0,0,1.05,-1.5],[.3,0,1.0,-.4],[.58,0,.75,1.2],[.82,0,.35,2.15]],
 clutch:[[0,0,1.05,-1.4],[.28,0,.75,1.2],[.42,0,.65,1.65],[.6,0,1.15,-.45],[.7,0,1.15,.75],[.82,0,.25,1.8]],
 legs:[[0,.30,1.0,-1.4],[.24,.5,1.05,-1.0],[.42,.35,.75,-2.35],[.52,-.35,.75,-2.35],[.66,-.75,.5,-.5],[.84,-.62,.0,1.8]]};
const TWO=new Set(['two','reverse','clutch']),STAND=new Set(['two','clutch','hammer']);
export const dunkHands=(style,f,h)=>TWO.has(style)?0:style==='legs'&&f>.47?-h:h;
// The whole way up. `rim` is where the middle of the rim is from where he stands: right, forward, up. f runs 0 to 1 as he
// goes up and past 1 as he follows through. Returns where the ball is.
export function dunk(o,style,f,rim,h,{hit=0}={}){
 const path=PATHS[style]||PATHS.one,stand=STAND.has(style),name=stand?'jump':'lay',c=clip(name),go=stand?c.marks.top:c.marks.top,from=stand?.12:.20,at=lerp(from,go,clamp(f)),base=stand?1.07:2.45;sample(name,at,o,h<0);
 // He gets exactly as high as this rim needs, and drifts the last bit toward it.
 const away=style==='reverse'||style==='back360',near=hypot(rim[0],rim[1]),drift=clamp(near-1.55,0,1.25),need=rim[2]+.28-8.05+(away?.22:0)+.34*clamp(near-drift-.6,0,1.4),up=max(1.1,need),rise=clamp((f-.22)/.78),k=o[ROOT+2]>0?up/base:1;o[ROOT+2]*=k;if(f>=1)o[ROOT+2]=up+.02;
 const dx=near>.01?rim[0]/near:0,dy=near>.01?rim[1]/near:1,go1=drift*ease(rise);o[ROOT]+=dx*go1;o[ROOT+1]+=dy*go1;
 // Legs: one knee drives, then they open up in the air.
 const open=bump((f-.3)/.95);if(stand){for(const s of ['L','R']){addTurn(o,'thigh'+s,X,.75*open);addTurn(o,'shin'+s,X,-1.25*open);}}else if(style==='legs'){addTurn(o,'thigh'+SIDE(h),X,1.15*bump((f-.2)/.55));}
 if(style==='tomahawk'||style==='statue'||style==='windmill'){addTurn(o,'thigh'+SIDE(h),X,-.25*open);addTurn(o,'shin'+SIDE(h),X,-.5*open);}
 const cock=bump((f-.35)/.75),slam=ease((f-.80)/.2);addTurn(o,'hips',X,(.06-.16*cock+.22*slam)*(away?-.6:1));addTurn(o,'chest',X,-.20*cock+.34*slam*(away?-.5:1));addTurn(o,'chest',Z,(TWO.has(style)?0:-h*.34*cock+h*.18*slam));if(hit)addTurn(o,'hips',Y,hit*.16*bump(f));
 lay(o);const nk=whereIs('neck'),mid=[nk[0],nk[1]-.05,nk[2]-.32],sign=h,q=along([...path,[1,...(()=>{const t=[rim[0]*sign,rim[1],rim[2]+.52];return [(t[0]-mid[0]*sign),t[1]-mid[1],t[2]-mid[2]];})()]],f),ball0=[mid[0]+q[0]*sign,mid[1]+q[1],mid[2]+q[2]];let ball=ball0;
 if(f>1){const d=clamp((f-1)*2.6);ball[2]-=.62*d;ball[1]+=(away?-.05:.05)*d;}
 const hand=dunkHands(style,f,h);
 if(hand){// One hand over the top of it, the other out for balance or on somebody's chest.
  const over=ease((f-.42)/.3),low=1-ease(f/.3),side=bump(over),back=ease((mid[1]-ball[1])/.8),on=[hand*(.18+.85*side),lerp(-.30,-.45,over)*lerp(1,-.2,back),lerp(-.95,.72,over)],aim=[-hand*.15*side,.92,lerp(.12,-.25+.5*(1-slam),over)+.55*side];ball=around(o,hand,ball,on,aim);palmOn(o,hand,ball,on,aim,{pole:[hand*1.0,-.55+.4*over,-.5*(1-over)-.1]});fingers(o,hand,.42,.5,.35);
  if(low>.05)palmOn(o,-hand,ball,[-hand,.1,-.25],[0,.7,.6],{part:low,pole:[-hand*.9,-.5,-.6]});const free=1-low,s=whereIs('arm'+SIDE(-hand));arm(o,-hand,[s[0]-hand*lerp(.75,1.05,cock),s[1]+lerp(.9,.7,cock)+(hit?.55:0),s[2]+lerp(-.8,.25,cock)-(hit?.35:0)],{part:free*.85,pole:[-hand*.8,-.8,-.7],aim:[-hand*.35,.85,.3],palm:[0,.25,-1]});fingers(o,-hand,.15,.2,.1);
 }else{const over=ease((f-.4)/.35),on=s=>[s*lerp(1,.62,over),lerp(-.1,-.35,over)*(away?.3:1),lerp(-.25,.62,over)],aim=s=>[-s*.1,lerp(.75,.85,over),lerp(.6,-.1,over)];for(const s of [1,-1])ball=around(o,s,ball,on(s),aim(s));ball[0]=ball0[0];for(const s of [-1,1]){palmOn(o,s,ball,on(s),aim(s),{pole:[s*1.0,-.4,-.35]});fingers(o,s,.4,.45,.3);}}
 return ball;
}
// Holding on. `rim` as above; u runs 0 to 1 while he hangs there.
export function hang(o,rim,u,h,style,beat){
 sample('jump',.5,o);const two=TWO.has(style)||style==='hammer'&&beat%2,away=style==='reverse'||style==='back360',swing=sin(u*7.2)*.30*(1-u*.35),y=away?-1:1;o[ROOT]=rim[0]*.75;o[ROOT+1]=rim[1]-y*(.62+.18*swing);o[ROOT+2]=rim[2]-7.72-.20*ease(u*3)+.05*sin(u*14);
 addTurn(o,'hips',X,(.10+swing*.55)*y);for(const s of ['L','R']){addTurn(o,'thigh'+s,X,.55+swing+(s==='R'?.35:0));addTurn(o,'shin'+s,X,-1.05-swing*.4);}addTurn(o,'head',X,.12);
 for(const s of two?[-1,1]:[h]){const p=[rim[0]+s*.42,rim[1]-y*.66,rim[2]+.03];arm(o,s,[p[0],p[1]-y*.14,p[2]-.18],{pole:[s*1,-.4*y,-.2],aim:[0,y*.75,.65],palm:[0,y*.65,-.75]});fingers(o,s,1.15,1.2,.5);}
 if(!two){lay(o);const s=whereIs('arm'+SIDE(-h));arm(o,-h,[s[0]-h*.95,s[1]+.35,s[2]-.55+.3*sin(u*6)],{part:.9,pole:[-h*.7,-.9,-.4]});}
}
// Layups, floaters, euro steps and the step through. Same idea: the recorded one, bent to where the ball has to go.
export function layup(o,kind,way,f,rim,h,{hit=0,moon=1,after=0}={}){
 const c=clip('lay'),gone=ease(after/.34),at=lerp(kind==='floater'?.30:.17,c.marks.go,clamp(f))+after,tall=(kind==='floater'?.42:kind==='step'?.55:way==='high'||way==='roll'?.82:way==='power'?.7:.72)*moon;sample('lay',at,o,h<0);if(o[ROOT+2]>0)o[ROOT+2]*=tall;
 const up=ease(f/.85),sway=kind==='euro'?sin(clamp(f/.75)*TAU)*.55:0,near=hypot(rim[0],rim[1]),reach=ease((f-.3)/.7);if(sway){o[ROOT]-=h*sway;addTurn(o,'hips',Y,-h*sway*.22);}
 if(hit){// Somebody's body is in the way: he takes it, hangs, and finishes around him.
  addTurn(o,'chest',Y,hit*.34*bump(f*1.05));addTurn(o,'chest',Z,-hit*.42*bump(f));addTurn(o,'hips',Y,hit*.18*bump(f));o[ROOT]+=hit*.22*bump(f);}
 lay(o);const nk=whereIs('neck'),m=[nk[0],nk[1],nk[2]-.3],far=[rim[0]*.8,rim[1]*.72,0],l=clamp(near/2.4,.5,1);
 const end=kind==='floater'?[h*.34,.75,2.05]:way==='scoop'||kind==='step'?[h*.22,1.45*l,1.45]:way==='reverse'?[h*.35,-.55,2.05]:way==='power'?[h*.25,.85,1.95]:[h*.28,.95*l,2.12];
 const path=way==='scoop'||kind==='step'?[[0,h*.55,.7,-1.6],[.4,h*.62,1.0,-1.35],[.75,h*.42,1.5,.2],[1,...end]]:way==='cradle'?[[0,h*.45,.85,-1.5],[.28,-h*.62,.95,-.9],[.55,-h*.35,1.05,.3],[.8,h*.35,1.0,1.4],[1,...end]]:kind==='euro'?[[0,h*.6,.7,-1.4],[.35,-h*.45,.85,-.3],[.65,h*.3,.95,.7],[1,...end]]:way==='reverse'?[[0,h*.45,.85,-1.5],[.4,h*.5,.95,-.2],[.75,h*.55,.45,1.5],[1,...end]]:[[0,h*.45,.85,-1.5],[.35,h*.45,1.0,-.35],[.7,h*.42,.95,1.2],[1,...end]];
 const q=along(path,min(1,f)),under=way==='scoop'||kind==='step'||way==='roll'||way==='cradle',lo=1-ease((f-.15)/.4),on=under?[h*.12,-.28,-.95]:[h*.12,-.85,-.45],aim=under?[0,lerp(.4,.95,reach),.25]:[0,.35,.92],ball=around(o,h,[m[0]+q[0],m[1]+q[1],m[2]+q[2]],on,aim);void far;
 palmOn(o,h,ball,on,aim,{pole:[h*.95,-.5,-.55],part:1-gone});fingers(o,h,.28,.3,.2);
 if(lo>.03)palmOn(o,-h,ball,[-h,.1,-.1],[0,.7,.65],{part:lo,pole:[-h*.9,-.5,-.6]});
 lay(o);const s=whereIs('arm'+SIDE(-h));arm(o,-h,[s[0]-h*lerp(.35,.55,up),s[1]+(hit?1.05:.75),s[2]+lerp(-.7,hit?-.05:.35,up)],{part:(1-lo)*.8*(1-gone),pole:[-h*1,-.6,-.5],aim:[0,.5,.85],palm:[h*.3,.9,0]});
 if(way==='reverse'){addTurn(o,'chest',X,-.22*up);addTurn(o,'neck',X,.30*up);}return ball;
}
export function hook(o,f,h,{after=0}={}){
 const c=clip('hop'),gone=ease((after-.12)/.34),at=lerp(.16,c.marks.top,clamp(f))+after;sample('hop',at,o,h>0);if(o[ROOT+2]>0)o[ROOT+2]*=.62;const rise=ease((f-.1)/.75),s=SIDE(h);addTurn(o,'hips',Y,h*.10*rise);addTurn(o,'chest',Y,h*.16*rise);lay(o);const hip=whereIs('thigh'+s);plantLeg(o,s,[hip[0]+h*.05,hip[1]+.75*rise+.05,lerp(ANKLE,hip[2]-1.55,rise)],[h*.2,1,.4],rise*(1-ease(after/.3)));
 const nk=whereIs('neck'),m=[nk[0],nk[1],nk[2]-.3],q=along([[0,h*.4,.8,-1.2],[.35,h*.95,.45,-.5],[.7,h*1.15,.05,1.2],[1,h*.35,.05,2.35]],min(1,f)),ball=[m[0]+q[0],m[1]+q[1],m[2]+q[2]],lo=1-ease((f-.1)/.3);
 palmOn(o,h,ball,[h*.55*(1-rise),-.15,-.9],[h*.3,.2,.9],{pole:[h*1,-.5,-.2],part:1-gone});if(lo>.03)palmOn(o,-h,ball,[-h,.1,-.1],[0,.7,.65],{part:lo});lay(o);const g=whereIs('arm'+SIDE(-h));arm(o,-h,[g[0]-h*.8,g[1]+.55,g[2]+.25],{part:(1-lo)*(1-gone),pole:[-h*1,-.2,-.8],aim:[0,.4,.9],palm:[-h*.8,.4,0]});return ball;
}
// ---- things done with the ball ----
// Where the ball is while it changes hands, u from 0 to 1. h is the hand it starts in.
export const swap=(u,h,way)=>{const t=ease(u),low3=way==='back'?-.78:way==='legs'?.05:.95;return [lerp(h*.98,-h*.98,t),lerp(.62,low3,bump(u)),BALL+.02+1.55*abs(cos(PI*t))*(way==='back'?.9:.82)];};
export const PASSES={
 chest:(o,p)=>{const y=lerp(.72,2.05,p);for(const h of [-1,1])arm(o,h,[h*lerp(.34,.24,p),y,lerp(4.75,4.95,p)],{pole:[h*1,-.3,-.7],aim:[h*lerp(.1,.35,p),.95,lerp(.25,-.05,p)],palm:[-h*lerp(.9,.1,p),.2,lerp(0,-1,p)]});addTurn(o,'chest',X,-.14*p);},
 bounce:(o,p)=>{for(const h of [-1,1])arm(o,h,[h*.26,lerp(.75,1.7,p),lerp(4.4,3.35,p)],{pole:[h*1,-.2,-.4],aim:[0,.75,-.65],palm:[-h*.4,-.5,-.6]});addTurn(o,'belly',X,-.24*p);},
 lob:(o,p)=>{for(const h of [-1,1])arm(o,h,[h*.26,lerp(.35,.85,p),lerp(6.2,7.15,p)],{pole:[h*1,.2,-.2],aim:[0,.5,.85],palm:[0,.85,-.4]});},
 one:(o,p,h)=>{lay(o);const s=whereIs('arm'+SIDE(h));arm(o,h,mix3([s[0]+h*.35,s[1]-.35,s[2]+.3],[s[0]-h*.1,s[1]+1.85,s[2]+.1],p),{pole:[h*1,-.4,-.2],aim:[0,1,lerp(.6,-.2,p)],palm:[0,.4,-.9]});addTurn(o,'chest',Z,h*lerp(-.35,.4,p));},
 back:(o,p,h)=>{lay(o);const s=whereIs('arm'+SIDE(h));arm(o,h,mix3([s[0]+h*.4,s[1]-.2,3.6],[-h*.45,-.75,3.75],p),{pole:[h*1,-.7,.1],aim:[-h*.8,-.3,-.2],palm:[-h*.3,.6,.4]});addTurn(o,'chest',Z,-h*.35*p);}};
// ---- standing around: menus, lineups, openings, the bench ----
// Each one says where the arms go and which way his weight is. Returns how he is holding a ball, if he is.
const reachBoth=(o,L,R,opt={})=>{arm(o,-1,L,{pole:[-1,-.7,-.3],up:false,...opt,...(opt.L||{})});arm(o,1,R,{pole:[1,-.7,-.3],up:false,...opt,...(opt.R||{})});};
const hipHand=(o,h)=>{arm(o,h,[h*.70,.10,3.98],{pole:[h*1.4,-.55,.1],aim:[-h*.45,.55,-.70],palm:[-h*.9,.1,.25],up:false});fingers(o,h,.35,.5,.6);};
export const POSES={
 easy:()=>{},
 hips:o=>{hipHand(o,-1);hipHand(o,1);},
 crossed:o=>{reachBoth(o,[.30,.62,4.62],[-.34,.74,4.44],{L:{pole:[-1,.1,-.75],aim:[.9,.1,-.05],palm:[.1,-1,0]},R:{pole:[1,.25,-.75],aim:[-.9,-.05,.12],palm:[-.1,-1,0]}});addTurn(o,'chest',X,.06);fingers(o,1,.7,.6,.3);fingers(o,-1,.7,.6,.3);},
 hold:o=>{grip(o,[0,.98,4.05],1);return [0,.98,4.05];},
 hip:o=>{hipHand(o,-1);const b=[.98,.18,3.86];arm(o,1,[1.12,.34,3.62],{pole:[1.3,-.9,-.1],aim:[-.1,.65,-.55],palm:[-.85,-.35,.35],up:false});return b;},
 spin:(o,a)=>{hipHand(o,-1);const z=5.75+sin(a.breath*1.7)*.05,b=[.82,1.0,z+.44];arm(o,1,[.80,.92,z-.42],{pole:[1,-.4,-.8],aim:[0,.12,1],palm:[0,.9,.1]});fingers(o,1,.2,.1,.4);addTurn(o,'head',Z,-.22);addTurn(o,'head',X,.12);return b;},
 point:o=>{hipHand(o,-1);arm(o,1,[.45,1.95,5.55],{pole:[1,-.3,-.8],aim:[0,1,.05],palm:[-.5,0,-.85]});fingers(o,1,.05,.05,.2);addTurn(o,'chest',Z,.16);},
 palms:o=>{reachBoth(o,[-1.35,.85,4.25],[1.35,.85,4.25],{L:{aim:[-.55,.8,.15],palm:[.1,0,1]},R:{aim:[.55,.8,.15],palm:[-.1,0,1]}});addTurn(o,'chest',X,.08);},
 towel:o=>{reachBoth(o,[-.42,.50,5.05],[.42,.50,5.05],{L:{pole:[-1,.1,-.9],aim:[.25,-.1,.9],palm:[.3,-.9,0]},R:{pole:[1,.1,-.9],aim:[-.25,-.1,.9],palm:[-.3,-.9,0]}});fingers(o,1,1.1,1,.5);fingers(o,-1,1.1,1,.5);addTurn(o,'head',X,-.1);},
 think:o=>{arm(o,-1,[.25,.55,4.55],{pole:[-1,.1,-.75],aim:[.9,.1,.1],palm:[.1,-1,0]});arm(o,1,[.12,.86,5.75],{pole:[.7,.5,-1],aim:[-.1,-.25,.9],palm:[0,-1,-.2]});fingers(o,1,.9,.8,.1);addTurn(o,'head',X,-.12);},
 pockets:o=>{for(const h of [-1,1])arm(o,h,[h*.82,.36,3.55],{pole:[h*1,-1,.1],aim:[-h*.1,.25,-1],palm:[-h*1,0,0],up:false});addTurn(o,'belly',X,.05);},
 sit:(o,a)=>{seat(o,a);reachBoth(o,[-.48,1.45,2.72],[.48,1.45,2.72],{L:{aim:[.35,.6,-.6],palm:[.4,0,-.9]},R:{aim:[-.35,.6,-.6],palm:[-.4,0,-.9]}});addTurn(o,'belly',X,-.34);addTurn(o,'neck',X,.26);return 'sit';},
 lounge:(o,a)=>{seat(o,a);addTurn(o,'hips',X,.20);reachBoth(o,[-.62,1.05,2.50],[.62,1.05,2.50],{L:{aim:[0,.9,-.3],palm:[0,0,-1]},R:{aim:[0,.9,-.3],palm:[0,0,-1]}});return 'sit';},
 clapsit:(o,a)=>{seat(o,a);const c=abs(sin(a.breath*7))*.34;addTurn(o,'belly',X,-.18);reachBoth(o,[-.08-c,1.35,3.55],[.08+c,1.35,3.55],{L:{aim:[.1,.7,.6],palm:[1,0,0]},R:{aim:[-.1,.7,.6],palm:[-1,0,0]}});return 'sit';},
 desk:(o,a)=>{seat(o,a);reachBoth(o,[-.62,1.55,3.22],[.62,1.55,3.22],{L:{pole:[-1,-.2,-.3],aim:[.5,.8,-.1],palm:[0,0,-1]},R:{pole:[1,-.2,-.3],aim:[-.5,.8,-.1],palm:[0,0,-1]}});addTurn(o,'belly',X,-.16);addTurn(o,'neck',X,sin(a.breath*.9)*.03);return 'sit';},
 lean:o=>{shiftHips(o,0,-.35,-.08);addTurn(o,'hips',X,-.36);reachBoth(o,[-.45,1.45,3.95],[.45,1.45,3.95],{L:{aim:[0,.95,-.1],palm:[0,0,-1]},R:{aim:[0,.95,-.1],palm:[0,0,-1]}});addTurn(o,'neck',X,.28);},
 shake:(o,a)=>{arm(o,1,[.10,1.55,4.05+sin(a.breath*7)*.07],{pole:[1,-.6,-.5],aim:[-.15,1,0],palm:[-1,0,-.1]});addTurn(o,'chest',Z,.16);},
 hug:o=>{reachBoth(o,[.10,1.15,4.7],[-.25,1.15,5.2],{L:{pole:[-1,.4,-.5],aim:[.9,-.2,0],palm:[0,-1,0]},R:{pole:[1,.4,-.2],aim:[-.9,-.2,.1],palm:[0,-1,0]}});addTurn(o,'chest',X,-.16);},
 trophy:o=>{reachBoth(o,[-.42,.55,7.0],[.42,.55,7.0],{up:true,L:{aim:[0,.1,1],palm:[1,0,0]},R:{aim:[0,.1,1],palm:[-1,0,0]}});addTurn(o,'chest',X,.12);addTurn(o,'head',X,.24);return 'lift';},
 phone:o=>{arm(o,1,[.22,.92,4.95],{pole:[1,-.3,-.8],aim:[-.2,.25,.9],palm:[-.2,-1,.2]});fingers(o,1,.9,.8,.6);addTurn(o,'neck',X,-.24);addTurn(o,'head',X,-.16);},
 bounceready:o=>{crouch(o,.25);}};
function seat(o,a){const deep=1.93;o[ROOT+2]=-deep;o[ROOT+1]=-.1;addTurn(o,'hips',X,.02);lay(o);const w=(a.style%3)*.09;for(const [s,h] of [['L',-1],['R',1]])plantLeg(o,s,[h*(.42+w),1.42-((a.style>>h+1)%2)*.12,ANKLE],[h*.16,1,.55],1,[0,0,0,1]);}
export const POSE_NAMES=['easy','hips','crossed','hold','hip','spin','point','palms','towel','think','pockets'];
// ---- after a big one ----
export const PARTY=[['fist','Fist pump'],['wide','Arms wide'],['up','Both arms up'],['no','Finger wag'],['shrug','Shrug'],['shimmy','Shimmy'],['sky','Point up'],['ice','Cold wrist'],['chest','Pound the chest'],['clap','Clap it up'],['loud','Louder'],['flex','Flex'],['sleep','Good night'],['bow','Take a bow'],['airplane','Airplane'],['crown','Crown']];
export function party(o,a,t,act){
 const p=ease(t*5)*(1-ease((t-.84)/.16)),n=((act.n??0)%PARTY.length+PARTY.length)%PARTY.length,beat=sin(t*act.time*11),id=PARTY[n][0],A=(h,to,opt)=>arm(o,h,to,{part:p,pole:[h*1,-.6,-.4],...opt}),fist=h=>fingers(o,h,1.45*p,1.5*p,.7*p),tilt=(j,ax,v)=>addTurn(o,j,ax,v*p);
 if(id==='fist'){A(1,[.62,.85,5.7+beat*.42],{aim:[-.05,.25,.95],palm:[-.3,-.9,0]});fist(1);tilt('chest',X,-.10);tilt('belly',Z,.14*beat);}
 else if(id==='wide'){for(const h of [-1,1])A(h,[h*2.05,.35,5.55],{aim:[h*.9,.25,.25],palm:[0,.45,.9]});tilt('chest',X,.14);tilt('head',X,.22);}
 else if(id==='up'){for(const h of [-1,1]){A(h,[h*.82,.2,7.35],{aim:[h*.1,.05,1],palm:[0,1,0]});}tilt('head',X,.18);}
 else if(id==='no'){A(1,[.62,.95,6.05],{aim:[.35*beat,.15,.95],palm:[0,1,0]});fingers(o,1,.75*p,.8*p,.6*p);tilt('head',Z,.10*beat);}
 else if(id==='shrug'){const u=.18*bump(t*1.7);for(const h of [-1,1]){A(h,[h*1.35,.8,4.75+u],{aim:[h*.6,.65,.25],palm:[0,0,1]});shrug(o,SIDE(h),.35*p*bump(t*1.7));}tilt('head',Y,.12);}
 else if(id==='shimmy'){for(const h of [-1,1]){A(h,[h*.85,.95,4.7+h*beat*.22],{aim:[0,.8,.4],palm:[-h*.6,0,-.7]});shrug(o,SIDE(h),h*beat*.16*p);}tilt('chest',Z,beat*.26);crouch(o,.16*p);}
 else if(id==='sky'){A(1,[.32,.35,7.55],{aim:[0,.05,1],palm:[0,1,0]});fingers(o,1,.7*p,.8*p,.6*p);tilt('head',X,.42);tilt('neck',X,.18);}
 else if(id==='ice'){A(-1,[.02,1.25,4.72],{aim:[1,.1,0],palm:[0,0,1]});A(1,[-.05,1.18,4.98+beat*.05],{aim:[-.35,.9,-.2],palm:[0,0,-1]});tilt('head',X,-.14);}
 else if(id==='chest'){A(1,[-.10,.62+max(0,-beat)*.22,4.95],{aim:[-.9,-.1,.1],palm:[0,-1,0]});fist(1);tilt('chest',X,.12);tilt('head',X,.12);}
 else if(id==='clap'){const c=abs(beat)*.40;for(const h of [-1,1])A(h,[h*(.06+c),1.15,4.85],{aim:[-h*.05,.75,.6],palm:[-h,0,0]});tilt('belly',X,-.10);}
 else if(id==='loud'){for(const h of [-1,1])A(h,[h*1.35,.6,5.55+beat*.5],{aim:[h*.35,.35,.85],palm:[0,.35,.95]});tilt('head',X,.14);}
 else if(id==='flex'){for(const h of [-1,1]){A(h,[h*1.28,.42,6.25],{pole:[h*1,.05,-1],aim:[-h*.75,.1,.35],palm:[-h*.3,-.8,-.4]});fist(h);}tilt('chest',X,.16);tilt('head',Z,.2*beat*.4);}
 else if(id==='sleep'){A(1,[.42,.42,6.02],{aim:[-.75,.05,.55],palm:[-.7,.1,-.6]});A(-1,[.05,.55,5.95],{pole:[-1,.2,-.8],aim:[.85,.05,.3],palm:[.4,.1,-.8]});tilt('head',Y,.42);tilt('neck',Y,.16);}
 else if(id==='bow'){const d=bump(t*1.05);tilt('hips',X,-.75*d);tilt('neck',X,-.2*d);A(1,[.1,.72,4.35-d*.9],{aim:[-.9,.2,-.2],palm:[0,-1,0]});A(-1,[-.9,-.75,4.1],{aim:[-.3,-.8,-.4],palm:[0,.4,-.9]});}
 else if(id==='airplane'){for(const h of [-1,1])A(h,[h*2.1,.05,5.45+h*beat*.55],{aim:[h*1,.05,h*beat*.25],palm:[0,0,-1]});tilt('chest',Y,beat*.24);}
 else{A(1,[.30,.35,6.95],{aim:[-.5,.1,.2],palm:[0,0,-1]});A(-1,[-.30,.35,6.95],{aim:[.5,.1,.2],palm:[0,0,-1]});tilt('head',X,.10);}
}
export {addTurn,arm as reachFor,lay,times,quat,back,slerp,spin,getTurn,setTurn,newPose,HIPS,J,POSE,floor,sqrt};
