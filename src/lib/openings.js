// The openings. Each one is a few seconds in the arena that ends with the title landing. A director gets the show
// (show3d.js) and gives back one frame for any moment: where the camera is, who is doing what, how dark it is, and the
// words on screen. `beats` are the hits before the title, so the sound can land on the same frame.
import {perform} from './actors.js';
import {clamp,lerp,smooth} from './show3d.js';
import {groupShot} from './sets.js';
const {sin,cos,min,max,hypot,PI}=Math,mix3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t)),C=[25,47],RIM=[25,5.3];
const TONES={
 boot:{paint:'#6d0f1d',you:'#ff3b50',cpu:'#ffffff',glow:'#ff3b50',ink:'#120608'},dev:{paint:'#0f3a52',you:'#7fd6ff',cpu:'#ff3b50',glow:'#3aa8e0',ink:'#06131a'},
 mynba:{paint:'#7a1522',you:'#ff5566',cpu:'#ffffff',glow:'#ff3b50',ink:'#120608'},myteam:{paint:'#3d1c5e',you:'#c57bff',cpu:'#ffb37a',glow:'#a04be8',ink:'#120a1b'},
 mycareer:{paint:'#2c4712',you:'#c7fb62',cpu:'#ffffff',glow:'#9be22a',ink:'#0b1204'},fantasy:{paint:'#7c1230',you:'#ff4d78',cpu:'#ffffff',glow:'#ff2f63',ink:'#14060b'},wager:{paint:'#5a4306',you:'#ffd35c',cpu:'#ffffff',glow:'#d9a11c',ink:'#140f02'},
};
export const toneOf=theme=>TONES[theme]||TONES.boot;
// Lamps over the court. `on` is how many of the six are lit.
const lamps=(on,color,t=0,power=.3)=>[[12,24],[38,24],[12,70],[38,70],[25,47],[25,8]].slice(0,on).map(([x,y],i)=>({from:[x+(25-x)*.2,y,38],to:[x+sin(t*.7+i)*2,y,0],top:.7,wide:7.5,color,power}));
const after=(t,slam)=>max(0,t-slam);
// The wide shot every opening can end on: everybody lit, the crowd up, the camera drifting back.
const finale=(colors,glow,form='wedge',poses='calm')=>{const shot=groupShot({form,poses,colors,glow,low:1.9,aim:3.8,rings:true,room:.1,cover:.4});return (t,info)=>{const f=shot(t*.6,{...info,enter:1});return {...f,show:.38,cheer:1,eye:[f.eye[0],f.eye[1]+t*1.1,f.eye[2]+t*.35]};};};
const flashAt=(t,at,size=1,fall=2.4)=>t<at?0:max(0,size-(t-at)*fall);

const FILMS={
 // One ball in the dark. Every bounce turns on more of the building, then somebody puts it through the rim.
 boot({show,slam,tone}){
  const hits=[.62,1.2,1.66],start=slam-.56;let hung=false,x=27.5,y=20.5;const nets={far:{flick:0,pull:0,lit:0}};
  const ballAt=t=>{if(t<hits[0])return .46+31*(1-(t/hits[0])**2);if(t<hits[1]){const p=(t-hits[0])/(hits[1]-hits[0]);return .46+34*p*(1-p);}const p=clamp((t-hits[1])/(hits[2]-hits[1]));return .46+20*p*(1-p);};
  return {beats:[...hits,slam-.56],frame(t,dt){
   const on=hits.filter(h=>t>=h).length,bump=max(...hits.map(h=>t<h?0:max(0,1-(t-h)*5))),done=t>=slam,k=after(t,slam);
   if(t<hits[2]){const z=ballAt(t),n=t<hits[0]?0:t<hits[1]?1:2,eye=[[27.2,56.5,1.1],[-3,63,15],[29.5,52,.9]][n],look=[[25,47,max(1.6,z*.42)],[25,45,4],[25,47,1.7]][n];
    return {eye:[eye[0]+t*.5,eye[1]-t*.8,eye[2]],look,fov:[.86,.74,.8][n],ball:{x:25,y:47,z},show:1-bump*.35,shade:1,flash:bump*.3,cheer:.1+on*.12,beams:lamps(on*2,tone.you,t,.22+bump*.3)};}
   if(t<slam){const p=clamp((t-start)/.56),d=hypot(25-x,5.3-y);if(d>2.2&&t>=hits[2]+.02){const v=t<start?17:19;x+=(25-x)/d*v*dt;y+=(5.3-y)/d*v*dt;}
    const person={x,y,vx:(25-x)*1.6,vy:-15,ball:true,look:{x:25,y:5},...(t>=start?{shot:{kind:'dunk',t:p*.56,dur:.56,style:'tomahawk'}}:{})};return {eye:[lerp(38,34.5,p),lerp(24,15.5,p),lerp(1.6,3.4,p)],look:[lerp(x,25.4,p),lerp(y-2,6.4,p),lerp(5.2,8.3,p)],fov:.92,people:[person],show:1,shade:.95,cheer:.5,nets,beams:lamps(6,tone.you,t,.2)};}
   if(!hung){hung=true;nets.far={flick:.7,pull:.36,lit:.7};perform(show.actors[0],'hang',1.7);}for(const [key,v] of [['pull',.24],['flick',1.4],['lit',1.2]])nets.far[key]=max(0,nets.far[key]-dt*v);
   return {eye:[34.5-k*2.2,15.5+k*5.5,3.4+k*.6],look:[25.3,6.6,lerp(8.3,6.4,clamp(k*1.2))],fov:.92,people:[{x,y,look:{x:25,y:5}}],show:max(0,.5-k),flash:flashAt(t,slam,1.15),cheer:1,nets,shade:0,beams:lamps(6,tone.you,t,.16)};
  }};
 },
 // Down out of the rafters, then your five, one by one, the way a team gets announced.
 mynba({show,slam,cast,tone,aspect}){
  const n=max(1,cast.filter(Boolean).length),from=.86,step=(slam-from)/n,end=finale([],tone.you,'wedge','calm'),spots=groupShot({form:'line',poses:'calm',glow:tone.you})(0,{aspect:1.4,count:n}).people;let last=-1;
  return {beats:Array.from({length:n},(_,i)=>from+i*step),frame(t,dt,info){
   if(t<from){const k=smooth(t/from),a=1.9-k*1.7;return {eye:[25+sin(a)*lerp(70,18,k),47+cos(a)*lerp(74,20,k),lerp(46,5,k)],look:[25,46,lerp(6,4,k)],fov:.82,people:spots.slice(0,n),show:1,shade:1,cheer:.4,beams:lamps(6,tone.you,t*3,.3)};}
   if(t<slam){const i=min(n-1,Math.floor((t-from)/step)),u=(t-from-i*step)/step,p=spots[i],side=i%2?-1:1;if(i!==last){last=i;const [kind,n]=[['cheer',3],['flex'],['cheer',2],['cheer',1],['flex']][i%5];perform(show.actors[i],kind,1.5,{n});}
    const who=cast[i]?.card;return {eye:[p.x+side*lerp(2.6,1.7,u),p.y+lerp(7.4,6.4,u),lerp(2.2,2.9,u)],look:[p.x,p.y,4.9],fov:.86,people:spots.slice(0,n).map((q,m)=>({...q,shade:m===i?0:.96})),show:.92,flash:max(0,.5-u*2.4),cheer:.6,beams:[{from:[p.x,p.y-7,34],to:[p.x,p.y,0],top:.5,wide:5,color:'#ffffff',power:.26},...lamps(4,tone.you,t*2,.16)],marks:[{x:p.x,y:p.y,r:3.4,kind:5,color:tone.you,amount:.7}],say:who?{big:who.player.name,small:who.player.position}:null};}
   return {...end(after(t,slam),info),flash:flashAt(t,slam,1)};
  }};
 },
 // Five shadows on five rings, each one the color of his card. Then the lights.
 myteam({show,slam,cast,tone,colors}){
  const n=max(1,cast.filter(Boolean).length),step=slam/n,shot=finale(colors,tone.you,'wedge','cards');
  return {beats:Array.from({length:n},(_,i)=>i*step+.02),frame(t,dt,info){
   if(t<slam){const i=min(n-1,Math.floor(t/step)),u=(t-i*step)/step,a=(i%2?1:-1)*lerp(.9,.35,u),r=lerp(9.2,7.6,u),x=25,y=47,who=cast[i]?.card,color=colors[i]||tone.you,lit=u>.74;
    return {eye:[x+sin(a)*r,y+cos(a)*r,lerp(1.2,2.6,u)],look:[x,y,lerp(3.6,4.3,u)],fov:.84,people:cast.map((p,m)=>m===i&&p?{x,y,look:{x:x+sin(a)*30,y:y+cos(a)*30},pose:['crossed','hips','hold','easy','hip'][i%5],ball:i%5===2||i%5===4,shade:lit?0:1}:null),show:1,flash:lit?max(0,.75-(u-.74)*5):0,cheer:.3,marks:[{x,y,r:2.2+u*.6,kind:6,color,amount:1},{x,y,r:7,kind:5,color,amount:.55}],beams:[{from:[x,y-6,34],to:[x,y,0],top:.5,wide:4.6,color,power:.42}],say:who?{big:String(who.ovr??''),small:who.player.position,color}:null};}
   return {...shot(after(t,slam),info),flash:flashAt(t,slam,1.1)};
  }};
 },
 // Behind him all the way out of the tunnel. You don't see his face until the building does.
 mycareer({show,slam,tone}){
  let up=false;const at=p=>[lerp(42,25,p),lerp(104,56,p)],way=[(25-42)/hypot(17,48),(56-104)/hypot(17,48)];
  return {beats:Array.from({length:6},(_,i)=>.2+i*(slam-.4)/6),frame(t,dt){
   const k=after(t,slam),[x,y]=at(min(1,t/slam));if(k>.05&&!up){up=true;perform(show.actors[0],'cheer',2.6,{n:2});}
   if(t<slam){const p=smooth(t/slam);const d=lerp(6.2,9.4,p);return {eye:[x-way[0]*d+sin(t*1.3)*.4,y-way[1]*d,lerp(4.7,3.7,p)],look:[x+way[0]*10,y+way[1]*10,lerp(5.1,5.5,p)],fov:.84,people:[{x,y,vx:way[0]*6.2,vy:way[1]*6.2,look:{x:25,y:0}}],show:1,shade:lerp(1,.84,p),cheer:lerp(.15,.8,p),flash:(sin(t*23)>.92?.12:0)*p,beams:[...[-1,1].map(s=>({from:[25+s*8,18,36],to:[25+s*(16-p*10),34,0],top:.6,wide:8,color:tone.you,power:.22+.26*p})),{from:[25,0,30],to:[25,lerp(80,44,p),0],top:.6,wide:6,color:'#ffffff',power:.16*p}]};}
   return {eye:[x-way[0]*9.4+sin(k*.5)*3,y+9.2+k*1.5,1.8+k*.5],look:[x+way[0]*2,y-3,4.1],fov:.88,people:[{x,y,look:{x:25,y:0}}],show:max(.12,.7-k),flash:flashAt(t,slam,1.2),cheer:1,beams:lamps(6,tone.you,t,.2),marks:[{x,y,r:5,kind:5,color:tone.you,amount:.6}]};
  }};
 },
 // Three of the best players alive, three plays, one draft.
 fantasy({show,slam,cast,tone}){
  const a=slam*.33,b=slam*.66;let crossed=0,fired=null,hung=false,x=27,y=20;const nets={far:{flick:0,pull:0,lit:0}},n=cast.filter(Boolean).length,only=(i,person)=>cast.map((_,m)=>m===i%max(1,n)?person:null);
  return {beats:[.02,a,b],frame(t,dt,info){
   const u=t<a?t/a:t<b?(t-a)/(b-a):clamp((t-b)/(slam-b));
   if(t<a){if(u>.18&&crossed<1||u>.55&&crossed<2){crossed++;perform(show.actors[0],'cross',.34);}return {eye:[21.5+u*2.2,41.5,1.5],look:[25,31.5,3.7],fov:.86,people:only(0,{x:25+sin(u*9)*1.2,y:31.5,ball:true,vx:cos(u*9)*2.4,look:{x:25,y:60},hoop:{x:25,y:60}}),show:.55,cheer:.5,flash:max(0,.6-u*3),beams:lamps(4,tone.you,t*2,.18),say:cast[0]?{big:cast[0].card.player.name}:null};}
   if(t<b){const go=.42,p=clamp(u/go),air=clamp((u-go)/(1-go)),px=43,py=16;if(u>=go&&!fired){fired=true;perform(show.actors[1%max(1,n)],'follow',.8);}const ball=u>=go?{x:lerp(px-1,RIM[0],air),y:lerp(py-.6,RIM[1],air),z:9.6+sin(air*PI)*8.5-air*.2}:null;return {eye:[47.5,24.5-u*1.6,2.2],look:[lerp(px,36,air*.8),lerp(py,10,air*.8),lerp(5.4,9.5,air*.8)],fov:.9,people:only(1,{x:px,y:py,ball:u<go,look:{x:25,y:5.3},...(u<go?{shot:{kind:'jump',t:p*.8,dur:.98}}:{}),air:0}),ball,show:.55,cheer:.55,flash:max(0,.6-u*3),beams:lamps(4,tone.you,t*2,.18),say:cast[1]?{big:cast[1].card.player.name}:null};}
   if(t<slam){const d=hypot(25-x,5.3-y);if(d>2.2){x+=(25-x)/d*16*dt;y+=(5.3-y)/d*16*dt;}const s=clamp((u-.24)/.76);return {eye:[34.5,14-u*1.5,2.6],look:[lerp(x,25.2,u**4),lerp(y-.6,6.6,u**4),lerp(4.6,7.6,u)],fov:.94,people:only(2,{x,y,ball:true,vx:(25-x)*2,vy:-14,look:{x:25,y:5},...(s>0?{shot:{kind:'dunk',t:s*.56,dur:.56,style:'windmill'}}:{})}),show:.55,cheer:.6,flash:max(0,.6-u*3),nets,beams:lamps(4,tone.you,t*2,.18),say:cast[2]?{big:cast[2].card.player.name}:null};}
   const k=after(t,slam);if(!hung){hung=true;nets.far={flick:.7,pull:.34,lit:.7};perform(show.actors[2%max(1,n)],'hang',1.5);}for(const [key,v] of [['pull',.24],['flick',1.4],['lit',1.2]])nets.far[key]=max(0,nets.far[key]-dt*v);
   return {eye:[34.5-k*2,12.5+k*5.5,2.6+k*.5],look:[25.2,6.6,lerp(7.6,6.6,clamp(k))],fov:.94,people:only(2,{x,y,look:{x:25,y:5}}),show:max(0,.4-k),flash:flashAt(t,slam,1.15),cheer:1,nets,beams:lamps(6,tone.you,t,.16)};
  }};
 },
};
FILMS.dev=FILMS.boot;FILMS.wager=FILMS.fantasy;
export const FILM_LENGTH={boot:[2.5,4.9],dev:[2.5,4.9],mynba:[2.9,5.3],myteam:[2.6,5],mycareer:[2.7,5.3],fantasy:[2.75,5],wager:[2.75,5]};
export const startFilm=(theme,options)=>(FILMS[theme]||FILMS.boot)({...options,tone:toneOf(theme),slam:FILM_LENGTH[theme]?.[0]??2.5});
