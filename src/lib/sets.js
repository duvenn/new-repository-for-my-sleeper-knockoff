// Where everybody stands and where the camera goes in the menus and the openings. A set is a function of time that
// gives show3d.js one frame. Nothing here touches the page, so the same sets run on a phone and a TV.
import {lerp,smooth,clamp} from './show3d.js';
import {perform} from './actors.js';
const {sin,cos,PI,min,max,hypot}=Math;
const mix3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
export const CENTER=[25,47];
// Five people, best one first. x is left and right, y is how far behind the front they are. `narrow` is a phone.
export const FORMS={
 wedge:{wide:[[0,0],[-3.5,-2],[3.5,-2],[-6.9,-4.4],[6.9,-4.4]],narrow:[[0,0],[-2.2,-2.5],[2.2,-2.5],[-3.8,-5.4],[3.8,-5.4]]},
 line:{wide:[[0,0],[-3.4,-.4],[3.4,-.4],[-6.8,-1],[6.8,-1]],narrow:[[0,0],[-2.2,-2],[2.2,-2],[-3.9,-4.4],[3.9,-4.4]]},
 star:{wide:[[0,0],[-6.2,-7],[6.2,-7],[-10,-12],[10,-12]],narrow:[[0,0],[-3.3,-7],[3.3,-7],[-5.6,-13],[5.6,-13]]},
 apart:{wide:[[0,0],[-5.4,-3.4],[5.4,-3.4],[-9.4,-8.4],[9.4,-8.4]],narrow:[[0,0],[-2.9,-4.4],[2.9,-4.4],[-5.1,-10],[5.1,-10]]},
};
export function placesFor(form,aspect){const {wide,narrow}=FORMS[form]||FORMS.wedge,k=clamp((aspect-.75)/.75);return wide.map((p,i)=>[lerp(narrow[i][0],p[0],k),lerp(narrow[i][1],p[1],k)]);}
// How far back the camera has to be to fit the group, whatever shape the screen is.
export const reachFor=(places,aspect,fov,room=1.5)=>{const half=Math.tan(fov/2);let far=0;for(const [x,y] of places)far=max(far,(Math.abs(x)+room)/(half*aspect)+y);return far;};
const POSE_SETS={calm:['crossed','hips','hip','easy','hips'],cards:['hold','hips','crossed','hips','easy'],draft:['easy','crossed','hips','hips','crossed'],bright:['spin','crossed','hips','easy','crossed']};
export const posesFor=name=>POSE_SETS[name]||POSE_SETS.calm;
// The group in front of the camera. drag is how far a finger has pulled the view, -1 to 1.
export function groupShot({form='wedge',poses='calm',colors=[],glow='#ffffff',low=2.5,aim=3.6,fov=.62,closer=1,lift=0,rings=true,ball=true,room=1.55,cover=0,side=0,near=11.5}){
 const stance=posesFor(poses);
 return (t,{aspect=1,drag=0,enter=1,count=5,front=0}={})=>{
  const narrow=1-clamp((aspect-.8)/.5),spots=placesFor(form,aspect).slice(0,count),dist=min(46,max(lerp(near,14.8,clamp((aspect-.9)/.5)),reachFor(spots,aspect,fov,lerp(room,1.55,clamp((aspect-.75)/.75)))/(1-2*side*(1-narrow))))*closer,a=drag*.75+sin(t*.23)*.09,rise=low+sin(t*.17)*.25+(1-enter)*7,[cx,cy]=CENTER,mid=-1.2;
  const eye=[cx+sin(a)*dist,cy+mid+cos(a)*dist,rise],tall=2*dist*Math.tan(fov/2),shift=side*tall*aspect*(1-narrow),look=[cx-sin(a)*.2-cos(a)*shift,cy+mid+sin(a)*shift,aim+lift-cover*narrow*tall/2];eye[0]-=cos(a)*shift;eye[1]+=sin(a)*shift;
  return {eye,look,fov,people:spots.map(([x,y],i)=>({x:cx+x,y:cy+y,look:{x:cx+x*.2+sin(a)*30,y:cy+cos(a)*30},pose:stance[i%stance.length],lean:i%2?-.07:.07,ball:ball&&['hold','hip','spin'].includes(stance[i%stance.length]),spot:i})),
   marks:[...spots.map(([x,y],i)=>({x:cx+x,y:cy+y,r:i===front?3.1:2.5,kind:5,color:colors[i]||glow,amount:.42*enter})),...(rings?spots.map(([x,y],i)=>({x:cx+x,y:cy+y,r:1.75,kind:6,color:colors[i]||glow,amount:enter})):[])],
   beams:spots.map(([x,y],i)=>({from:[cx+x*1.9,cy+y-5,31],to:[cx+x,cy+y,0],top:.4,wide:3.1,color:colors[i]||glow,power:(i===front?.34:.2)*enter})).concat([-1,1].map((s,i)=>({from:[cx+s*15,cy-25,34],to:[cx+s*(6+sin(t*.5+i)*9),cy-10+cos(t*.41+i)*6,0],top:.5,wide:5,color:glow,power:.17*enter}))),
   show:.62,cheer:.22,hoops:true};};
}
// One man alone in a dark gym, getting shots up. You see his back, and the light at the far end.
export function soloShot({glow='#ffffff'}){
 return (t,{aspect=1,drag=0,enter=1}={})=>{const [cx,cy]=CENTER,a=drag*.9+sin(t*.2)*.14,d=lerp(13,15,clamp(aspect-.8)),eye=[cx+sin(a)*d+1.2,cy+cos(a)*d,2.5+(1-enter)*6];
  return {eye,look:[cx-.4,cy-3,4.3],fov:.66,people:[{x:cx,y:cy,ball:true,look:{x:25,y:5}}],show:.96,shade:.5,cheer:.08,beams:[{from:[cx,cy-16,36],to:[cx,cy-1,0],top:.6,wide:6,color:glow,power:.42*enter},...[-1,1].map((s,i)=>({from:[25+s*20,-4,30],to:[25+s*(9+sin(t*.4+i)*4),26,0],top:.5,wide:7,color:glow,power:.24*enter}))],marks:[{x:cx,y:cy,r:7,kind:5,color:glow,amount:.5*enter}]};};
}
// One player close up, facing you. Dragging walks all the way around him.
// `move` shows one of his moves over and over instead: {kind: 'jumper', 'handle', 'dunk' or 'party'}.
// Far enough back that a seven footer with a tall haircut still fits.
export function portraitShot({glow='#ffffff',pose='hips',far=10.6,aim=3.8,low=3.1,cover=0,side=0,move=null,room=3.4}){
 const act=move&&MOVES[move.kind];if(move?.kind==='dunk')return dunkShot({glow,style:move.id});
 return (t,{aspect=1,drag=0,enter=1}={})=>{const [cx,cy]=CENTER,a=drag*PI+(act?.7:0)+sin(t*.3)*.12,want=act?far+2.6:far,d=max(want,room/(Math.tan(.31)*aspect)),tall=2*d*Math.tan(.31),shift=side*tall*aspect,eye=[cx+sin(a)*d-cos(a)*shift,cy+cos(a)*d+sin(a)*shift,low+(1-enter)*4],own=act?act(t,cx,cy):null;
  return {eye,look:[cx-cos(a)*shift,cy+sin(a)*shift,aim+(act?.5:0)-cover*tall/2],fov:.62,balls:own?.balls,people:[{x:cx,y:cy,...(own?own.person:{pose,ball:pose==='hip'||pose==='hold'||pose==='spin'}),look:{x:cx,y:cy+40}}],show:.7,cheer:.2,marks:[{x:cx,y:cy,r:3.4,kind:5,color:glow,amount:.6*enter},{x:cx,y:cy,r:1.8,kind:6,color:glow,amount:enter}],beams:[{from:[cx,cy-7,33],to:[cx,cy,0],top:.5,wide:4,color:glow,power:.34*enter},...[-1,1].map((s,i)=>({from:[cx+s*16,cy-24,34],to:[cx+s*(8+sin(t*.4+i)*5),cy-10,0],top:.5,wide:6,color:glow,power:.16*enter}))]};};
}
// His face and nothing else. Dragging walks around it.
export function faceShot({glow='#ffffff',far=3.3,size=1}={}){
 return (t,{aspect=1,drag=0,enter=1}={})=>{const [cx,cy]=CENTER,a=drag*PI+sin(t*.35)*.22,d=max(far,.62/(Math.tan(.25)*aspect));return {eye:[cx+sin(a)*d,cy+.1+cos(a)*d,6.42*size+(1-enter)*.8],look:[cx,cy+.1,6.27*size],fov:.5,people:[{x:cx,y:cy,pose:'hips',look:{x:cx,y:cy+40}}],show:.62,cheer:.1,marks:[],beams:[{from:[cx,cy-7,33],to:[cx,cy-3,0],top:.5,wide:5,color:glow,power:.26*enter}]};};
}
const MOVES={
 jumper:(t,x,y)=>{const n=Math.floor(t/2.7),k=t-n*2.7,shot=k>.75&&k<1.42?{kind:'jump',t:k-.75,dur:.67}:null,fly=k-1.28;return {person:{ball:k<1.28,shot,hoop:{x,y:y+30},...(k>=1.42?{cue:{id:'f'+n,kind:'follow',time:.95}}:{})},balls:fly>0&&fly<1?[{x,y:y+.8+fly*24,z:7.6+fly*20-16*fly*fly}]:[]};},
 handle:t=>{const n=Math.floor(t/1.9),ways=['front','legs','back'];return {person:{ball:true,hoop:{x:25,y:94},cue:{id:'h'+n,kind:n%3===1?'size':'cross',time:n%3===1?1.15:.42,extra:n%3===1?{many:3,ways:[ways[n%3],ways[(n+1)%3],ways[(n+2)%3]]}:{way:ways[(n+1)%3]}}}};},
 party:t=>{const n=Math.floor(t/2.6);return {person:{cue:{id:'p'+n,kind:'cheer',time:1.9,extra:{own:true}}}};},
};
// He takes off from the lane and puts it in, again and again.
function dunkShot({glow,style}){
 return (t,{aspect=1,drag=0,enter=1}={})=>{const n=Math.floor(t/3.1),k=t-n*3.1,run=clamp(k/1.15),air=k>1.15&&k<1.77,hang=k>=1.77&&k<2.5,y=k<1.15?lerp(27,12.2,run):air?lerp(12.2,7,smooth((k-1.15)/.5)):7,a=.95+drag*1.4+sin(t*.3)*.06,d=lerp(17,14,clamp(aspect-.7)),hit=max(0,1-(k-1.74)*1.6);
  return {eye:[25+sin(a)*d,8+cos(a)*d,3.4+(1-enter)*4],look:[25,8.4,6.1],fov:.72,people:[{x:25,y,vx:0,vy:k<1.15?-12.8:0,ball:k<1.7,shot:air?{kind:'dunk',t:k-1.15,dur:.62,style}:null,look:{x:25,y:5},...(hang?{cue:{id:'d'+n,kind:'hang',time:.7}}:{})}],nets:{far:{pull:k>1.74?hit*.34:0,flick:k>1.74?hit*.6:0,lit:k>1.74?hit*.5:0}},show:.62,cheer:.2,marks:[{x:25,y:12,r:6,kind:5,color:glow,amount:.4*enter}],beams:[-1,1].map((s,i)=>({from:[25+s*18,-4,33],to:[25+s*(5+sin(t*.4+i)*3),14,0],top:.5,wide:6,color:glow,power:.2*enter}))};};
}
// Which player a tap landed on: the closest body to the finger, or -1.
export function whoIsAt(cam,people,x,y){let best=-1,near=1;people.forEach((p,i)=>{const foot=cam.to(p.x,p.y,0),head=cam.to(p.x,p.y,6.9),wide=foot.k*1.45,mid=(foot.x+head.x)/2;if(y<head.y-12||y>foot.y+14)return;const off=Math.abs(x-mid)/wide;if(off<near){near=off;best=i;}});return best;}
export {clamp,lerp,smooth,mix3,perform};
