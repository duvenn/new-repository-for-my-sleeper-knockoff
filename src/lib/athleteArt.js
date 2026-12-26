// Original full-body player art, drawn from a small skeleton. Each drawing is turned into
// one cached image, so a page of cards costs one <img> per card and nothing to animate.
// The figures are generic on purpose: no face, no logo, no likeness.
export const TEAM_COLORS={ATL:['#c8102e','#fdb927'],BOS:['#007a33','#ffffff'],BKN:['#1d1d20','#ffffff'],CHA:['#1d1160','#00788c'],CHI:['#ce1141','#111111'],CLE:['#860038','#fdbb30'],DAL:['#00538c','#b8c4ca'],DEN:['#0e2240','#fec524'],DET:['#1d42ba','#c8102e'],GSW:['#1d428a','#ffc72c'],HOU:['#ce1141','#c4ced4'],IND:['#002d62','#fdbb30'],LAC:['#c8102e','#1d428a'],LAL:['#552583','#fdb927'],MEM:['#12173f','#5d76a9'],MIA:['#98002e','#f9a01b'],MIL:['#00471b','#eee1c6'],MIN:['#0c2340','#78be20'],NOP:['#0c2340','#c8102e'],NYK:['#006bb6','#f58426'],OKC:['#007ac1','#ef3b24'],ORL:['#0077c0','#c4ced4'],PHI:['#006bb6','#ed174c'],PHX:['#1d1160','#e56020'],POR:['#e03a3e','#111111'],SAC:['#5a2d81','#c4ced4'],SAS:['#1a1d21','#c4ced4'],TOR:['#ce1141','#1d1d20'],UTA:['#002b5c','#f9a01b'],WAS:['#002b5c','#e31837']};
// Joints in a 200 x 280 frame: head, neck, hips, then [shoulder, elbow, hand] and [hip, knee, foot] for the far and near side.
export const POSES={
 dunk:{head:[112,62],neck:[106,82],hip:[92,150],far:[[114,90],[142,98],[160,122]],near:[[98,92],[122,52],[136,16]],farLeg:[[98,150],[128,170],[116,204]],nearLeg:[[86,152],[70,192],[40,222]],ball:[142,6,14],arm:1},
 jumper:{head:[98,66],neck:[98,86],hip:[98,152],far:[[110,94],[126,66],[112,38]],near:[[86,94],[88,60],[106,30]],farLeg:[[105,152],[112,196],[104,238]],nearLeg:[[91,152],[88,198],[78,240]],ball:[108,16,14],arm:1},
 dribble:{head:[116,78],neck:[106,95],hip:[84,152],far:[[116,102],[142,122],[164,108]],near:[[96,102],[84,134],[112,160]],farLeg:[[90,154],[126,182],[118,228]],nearLeg:[[78,154],[62,196],[28,226]],ball:[122,184,14]},
 cross:{head:[84,82],neck:[90,98],hip:[104,154],far:[[82,104],[58,128],[72,156]],near:[[102,106],[132,124],[120,156]],farLeg:[[98,156],[62,182],[44,230]],nearLeg:[[111,156],[148,188],[160,238]],ball:[84,176,14]},
 layup:{head:[100,64],neck:[96,84],hip:[84,150],far:[[104,92],[132,76],[150,42]],near:[[86,94],[66,122],[86,142]],farLeg:[[90,150],[126,154],[118,194]],nearLeg:[[78,152],[72,200],[54,244]],ball:[156,26,14]},
 block:{head:[92,70],neck:[94,90],hip:[98,156],far:[[106,98],[136,74],[156,40]],near:[[82,98],[70,58],[62,18]],farLeg:[[105,156],[126,194],[112,232]],nearLeg:[[91,157],[80,200],[62,238]],ball:[44,20,14]},
 fade:{head:[78,72],neck:[82,91],hip:[104,152],far:[[92,98],[106,66],[98,36]],near:[[72,100],[72,66],[92,38]],farLeg:[[110,152],[148,166],[168,202]],nearLeg:[[98,154],[106,200],[92,244]],ball:[96,18,14],arm:1},
 post:{head:[90,84],neck:[96,101],hip:[106,160],far:[[86,108],[56,116],[34,100]],near:[[108,110],[126,140],[102,150]],farLeg:[[98,162],[66,186],[58,238]],nearLeg:[[114,162],[146,190],[142,242]],ball:[92,150,14]},
 stand:{head:[100,52],neck:[100,72],hip:[100,142],far:[[116,80],[134,112],[120,138]],near:[[84,80],[68,114],[70,148]],farLeg:[[109,142],[116,190],[118,240]],nearLeg:[[91,142],[84,190],[80,240]],ball:[122,152,15]},
};
const POSITION_POSES={PG:['dribble','cross','jumper','layup'],SG:['jumper','fade','cross','layup'],SF:['dunk','fade','layup','dribble'],PF:['dunk','block','post','fade'],C:['block','dunk','post','block'],G:['dribble','jumper'],F:['dunk','fade']};
const hash=text=>{let h=2166136261;for(const ch of String(text))h=Math.imul(h^ch.charCodeAt(0),16777619);return h>>>0;};
export const poseFor=(name,position)=>{const list=POSITION_POSES[position]||POSITION_POSES.SF;return list[hash(name)%list.length];};

const n=value=>Math.round(value*10)/10;
// A limb is a tapered capsule between two joints.
function capsule([x1,y1],[x2,y2],r1,r2){
 const a=Math.atan2(y2-y1,x2-x1),px=Math.cos(a+Math.PI/2),py=Math.sin(a+Math.PI/2);
 return `M${n(x1+px*r1)} ${n(y1+py*r1)}A${r1} ${r1} 0 0 1 ${n(x1-px*r1)} ${n(y1-py*r1)}L${n(x2-px*r2)} ${n(y2-py*r2)}A${r2} ${r2} 0 0 1 ${n(x2+px*r2)} ${n(y2+py*r2)}Z`;
}
const mid=(a,b,t=.5)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
function shoe([x,y],[kx,ky],flip,fill){
 const lean=Math.max(-32,Math.min(48,(x-kx)*-.55));
 return `<g transform="translate(${n(x)} ${n(y)}) rotate(${n(lean)}) scale(${flip?-1:1} 1)"><path fill="${fill}" d="M-7-6Q0-9 6-6L9 1Q19 3 20 9L-8 9Q-10 0-7-6Z"/><path fill="#fff" fill-opacity=".9" d="M-8 8H20Q20 12 16 12H-8Z"/></g>`;
}
export function athleteSvg({pose='jumper',primary='#f02b40',secondary='#ffffff',rim='#ffffff',skin='#3a3340',flip=false,number='',ball=true}={}){
 const p=POSES[pose]||POSES.jumper,near='#00000000',faceRight=p.nearLeg[2][0]<p.hip[0]+30;
 const arm=(joints,dark)=>{const [s,e,h]=joints;return `<g fill="url(#${dark?'sd':'s'})"><path d="${capsule(s,e,8.5,6.4)}"/><path d="${capsule(e,h,6.6,4.4)}"/><circle cx="${h[0]}" cy="${h[1]}" r="6"/></g><path fill="${secondary}" d="${capsule(mid(e,h,.62),mid(e,h,.8),5.9,5.3)}"/>`;};
 const leg=(joints,dark)=>{const [h,k,f]=joints;return `<path fill="url(#${dark?'sd':'s'})" d="${capsule(h,k,13,8.6)}"/><path fill="url(#${dark?'sd':'s'})" d="${capsule(k,f,9,5)}"/><path fill="${secondary}" fill-opacity="${dark?.65:.95}" d="${capsule(mid(k,f,.66),mid(k,f,.95),6.8,5.6)}"/>${shoe(f,k,!faceRight,dark?'#23202a':primary)}`;};
 const shorts=(joints,dark)=>{const [h,k]=joints;return `<path fill="url(#${dark?'jd':'j'})" d="${capsule(h,mid(h,k,.72),15.5,14.5)}"/><path stroke="${secondary}" stroke-width="2.6" fill="none" stroke-opacity="${dark?.5:1}" d="M${n(mid(h,k,.72)[0]-13)} ${n(mid(h,k,.72)[1]+4)}L${n(mid(h,k,.72)[0]+13)} ${n(mid(h,k,.72)[1]+4)}"/>`;};
 const [nx,ny]=p.neck,[hx,hy]=p.hip;
 const lean=Math.atan2(hx-nx,hy-ny)*-180/Math.PI,cx=(nx+hx)/2,cy=(ny+hy)/2,len=Math.hypot(hx-nx,hy-ny);
 const torso=`<g transform="translate(${n(cx)} ${n(cy)}) rotate(${n(lean)})"><path fill="url(#j)" d="M-19 ${n(-len/2+8)}Q-13 ${n(-len/2+2)}-10 ${n(-len/2-2)}Q0 ${n(-len/2+10)} 10 ${n(-len/2-2)}Q13 ${n(-len/2+2)} 19 ${n(-len/2+8)}Q18 0 16.5 ${n(len/2+4)}L-16.5 ${n(len/2+4)}Q-18 0-19 ${n(-len/2+8)}Z"/><path fill="none" stroke="${secondary}" stroke-width="2.4" d="M-10 ${n(-len/2-2)}Q0 ${n(-len/2+10)} 10 ${n(-len/2-2)}"/><path fill="${secondary}" d="M-16.5 ${n(len/2)}H16.5V${n(len/2+4)}H-16.5Z"/><path fill="#000" fill-opacity=".2" d="M4 ${n(-len/2+6)}Q12 0 8 ${n(len/2+4)}L16.5 ${n(len/2+4)}Q18 0 19 ${n(-len/2+8)}Z"/>${number!==''?`<text x="0" y="${n(len*.12)}" text-anchor="middle" font-family="Barlow Condensed,Arial Narrow,sans-serif" font-weight="800" font-size="25" fill="${secondary}">${String(number).replace(/[^0-9]/g,'').slice(0,2)}</text>`:''}</g>`;
 const [bx,by,br]=p.ball;
 const ballSvg=ball?`<g><circle cx="${bx}" cy="${by}" r="${br}" fill="url(#b)"/><path fill="none" stroke="#3a1606" stroke-width="1.5" d="M${bx-br} ${by}H${bx+br}M${bx} ${by-br}V${by+br}M${bx-br*.68} ${by-br*.72}Q${bx-br*.1} ${by} ${bx-br*.68} ${by+br*.72}M${bx+br*.68} ${by-br*.72}Q${bx+br*.1} ${by} ${bx+br*.68} ${by+br*.72}"/></g>`:'';
 const [hdx,hdy]=p.head;
 const head=`<path fill="url(#s)" d="${capsule([nx,ny+2],mid(p.neck,p.head,.6),8,7)}"/><g transform="rotate(${n((hdx-nx)*1.1)} ${hdx} ${hdy})"><path fill="url(#s)" d="M${hdx-11} ${hdy-5}Q${hdx-11} ${hdy-17} ${hdx} ${hdy-17}Q${hdx+11} ${hdy-17} ${hdx+11} ${hdy-5}Q${hdx+11} ${hdy+8} ${hdx+2} ${hdy+13}Q${hdx-2} ${hdy+14} ${hdx-6} ${hdy+10}Q${hdx-11} ${hdy+4} ${hdx-11} ${hdy-5}Z"/><path fill="${secondary}" d="M${hdx-11.4} ${hdy-9}Q${hdx} ${hdy-13} ${hdx+11.4} ${hdy-9}V${hdy-4}Q${hdx} ${hdy-8} ${hdx-11.4} ${hdy-4}Z"/></g>`;
 const body=`${arm(p.far,true)}${leg(p.farLeg,true)}${shorts(p.farLeg,true)}${leg(p.nearLeg)}${shorts(p.nearLeg)}${torso}${head}${p.arm?ballSvg:''}${arm(p.near)}${p.arm?'':ballSvg}`;
 // The rim light is the same figure drawn once behind itself in one flat color. A filter would look
 // the same but has to be recomputed for every card on screen.
 const outline=body.replace(/<text.*?<\/text>/g,'').replace(/<path[^>]*fill="none"[^>]*>/g,'').replace(/<path stroke=[^>]*>/g,'').replace(/ (fill|stroke|stroke-width|fill-opacity)="[^"]*"/g,'').replace(/<(path|circle|g)/g,'<$1 fill="'+rim+'"');
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 -10 200 270" width="400" height="540"><defs><linearGradient id="s" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${rim}"/><stop offset=".3" stop-color="${skin}"/><stop offset="1" stop-color="#17131c"/></linearGradient><linearGradient id="sd" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${skin}"/><stop offset="1" stop-color="#0f0c13"/></linearGradient><linearGradient id="j" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".0"/><stop offset="0" stop-color="${primary}"/><stop offset="1" stop-color="${primary}"/></linearGradient><linearGradient id="jd"><stop offset="0" stop-color="${primary}"/><stop offset="1" stop-color="#111"/></linearGradient><radialGradient id="b" cx=".35" cy=".3"><stop offset="0" stop-color="#ffb067"/><stop offset=".6" stop-color="#dd7029"/><stop offset="1" stop-color="#6d2a0a"/></radialGradient></defs><g${flip?' transform="translate(200 0) scale(-1 1)"':''}><g stroke="${rim}" stroke-width="3.2" stroke-linejoin="round">${outline}</g>${body}</g></svg>`;
}
const cache=new Map();
export function athleteArt(options){
 const key=JSON.stringify(options);let url=cache.get(key);
 if(!url){url='data:image/svg+xml,'+encodeURIComponent(athleteSvg(options));if(cache.size>900)cache.clear();cache.set(key,url);}
 return url;
}
export function cardAthlete(card){
 const [primary,secondary]=TEAM_COLORS[card.player.team]||['#33303c','#e9e6ee'];
 return athleteArt({pose:poseFor(card.player.name,card.player.position),primary,secondary,rim:'#f4f1f7',flip:hash(card.player.name)%7>3});
}

// Vector pictures are redrawn on the main thread each time they scroll into view, which is what makes
// long card lists stutter. So each figure is painted once, a couple per frame, and cards copy that.
const ART_W=170,ART_H=230;
const painted=new Map(),waiting=new Map();let working=false;
export const paintedArt=url=>painted.get(url)||null;
async function work(){
 if(working)return;working=true;
 while(waiting.size){
  const started=performance.now();
  while(waiting.size&&performance.now()-started<5){
   const [url,calls]=waiting.entries().next().value;waiting.delete(url);
   try{
    const img=new Image();img.src=url;await img.decode();
    const canvas=document.createElement('canvas');canvas.width=ART_W;canvas.height=ART_H;canvas.getContext('2d').drawImage(img,0,0,ART_W,ART_H);
    const blob=await new Promise(resolve=>canvas.toBlob(resolve)),small=blob?URL.createObjectURL(blob):url;
    painted.set(url,small);calls.forEach(call=>call(small));
   }catch{/* the card still shows its rating, headshot and name */}
  }
  await new Promise(resolve=>requestAnimationFrame(resolve));
 }
 working=false;
}
export function requestArt(url,call){
 const ready=painted.get(url);if(ready){call(ready);return()=>{};}
 const calls=waiting.get(url)||new Set();calls.add(call);waiting.set(url,calls);work();
 return()=>{calls.delete(call);if(!calls.size)waiting.delete(url);};
}
