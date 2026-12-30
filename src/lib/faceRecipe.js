// A face, written down: the colors, the shape of the head, the hair and the beard, as a short list of numbers. The 3D
// head is built from this, so nobody's photo is ever pasted on a player, and when the models change, the same recipes
// build the new ones. A recipe comes from the scanner in the dev panel (see faceFit.js), from a quick look at a headshot
// on this device, or from the choices you make for your own player.
import {FACE_SHAPES} from './man.js';
const {min,max,abs,round}=Math,clamp=(v,a,b)=>max(a,min(b,v)),HEX=/^#[0-9a-f]{6}$/i;
// Every haircut. First how far it stands off the head in feet on top and at the sides, the kind of hair (1 cropped, 2 loose,
// 3 boxed, 4 afro, 5 waves, 7 curls, 8 straight) and how dark the scalp is. Then where a fade starts and ends (heights on the
// head: the ear is at 6.29, the temple at 6.48), 1 for a stripe down the middle or 2 for none on top, and which way it's combed (1 back,
// 2 to the side, 3 forward). Last, the ropes it's made of, if it is (see strands.js).
export const CUTS=[
 ['bald','Bald',[0,0,0,.5]],['buzz','Buzz',[.016,.014,1,.88]],['caesar','Caesar',[.030,.018,1,.92],[6.16,6.32,0,0]],['waves','Waves',[.021,.016,5,.92],[6.18,6.36,0,0]],
 ['short','Short',[.05,.024,2,.92]],['taper','Taper',[.058,.022,2,.92],[6.18,6.38,0,0]],['fade','Fade',[.078,.018,2,.92],[6.30,6.50,0,0]],['part','Side part',[.062,.028,2,.92],[6.12,6.28,0,2]],
 ['swept','Swept',[.085,.03,8,.92],[6.20,6.42,0,3]],['slick','Slicked back',[.055,.028,8,.93],[0,0,0,1]],['long','Long',[.085,.08,8,.93],[0,0,0,1]],['thin','Thinning',[.038,.028,2,.92],[0,0,2,0]],
 ['curls','Curls',[.12,.06,7,.94]],['curlfade','Curly fade',[.13,.022,7,.94],[6.30,6.50,0,0]],['burst','Burst fade',[.10,.045,7,.94],[6.34,6.55,0,0]],['minifro','Mini afro',[.115,.10,4,.95]],['afro','Afro',[.23,.21,4,.95]],
 ['hightop','High top',[.25,.018,3,.93],[6.28,6.48,0,0]],['flattop','Flat top',[.13,.018,3,.93],[6.28,6.48,0,0]],['mohawk','Mohawk',[.15,.05,4,.92],[6.30,6.50,1,0]],
 ['twists','Twists',[.030,.018,1,.95],[6.20,6.40,0,0],'twists'],['shortlocs','Short locs',[.026,.018,1,.95],[6.16,6.34,0,0],'shortlocs'],['locs','Locs',[.022,.020,1,.95],null,'locs'],['braids','Box braids',[.016,.014,1,.92],null,'braids'],['rows','Cornrows',[0,0,0,.50],null,'rows'],['pony','Ponytail',[.010,.009,1,.92],null,'pony'],['bun','Bun',[.010,.009,1,.92],[6.12,6.30,0,0],'bun'],
];
const cutRow=id=>CUTS.find(([key])=>key===id)||CUTS[4];
export const cutOf=id=>cutRow(id)[2],cutZOf=id=>cutRow(id)[3]||[0,0,0,0],ropeOf=id=>cutRow(id)[4]||'';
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
// A headshot isn't lit like a gym. A flash turns light skin gray and pink, and a warm lamp turns brown skin orange. This
// gives both back the color they have on the floor. A color somebody picked for himself is never touched.
export function gymSkin(hex){
 const [r,g,b]=parseColor(hex),l=lum([r,g,b]),k=clamp((l-138)/44,0,1),cap=min(1,l*.80/max(1,r-b));if(!k&&cap===1)return hex;
 // How far red is over green and green over blue. Skin keeps the two in proportion.
 const more=k?1+.52*k:cap,all=(r-b)*more,want=all/1.66,red=(r-g)*more,d=red+(min(red,want)-red)*k,e=all-d,v=l*(1-.085*k),m=v-.3*d+.11*e;return hexColor([m+d,m,m-e].map(c=>clamp(c,0,255)));
}
// The parts of a look that come from a face. people3d.js draws these.
export function buildFace(recipe){
 const r=recipe||cleanRecipe({}),skin=r.from==='made'?r.skin:gymSkin(r.skin),base=cutOf(r.cut),bald=r.cut==='bald',tied=Boolean(ropeOf(r.cut)),loose=[2,4,7,8].includes(base[2])&&!tied;
 // A photo can say how tall somebody's hair is, but only for cuts where that's up to him.
 const up=loose&&r.up!==null?max(base[0]*.55,min(base[0]*1.6,r.up)):base[0],side=loose&&r.side!==null&&!cutZOf(r.cut)[1]?max(base[1]*.55,min(base[1]*1.6,r.side)):base[1];
 return {face:r.shape,mane:[up,side,base[2],bald?.30:base[3]],cutZ:cutZOf(r.cut),rope:ropeOf(r.cut),beard:r.beard>1?[r.beard,r.long]:r.beard===1?[5,0]:[0,0],line:r.line,paint:{skin,hair:r.hair,beard:0,brows:r.brows,browZ:r.browZ*2.6,age:r.age,lips:r.lips},skin,hair:r.hair,eye:r.eye};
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
