// What each player on the court looks like: his face from his photo, his jersey, his build. Two small pictures are
// painted per player and handed to the 3D court. If a photo can't be used he still gets a head, just without a face.
import {faceUrl} from './faces.js';
import {TEAM_COLORS} from './teamColors.js';
import {cleanName,teamName} from './cardLibrary.js';
import {beardAmount,layOut,paintFace,scanCutout} from './faceScan.js';
const {abs}=Math;
const sheet=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const NEUTRAL={skin:'#a47350',hair:'#231a16'};
export const rgb=color=>{const text=String(color),hex=text.match(/^#([0-9a-f]{6})/i);if(hex){const n=parseInt(hex[1],16);return [n>>16&255,n>>8&255,n&255];}const n=text.match(/[\d.]+/g);return n?n.slice(0,3).map(Number):[128,128,128];};
const bright=color=>{const [r,g,b]=rgb(color);return (r*299+g*587+b*114)/1000;};
const apart=(a,b)=>{const x=rgb(a),y=rgb(b);return x.reduce((sum,v,i)=>sum+abs(v-y[i]),0);};
// ---- uniforms ----
// Numbers people wore, by team where they changed. Anyone who isn't here gets a jersey with his name and no number,
// because a wrong number is worse than none.
const NUMBERS={stephencurry:30,klaythompson:'GSW11 DAL31',draymondgreen:23,kevindurant:'SEA35 OKC35 GSW35 BKN7 PHX35 HOU7',lebronjames:'CLE23 MIA6',michaeljordan:23,shaquilleoneal:'ORL32 LAL34 MIA32 PHX32 CLE33 BOS36',magicjohnson:32,larrybird:33,kareemabduljabbar:33,wiltchamberlain:13,billrussell:6,oscarrobertson:'CIN14 MIL1',jerrywest:44,elginbaylor:22,juliuserving:'PHI6',mosesmalone:'HOU24 PHI2',hakeemolajuwon:34,davidrobinson:50,timduncan:21,tonyparker:9,manuginobili:20,dirknowitzki:41,dwyanewade:'MIA3 CHI3 CLE9',chrispaul:3,stevenash:13,jasonkidd:'NJN5 PHX32',alleniverson:'PHI3 DEN3',tracymcgrady:'TOR1 ORL1 HOU1',vincecarter:'TOR15 NJN15 ORL15',kevingarnett:'MIN21 BOS5 BKN2',paulpierce:34,rayallen:'MIL34 SEA34 BOS20 MIA34',carmeloanthony:'DEN15 NYK7 OKC7 LAL7',dwighthoward:'ORL12 LAL12 HOU12',derrickrose:'CHI1 NYK25',russellwestbrook:'OKC0 HOU0 LAL0 LAC0 WAS4',jamesharden:'OKC13 HOU13 BKN13 PHI1 LAC1',kawhileonard:2,paulgeorge:'OKC13 LAC13 PHI8',damianlillard:0,kyrieirving:'CLE2 BOS11 BKN11 DAL11',anthonydavis:'NOP23 LAL3 DAL3',giannisantetokounmpo:34,nikolajokic:15,joelembiid:21,lukadoncic:77,jaysontatum:0,jaylenbrown:7,devinbooker:1,donovanmitchell:45,traeyoung:11,jamorant:12,shaigilgeousalexander:'OKC2',jalenbrunson:'DAL13 NYK11',karlanthonytowns:32,bamadebayo:13,jimmybutler:'CHI21 MIN23 PHI23 MIA22 GSW10',victorwembanyama:1,zionwilliamson:1,tyresehaliburton:0,deaaronfox:'SAC5 SAS4',domantassabonis:'IND11 SAC10',paolobanchero:5,cadecunningham:2,charlesbarkley:'PHI34 PHX34 HOU4',karlmalone:'UTA32 LAL11',johnstockton:12,scottiepippen:33,dennisrodman:'DET10 SAS10 CHI91',reggiemiller:31,patrickewing:33,dominiquewilkins:21,clydedrexler:22,isiahthomas:11,joedumars:4,kevinmchale:32,robertparish:0,jamesworthy:42,bobcousy:14,billwalton:32,georgegervin:44,petemaravich:'ATL44 NOJ7',davidthompson:33,willisreed:19,waltfrazier:10,benwallace:3,chaunceybillups:'DET1',granthill:33,alonzomourning:33,dikembemutombo:55,garypayton:20,shawnkemp:40,chriswebber:4,anferneehardaway:1,pennyhardaway:1,yaoming:11,paugasol:16,marcgasol:33,kevinlove:'MIN42 CLE0',blakegriffin:'LAC32',rajonrondo:9,johnwall:'WAS2',bradleybeal:3,demarderozan:'TOR10 SAS10 CHI11',kylelowry:'TOR7',jamalmurray:27,rudygobert:27,lamarcusaldridge:12,khrismiddleton:22,jrueholiday:'PHI11 NOP11 MIL21 BOS4',andreiguodala:9,alperensengun:28,chetholmgren:7,jalenwilliams:8,tyresemaxey:0,scottiebarnes:4,franzwagner:22,evanmobley:4,dariusgarland:10,desmondbane:22,jarenjacksonjr:13,laurimarkkanen:'UTA23',austinreaves:15,brandoningram:'NOP14',muggsybogues:1,tonyallen:9,joakimnoah:13,gilbertarenas:'WAS0',bernardking:30,johnhavlicek:17,nateArchibald:7,timhardaway:10,larryjohnson:2,glenrice:41,mookieblaylock:10,detlefschrempf:11,horacegrant:54,stevekerr:25,tonikukoc:7,ronharper:9,metta:37,derekfisher:2,roberthorry:5};
function numberOf(p){
 if(p.number!==undefined&&p.number!==null&&p.number!=='')return String(p.number);const key=cleanName(p.name),season=Number(p.season)||0;
 if(key==='kobebryant')return season&&season<=2006?'8':'24';if(key==='lebronjames'&&p.team==='LAL')return season===2022||season===2023?'6':'23';if(key==='michaeljordan'&&season===1995)return '45';if(key==='anthonyedwards')return season&&season<=2023?'1':'5';if(key==='robertparish')return '00';
 const value=NUMBERS[key];if(value===undefined)return null;if(typeof value==='number')return String(value);const m=value.match(new RegExp('\\b'+p.team+'(\\d+)'));return m?m[1]:null;
}
const surname=name=>{const parts=String(name||'').replace(/\s+(Jr\.?|Sr\.?|II|III|IV)$/i,'').split(' ');return (parts.length>1?parts.slice(1).join(' '):parts[0]).toUpperCase();};
// Front on the left half, back on the right. Everything outside the letters is left clear, so the jersey color shows.
function paintShirt(p,kit,k){
 const c=sheet(256*k,160*k),g=c.getContext('2d');g.scale(k,k);g.textAlign='center';g.textBaseline='middle';g.fillStyle=kit.ink;g.strokeStyle=kit.edge;g.lineJoin='round';
 const put=(text,x,y,size,width)=>{g.font='800 '+size+'px "Barlow Condensed","Arial Narrow",sans-serif';if(kit.edge){g.lineWidth=size*.13;g.strokeText(text,x,y,width);}g.fillText(text,x,y,width);},n=numberOf(p),last=surname(p.name),word=String(kit.word||p.team||'').toUpperCase();
 if(n!==null){put(word,64,44,word.length>6?21:25,80);put(n,64,88,62,80);put(last,192,30,last.length>8?18:22,92);put(n,192,82,80,92);}else{put(word,64,62,word.length>5?28:36,84);put(last,192,54,last.length>8?24:32,98);}
 return c;
}
// Two teams that can always be told apart: if the colors are close, the visitors wear white.
export function kitsFor(home,away){
 const kit=([main,trim],word)=>{const ink=apart(main,trim)<150?bright(main)>140?'#15131a':'#ffffff':trim;return {main,trim:apart(main,trim)<60?ink:trim,shorts:main,ink:bright(main)>150&&bright(ink)>150?'#15131a':ink,edge:null,word};};
 const a=kit(home.colors||TEAM_COLORS[home.code]||['#7a2fa8','#ffffff'],home.word??(home.code?teamName(home.code):'')),pair=away.colors||TEAM_COLORS[away.code]||['#c8501f','#ffffff'];
 if(apart(a.main,pair[0])>=130&&!(bright(a.main)<60&&bright(pair[0])<60))return [a,kit(pair,away.word??(away.code?teamName(away.code):''))];
 return [a,{main:'#f3f1ec',trim:pair[0],shorts:'#f3f1ec',ink:bright(pair[0])>170?'#15131a':pair[0],edge:null,word:away.word??(away.code?teamName(away.code):'')}];
}
// ---- build ----
const TALL={PG:.925,G:.94,SG:.955,SF:1,F:1.01,PF:1.035,C:1.075},KNOWN={victorwembanyama:1.13,yaoming:1.15,shaquilleoneal:1.09,manutebol:1.17,muggsybogues:.8,spudwebb:.84,earlboykins:.82,alleniverson:.9,isaiahthomas:.86,boban:1.13,bobanmarjanovic:1.13,magicjohnson:1.02,lukadoncic:1,lebronjames:1.02,kevindurant:1.06,giannisantetokounmpo:1.055,kristapsporzingis:1.1,rudygobert:1.09,shawnbradley:1.16,markeaton:1.13,wiltchamberlain:1.09,kareemabduljabbar:1.1,chriskaman:1.06,nateRobinson:.85,natrobinson:.85,natearchibald:.9,chrispaul:.9},WIDE={shaquilleoneal:.055,zionwilliamson:.045,charlesbarkley:.05,lebronjames:.025,karlmalone:.03,nikolajokic:.04,joelembiid:.03,wiltchamberlain:.02,dwighthoward:.03,lukadoncic:.025,glendavis:.06};
export const sizeOf=p=>KNOWN[cleanName(p?.name)]||TALL[p?.position]||1;
export const bulkOf=p=>WIDE[cleanName(p?.name)]??({C:.02,PF:.012}[p?.position]||0);
// How people wore their hair and what they wore with it, where it's part of how everybody remembers them. The photo decides
// for everyone else. cut is a number from CUTS, up and out are how far it stands off the head, in feet.
export const CUTS=[['bald','Bald',[0,0,0,.6]],['buzz','Buzz',[.018,.014,1,.6]],['short','Short',[.05,.02,2,.6]],['fade','Fade',[.075,.012,2,.56]],['waves','Waves',[.03,.022,5,.6]],['hightop','High top',[.24,.03,3,.58]],['curls','Curls',[.12,.05,2,.55]],['afro','Afro',[.23,.21,4,.58]],['rows','Cornrows',[.034,.03,6,.62]],['locs','Locs',[.07,.05,7,.6]],['long','Long',[.075,.06,8,.62]]];
export const cutOf=id=>(CUTS.find(([key])=>key===id)||CUTS[2])[2];
const HAIR={alleniverson:'rows',kawhileonard:'rows',latrellsprewell:'rows',jamorant:'locs',kennethfaried:'locs',buddyhield:'short',benwallace:'afro',juliuserving:'afro',artisgilmore:'afro',dariusmiles:'rows',robinlopez:'long',stevenadams:'long',andersonvarejao:'afro',joakimnoah:'long',kellyoubre:'long',billwalton:'long',petemaravich:'long',michaeljordan:'bald',shaquilleoneal:'bald',kareemabduljabbar:'short',gilbertarenas:'short',richardhamilton:'rows',carmeloanthony:'short'};
const BAND=new Set(['alleniverson','carmeloanthony','jasonterry','rajonrondo','wiltchamberlain','rasheedwallace','benwallace','richardjefferson','jimmybutler','quentinrichardson','cliffordrobinson','paulmillsap','kellyoubre']),SLEEVED=new Set(['alleniverson','rayallen','dwyanewade','carmeloanthony','jamesharden','joelembiid','kobebryant','paulgeorge','lebronjames','russellwestbrook','tracymcgrady','jimmybutler']),KNEES=new Set(['dwyanewade','kobebryant','anthonydavis','joelembiid','jamorant','lamarcusaldridge']);
// ---- faces ----
const faces=new Map();
// The same photo everywhere in the app, asked for in a way that lets the 3D court scan it.
export function loadFace(url){
 if(!url)return Promise.resolve(null);if(faces.has(url))return faces.get(url);
 const small=faceUrl(url,350),through=String(url).replace('https://a.espncdn.com/','/face/espn/').replace('https://cdn.nba.com/','/face/nba/'),tries=[small+(small.includes('?')?'&':'?')+'c=1',...(through.startsWith('/')?[through]:[])];
 const load=src=>new Promise(done=>{const img=new Image();img.crossOrigin='anonymous';img.decoding='async';img.onload=()=>{try{done(scanCutout(img));}catch{done(null);}};img.onerror=()=>done(null);img.src=src;});
 const job=(async()=>{for(const src of tries){const found=await load(src);if(found)return found;}return null;})();faces.set(url,job);return job;
}
// Your own scan (see FaceScan.jsx): the picture, where its features are, and nothing else. Old ones were a plain crop of a
// face inside an oval, so their features are where the oval put them.
const ownFace=scan=>new Promise(done=>{const old=typeof scan==='string',src=old?scan:scan.src,img=new Image();img.onload=()=>{try{const w=img.naturalWidth,h=img.naturalHeight,f=old?{cx:w*.5,half:w*.4,eye:h*.44,nose:h*.635,mouth:h*.735,chin:h*.925,top:h*.05,jaw:1}:{...scan.points,jaw:scan.points.jaw||1};done({face:layOut(img,f,{oval:true}),shape:old?null:scan.shape});}catch{done(null);}};img.onerror=()=>done(null);img.src=src;});
let noShirt=null;const blankShirt=()=>noShirt??=sheet(4,4);
const hash=text=>{let h=7;for(const c of String(text))h=(h*31+c.charCodeAt(0))>>>0;return h;};
// Everything the 3D court needs to draw one player. `ready` runs again when his face arrives.
export function dress(card,kit,{light=false}={},ready){
 const p=card.player||{},key=cleanName(p.name||''),n=hash(p.id||p.name),known=HAIR[key],out={main:kit.main,trim:kit.trim,shorts:kit.shorts,skin:NEUTRAL.skin,hair:NEUTRAL.hair,shoe:n%3?bright(kit.main)>170?kit.trim:'#f4f2ee':kit.main,sock:n%4?'#f4f2ee':'#17151c',sleeve:SLEEVED.has(key)||!p.name&&n%5===0?kit.trim==='#ffffff'?'#f4f2ee':kit.trim:null,band:BAND.has(key)?'#f4f2ee':null,knee:KNEES.has(key)?'#17151c':null,wrist:n%4===1?kit.trim:null,shirt:paintShirt(p,kit,light?1:2),face:null,size:sizeOf(p),bulk:bulkOf(p),shape:[1,1,1,1],mane:known?cutOf(known):cutOf('short'),beard:0,kitStyle:hash(kit.main+kit.trim)%3};
 const own=card.look;
 if(own){
  Object.assign(out,{skin:own.skin||out.skin,hair:own.hair||out.hair,sleeve:own.sleeve?kit.trim==='#ffffff'?'#f4f2ee':kit.trim:null,band:own.band?bright(kit.main)>150?kit.trim:'#f4f2ee':null,knee:own.knee?'#17151c':null,wrist:own.wrist?kit.trim:null,mane:cutOf(own.cut||'short'),beard:beardAmount(own.beard),shape:own.shape||out.shape});if(own.shoe)out.shoe=own.shoe;if(own.sock)out.sock=own.sock;if(own.tall)out.size=own.tall;if(own.wide!==undefined)out.bulk=own.wide;
  // Dressed for something other than a game: {kind: 'suit' or 'street', top, bottom, shirt, tie}.
  if(own.outfit){const o=own.outfit;Object.assign(out,{outfit:o.kind==='suit'?1:2,main:o.top,shorts:o.bottom,trim:o.shirt||'#f4f2ee',tie:o.kind==='suit'?o.tie||'#7a1522':null,sleeve:o.top,wrist:o.shirt||o.top,shirt:blankShirt()});}
  out.face=paintFace({skin:out.skin,hair:out.hair,eye:own.eye,beard:own.beard||0,brows:own.brows??1,seed:n%97+1});if(own.face)ownFace(own.face).then(found=>{if(found){out.face=found.face;if(found.shape)out.shape=found.shape;ready?.(out);}});return out;
 }
 const photo=card.photo||p.headshotUrl;if(!photo)out.face=paintFace({skin:out.skin,hair:out.hair,seed:n%97+1,beard:n%4});
 loadFace(photo).then(found=>{if(found){const {face,skin,hair,shape,mane,beard}=found;Object.assign(out,{face,skin,hair,shape,beard,mane:known?cutOf(known):mane});}else if(!out.face)out.face=paintFace({skin:out.skin,hair:out.hair,seed:n%97+1});ready?.(out);});return out;
}
// Fonts can arrive after the first jersey was painted.
export const fontsReady=()=>document.fonts?.load?.('800 40px "Barlow Condensed"').catch(()=>{})||Promise.resolve();
