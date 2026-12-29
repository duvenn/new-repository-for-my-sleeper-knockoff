// What each player on the court looks like: his face from his photo, his jersey, his build. Two small pictures are
// painted per player and handed to the 3D court. If a photo can't be used he still gets a head, just without a face.
import {faceUrl} from './faces.js';
import {TEAM_COLORS} from './teamColors.js';
import {cleanName,teamName} from './cardLibrary.js';
const {min,max,abs,round}=Math;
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
 if(n!==null){put(word,64,38,word.length>6?22:27,82);put(n,64,82,66,80);put(last,192,30,last.length>8?18:22,92);put(n,192,82,80,92);}else{put(word,64,58,word.length>5?30:40,88);put(last,192,54,last.length>8?24:32,98);}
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
// ---- faces ----
// Finds the head in a cut-out photo: it widens to the ears, narrows at the neck, and then the shoulders open up.
export function headBox(alpha,w,h){
 const solid=(x,y)=>alpha[y*w+x]>110;if(solid(2,2)&&solid(w-3,2))return {x:w*.35,y:h*.06,w:w*.3,h:h*.62,solid:true};
 const rows=[];for(let y=0;y<h;y++){let a=-1,b=-1;for(let x=0;x<w;x++)if(solid(x,y)){if(a<0)a=x;b=x;}rows.push(a<0?null:[a,b]);}
 const wide=y=>rows[y]?rows[y][1]-rows[y][0]+1:0;let top=0;while(top<h&&wide(top)<w*.05)top++;if(top>h*.5)return null;
 let ears=0,at=top,end=h-1;for(let y=top;y<h;y++){const n=wide(y);if(y>top+h*.24&&n>ears*1.45){end=y;break;}if(n>ears&&y<top+h*.5){ears=n;at=y;}}
 let neck=min(h-1,end);for(let y=at;y<end;y++)if(wide(y)<wide(neck)||neck===end)neck=y;
 const tall=min(neck-top,ears*1.44);if(ears<w*.12||ears>w*.6||tall<h*.2)return null;
 let mid=0,n=0;for(let y=round(top+tall*.25);y<top+tall*.75;y++)if(rows[y]){mid+=(rows[y][0]+rows[y][1])/2;n++;}mid/=n||1;return {x:mid-ears*.53,y:top-1,w:ears*1.06,h:tall+2,solid:false};
}
function readFace(img){
 const w=208,h=152,small=sheet(w,h),g=small.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,w,h);const d=g.getImageData(0,0,w,h).data,alpha=new Uint8Array(w*h);for(let i=0;i<alpha.length;i++)alpha[i]=d[i*4+3];
 const box=headBox(alpha,w,h);if(!box)return null;
 const mean=(x0,x1,y0,y1,least=0)=>{let r=0,gg=0,b=0,n=0;for(let y=round(box.y+box.h*y0);y<box.y+box.h*y1;y++)for(let x=round(box.x+box.w*x0);x<box.x+box.w*x1;x++){const i=(y*w+x)*4;if(d[i+3]<200)continue;const l=d[i]*.3+d[i+1]*.59+d[i+2]*.11;if(l<least)continue;r+=d[i];gg+=d[i+1];b+=d[i+2];n++;}return n>4?'rgb('+[r,gg,b].map(v=>round(v/n)).join(',')+')':null;};
 const skin=mean(.24,.76,.5,.68,46)||NEUTRAL.skin,hair=mean(.34,.66,.03,.1)||NEUTRAL.hair,face=sheet(128,160),f=face.getContext('2d'),kx=img.naturalWidth/w,ky=img.naturalHeight/h;
 f.drawImage(img,box.x*kx,box.y*ky,box.w*kx,box.h*ky,0,0,128,160);
 // Fade the edges, so the photo melts into the head instead of ending in a line.
 f.globalCompositeOperation='destination-in';f.save();f.translate(64,80);f.scale(64,80);const fade=f.createRadialGradient(0,0,.66,0,0,1);fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');f.fillStyle=fade;f.fillRect(-1,-1,2,2);f.restore();
 return {face,skin,hair};
}
const faces=new Map();
// The same photo everywhere in the app, asked for in a way that lets the 3D court use it.
export function loadFace(url){
 if(!url)return Promise.resolve(null);if(faces.has(url))return faces.get(url);
 const small=faceUrl(url,350),through=String(url).replace('https://a.espncdn.com/','/face/espn/').replace('https://cdn.nba.com/','/face/nba/'),tries=[small+(small.includes('?')?'&':'?')+'c=1',...(through.startsWith('/')?[through]:[])];
 const load=src=>new Promise(done=>{const img=new Image();img.crossOrigin='anonymous';img.decoding='async';img.onload=()=>{try{done(readFace(img));}catch{done(null);}};img.onerror=()=>done(null);img.src=src;});
 const job=(async()=>{for(const src of tries){const found=await load(src);if(found)return found;}return null;})();faces.set(url,job);return job;
}
// ---- a player you made ----
// The edges of a face melt into the head, so it never looks like a sticker.
const melt=(f,w=128,h=160)=>{f.globalCompositeOperation='destination-in';f.save();f.translate(w/2,h/2);f.scale(w/2,h/2);const fade=f.createRadialGradient(0,0,.62,0,0,.98);fade.addColorStop(0,'#000');fade.addColorStop(1,'#0000');f.fillStyle=fade;f.fillRect(-1,-1,2,2);f.restore();f.globalCompositeOperation='source-over';};
// His own photo, already cropped to a face (see FaceSheet.jsx).
const ownFace=src=>new Promise(done=>{const img=new Image();img.onload=()=>{const c=sheet(128,160),f=c.getContext('2d');f.drawImage(img,0,0,128,160);melt(f);done(c);};img.onerror=()=>done(null);img.src=src;});
const shade=(color,k)=>'rgb('+rgb(color).map(v=>round(max(0,min(255,v*k)))).join(',')+')';
// Without a photo: just light and shadow where eyes, nose and mouth sit, the way a statue reads as a face.
function softFace(skin,hair){
 const c=sheet(128,160),f=c.getContext('2d'),dark=shade(skin,.5),deep=shade(skin,.32),lit=shade(skin,1.16),blob=(x,y,rx,ry,color,a)=>{f.save();f.translate(x,y);f.scale(rx,ry);const g=f.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,'#0000');f.globalAlpha=a;f.fillStyle=g;f.fillRect(-1,-1,2,2);f.restore();};
 f.fillStyle=skin;f.fillRect(0,0,128,160);blob(64,30,58,26,hair,.95);blob(64,12,70,24,hair,1);blob(64,60,40,16,lit,.4);
 for(const s of [-1,1]){blob(64+s*22,76,17,10,dark,.75);blob(64+s*22,77,8,5,deep,.95);blob(64+s*23,64,16,4.4,hair,.85);blob(64+s*30,100,15,12,lit,.28);}
 blob(64,92,7,20,lit,.42);blob(64,106,13,5,dark,.55);blob(64,124,18,4.2,deep,.72);blob(64,130,13,4,lit,.3);blob(64,150,34,9,dark,.35);melt(f);return c;
}
const hash=text=>{let h=7;for(const c of String(text))h=(h*31+c.charCodeAt(0))>>>0;return h;};
// Everything the 3D court needs to draw one player. `ready` runs again when his face arrives.
export function dress(card,kit,{light=false}={},ready){
 const p=card.player||{},n=hash(p.id||p.name),out={main:kit.main,trim:kit.trim,shorts:kit.shorts,skin:NEUTRAL.skin,hair:NEUTRAL.hair,shoe:n%3?bright(kit.main)>170?kit.trim:'#f4f2ee':kit.main,sock:n%4?'#f4f2ee':'#17151c',sleeve:n%5===0?kit.trim:null,shirt:paintShirt(p,kit,light?1:2),face:null,size:sizeOf(p),bulk:bulkOf(p)};
 const own=card.look;if(own){if(own.skin)out.skin=own.skin;if(own.hair)out.hair=own.hair;out.sleeve=own.sleeve?kit.trim:null;if(own.shoe)out.shoe=own.shoe;const face=own.face?ownFace(own.face):Promise.resolve(softFace(out.skin,out.hair));face.then(found=>{if(found){out.face=found;ready?.(out);}});return out;}
 loadFace(card.photo||p.headshotUrl).then(found=>{if(found){Object.assign(out,found);ready?.(out);}});return out;
}
// Fonts can arrive after the first jersey was painted.
export const fontsReady=()=>document.fonts?.load?.('800 40px "Barlow Condensed"').catch(()=>{})||Promise.resolve();
