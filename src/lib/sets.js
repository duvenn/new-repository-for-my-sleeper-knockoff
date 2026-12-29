// Where everybody stands and where the camera goes in the menus and the openings. A set is a function of time that
// gives show3d.js one frame. Nothing here touches the page, so the same sets run on a phone and a TV.
import {lerp,smooth,clamp} from './show3d.js';
import {perform} from './actors.js';
const {sin,cos,PI,min,max,hypot}=Math;
const mix3=(a,b,t)=>a.map((v,i)=>lerp(v,b[i],t));
export const CENTER=[25,47];
// Five people, best one first. x is left and right, y is how far behind the front they are. `narrow` is a phone.
export const FORMS={
 wedge:{wide:[[0,0],[-3.5,-2],[3.5,-2],[-6.9,-4.4],[6.9,-4.4]],narrow:[[0,0],[-2.25,-2.5],[2.25,-2.5],[-4.1,-5.4],[4.1,-5.4]]},
 line:{wide:[[0,0],[-3.4,-.4],[3.4,-.4],[-6.8,-1],[6.8,-1]],narrow:[[0,0],[-2.3,-1.9],[2.3,-1.9],[-4.5,-3.8],[4.5,-3.8]]},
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
  const spots=placesFor(form,aspect).slice(0,count),dist=min(46,max(lerp(near,14.8,clamp((aspect-.9)/.5)),reachFor(spots,aspect,fov,lerp(room,1.55,clamp((aspect-.75)/.75)))))*closer,a=drag*.75+sin(t*.23)*.09,rise=low+sin(t*.17)*.25+(1-enter)*7,[cx,cy]=CENTER,mid=-1.2;
  const eye=[cx+sin(a)*dist,cy+mid+cos(a)*dist,rise],tall=2*dist*Math.tan(fov/2),narrow=1-clamp((aspect-.8)/.5),shift=side*tall*aspect*(1-narrow),look=[cx-sin(a)*.2-cos(a)*shift,cy+mid+sin(a)*shift,aim+lift-cover*narrow*tall/2];eye[0]-=cos(a)*shift;eye[1]+=sin(a)*shift;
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
export function portraitShot({glow='#ffffff',pose='hips',far=9.4,aim=3.65,low=3.1,cover=0,side=0}){
 return (t,{aspect=1,drag=0,enter=1}={})=>{const [cx,cy]=CENTER,a=drag*PI+sin(t*.3)*.12,d=max(far,3.4/(Math.tan(.31)*aspect)),tall=2*d*Math.tan(.31),shift=side*tall*aspect,eye=[cx+sin(a)*d-cos(a)*shift,cy+cos(a)*d+sin(a)*shift,low+(1-enter)*4];
  return {eye,look:[cx-cos(a)*shift,cy+sin(a)*shift,aim-cover*tall/2],fov:.62,people:[{x:cx,y:cy,pose,ball:pose==='hip'||pose==='hold'||pose==='spin',look:{x:cx,y:cy+40}}],show:.7,cheer:.2,marks:[{x:cx,y:cy,r:3.4,kind:5,color:glow,amount:.6*enter},{x:cx,y:cy,r:1.8,kind:6,color:glow,amount:enter}],beams:[{from:[cx,cy-7,33],to:[cx,cy,0],top:.5,wide:4,color:glow,power:.34*enter},...[-1,1].map((s,i)=>({from:[cx+s*16,cy-24,34],to:[cx+s*(8+sin(t*.4+i)*5),cy-10,0],top:.5,wide:6,color:glow,power:.16*enter}))]};};
}
// Which player a tap landed on: the closest body to the finger, or -1.
export function whoIsAt(cam,people,x,y){let best=-1,near=1;people.forEach((p,i)=>{const foot=cam.to(p.x,p.y,0),head=cam.to(p.x,p.y,6.9),wide=foot.k*1.45,mid=(foot.x+head.x)/2;if(y<head.y-12||y>foot.y+14)return;const off=Math.abs(x-mid)/wide;if(off<near){near=off;best=i;}});return best;}
export {clamp,lerp,smooth,mix3,perform};
