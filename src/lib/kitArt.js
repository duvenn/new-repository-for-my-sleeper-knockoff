// Uniforms. One picture goes round the whole shirt and shorts, the way real ones are printed, with the middle of the chest
// in the middle and the spine at both edges. A design is a handful of choices, so anybody can make one (see KitMaker.jsx).
const {abs,PI}=Math;
export const COLLARS=[['round','Round'],['vee','V-neck'],['wide','Wide'],['high','High']];
export const SIDES=[['none','Plain'],['panel','Side panel'],['wedge','Wedge'],['double','Double stripe'],['curve','Curve'],['split','Half and half']];
export const PATTERNS=[['none','None'],['pin','Pinstripes'],['fade','Fade'],['hoops','Hoops'],['chevron','Chevron'],['diamond','Diamonds'],['speckle','Speckle'],['rays','Rays']];
export const LETTERS=[['block','Block','800 $px "Barlow Condensed","Arial Narrow",sans-serif'],['slant','Slant','italic 800 $px "Barlow Condensed","Arial Narrow",sans-serif'],['wide','Wide','700 $px "Space Grotesk","Arial Black",sans-serif'],['classic','Classic','700 $px "Georgia","Times New Roman",serif']];
export const KIT_FIELDS=['main','trim','shorts','ink','edge','accent'];
const sheet=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
export const rgb=color=>{const text=String(color),hex=text.match(/^#([0-9a-f]{6})/i);if(hex){const n=parseInt(hex[1],16);return [n>>16&255,n>>8&255,n&255];}const n=text.match(/[\d.]+/g);return n?n.slice(0,3).map(Number):[128,128,128];};
export const bright=color=>{const [r,g,b]=rgb(color);return (r*299+g*587+b*114)/1000;};
export const apart=(a,b)=>{const x=rgb(a),y=rgb(b);return x.reduce((sum,v,i)=>sum+abs(v-y[i]),0);};
export const mixColor=(a,b,t)=>{const x=rgb(a),y=rgb(b);return '#'+x.map((v,i)=>Math.round(v+(y[i]-v)*t).toString(16).padStart(2,'0')).join('');};
const idOf=(list,id)=>Math.max(0,list.findIndex(row=>row[0]===id));
export const collarOf=kit=>idOf(COLLARS,kit?.collar);
// Where things are on the picture: a height on the body, or a share of the way round him.
export const KIT_TOP=5.86,KIT_TALL=3.55;
const flats=new Map();
// Colors, panels and patterns, shared by a whole team.
function flat(kit,S){
 const key=JSON.stringify([kit.main,kit.trim,kit.shorts,kit.accent,kit.side,kit.pattern,S]);if(flats.has(key))return flats.get(key);
 const c=sheet(S,S),g=c.getContext('2d'),Y=z=>(KIT_TOP-z)/KIT_TALL*S,X=u=>u*S,ft=S/KIT_TALL,belt=Y(4.10),accent=kit.accent||mixColor(kit.main,bright(kit.main)>128?'#000000':'#ffffff',.18);
 g.fillStyle=kit.main;g.fillRect(0,0,S,belt);g.fillStyle=kit.shorts||kit.main;g.fillRect(0,belt,S,S-belt);
 // Every pattern is a quiet version of the shirt's own color, so letters stay readable on top.
 const quiet=color=>mixColor(color,bright(color)>128?'#000000':'#ffffff',.10),both=run=>{for(const [y,h,color] of [[0,belt,kit.main],[belt,S-belt,kit.shorts||kit.main]]){g.save();g.beginPath();g.rect(0,y,S,h);g.clip();run(y,h,color);g.restore();}},p=kit.pattern||'none';
 if(p==='pin')both((y,h,color)=>{g.fillStyle=quiet(color);for(let i=0;i<44;i++)g.fillRect(X((i+.5)/44)-S*.0014,y,S*.0028,h);});
 else if(p==='fade'){const f=g.createLinearGradient(0,0,0,belt);f.addColorStop(.1,accent+'00');f.addColorStop(1,accent);g.fillStyle=f;g.fillRect(0,0,S,belt);const q=g.createLinearGradient(0,belt,0,S);q.addColorStop(0,accent);q.addColorStop(.9,accent+'00');g.fillStyle=q;g.fillRect(0,belt,S,S-belt);}
 else if(p==='hoops'){g.fillStyle=quiet(kit.main);for(let z=5.6;z>4.2;z-=.22)g.fillRect(0,Y(z),S,.10*ft);}
 else if(p==='chevron')both((y,h,color)=>{g.strokeStyle=quiet(color);g.lineWidth=.035*ft;for(const mid of [0,.5,1])for(let i=-2;i<14;i++){const at=y+i*.3*ft;g.beginPath();g.moveTo(X(mid)-.62*ft,at-.24*ft);g.lineTo(X(mid),at+.24*ft);g.lineTo(X(mid)+.62*ft,at-.24*ft);g.stroke();}});
 else if(p==='diamond')both((y,h,color)=>{g.fillStyle=quiet(color);const w=S/22;for(let i=0;i<=22;i++)for(let j=0;j<h/w+1;j++){const cx=i*w,cy=y+j*w+(i%2)*w/2;g.beginPath();g.moveTo(cx,cy-w*.42);g.lineTo(cx+w*.26,cy);g.lineTo(cx,cy+w*.42);g.lineTo(cx-w*.26,cy);g.fill();}});
 else if(p==='speckle')both((y,h,color)=>{g.fillStyle=quiet(color);let n=77;const roll=()=>{n=n*16807%2147483647;return n/2147483647;};for(let i=0;i<900;i++){const r=(.004+roll()*.012)*S;g.beginPath();g.ellipse(roll()*S,y+roll()*h,r,r*.35,roll()*PI,0,PI*2);g.fill();}});
 else if(p==='rays'){g.save();g.beginPath();g.rect(0,0,S,belt);g.clip();g.fillStyle=quiet(kit.main);for(const mid of [0,.5,1])for(let i=0;i<9;i++){const a=PI*(.06+i*.11);g.beginPath();g.moveTo(X(mid),Y(5.2));g.lineTo(X(mid)+Math.cos(a)*S*.6,Y(5.2)+Math.sin(a)*S*.6);g.lineTo(X(mid)+Math.cos(a+.055)*S*.6,Y(5.2)+Math.sin(a+.055)*S*.6);g.fill();}g.restore();}
 // The sides, on the shirt and down the shorts.
 const s=kit.side||'panel',edge=kit.trim;
 for(const u of [.25,.75]){
  if(s==='panel'){g.fillStyle=edge;g.fillRect(X(u)-.17*ft,Y(4.95),.34*ft,belt-Y(4.95));g.fillRect(X(u)-.15*ft,belt,.30*ft,S-belt);}
  else if(s==='wedge'){g.fillStyle=edge;g.beginPath();g.moveTo(X(u),Y(4.98));g.lineTo(X(u)-.25*ft,belt);g.lineTo(X(u)+.25*ft,belt);g.fill();g.beginPath();g.moveTo(X(u)-.22*ft,belt);g.lineTo(X(u)+.22*ft,belt);g.lineTo(X(u)+.07*ft,S);g.lineTo(X(u)-.07*ft,S);g.fill();}
  else if(s==='double'){g.fillStyle=edge;for(const d of [-.13,.05])g.fillRect(X(u)+d*ft,Y(4.98),.08*ft,S);}
  else if(s==='curve'){for(const k of [-1,1]){g.fillStyle=edge;g.beginPath();g.moveTo(X(u)+k*.06*ft,Y(5.0));g.bezierCurveTo(X(u)+k*.10*ft,Y(4.7),X(u)+k*.34*ft,Y(4.5),X(u)+k*.20*ft,belt);g.lineTo(X(u),belt);g.lineTo(X(u),Y(5.0));g.fill();g.beginPath();g.moveTo(X(u),belt);g.lineTo(X(u)+k*.12*ft,belt);g.bezierCurveTo(X(u)+k*.16*ft,Y(3.4),X(u)+k*.32*ft,Y(2.9),X(u)+k*.34*ft,S);g.lineTo(X(u),S);g.fill();}}
 }
 if(s==='split'){g.fillStyle=edge;g.fillRect(0,0,S*.25,belt);g.fillRect(S*.5,0,S*.25,belt);g.fillRect(S*.25,belt,S*.25,S-belt);g.fillRect(S*.75,belt,S*.25,S-belt);}
 // The hem of the shorts.
 g.fillStyle=edge;g.fillRect(0,Y(2.50),S,S);
 flats.set(key,c);if(flats.size>14)flats.delete(flats.keys().next().value);return c;
}
const surname=name=>{const parts=String(name||'').replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i,'').split(' ');return (parts.length>1?parts.slice(1).join(' '):parts[0]).toUpperCase();};
// One player's uniform: the team's cloth with his number and name on it. `plain` leaves both off, for reveals.
export function paintKit(kit,{name='',number=null,plain=false}={},S=512){
 const c=sheet(S,S),g=c.getContext('2d'),ft=S/KIT_TALL,Y=z=>(KIT_TOP-z)/KIT_TALL*S;g.drawImage(flat(kit,S),0,0);g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
 const face=LETTERS[idOf(LETTERS,kit.letters)][2],put=(text,u,z,size,wide)=>{if(!text)return;const px=size*ft;g.font=face.replace('$',String(Math.round(px)));if(kit.edge){g.strokeStyle=kit.edge;g.lineWidth=px*.15;g.strokeText(text,u*S,Y(z),wide*ft);}g.fillStyle=kit.ink;g.fillText(text,u*S,Y(z),wide*ft);},back=(text,z,size,wide)=>{put(text,0,z,size,wide);put(text,1,z,size,wide);};
 // A name bent a little, so it sits level across the shoulders.
 const word=String(kit.word||'').toUpperCase(),last=surname(name),n=number===null||number===undefined||number===''?null:String(number);
 if(plain)return c;
 if(n!==null){put(word,.5,5.03,word.length>8?.24:word.length>5?.29:.34,.86);put(n,.5,4.66,.60,.62);back(last,5.33,last.length>9?.20:.25,1.0);back(n,4.83,.86,.86);}
 else{put(word,.5,4.84,word.length>6?.32:.42,.92);back(last,5.12,last.length>9?.24:.32,1.02);}
 return c;
}
// Whatever comes in, a design that can be worn.
const HEX=/^#[0-9a-f]{6}$/i,BAD=/fuck|shit|cunt|nigg|fag|rape|nazi|kkk|hitler|bitch|dick|cock|puss|slut|whore|porn|penis|vagin|retard|chink|spic|kike|coon/i;
export const cleanWord=text=>{const t=String(text||'').toUpperCase().replace(/[^A-Z0-9 .'&-]/g,'').replace(/\s+/g,' ').trim().slice(0,12),flatWord=t.toLowerCase().replace(/[^a-z0-9]/g,'').replace(/0/g,'o').replace(/1/g,'i').replace(/3/g,'e').replace(/4/g,'a').replace(/5/g,'s').replace(/7/g,'t');return BAD.test(flatWord)?'':t;};
export function cleanKit(raw,base={}){
 const r=raw&&typeof raw==='object'?raw:{},color=(v,d)=>HEX.test(String(v))?String(v).toLowerCase():d,pick=(list,id,d)=>list.some(row=>row[0]===id)?id:d;
 const main=color(r.main,base.main||'#5b2a86'),trim=color(r.trim,base.trim||'#f2b632');return {main,trim,shorts:color(r.shorts,base.shorts||main),ink:color(r.ink,base.ink||'#ffffff'),edge:r.edge===null||r.edge===''?null:color(r.edge,base.edge??null),accent:color(r.accent,base.accent||trim),word:cleanWord(r.word??base.word??''),collar:pick(COLLARS,r.collar,base.collar||'round'),side:pick(SIDES,r.side,base.side||'panel'),pattern:pick(PATTERNS,r.pattern,base.pattern||'none'),letters:pick(LETTERS,r.letters,base.letters||'block'),piping:Boolean(r.piping??base.piping)};
}
