// A roster file: every player and team of a franchise league in one file you can open, change and pass around. It comes two
// ways. The spreadsheet (.csv) is the easy one to edit. The .json also carries the teams: names, logos and colors. Whatever
// comes back in is checked line by line, because anybody could have made it.
import {NBA_TEAMS} from '../mynba.js';
import {usualColors} from '../teamColors.js';
import {SKILLS,bump,clamp,feet,fromPool,invent,leastPay,marketPay,maxPay,num,overallFrom,potentialFrom,skillsFrom} from './people.js';
import {TRAITS,traitsFor} from './traits.js';
import {seeded} from './league.js';
import {ROSTER_MAX} from './market.js';
const {max,min,round,abs}=Math,CODES=NBA_TEAMS.map(row=>row[0]),POSITIONS=['PG','SG','SF','PF','C'];
export const FORMAT='courtside-roster',FILE_VERSION=1,MOST=900,EACH=13;
// Other ways people write the same team or position.
const TEAM_ALIAS={GS:'GSW',SA:'SAS',NO:'NOP',NOH:'NOP',NY:'NYK',PHO:'PHX',BRK:'BKN',BK:'BKN',CHO:'CHA',UTAH:'UTA',WSH:'WAS',LA:'LAL',LAE:'LAC'},FREE=new Set(['','FA','FREE','FREE AGENT','FREE AGENTS','NONE','-']),SPOT={G:'SG',GF:'SG',F:'SF',FC:'PF',CF:'C',BIG:'C',POINT:'PG',CENTER:'C'};
const BY_NAME=new Map(NBA_TEAMS.flatMap(([code,name])=>[[name.toUpperCase(),code],[name.split(' ').at(-1).toUpperCase(),code]]));
export const COLUMNS=['name','team','position','number','age','height','overall','potential',...SKILLS,'pay','years','pro','traits','photo','id'];
const HELP={team:'One of the 30 codes in "teams", or FA for a free agent.',height:'Feet and inches, like 6\'8".',overall:'40 to 99.',skills:'Each skill is 25 to 99.',pay:'Millions a year.',years:'Years left on the deal, 1 to 5.',pro:'Years he has been in the league.',traits:'Any of: '+Object.keys(TRAITS).join(', ')+'.',photo:'A link to a picture, starting with https.',id:'Leave it alone on players who already have one. Leave it out on new players.'};
// Words from outside: no line breaks, no markup, not too long.
const words=(v,most)=>String(v??'').normalize('NFC').replace(/[\u0000-\u001f\u007f<>]/g,' ').replace(/\s+/g,' ').trim().slice(0,most),link=v=>{const text=String(v??'').trim();return /^https:\/\/[^\s"'<>]{4,300}$/.test(text)?text:null;},hex=v=>/^#[0-9a-f]{6}$/i.test(String(v||''))?String(v).toLowerCase():null,has=v=>v!==undefined&&v!==null&&String(v).trim()!=='';
export function inchesOf(v){if(!has(v))return null;const t=String(v).trim(),ft=t.match(/^(\d)\s*(?:'|’|-|ft\.?|\s)\s*(\d{1,2})?/i),cm=t.match(/^(\d{3})\s*(?:cm)?$/i);const n=cm&&Number(cm[1])>=150?round(Number(cm[1])/2.54):ft?Number(ft[1])*12+Number(ft[2]||0):Number(t);return Number.isFinite(n)&&n>=60&&n<=96?round(n):null;}
export function teamOf(v){const t=String(v??'').trim().toUpperCase();if(FREE.has(t))return {team:null,known:true};const code=CODES.includes(t)?t:Object.hasOwn(TEAM_ALIAS,t)?TEAM_ALIAS[t]:BY_NAME.get(t);return code?{team:code,known:true}:{team:null,known:false};}

// ---- out ----
const rowOf=p=>({name:p.name,team:p.team||'FA',position:p.position,number:p.number??'',age:p.age,height:feet(p.height),overall:p.overall,potential:p.potential,...Object.fromEntries(SKILLS.map((id,i)=>[id,p.skills[i]])),pay:p.contract?Number((p.contract.pay/1e6).toFixed(2)):'',years:p.contract?p.contract.years:'',pro:p.years,traits:(p.traits||[]).join(' '),photo:p.headshotUrl||'',id:p.id});
const usualTeam=code=>({code,name:NBA_TEAMS.find(row=>row[0]===code)[1],logo:'',colors:usualColors(code)});
export function fileFrom(people,{name='Courtside roster',season=2026,teams=[]}={}){
 const own=new Map((teams||[]).map(t=>[t.code,t])),order=code=>code?CODES.indexOf(code):99;
 return {file:FORMAT,version:FILE_VERSION,name,season,teams:CODES.map(code=>{const t=own.get(code),base=usualTeam(code);return t?{code,name:t.name||base.name,logo:t.logo||'',colors:t.colors||base.colors}:base;}),players:Object.values(people).filter(p=>!p.prospect).sort((a,b)=>order(a.team)-order(b.team)||b.overall-a.overall).map(rowOf)};
}
// One player on each line, so it can be read and edited in anything.
export const toJSON=file=>'{\n "file": "'+FORMAT+'",\n "version": '+FILE_VERSION+',\n "name": '+JSON.stringify(file.name)+',\n "season": '+file.season+',\n "help": '+JSON.stringify(HELP,null,2).replace(/\n/g,'\n ')+',\n "teams": [\n  '+file.teams.map(t=>JSON.stringify(t)).join(',\n  ')+'\n ],\n "players": [\n  '+file.players.map(p=>JSON.stringify(p)).join(',\n  ')+'\n ]\n}\n';
// A cell that starts like a formula gets a quote in front, so opening a file from a stranger can't run anything.
const cell=v=>{let t=String(v??'');if(/^[=+\-@\t]/.test(t)&&!/^-?\d+(\.\d+)?$/.test(t))t="'"+t;return /[",\n]/.test(t)?'"'+t.replace(/"/g,'""')+'"':t;};
export const toCSV=file=>[COLUMNS.join(','),...file.players.map(p=>COLUMNS.map(key=>cell(p[key])).join(','))].join('\r\n')+'\r\n';

// ---- in ----
function parseCSV(text){
 const rows=[],sep=(text.split('\n')[0].match(/;/g)||[]).length>(text.split('\n')[0].match(/,/g)||[]).length?';':text.split('\n')[0].includes('\t')?'\t':',';let row=[],v='',inside=false;
 for(let i=0;i<text.length;i++){const c=text[i];if(inside){if(c==='"'){if(text[i+1]==='"'){v+='"';i++;}else inside=false;}else v+=c;}else if(c==='"'&&!v)inside=true;else if(c===sep){row.push(v);v='';}else if(c==='\n'){row.push(v);rows.push(row);row=[];v='';}else if(c!=='\r')v+=c;}
 if(v||row.length){row.push(v);rows.push(row);}const list=rows.filter(r=>r.some(x=>x.trim()));if(list.length<2)return [];
 const NAMES={pos:'position',player:'name','full name':'name',no:'number','#':'number',jersey:'number',hgt:'height',ht:'height',ovr:'overall',rating:'overall',pot:'potential',salary:'pay',contract:'pay',exp:'pro',experience:'pro',img:'photo',image:'photo',headshot:'photo',finishing:'finish','mid-range':'mid',midrange:'mid','3pt':'three',threes:'three',passing:'pass',steals:'steal',blocks:'block',rebounding:'rebound'},head=list[0].map(h=>{const k=h.replace(/^\ufeff/,'').trim().toLowerCase();return NAMES[k]||k;});
 return list.slice(1).map(r=>Object.fromEntries(head.map((h,i)=>[h,(r[i]??'').trim().replace(/^'(?=[=+\-@])/,'')])));
}
// A Basketball GM league or roster file. Its ratings mean something else, so only the order of the players carries over.
function fromBBGM(raw){
 const at={},US=new Map([...BY_NAME]);(raw.teams||[]).forEach((t,i)=>{const tid=t.tid??i,known=teamOf(t.abbrev),byName=US.get(String(t.name||'').toUpperCase());at[tid]=known.team||byName||null;});
 const season=Number(raw.startingSeason)||new Date().getFullYear(),score=r=>has(r.ovr)?Number(r.ovr):.21*num(r.hgt,45)+.08*num(r.stre,45)+.13*num(r.spd,45)+.05*num(r.jmp,45)+.02*num(r.endu,45)+.01*num(r.ins,45)+.05*num(r.dnk,45)+.05*num(r.ft,45)+.10*num(r.tp,45)+.12*num(r.oiq,45)+.09*num(r.diq,45)+.11*num(r.drb,45)+.08*num(r.pss,45)+.05*num(r.reb,45);
 const rows=(raw.players||[]).filter(p=>p&&(p.tid===undefined||p.tid>=-1)).map(p=>{const r=Array.isArray(p.ratings)?p.ratings.at(-1)||{}:{};return {p,r,s:score(r)};}).sort((a,b)=>b.s-a.s),level=i=>{const C=[[0,97],[5,95],[15,91],[30,86.5],[60,83],[100,80.5],[160,78],[240,75],[330,72.5],[440,69.5],[600,65.5]];for(let k=1;k<C.length;k++)if(i<=C[k][0]){const [a,x]=C[k-1],[b,y]=C[k];return x+(y-x)*(i-a)/(b-a);}return 63;};
 return {file:FORMAT,version:FILE_VERSION,name:words(raw.name||'Basketball GM roster',40),season:2026,teams:[],players:rows.map(({p,r},i)=>{const overall=round(level(i)),like=(...v)=>v.reduce((a,b)=>a+num(b,50),0)/v.length,skills=[like(r.ins,r.dnk,r.dnk),like(r.fg),like(r.tp),like(r.drb),like(r.pss),like(r.diq,r.spd),like(r.hgt,r.jmp),like(r.reb,r.hgt),like(r.diq),like(r.spd)],mid=skills.reduce((a,b)=>a+b,0)/10,exp=num(p.contract?.exp,season);return {name:p.name||[p.firstName,p.lastName].filter(Boolean).join(' '),team:p.tid>=0?at[p.tid]||'FA':'FA',position:p.pos||r.pos,number:p.jerseyNumber,age:season-num(p.born?.year,season-25),height:p.hgt,overall,potential:r.pot!==undefined&&r.ovr!==undefined?overall+max(0,Number(r.pot)-Number(r.ovr))*.8:'',...Object.fromEntries(SKILLS.map((id,k)=>[id,round(clamp(overall+(skills[k]-mid)*.55,25,99))])),pay:p.contract?.amount?num(p.contract.amount)/1000:'',years:max(1,exp-season+1),photo:p.imgURL};})};
}
const cleanTeams=list=>(Array.isArray(list)?list:[]).map(t=>{const {team}=teamOf(t?.code);if(!team)return null;const base=usualTeam(team),name=words(t.name,32)||base.name,logo=link(t.logo),colors=[hex(t.colors?.[0])||base.colors[0],hex(t.colors?.[1])||base.colors[1]];return name===base.name&&!logo&&colors.join()===base.colors.join()?null:{code:team,name,logo:logo||'',colors};}).filter(Boolean);
// One player from a file, or null with the reason. Anything he left out is filled in.
export function cleanRow(raw){
 const name=words(raw?.name,40);if(name.length<2)return {why:'has no name'};const notes=[],{team,known}=teamOf(raw.team);if(!known)notes.push('plays for “'+words(raw.team,20)+'”, which isn’t a team, so he’s a free agent');
 const spot=String(raw.position??'').trim().toUpperCase().split(/[\s/,-]/)[0],position=POSITIONS.includes(spot)?spot:Object.hasOwn(SPOT,spot)?SPOT[spot]:'SF',given=SKILLS.map(id=>has(raw[id])&&Number.isFinite(Number(raw[id]))?round(clamp(Number(raw[id]),25,99)):null),any=given.some(v=>v!==null),rated=has(raw.overall)&&Number.isFinite(Number(raw.overall));
 if(!rated&&!any)notes.push('has no rating, so he starts at 70');const overall=round(clamp(rated?Number(raw.overall):any?overallFrom(position,given.map((v,i)=>v??skillsFrom(position,72)[i])):70,40,99)),skills=skillsFrom(position,overall).map((v,i)=>given[i]??v);
 const age=round(clamp(num(raw.age,25),18,46)),potential=has(raw.potential)&&Number.isFinite(Number(raw.potential))?round(clamp(Number(raw.potential),overall,99)):null,traits=String(raw.traits??'').toLowerCase().split(/[\s,;|]+/).filter(t=>Object.hasOwn(TRAITS,t)).slice(0,3);
 return {notes,row:{name,team,position,number:has(raw.number)&&Number.isFinite(Number(raw.number))?round(clamp(Number(raw.number),0,99)):null,age,height:inchesOf(raw.height),overall,potential,skills,given:any,pay:has(raw.pay)&&Number(String(raw.pay).replace(/[$,m\s]/gi,''))>0?Number(String(raw.pay).replace(/[$,m\s]/gi,'')):null,years:has(raw.years)?round(clamp(num(raw.years,1),1,5)):null,pro:has(raw.pro)?round(clamp(num(raw.pro),0,27)):null,traits,photo:link(raw.photo),id:/^[\w:.-]{1,60}$/.test(String(raw.id??''))&&!(String(raw.id) in {})?String(raw.id):null}};
}
// Text in, a clean roster out, and a list of everything that had to be fixed or left out.
export function readRoster(text){
 const body=String(text||'').replace(/^\ufeff/,'').trim();if(!body)return {error:'That file is empty.'};if(body.length>6e6)return {error:'That file is too big. A roster is under 6 MB.'};let raw;
 if(body[0]==='{'||body[0]==='['){try{raw=JSON.parse(body);}catch(error){const at=String(error.message).match(/line (\d+)/)?.[1]||(n=>n?body.slice(0,Number(n)).split('\n').length:null)(String(error.message).match(/position (\d+)/)?.[1]);return {error:'That file has a typo'+(at?' around line '+at:'')+'. Usually it’s a missing comma or quote.'};}if(Array.isArray(raw))raw={players:raw};}
 else raw={players:parseCSV(body)};
 if(raw.players?.some?.(p=>Array.isArray(p?.ratings)))raw=fromBBGM(raw);if(!Array.isArray(raw.players)||!raw.players.length)return {error:'There are no players in that file.'};
 const notes=[],players=[],ids=new Set();raw.players.slice(0,MOST).forEach((r,i)=>{const got=cleanRow(r);if(got.why){notes.push('Player '+(i+1)+' '+got.why+', so he was left out.');return;}for(const n of got.notes)notes.push(got.row.name+' '+n+'.');if(got.row.id&&ids.has(got.row.id))got.row.id=null;if(got.row.id)ids.add(got.row.id);players.push(got.row);});
 if(raw.players.length>MOST)notes.push('Only the first '+MOST+' players were used.');if(!players.length)return {error:'None of those players could be read.'};
 return {roster:{name:words(raw.name,40)||'My roster',season:round(clamp(num(raw.season,2026),2026,2060)),teams:cleanTeams(raw.teams),knowsTeams:Array.isArray(raw.teams)&&raw.teams.length>0,players},notes};
}

// ---- into a league ----
// What one row does to a player. Somebody we already know keeps everything the file doesn't talk about.
function become(row,old,season,id){
 const base=old?{...old,skills:[...old.skills]}:{...invent(id,season,seeded('mod'+id),{age:row.age,overall:row.overall,potential:row.potential??potentialFrom(row.overall,row.age,seeded('modp'+id)),position:row.position}),id};delete base.style;
 const sameSkills=old&&row.skills.every((v,i)=>v===old.skills[i]),p={...base,name:row.name,team:row.team,position:row.position,number:row.number??(old?old.number:null),age:row.age,height:row.height??base.height,years:row.pro??(old?old.years:max(0,row.age-21)),headshotUrl:old&&old.name!==row.name&&row.photo===old.headshotUrl?null:row.photo||(old&&old.name===row.name?old.headshotUrl:null),made:old?.made};
 if(row.given)p.skills=[...row.skills];p.overall=row.overall;
 // Only the rating was changed: his skills follow it. Only the skills were changed: his rating follows them.
 if(old&&sameSkills&&row.overall!==old.overall){p.overall=old.overall;bump(p,row.overall-old.overall);p.overall=row.overall;}
 else if(old&&!sameSkills&&row.given&&row.overall===old.overall)p.overall=round(clamp(old.overall+overallFrom(row.position,row.skills)-overallFrom(old.position,old.skills),40,99));
 // How he really played stops counting once he's been changed.
 if(!old||old.name!==row.name||!sameSkills||p.overall!==old.overall)delete p.fit;
 p.potential=max(p.overall,row.potential??(old&&p.overall===old.overall?old.potential:potentialFrom(p.overall,row.age,seeded('modp'+id))));p.traits=row.traits.length?row.traits:old?.traits||traitsFor(id,p);p.bird=old?.bird??(p.team?1:0);
 const keep=old?.contract&&row.team,pay=row.pay?clamp(round(row.pay*1e6),leastPay(p,season),max(maxPay(p,season)*1.6,80e6)):keep?old.contract.pay:marketPay(p,season),years=row.years||(keep?old.contract.years:1+abs(id.length*7)%3);
 p.contract=p.team?old?.contract&&round(old.contract.pay/1e4)===round(pay/1e4)&&old.contract.years===years?old.contract:{pay,years,mod:true}:null;p.mod=true;return p;
}
// Everybody for a brand new league. Teams that come up short get free agents, then made-up players.
export function peopleFrom(roster,pool,season=2026){
 const known=fromPool(pool,season),people={},count=Object.fromEntries(CODES.map(code=>[code,0]));roster.players.forEach((row,i)=>{const old=row.id&&known[row.id],id=old?row.id:row.id&&!people[row.id]?row.id:'mod'+season+'-'+i,p=become(row,old||null,season,id);people[id]=p;if(p.team)count[p.team]++;});
 const free=Object.values(people).filter(p=>!p.team).sort((a,b)=>b.overall-a.overall);let n=0;
 for(const code of CODES)while(count[code]<EACH){let p=free.length>40?free.pop():null;if(!p){const id='fill'+season+'-'+n++,random=seeded(id+roster.name),pos=POSITIONS[count[code]%5];p=invent(id,season,random,{age:22+Math.floor(random()*8),overall:63+random()*6,potential:66+random()*7,position:pos});people[id]=p;}p.team=code;p.contract={pay:leastPay(p,season),years:1};p.bird=0;count[code]++;}
 return people;
}
// The same thing in a franchise that's already going: players in the file change, new ones join, everybody else stays.
export function applyRoster(state,roster){
 const people={...state.people},room=Object.fromEntries(CODES.map(code=>[code,[]]));let changed=0,added=0;
 roster.players.forEach((row,i)=>{const old=row.id&&people[row.id];if(old){const next=become(row,old,state.season,old.id);if(JSON.stringify(next)!==JSON.stringify({...old,mod:true})){people[old.id]=next.team||!old.team?next:{...next,lastTeam:old.team};changed++;}}else{let id='mod'+state.season+'-'+i;while(people[id])id+='x';people[id]=become(row,null,state.season,id);added++;}});
 for(const p of Object.values(people))if(p.team&&room[p.team])room[p.team].push(p);let cut=0;
 for(const code of CODES){if(code===state.franchise)continue;for(const p of room[code].sort((a,b)=>b.overall-a.overall).slice(ROSTER_MAX)){people[p.id]={...p,team:null,contract:null,lastTeam:code};cut++;}}
 // Your rotation only survives if your team is still the same men.
 const mine=list=>Object.values(list).filter(p=>p.team===state.franchise).map(p=>p.id).sort().join();
 return {state:{...state,people,rotation:mine(people)===mine(state.people)?state.rotation:{auto:true},mod:{name:roster.name,teams:roster.knowsTeams?roster.teams:state.mod?.teams||[]}},changed,added,cut};
}
// The row of a player, ready for the editor and for reading back in.
export const editRow=p=>rowOf(p);
