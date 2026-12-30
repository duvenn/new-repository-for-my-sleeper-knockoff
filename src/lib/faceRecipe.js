// A face, written down: the colors, the shape of the head, the hair and the beard, as a short list of numbers. The 3D
// head is built from this, so nobody's photo is ever pasted on a player, and when the models change, the same recipes
// build the new ones. A recipe comes from the scanner in the dev panel (see faceFit.js), from a quick look at a headshot
// on this device, or from the choices you make for your own player.
import {FACE_SHAPES} from './man.js';
const {min,max,abs,round}=Math,clamp=(v,a,b)=>max(a,min(b,v)),HEX=/^#[0-9a-f]{6}$/i;
// How far each cut stands off the head in feet: on top, at the sides, the kind of hair, and how dark the scalp is.
export const CUTS=[['bald','Bald',[0,0,0,.5]],['buzz','Buzz',[.016,.014,1,.78]],['short','Short',[.05,.022,2,.82]],['fade','Fade',[.075,.013,2,.74]],['waves','Waves',[.022,.018,5,.8]],['hightop','High top',[.25,.022,3,.74]],['curls','Curls',[.13,.05,7,.8]],['twists','Twists',[.16,.09,7,.85]],['afro','Afro',[.23,.21,4,.9]],['rows','Cornrows',[.034,.028,6,.72]],['locs','Locs',[.12,.12,7,.9]],['long','Long',[.075,.07,8,.85]]];
export const cutOf=id=>(CUTS.find(([key])=>key===id)||CUTS[2])[2];
export const BEARDS=['None','Stubble','Goatee','Full','Mustache'];
const NEVER=new Set(['smile','neck']);
export const parseColor=color=>{const t=String(color),m=t.match(/^#([0-9a-f]{6})/i);if(m){const n=parseInt(m[1],16);return [n>>16&255,n>>8&255,n&255];}const n=t.match(/[\d.]+/g);return n?n.slice(0,3).map(Number):[128,128,128];};
export const hexColor=c=>'#'+c.map(v=>clamp(round(v),0,255).toString(16).padStart(2,'0')).join('');
const num=(v,a,b,d=0)=>{const n=Number(v);return Number.isFinite(n)?round(clamp(n,a,b)*1000)/1000:d;};
// Whatever comes in, a recipe that can be built.
export function cleanRecipe(raw){
 if(!raw||typeof raw!=='object')return null;const color=(v,d)=>HEX.test(String(v))?String(v).toLowerCase():d,shape={};for(const key of FACE_SHAPES)if(raw.shape?.[key]&&!NEVER.has(key)){const v=num(raw.shape[key],-1.3,1.3);if(abs(v)>=.02)shape[key]=v;}
 return {v:1,from:['scan','quick','made'].includes(raw.from)?raw.from:'quick',skin:color(raw.skin,'#a47350'),hair:color(raw.hair,'#17110e'),eye:color(raw.eye,'#3a2214'),lips:color(raw.lips,null),shape,cut:CUTS.some(([id])=>id===raw.cut)?raw.cut:'short',up:raw.up===undefined||raw.up===null?null:num(raw.up,0,.42),side:raw.side===undefined||raw.side===null?null:num(raw.side,0,.32),line:num(raw.line,-.09,.06),beard:clamp(round(Number(raw.beard)||0),0,4),long:num(raw.long,.003,.09,.010),brows:clamp(round(raw.brows===undefined||raw.brows===null?1:Number(raw.brows)||0),0,2),browZ:num(raw.browZ,-.06,.06),age:num(raw.age,0,1)};
}
const lum=c=>c[0]*.3+c[1]*.59+c[2]*.11;
// Turns what the quick scan measured into a recipe. `scan` is what readPixels in faceScan.js returns, and `d` the picture
// it read. A headshot this small says where things are, how wide the head is, and what color everything is.
export function recipeFromScan(scan,d=null,w=0,h=0){
 if(!scan)return null;const {features:f,half,cx}=scan,u=f.chin-f.eye,[width,jaw]=scan.shape,skin=parseColor(scan.skin),hair=parseColor(scan.hair),shape={wide:clamp((width-1)*6.2,-.75,.75),noseZ:clamp(-((f.nose-f.eye)/u-.41)*30,-.8,.8),mouthZ:clamp(-((f.mouth-f.eye)/u-.625)*17,-.8,.8)};
 if(jaw>1)shape.square=clamp((jaw-1)*4.6,0,.9);else shape.wedge=clamp((1-jaw)*5.5,0,.7);
 // The color under the studio lights is a bit brighter than the skin itself.
 const own=skin.map(v=>v*.93),dark=1-clamp((lum(skin)-60)/140,0,1);shape.eyeO=-.25;
 let beard=scan.beard>.62?3:scan.beard>.34?1:0,long=.010,brows=1;
 if(d&&w){// How dark the skin is where a beard, a mustache and the brows would be, against the cheeks.
  const patch=(x0,x1,y0,y1,both=true)=>{let sum=0,n=0;for(const s of both?[-1,1]:[1])for(let y=round(y0);y<=y1;y++)for(let k=0;k<=8;k++){const x=round(cx+s*half*(x0+(x1-x0)*k/8)),i=(clamp(y,0,h-1)*w+clamp(x,0,w-1))*4;if(d[i+3]<180)continue;sum+=d[i]*.3+d[i+1]*.59+d[i+2]*.11;n++;}return n?sum/n:null;},base=lum(skin),dk=v=>v===null?0:1-v/max(1,base),lip=dk(patch(.06,.26,f.nose+(f.mouth-f.nose)*.42,f.mouth-(f.mouth-f.nose)*.2)),chin=dk(patch(0,.24,f.mouth+(f.chin-f.mouth)*.42,f.chin-u*.05)),side=dk(patch(.52,.74,f.mouth-u*.06,f.mouth+u*.1)),brow=dk(patch(.24,.5,f.eye-u*.23,f.eye-u*.14)),need=.10+.10*dark;
  beard=chin>need+.12&&side>need+.10?3:chin>need+.10&&lip>need?2:chin>need||side>need+.06?1:lip>need+.08?4:0;long=beard===3?clamp(.006+(chin-need)*.05,.006,.026):beard===2?.012:.008;brows=brow>.36?2:brow<.14?0:1;}
 const [up,side1,cut]=scan.mane,id=['bald','buzz','short','hightop','afro'][cut]||'short';
 return cleanRecipe({from:'quick',skin:hexColor(own),hair:hexColor(hair.map(v=>min(v,lum(own)<90?46:255))),shape,cut:id==='short'&&up>.07&&side1<.03?'fade':id,up:cut>=2?up:null,side:cut>=2?side1:null,beard,long,brows});
}
// The parts of a look that come from a face. people3d.js draws these.
export function buildFace(recipe){
 const r=recipe||cleanRecipe({}),base=cutOf(r.cut),bald=base[2]===0;return {face:r.shape,mane:[r.up??base[0],r.side??base[1],base[2],bald?.35:base[3]],beard:r.beard>1?[r.beard,r.long]:[0,0],line:r.line,paint:{skin:r.skin,hair:r.hair,beard:r.beard,brows:r.brows,browZ:r.browZ*2.6,age:r.age,lips:r.lips},skin:r.skin,hair:r.hair,eye:r.eye};
}
// ---- everybody's recipes ----
// One list for the whole app, filled from the scanner's table (see faceBook.js). Names are the key, so every season of a
// player shares a face unless the scanner saved one for a single season, as "name:season". Jr. stays part of the name:
// a father and his son don't have the same face.
const book=new Map();
export const faceKey=name=>String(name||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z]/g,'');
export function fillBook(rows){let n=0;for(const row of rows||[]){const r=cleanRecipe(row.recipe);if(row.key&&r){book.set(String(row.key),r);n++;}}return n;}
export const recipeFor=(name,season=null)=>{const key=faceKey(name);return season&&book.get(key+':'+season)||book.get(key)||null;};
export const bookSize=()=>book.size;
