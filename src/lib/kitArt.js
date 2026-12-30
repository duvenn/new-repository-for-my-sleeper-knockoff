// Uniforms. One picture goes round the whole shirt and shorts, the way real ones are printed, with the middle of the chest
// in the middle and the spine at both edges. A design is a handful of choices, so anybody can make one (see KitMaker.jsx).
const {abs,max,min,PI}=Math;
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
function flat(kit,S,plain=false){
 const key=JSON.stringify([kit.main,kit.trim,kit.shorts,kit.accent,kit.side,kit.pattern,kit.word,kit.letters,kit.ink,kit.edge,plain,S]);if(flats.has(key))return flats.get(key);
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
 // The sides, on the shirt and down the shorts, with a thin line of the other color along each edge.
 const s=kit.side||'panel',edge=kit.trim,line=contrast(kit),thin=.018*ft,fill=run=>{g.fillStyle=edge;g.beginPath();run();g.fill();},rule=run=>{g.strokeStyle=line;g.lineWidth=thin;g.beginPath();run();g.stroke();};
 for(const u of [.25,.75]){const x=X(u);
  if(s==='panel'){fill(()=>{g.rect(x-.17*ft,Y(4.95),.34*ft,belt-Y(4.95));g.moveTo(x-.12*ft,belt);g.lineTo(x+.12*ft,belt);g.lineTo(x+.19*ft,S);g.lineTo(x-.19*ft,S);});for(const k of [-1,1])rule(()=>{g.moveTo(x+k*.15*ft,Y(4.95));g.lineTo(x+k*.15*ft,belt);g.moveTo(x+k*.10*ft,belt);g.lineTo(x+k*.17*ft,S);});}
  else if(s==='wedge'){fill(()=>{g.moveTo(x,Y(4.98));g.lineTo(x-.25*ft,belt);g.lineTo(x+.25*ft,belt);});fill(()=>{g.moveTo(x-.22*ft,belt);g.lineTo(x+.22*ft,belt);g.lineTo(x+.07*ft,S);g.lineTo(x-.07*ft,S);});for(const k of [-1,1])rule(()=>{g.moveTo(x+k*.012*ft,Y(4.9));g.lineTo(x+k*.225*ft,belt);g.lineTo(x+k*.05*ft,S);});}
  else if(s==='double'){fill(()=>{for(const d of [-.13,.05])g.rect(x+d*ft,Y(4.98),.08*ft,S);});rule(()=>{g.moveTo(x,Y(4.98));g.lineTo(x,S);});}
  else if(s==='curve'){for(const k of [-1,1]){fill(()=>{g.moveTo(x+k*.06*ft,Y(5.0));g.bezierCurveTo(x+k*.10*ft,Y(4.7),x+k*.34*ft,Y(4.5),x+k*.20*ft,belt);g.lineTo(x,belt);g.lineTo(x,Y(5.0));});fill(()=>{g.moveTo(x,belt);g.lineTo(x+k*.12*ft,belt);g.bezierCurveTo(x+k*.16*ft,Y(3.4),x+k*.32*ft,Y(2.9),x+k*.34*ft,S);g.lineTo(x,S);});rule(()=>{g.moveTo(x+k*.045*ft,Y(5.0));g.bezierCurveTo(x+k*.08*ft,Y(4.7),x+k*.32*ft,Y(4.5),x+k*.18*ft,belt);g.lineTo(x+k*.10*ft,belt);g.bezierCurveTo(x+k*.14*ft,Y(3.4),x+k*.30*ft,Y(2.9),x+k*.32*ft,S);});}}
 }
 if(s==='split'){g.fillStyle=edge;g.fillRect(0,0,S*.25,belt);g.fillRect(S*.5,0,S*.25,belt);g.fillRect(S*.25,belt,S*.25,S-belt);g.fillRect(S*.75,belt,S*.25,S-belt);}
 // The hem of the shorts: a band, a line and a band. The waistband is a stripe of its own with a small badge in front.
 if(!plain||kit.word!==''){g.fillStyle=edge;g.fillRect(0,Y(2.555),S,S);g.fillStyle=line;g.fillRect(0,Y(2.522),S,.020*ft);}else{g.fillStyle=edge;g.fillRect(0,Y(2.50),S,S);}
 g.fillStyle=edge;g.fillRect(0,Y(4.16),S,.14*ft);g.fillStyle=line;g.globalAlpha=.9;g.fillRect(0,Y(4.128),S,.010*ft);g.fillRect(0,Y(4.040),S,.010*ft);g.globalAlpha=1;
 if(!plain){
  const word=String(kit.word||'').toUpperCase();if(word){g.save();g.translate(X(.5),Y(4.084));g.fillStyle=line;g.beginPath();g.ellipse(0,0,.062*ft,.046*ft,0,0,PI*2);g.fill();g.fillStyle=bright(line)>140?'#15131a':'#ffffff';g.font=LETTERS[0][2].replace('$',String(Math.round(.066*ft)));g.textAlign='center';g.textBaseline='middle';g.fillText(word[0],0,.004*ft);g.restore();}
  if(word)letter(g,kit,word,X(.5),Y(5.02),(word.length>9?.23:word.length>7?.26:word.length>5?.30:.34)*ft,.84*ft,ft,ARCH[kit.letters]??.10);
  // Whoever made it signs it, small: on the chest and on the left leg.
  g.font=LETTERS[1][2].replace('$',String(Math.round(.062*ft)));g.textAlign='center';g.textBaseline='middle';g.fillStyle=kit.ink;g.fillText('CS',X(.5)-.31*ft,Y(5.235));g.fillStyle=bright(kit.shorts||kit.main)>140?'#15131a':'#ffffff';g.fillText('CS',X(.5)+.50*ft,Y(2.70));
 }
 flats.set(key,c);if(flats.size>14)flats.delete(flats.keys().next().value);return c;
}
const surname=name=>{const parts=String(name||'').replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i,'').split(' ');return (parts.length>1?parts.slice(1).join(' '):parts[0]).toUpperCase();};
// One player's uniform: the team's cloth with his number and name on it. `plain` leaves both off, for reveals.
export function paintKit(kit,{name='',number=null,plain=false}={},S=512){
 const c=sheet(S,S),g=c.getContext('2d'),ft=S/KIT_TALL,Y=z=>(KIT_TOP-z)/KIT_TALL*S;g.drawImage(flat(kit,S,plain),0,0);if(plain)return c;
 const last=surname(name),n=number===null||number===undefined||number===''?null:String(number),back=(text,z,size,wide,arch)=>{for(const u of [0,S])letter(g,kit,text,u,Y(z),size*ft,wide*ft,ft,arch);};
 if(n!==null){letter(g,kit,n,S/2,Y(4.635),.56*ft,.60*ft,ft,0);back(last,5.36,last.length>10?.17:last.length>8?.20:.23,1.0,.045);back(n,4.83,.86,.86,0);}
 else back(last,5.12,last.length>9?.24:.32,1.02,.05);
 return c;
}
// How much a word across the chest bends, by lettering.
const ARCH={block:.11,slant:.05,wide:.08,classic:.14};
// The color that stands out from both the cloth and the trim, for thin lines and outlines.
export const contrast=kit=>{
 if(kit.edge)return kit.edge;const ink=kit.ink||kit.trim;
 // On white, a hard black outline looks cheap: use the team's third color, or a pale version of the letters.
 if(bright(kit.main)>200)return kit.accent&&apart(kit.accent,kit.main)>150&&apart(kit.accent,ink)>150?kit.accent:mixColor(ink,'#ffffff',.62);
 return ['#ffffff','#15131a'].map(q=>[Math.min(apart(q,kit.main),apart(q,ink)),q]).sort((a,b)=>b[0]-a[0])[0][1];
};
// Letters sewn on in layers: an outline, a second one where there's room for it, and the face, with a bit of stitching and
// tiny holes in the face the way real ones have. Words bend: the ends sit lower and stand taller than the middle.
function letter(g,kit,text,x,y,size,wide,ft,arch=0){
 if(!text)return;const font=LETTERS[idOf(LETTERS,kit.letters)][2];g.save();g.textBaseline='middle';g.textAlign='center';g.lineJoin='round';g.miterLimit=2;g.font=font.replace('$',String(Math.round(size)));
 const list=[...text],gap=size*.035,w=list.map(q=>g.measureText(q).width+gap),all=w.reduce((a,b)=>a+b,0),fit=min(1,wide/all),out=contrast(kit),spot=[];let at=-all/2;for(const [i,q] of list.entries()){const mid=at+w[i]/2,u=all?mid/(all/2):0;spot.push([q,x+mid*fit,y+arch*ft*u*u*(all*fit/ft/.84),arch?1+.24*u*u:1,arch*u*.9]);at+=w[i];}
 const each=run=>{for(const [q,px,py,tall,turn] of spot){g.save();g.translate(px,py);g.transform(fit,turn*.55,0,tall,0,0);run(q);g.restore();}},thick=max(size*(bright(kit.main)<120&&bright(kit.ink)>150?.075:.105),1.4);
 g.strokeStyle='#00000030';g.lineWidth=thick*1.5;each(q=>g.strokeText(q,size*.012,size*.02));g.strokeStyle=out;g.lineWidth=thick;each(q=>g.strokeText(q,0,0));
 if(kit.trim&&apart(kit.trim,kit.ink)>120&&apart(kit.trim,out)>120&&apart(kit.trim,kit.main)>90){g.strokeStyle=kit.trim;g.lineWidth=thick*.5;each(q=>g.strokeText(q,0,0));}
 g.fillStyle=kit.ink;each(q=>g.fillText(q,0,0));if(size>46){g.strokeStyle=bright(kit.ink)>128?'#00000030':'#ffffff2c';g.lineWidth=max(1,size*.010);g.setLineDash([size*.03,size*.018]);each(q=>{g.save();g.scale(.93,.95);g.strokeText(q,0,0);g.restore();});g.setLineDash([]);}
 g.restore();
}
// Whatever comes in, a design that can be worn.
const HEX=/^#[0-9a-f]{6}$/i,BAD=/fuck|shit|cunt|nigg|fag|rape|nazi|kkk|hitler|bitch|dick|cock|puss|slut|whore|porn|penis|vagin|retard|chink|spic|kike|coon/i;
export const cleanWord=text=>{const t=String(text||'').toUpperCase().replace(/[^A-Z0-9 .'&-]/g,'').replace(/\s+/g,' ').trim().slice(0,12),flatWord=t.toLowerCase().replace(/[^a-z0-9]/g,'').replace(/0/g,'o').replace(/1/g,'i').replace(/3/g,'e').replace(/4/g,'a').replace(/5/g,'s').replace(/7/g,'t');return BAD.test(flatWord)?'':t;};
export function cleanKit(raw,base={}){
 const r=raw&&typeof raw==='object'?raw:{},color=(v,d)=>HEX.test(String(v))?String(v).toLowerCase():d,pick=(list,id,d)=>list.some(row=>row[0]===id)?id:d;
 const main=color(r.main,base.main||'#5b2a86'),trim=color(r.trim,base.trim||'#f2b632');return {main,trim,shorts:color(r.shorts,base.shorts||main),ink:color(r.ink,base.ink||'#ffffff'),edge:r.edge===null||r.edge===''?null:color(r.edge,base.edge??null),accent:color(r.accent,base.accent||trim),word:cleanWord(r.word??base.word??''),collar:pick(COLLARS,r.collar,base.collar||'round'),side:pick(SIDES,r.side,base.side||'panel'),pattern:pick(PATTERNS,r.pattern,base.pattern||'none'),letters:pick(LETTERS,r.letters,base.letters||'block'),piping:Boolean(r.piping??base.piping)};
}
