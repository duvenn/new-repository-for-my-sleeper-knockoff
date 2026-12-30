// 3D scenes outside of games: the walkouts for the rarest cards, your five on the Vault's home screen, the main menu
// and the openings. Same building, same players as a real game, with a director instead of a shot clock.
import {createArena,makeCamera,openArena} from './arena.js';
import {createActor,moveActor,perform,settle,styleActor} from './actors.js';
import {dress} from './looks.js';
import {fxLevel,isCalm} from './motion.js';
const {sin,cos,min,max,PI,hypot}=Math,clamp=(v,a=0,b=1)=>max(a,min(b,v)),lerp=(a,b,t)=>a+(b-a)*t,smooth=t=>{t=clamp(t);return t*t*(3-2*t);};
const mix3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
// cast: [{card, kit, as}], with null for an empty spot. `as` is how he's dressed (see looks.js); 'mystery' gives nothing away. Returns null when this device has no WebGL.
const isSlow=()=>fxLevel()===0&&!/iP(hone|ad|od)/.test(navigator.userAgent),planFor=({cast=[],crowd=true,venue='arena',time})=>({calm:isCalm(),light:isSlow()||!crowd,people:max(1,cast.length),venue,time});
// The same thing without holding up the page while the building goes up.
export const openShow=(canvas,options,wait)=>openArena(canvas,options.tone,options.mark||'COURTSIDE',planFor(options),wait).then(arena=>arena&&createShow(canvas,{...options,arena}));
export function createShow(canvas,{tone,mark='COURTSIDE',cast=[],crowd=true,slowAt=.026,venue='arena',time:clock,origin=null,court=null,arena=null}){
 const light=isSlow();arena??=createArena(canvas,tone,mark,planFor({cast,crowd,venue,time:clock}));if(!arena)return null;
 const looks=[],turn=[],wear=(i,card,kit,as)=>{const n=turn[i]=(turn[i]||0)+1,l=looks[i]=dress(card,kit,{light,as},x=>{if(turn[i]===n){looks[i]=x;arena.dress(i,x);}});arena.dress(i,l);return l;};cast.forEach((p,i)=>{if(!p){looks[i]=null;return;}wear(i,p.card,p.kit,p.as);});const actors=cast.map(p=>styleActor(createActor(0,1),p?.card));if(court)arena.scene?.sharpen(court,true);let w=0,h=0,time=0,scale=min(light?1:1.75,globalThis.devicePixelRatio||1),slow=0,frames=0;
 const size=()=>{const r=canvas.getBoundingClientRect();if(!r.width)return;w=r.width;h=r.height;canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);};size();
 return {arena,actors,looks,size,unmask:null,get w(){return w;},get h(){return h;},redress(i,card,kit,as){if(!card){looks[i]=null;turn[i]=(turn[i]||0)+1;return;}wear(i,card,kit,as);styleActor(actors[i],card);settle(actors[i]);},
  // Gets somebody's face and uniform ready ahead of time, so he can change in a single frame and never stop moving.
  prepare(card,kit){dress(card,kit,{light});},change(i,card,kit){wear(i,card,kit);},
  // people: what each one is doing right now, in the words actors.js understands. eye, look and fov place the camera.
  frame(dt,{eye,look,fov=.7,people=[],marks=[],beams=[],show=0,cheer=.2,flash=0,shade=0,nets=null,hoops=true,ball=null,balls:more=[],props=[]}){
   if(!w)size();if(!w||arena.lost)return null;time+=dt;slow=lerp(slow,dt,.05);if(++frames>60&&slow>slowAt&&scale>.7){scale=max(.7,scale*.8);frames=0;size();}
   const balls=ball?[ball,...more]:[...more];people.forEach((p,i)=>{const a=actors[i];if(!a||!p||!looks[i])return;if(p.cue&&a.cue!==p.cue.id){a.cue=p.cue.id;perform(a,p.cue.kind,p.cue.time||1,p.cue.extra);}moveActor(a,{vx:0,vy:0,air:0,airMax:0,stun:0,guard:0,shot:null,ball:false,hoop:{x:25,y:5.3},look:{x:25,y:94},...p,size:looks[i].size},dt);if(a.ball&&p.ball){const q=time*(p.pose==='spin'?7:0),c=cos(q),s=sin(q);balls.push({x:a.ball[0],y:a.ball[1],z:a.ball[2],...p.ballLook,turn:p.pose==='spin'?new Float32Array([c,s,0,-s,c,0,0,0,1]):undefined});}});
   const cam=makeCamera(eye,look,fov,w,h);arena.draw(cam,{origin,court,time,cheer,flash,show,marks,beams,nets,hoops,balls,props,people:people.map((p,i)=>p&&looks[i]?{i,bones:actors[i].bones,hat:looks[i].hat,sway:actors[i].sway,blink:actors[i].blink,gaze:actors[i].gaze,shade:p.shade??shade,fire:p.fire||0,wet:p.wet??.15}:null).filter(Boolean)});return cam;
  },
  // Changes the colors and the name on the floor without starting over.
  retone:(next,word)=>arena.retone(next,word),close:()=>arena.close()};
}
// ---- the walkouts ----
// Each one is a clock: given the time, move the player, place the camera, and say how bright it is.
export const WALKOUTS={
 // Century: he takes it from half court and puts it through the rim. The lights come on when it lands.
 dunkout(show){let x=29,y=50,nets={far:{flick:0,pull:0,lit:0}},hit=false,hung=false;return (t,dt)=>{
  const go=t>1.15,dunk=t>=3.4,person={x,y,ball:t<3.95,look:{x:25,y:5}};if(go&&!dunk){const dx=26-x,dy=11.5-y,l=hypot(dx,dy)||1,v=min(18,6+(t-1.15)*14);person.vx=dx/l*v;person.vy=dy/l*v;x+=person.vx*dt;y+=person.vy*dt;}
  if(dunk&&t<3.95){person.shot={kind:'dunk',t:t-3.4,dur:.52,style:'tomahawk'};const d=hypot(25-x,5.3-y);if(d>2.2){x+=(25-x)/d*15*dt;y+=(5.3-y)/d*15*dt;}}
  if(t>=3.95&&!hit){hit=true;show.unmask?.();nets.far={flick:.7,pull:.34,lit:.6};}if(hit&&!hung){hung=true;perform(show.actors[0],'hang',1.4);}for(const k of ['flick','pull','lit'])nets.far[k]=max(0,nets.far[k]-dt*(k==='pull'?.3:1.4));
  const a=smooth((t-1.05)/.4),b=smooth((t-3.05)/.35),start=[25+18*cos(t*.5),66,9],chase=[x+7,y+11,3.6],rim=[34.5,16.5,3.8];let eye=mix3(start,chase,a),look=mix3([25,46,4],[x-1,y-6,4.6],a);eye=mix3(eye,rim,b);look=mix3(look,[25.4,6.4,7.6],b);
  return {eye,look,fov:.86,people:[person],show:hit?max(0,1-(t-3.95)*4):1,shade:hit?0:.93,flash:hit?max(0,1.1-(t-3.95)*2.4):0,cheer:hit?1:.25,nets};};},
 // Untouchable: out of the dark and straight at you.
 walkout(show){let y=33,flexed=false;return (t,dt)=>{const lit=t>=4.7,v=t<4.35?4.4:0;y+=v*dt;if(lit&&!flexed){flexed=true;show.unmask?.();perform(show.actors[0],'flex',1.4);}
  const push=smooth(t/4.6);return {eye:[25+3.4*sin(t*.7)*(1-push),y+lerp(15,8.6,push),lerp(2.2,4.6,push)],look:[25,y,lerp(4.4,4.9,push)],fov:.8,people:[{x:25,y,vx:0,vy:v,look:{x:25,y:y+40},fire:lit?1:0}],show:lit?max(.35,1-(t-4.7)*2):1,shade:lit?0:1,flash:lit?max(0,1.2-(t-4.7)*2.2):0,cheer:lit?1:.35,marks:[{x:25,y,r:5.5,kind:5,color:'#ff6be8',amount:.32},...(lit?[{x:25,y,r:3.4,kind:2,amount:1}]:[])]};};},
 // Immortal: center court, the whole building turning around him, and gold on the floor.
 throne(show){let raised=false;return (t,dt)=>{const lit=t>=5.2;if(lit&&!raised){raised=true;show.unmask?.();perform(show.actors[0],'cheer',2.6,{n:2});}
  const k=smooth(t/5.1),a=-1.1+k*2.5+max(0,t-5.1)*.12,r=lerp(46,11.5,k),z=lerp(31,3.6,k);return {eye:[25+sin(a)*r,47+cos(a)*r,z],look:[25,47,lerp(8,4.7,k)],fov:.8,people:[{x:25,y:47,look:{x:25+sin(a)*40,y:47+cos(a)*40}}],show:lit?.45:1,shade:lit?0:lerp(1,.86,k),flash:lit?max(0,1.1-(t-5.2)*2):0,cheer:lit?1:.3,marks:[4,6.5,9.5].map((q,i)=>({x:25,y:47,r:q+sin(t*2+i)*.2,kind:6,color:'#ffd54a',amount:clamp(t*1.4-i*1.2)*(1-i*.2)})).concat({x:25,y:47,r:14,kind:5,color:'#ffb62e',amount:.3*k})};};},
};
// Small helpers the menus share.
export const orbit=(x,y,z,r,a,rise)=>[x+sin(a)*r,y+cos(a)*r,z+rise];
export {lerp,smooth,clamp,perform};
