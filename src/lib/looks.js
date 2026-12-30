// What each player on the court looks like: his face, built from his recipe (see faceRecipe.js), his uniform, his build
// and what he wears with it. people3d.js draws what comes out of `dress`.
import {faceUrl} from './faces.js';
import {outfitOf} from './wear.js';
import {TEAM_COLORS} from './teamColors.js';
import {cleanName,teamName} from './cardLibrary.js';
import {layOut,paintFace,readPixels} from './faceScan.js';
import {CUTS,buildFace,cleanRecipe,cutOf,recipeFor,recipeFromScan} from './faceRecipe.js';
import {apart,bright,cleanKit,collarOf,contrast as contrastOf,mixColor,paintKit,rgb} from './kitArt.js';
export {CUTS,cutOf,rgb};
// ---- uniforms ----
// Numbers people wore, by team where they changed. Anyone who isn't here gets a jersey with his name and no number,
// because a wrong number is worse than none.
const NUMBERS={stephencurry:30,klaythompson:'GSW11 DAL31',draymondgreen:23,kevindurant:'SEA35 OKC35 GSW35 BKN7 PHX35 HOU7',lebronjames:'CLE23 MIA6',michaeljordan:23,shaquilleoneal:'ORL32 LAL34 MIA32 PHX32 CLE33 BOS36',magicjohnson:32,larrybird:33,kareemabduljabbar:33,wiltchamberlain:13,billrussell:6,oscarrobertson:'CIN14 MIL1',jerrywest:44,elginbaylor:22,juliuserving:'PHI6',mosesmalone:'HOU24 PHI2',hakeemolajuwon:34,davidrobinson:50,timduncan:21,tonyparker:9,manuginobili:20,dirknowitzki:41,dwyanewade:'MIA3 CHI3 CLE9',chrispaul:3,stevenash:13,jasonkidd:'NJN5 PHX32',alleniverson:'PHI3 DEN3',tracymcgrady:'TOR1 ORL1 HOU1',vincecarter:'TOR15 NJN15 ORL15',kevingarnett:'MIN21 BOS5 BKN2',paulpierce:34,rayallen:'MIL34 SEA34 BOS20 MIA34',carmeloanthony:'DEN15 NYK7 OKC7 LAL7',dwighthoward:'ORL12 LAL12 HOU12',derrickrose:'CHI1 NYK25',russellwestbrook:'OKC0 HOU0 LAL0 LAC0 WAS4',jamesharden:'OKC13 HOU13 BKN13 PHI1 LAC1',kawhileonard:2,paulgeorge:'OKC13 LAC13 PHI8',damianlillard:0,kyrieirving:'CLE2 BOS11 BKN11 DAL11',anthonydavis:'NOP23 LAL3 DAL3',giannisantetokounmpo:34,nikolajokic:15,joelembiid:21,lukadoncic:77,jaysontatum:0,jaylenbrown:7,devinbooker:1,donovanmitchell:45,traeyoung:11,jamorant:12,shaigilgeousalexander:'OKC2',jalenbrunson:'DAL13 NYK11',karlanthonytowns:32,bamadebayo:13,jimmybutler:'CHI21 MIN23 PHI23 MIA22 GSW10',victorwembanyama:1,zionwilliamson:1,tyresehaliburton:0,deaaronfox:'SAC5 SAS4',domantassabonis:'IND11 SAC10',paolobanchero:5,cadecunningham:2,charlesbarkley:'PHI34 PHX34 HOU4',karlmalone:'UTA32 LAL11',johnstockton:12,scottiepippen:33,dennisrodman:'DET10 SAS10 CHI91',reggiemiller:31,patrickewing:33,dominiquewilkins:21,clydedrexler:22,isiahthomas:11,joedumars:4,kevinmchale:32,robertparish:0,jamesworthy:42,bobcousy:14,billwalton:32,georgegervin:44,petemaravich:'ATL44 NOJ7',davidthompson:33,willisreed:19,waltfrazier:10,benwallace:3,chaunceybillups:'DET1',granthill:33,alonzomourning:33,dikembemutombo:55,garypayton:20,shawnkemp:40,chriswebber:4,anferneehardaway:1,pennyhardaway:1,yaoming:11,paugasol:16,marcgasol:33,kevinlove:'MIN42 CLE0',blakegriffin:'LAC32',rajonrondo:9,johnwall:'WAS2',bradleybeal:3,demarderozan:'TOR10 SAS10 CHI11',kylelowry:'TOR7',jamalmurray:27,rudygobert:27,lamarcusaldridge:12,khrismiddleton:22,jrueholiday:'PHI11 NOP11 MIL21 BOS4',andreiguodala:9,alperensengun:28,chetholmgren:7,jalenwilliams:8,tyresemaxey:0,scottiebarnes:4,franzwagner:22,evanmobley:4,dariusgarland:10,desmondbane:22,jarenjacksonjr:13,laurimarkkanen:'UTA23',austinreaves:15,brandoningram:'NOP14',muggsybogues:1,tonyallen:9,joakimnoah:13,gilbertarenas:'WAS0',bernardking:30,johnhavlicek:17,nateArchibald:7,timhardaway:10,larryjohnson:2,glenrice:41,mookieblaylock:10,detlefschrempf:11,horacegrant:54,stevekerr:25,tonikukoc:7,ronharper:9,metta:37,derekfisher:2,roberthorry:5};
export function numberOf(p){
 if(p.number!==undefined&&p.number!==null&&p.number!=='')return String(p.number);const key=cleanName(p.name),season=Number(p.season)||0;
 if(key==='kobebryant')return season&&season<=2006?'8':'24';if(key==='lebronjames'&&p.team==='LAL')return season===2022||season===2023?'6':'23';if(key==='michaeljordan'&&season===1995)return '45';if(key==='anthonyedwards')return season&&season<=2023?'1':'5';if(key==='robertparish')return '00';
 const value=NUMBERS[key];if(value===undefined)return null;if(typeof value==='number')return String(value);const m=value.match(new RegExp('\\b'+p.team+'(\\d+)'));return m?m[1]:null;
}
// How each team cuts its uniform: collar, sides, pattern, letters and piping. Our own designs in the team's colors.
const CLOTH={ATL:'vee wedge none block',BOS:'round none none block 1',BKN:'vee double none slant',CHA:'round curve pin block',CHI:'vee panel none block 1',CLE:'round wedge none block',DAL:'round curve none wide',DEN:'vee panel chevron block',DET:'round double none block',GSW:'round none none wide 1',HOU:'wide wedge none slant',IND:'vee none pin block',LAC:'round panel none slant',LAL:'round panel none block 1',MEM:'round curve diamond wide',MIA:'vee panel none slant 1',MIL:'round wedge none block',MIN:'round curve chevron block',NOP:'vee double none block',NYK:'round double none block',OKC:'round wedge fade slant',ORL:'vee none pin wide',PHI:'round panel none block 1',PHX:'vee curve rays slant',POR:'round double none slant',SAC:'vee wedge none block',SAS:'round double none wide',TOR:'round none chevron block',UTA:'wide panel fade block',WAS:'round panel hoops block'};
const ANY=['round panel none block','vee wedge none slant','round double none block 1','wide curve none wide','vee none pin block','round wedge fade block'];
const hash=text=>{let h=7;for(const c of String(text))h=(h*31+c.charCodeAt(0))>>>0;return h;};
const cloth=(kit,code)=>{const [collar,side,pattern,letters,piping]=(CLOTH[code]||ANY[hash(kit.main+kit.trim+(kit.word||''))%ANY.length]).split(' ');return {...kit,collar:kit.collar||collar,side:kit.side||side,pattern:kit.pattern||pattern,letters:kit.letters||letters,piping:kit.piping??Boolean(piping)};};
// Two teams that can always be told apart: if the colors are close, the visitors wear white. A team can bring a finished
// design of its own as `kit` (see KitMaker.jsx).
export function kitsFor(home,away){
 const make=(team,main,trim,word)=>{const ink=apart(main,trim)<150?bright(main)>140?'#15131a':'#ffffff':trim;return cloth({main,trim:apart(main,trim)<60?ink:trim,shorts:main,ink:bright(main)>150&&bright(ink)>150?'#15131a':ink,edge:null,word},team.code);},wordOf=team=>team.word??(team.code?teamName(team.code):''),colorsOf=(team,d)=>team.colors||TEAM_COLORS[team.code]||d;
 const a=home.kit?cleanKit(home.kit,{word:wordOf(home)}):make(home,...colorsOf(home,['#7a2fa8','#ffffff']),wordOf(home)),pair=colorsOf(away,['#c8501f','#ffffff']),b=away.kit?cleanKit(away.kit,{word:wordOf(away)}):null,main=b?b.main:pair[0];
 if(apart(a.main,main)>=130&&!(bright(a.main)<60&&bright(main)<60))return [a,b||make(away,...pair,wordOf(away))];
 // Too close: light against dark, whichever the home team isn't.
 const light=bright(a.main)<150,base=light?'#f3f1ec':'#1b1a20',tone=b?b.trim:pair[0],ink=light?bright(tone)>170?'#15131a':tone:bright(tone)<70?'#ffffff':tone;
 return [a,{...(b||cloth({},away.code)),main:base,shorts:base,trim:apart(tone,base)<90?light?'#15131a':'#ffffff':tone,ink,edge:null,accent:mixColor(base,tone,.25),word:b?b.word:wordOf(away)}];
}
// ---- build ----
const TALL={PG:.925,G:.94,SG:.955,SF:1,F:1.01,PF:1.035,C:1.075},KNOWN={victorwembanyama:1.13,yaoming:1.15,shaquilleoneal:1.09,manutebol:1.17,muggsybogues:.8,spudwebb:.84,earlboykins:.82,alleniverson:.9,isaiahthomas:.86,boban:1.13,bobanmarjanovic:1.13,magicjohnson:1.02,lukadoncic:1,lebronjames:1.02,kevindurant:1.06,giannisantetokounmpo:1.055,kristapsporzingis:1.1,rudygobert:1.09,shawnbradley:1.16,markeaton:1.13,wiltchamberlain:1.09,kareemabduljabbar:1.1,chriskaman:1.06,nateRobinson:.85,natrobinson:.85,natearchibald:.9,chrispaul:.9,zacheedey:1.12,chetholmgren:1.07,cooperflagg:1.03};
const BUILD={shaquilleoneal:'.6 1.15',zionwilliamson:'.8 .85',charlesbarkley:'.5 .95',lebronjames:'.95 .2',karlmalone:'1.1 .2',nikolajokic:'.1 .65',joelembiid:'.5 .5',wiltchamberlain:'.8 .1',dwighthoward:'1.2 .2',lukadoncic:'.1 .4',glendavis:'.2 1.2',giannisantetokounmpo:'.8 0',kevindurant:'0 0 1',victorwembanyama:'0 0 .9',chetholmgren:'0 0 1.1',brandoningram:'0 0 .9',stephencurry:'.1 0 .25',ronartest:'.8 .4',metta:'.8 .4',anthonyedwards:'.7 .1',russellwestbrook:'.8 0',stevenadams:'.8 .6',jarenjacksonjr:'.3 0 .3',davidrobinson:'1 0',yaoming:'.1 .5',tacofall:'0 0 1',manutebol:'0 0 1.3',shawnbradley:'0 0 1',tayshaunprince:'0 0 1',alexcaruso:'.4 0',jimmybutler:'.6 .1',kawhileonard:'.7 .1',juliusrandle:'.8 .5',bamadebayo:'.9 .1',domantassabonis:'.4 .4',alperensengun:'.1 .4',zacheedey:'.3 .7',patrickewing:'.8 .2',hakeemolajuwon:'.7 0',mosesmalone:'.6 .3'};
export const sizeOf=p=>KNOWN[cleanName(p?.name)]||(Number(p?.inches)>60?Number(p.inches)/80:0)||TALL[p?.position]||1;
export function buildOf(p){const own=BUILD[cleanName(p?.name)];if(own){const [muscle=0,heavy=0,lean=0]=own.split(' ').map(Number);return {muscle,heavy,lean};}const n=hash(p?.id||p?.name)%100/100,[m,h,l]={C:[.45,.35,0],PF:[.45,.15,0],SF:[.3,0,.1],F:[.35,.05,.05],SG:[.2,0,.25],PG:[.12,0,.3],G:[.15,0,.25]}[p?.position]||[.25,.05,.1];return {muscle:m*(.5+n),heavy:h*(.4+n*.9),lean:l*(1.4-n)};}
export const bulkOf=p=>buildOf(p).heavy*.05;
// How people wore their hair and what they wore with it, where it's part of how everybody remembers them.
const HAIR={alleniverson:'rows',kawhileonard:'rows',latrellsprewell:'rows',jamorant:'locs',kennethfaried:'locs',benwallace:'afro',juliuserving:'afro',artisgilmore:'afro',dariusmiles:'rows',robinlopez:'long',stevenadams:'long',andersonvarejao:'afro',joakimnoah:'long',kellyoubre:'long',billwalton:'long',petemaravich:'long',michaeljordan:'bald',shaquilleoneal:'bald',kareemabduljabbar:'short',gilbertarenas:'short',richardhamilton:'rows',carmeloanthony:'rows',charlesbarkley:'bald',derrickcoleman:'fade',jaylenbrown:'hightop',jasonterry:'buzz',garypayton:'bald',alonzomourning:'bald',vincecarter:'buzz',paulpierce:'buzz',kobebryant:'buzz',jarrettallen:'afro',cobywhite:'afro',jalengreen:'twists',traeyoung:'long',brandoningram:'twists',shaigilgeousalexander:'twists'},BEARD={jamesharden:[3,.075],lebronjames:[3,.018],kawhileonard:[2,.012],kyrieirving:[3,.012],joelembiid:[3,.012],bakeredwards:[3,.02],stephencurry:[2,.007],klaythompson:[3,.008],jaysontatum:[3,.007],damianlillard:[3,.009],demarderozan:[3,.009],nikolajokic:[1,.005],karlmalone:[4,.008],billwalton:[3,.05],waltfrazier:[3,.02],drewgooden:[3,.03],baronDavis:[3,.04]};
const BAND=new Set(['alleniverson','carmeloanthony','jasonterry','rajonrondo','wiltchamberlain','rasheedwallace','benwallace','richardjefferson','jimmybutler','quentinrichardson','cliffordrobinson','paulmillsap','kellyoubre']),SLEEVED=new Set(['alleniverson','rayallen','dwyanewade','carmeloanthony','jamesharden','joelembiid','kobebryant','paulgeorge','lebronjames','russellwestbrook','tracymcgrady','jimmybutler','jaysontatum','devinbooker']),KNEES=new Set(['dwyanewade','kobebryant','anthonydavis','joelembiid','jamorant','lamarcusaldridge','zionwilliamson']);
// ---- a quick look at a headshot ----
const looks=new Map();
// Reads a headshot once and hands back his recipe, or null when there's no reading it. The photo itself isn't used.
export function scanHeadshot(url){
 if(!url)return Promise.resolve(null);if(looks.has(url))return looks.get(url);
 const small=faceUrl(url,350),through=String(url).replace('https://a.espncdn.com/','/face/espn/').replace('https://cdn.nba.com/','/face/nba/'),tries=[small+(small.includes('?')?'&':'?')+'c=1',...(through.startsWith('/')?[through]:[])];
 const load=src=>new Promise(done=>{const img=new Image();img.crossOrigin='anonymous';img.decoding='async';img.onload=()=>{try{const w=260,h=Math.round(w*img.naturalHeight/img.naturalWidth),c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h);const d=g.getImageData(0,0,w,h).data;done(recipeFromScan(readPixels(d,w,h),d,w,h));}catch{done(null);}};img.onerror=()=>done(null);img.src=src;});
 const job=(async()=>{for(const src of tries){const found=await load(src);if(found)return found;}return null;})();looks.set(url,job);return job;
}
// Your own scan (see FaceScan.jsx) is the one photo that goes on a head, because it's yours and stays on this device.
const ownFace=scan=>new Promise(done=>{const old=typeof scan==='string',src=old?scan:scan.src,img=new Image();img.onload=()=>{try{const w=img.naturalWidth,h=img.naturalHeight,f=old?{cx:w*.5,half:w*.4,eye:h*.44,nose:h*.635,mouth:h*.735,chin:h*.925,top:h*.05,jaw:1}:{...scan.points,jaw:scan.points.jaw||1};done({face:layOut(img,f,{oval:true}),shape:old?null:scan.shape});}catch{done(null);}};img.onerror=()=>done(null);img.src=src;});
const NEUTRAL=['#8a5636','#6a3f27','#a86f48','#7a4a2e','#5a3422'];
// The four numbers a scan of your own face gives, as shapes of the head.
export const shapeFrom=([width=1,jaw=1,nose=1,chin=1]=[])=>({wide:(width-1)*6.2,...(jaw>=1?{square:(jaw-1)*4}:{wedge:(1-jaw)*4}),noseD:(nose-1)*1.2,noseW:(nose-1)*.5,chinH:(chin-1)*2});
const WHITE='#f4f2ee',BLACK='#17151c',done=new Map();
// Everything the 3D court needs to draw one player. `ready` runs again when his face arrives.
// as: 'game', 'bench' (a shooting shirt over the shorts), 'warm' (a hoodie and pants) or 'mystery', which is somebody with
// no face, name, number or team yet.
// wear: his own clothes, hat and shoes for walking around in (see wear.js).
export function dress(card,kit,{light=false,hd=false,as='game',wear=card.wear||null}={},ready){
 const p=card.player||{},own=card.look,key=cleanName(p.name||''),n=hash(p.id||p.name),S=light?256:hd?1024:512,FS=light?256:512;
 if(as==='mystery'){const plain=cloth({main:'#2b2733',trim:'#3a3546',shorts:'#2b2733',ink:'#2b2733',word:''},null);return {...bodyOf({},plain,0),face:{},body:{},faceArt:paintFace({skin:'#5a3a2a',brows:0,seed:3},128),kitArt:paintKit(plain,{plain:true},128),colors:colorsOf(plain,{skin:'#5a3a2a',hair:'#17110e',eye:'#17110e'}),mane:cutOf('buzz'),beard:[0,0],line:0,size:1,dress:'game'};}
 const known=recipeFor(p.name,p.season),pick=own?madeRecipe(own):known||cleanRecipe({skin:p.skin||NEUTRAL[n%NEUTRAL.length],cut:['fade','short','buzz','waves','twists'][n%5],beard:[0,1,3,2,0][n>>3&3]}),store=[p.id||key,JSON.stringify(kit),S,as,own?JSON.stringify({...own,face:0}):known?JSON.stringify(known).length:'n',wear?JSON.stringify(wear):''].join('|'),had=done.get(store);if(had&&!own?.face){ready&&Promise.resolve().then(()=>{if(had.scanned)ready(had);});if(had.scanned||own)return had;}
 const out={...bodyOf(p,kit,n,own,key),dress:'game',size:own?.tall||sizeOf(p),body:own&&own.build?own.build:own?{muscle:.3,...(own.wide?{heavy:own.wide*14}:{})}:buildOf(p),kitArt:paintKit(kit,{name:p.name,number:numberOf(p)},S)};
 const change=()=>{if(!wear)return;const o=outfitOf(wear);if(o)putOn(out,o);if(wear.shoe){out.colors.shoe=wear.shoe;out.colors.accent=bright(wear.shoe)>150?BLACK:WHITE;}if(wear.sleeve)out.gear[0]=1;if(wear.band&&wear.fit!=='suit'){out.style[3]=1;out.colors.band=wear.trim;}if(wear.socks)out.gear[3]=1.5;out.hat=wear.hat&&wear.hat!=='none'?{id:wear.hat,color:wear.hatColor}:null;
  // Hair goes under a hat, and shorts that don't belong to a uniform are one plain color.
  if(['santa','elf','beanie'].includes(wear.hat))out.mane=[Math.min(out.mane[0],.012),Math.min(out.mane[1],.03),out.mane[2],out.mane[3]];if(o?.shorts)out.kitArt=paintKit({main:wear.bottom,shorts:wear.bottom,trim:wear.trim,ink:wear.trim,collar:'round',side:'none',pattern:'none',letters:'block',word:''},{plain:true},128);};
 const wearFace=(r,sure)=>{
  // What everybody remembers beats what a small photo says.
  const cut=!own&&HAIR[key],long=!own&&BEARD[key],use={...r,...(cut?{cut,up:null,side:null}:{}),...(long?{beard:long[0],long:long[1]}:{})},b=buildFace(use);Object.assign(out,{face:{...b.face},mane:b.mane,beard:b.beard,line:b.line,colors:colorsOf(kit,{...b,own,n,key}),faceArt:paintFace({...b.paint,seed:n%97+1},FS),scanned:sure});change();return out;};
 wearFace(pick,Boolean(own||known));
 if(wear&&wear.fit!=='kit')change();else if(own?.outfit)putOn(out,own.outfit);else if(as==='bench'){Object.assign(out,{dress:'court',wear:[1,.92,0,0]});out.colors.top=kit.main;out.colors.topTrim=kit.trim;}else if(as==='warm'){Object.assign(out,{dress:'casual',wear:[2,1.95,2,0]});out.colors.top=kit.main;out.colors.topTrim=kit.trim;out.colors.pants=mixColor(kit.main,'#101014',.35);}
 if(done.size>90)done.delete(done.keys().next().value);if(!own?.face)done.set(store,out);
 if(own?.face)ownFace(own.face).then(found=>{if(found){out.faceArt=found.face;if(found.shape)out.face={...out.face,...shapeFrom(found.shape)};ready?.(out);}});
 else if(!own&&!known)scanHeadshot(card.photo||p.headshotUrl).then(found=>{if(found)wearFace(found,true);else out.scanned=true;ready?.(out);});
 return out;
}
const madeRecipe=own=>cleanRecipe({from:'made',skin:own.skin,hair:own.hair,eye:own.eye,cut:own.cut||'short',beard:own.beard,long:own.long??(own.beard===3?.016:.010),brows:own.brows??1,line:own.line,shape:{eyeO:-.2,...shapeFrom(own.shape),...own.face3d},age:own.age,...(own.recipe||{})});
const sleeveColor=kit=>bright(kit.trim)>210?WHITE:kit.trim;
function bodyOf(p,kit,n,own=null,key=''){
 const band=own?own.band:BAND.has(key),sleeve=own?own.sleeve:SLEEVED.has(key)||!own&&n%9===5,knee=own?own.knee:KNEES.has(key),wrist=own?own.wrist:n%4===1;
 return {gear:[sleeve?1:0,wrist?1:0,knee?2:0,own?.highsock?1.5:[.95,.95,1.15,.62][n%4]],wear:[0,0,0,1],style:[collarOf(kit),kit.piping?1:0,0,band?1:0]};
}
function colorsOf(kit,{skin,hair,eye,own=null,n=0,key=''}){
 const team=bright(kit.main)>170?kit.trim:kit.main,shoe=own?.shoe||(n%3?WHITE:n%2?BLACK:team),accent=bright(shoe)>150?team:bright(kit.trim)>60?kit.trim:WHITE;
 return {skin,hair,eye:eye||'#3a2214',main:kit.main,trim:kit.trim,shorts:kit.shorts||kit.main,shortsTrim:contrastOf(kit),shoe,accent:own?.accent||accent,sole:bright(shoe)>150||n%2?WHITE:BLACK,sock:own?.sock||(n%5?WHITE:BLACK),band:bright(kit.main)>150?kit.trim:key&&n%2?team:WHITE,sleeve:own?.sleeveColor||(KNEES.has(key)||n%3===0?BLACK:sleeveColor(kit)),top:kit.main,topTrim:kit.trim,pants:'#23262e'};
}
// Dressed for something other than a game: {kind: 'suit', 'street', 'hoodie', 'ref' or 'warm', top, bottom, shirt, tie}.
export function putOn(out,o){
 const kind=o.kind,top={suit:3,street:o.long?2:1,hoodie:2,tee:1,ref:4,warm:2,santa:5}[kind]||1;out.dress=o.shorts?'court':'casual';out.wear=[top,top===1?.92:top===4?.9:1.95,o.shorts?0:kind==='santa'?3:kind==='suit'||kind==='ref'?1:2,0];out.gear=[0,0,0,.4];out.style=[0,0,0,o.cap?1:0];
 Object.assign(out.colors,{top:kind==='ref'?'#8a8a90':o.top||'#2b2f3a',topTrim:o.shirt||WHITE,pants:kind==='ref'?'#17161a':o.bottom||'#23262e',band:kind==='suit'?o.tie||'#7a1522':out.colors.band,...(kind==='suit'?{shoe:'#1d1613',accent:'#2a201b',sole:'#120e0c'}:kind==='ref'||kind==='santa'?{shoe:'#141317',accent:'#2a2830',sole:'#141317'}:{}),...(o.shoe?{shoe:o.shoe}:{})});if(o.shorts)Object.assign(out.colors,{shorts:o.bottom||'#23262e',shortsTrim:o.shirt||o.bottom||'#23262e'});return out;
}
// Somebody who isn't a player: a coach, a referee, a man with a camera.
export function somebody(n,o,{light=false}={}){
 const skins=['#c99b75','#6b4630','#8d5b3c','#e0b793','#4f3324','#b57f57'],hairs=['#1c1512','#4a4640','#26180f','#8d8a88','#120e0c'],kit={main:o.top||'#2b2f3a',trim:o.shirt||WHITE,shorts:'#23262e',ink:WHITE,word:'',collar:'round',side:'none',pattern:'none',letters:'block'},r=cleanRecipe({from:'made',skin:skins[n%6],hair:hairs[n*3%5],cut:['short','buzz','fade','bald','short'][n*7%5],beard:[0,1,3,0,2][n*5%5],brows:1,shape:{fat:.2+(n%3)*.2,age:.3+(n%4)*.2,af:(n%2)*.4,ca:((n+1)%2)*.4,eyeO:-.3},line:-.02*(n%3),age:.4}),b=buildFace(r),out={...bodyOf({},kit,n),size:.94+(n%5)*.015,body:{heavy:.15+(n%3)*.15},face:b.face,mane:b.mane,beard:b.beard,line:b.line,colors:colorsOf(kit,{...b}),faceArt:paintFace({...b.paint,seed:n+3},light?128:256),kitArt:paintKit(kit,{plain:true},64),dress:'casual'};
 return putOn(out,o);
}
// Fonts can arrive after the first jersey was painted.
export const fontsReady=()=>document.fonts?.load?.('800 40px "Barlow Condensed"').catch(()=>{})||Promise.resolve();
