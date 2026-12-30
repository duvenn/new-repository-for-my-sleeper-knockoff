// Road to the Ring: one player's career. Pure functions; each returns a new save.
import {cleanPark,payFor,settlePark} from './places.js';
import {cleanDesign,cleanYou} from './wear.js';
import {MYCAREER_HEIGHTS,MYCAREER_SKILL_GROUPS,getMyCareerOverall} from './mycareerBuild.js';
import {NBA_TEAMS,EAST_TEAMS,WEST_TEAMS,teamInfo} from './mynba.js';
import {afterGame,answerMail,applyDoes,cleanLife,crewLevel,goalsFor,matchupFor} from './roadLife.js';
import {HAIRS,SKINS,cleanStyle} from './playerLook.js';

const clamp=(value,low,high)=>Math.max(low,Math.min(high,value));
export const SKILLS=MYCAREER_SKILL_GROUPS.flatMap(group=>group.skills.map(skill=>({...skill,group:group.id})));
const LABEL=Object.fromEntries(SKILLS.map(skill=>[skill.id,skill.label]));
export const skillLabel=id=>LABEL[id]||id;

// ---- build creator: a style sets the ceilings, the body moves them -------------------------
const style=(name,text,positions,caps)=>({name,text,positions,caps});
// caps: finishing, shooting, playmaking, defense, physical
export const STYLES=[
 style('Two-Way Shot Creator','Gets a bucket, then gets a stop.',['PG','SG','SF'],[86,92,86,92,87]),
 style('3-Level Scorer','Scores from everywhere on the floor.',['PG','SG','SF','PF'],[91,96,84,76,86]),
 style('Slashing Playmaker','Lives in the paint and finds the open man.',['PG','SG','SF'],[95,78,94,80,92]),
 style('Floor General','Runs the show and makes everyone better.',['PG','SG'],[83,88,98,84,85]),
 style('3&D Wing','Corner threes and the toughest matchup.',['SG','SF','PF'],[82,95,76,95,87]),
 style('Lockdown Defender','Takes the other team’s star out of the game.',['PG','SG','SF','PF'],[84,78,82,99,93]),
 style('Stretch Big','A big who pulls the defense out to the line.',['PF','C'],[87,95,74,84,84]),
 style('Inside Anchor','Protects the rim and owns the paint.',['PF','C'],[94,68,70,97,90]),
 style('Glass-Cleaning Finisher','Everything near the basket is yours.',['PF','C'],[97,66,68,90,95]),
];
export const stylesFor=position=>STYLES.filter(item=>item.positions.includes(position));
const GROUP_ORDER=['finishing','shooting','playmaking','defense','physical'];
const TALLER={closeShot:1,drivingDunk:1.2,block:2.6,strength:1.4,threePoint:-.8,midRange:-.4,ballHandle:-1.8,speedWithBall:-1.8,passAccuracy:-.5,speed:-1.8,agility:-1.8,steal:-.8,perimeterDefense:-1};
const LONGER={block:1.6,steal:1.4,perimeterDefense:1,drivingDunk:.8,closeShot:.4,threePoint:-1.2,midRange:-1,freeThrow:-.9,ballHandle:-.6};
const HEAVIER={strength:3,closeShot:.8,block:.4,speed:-1.6,agility:-1.6,speedWithBall:-1.4};
const USUAL={PG:['6\'3"',190],SG:['6\'5"',200],SF:['6\'7"',215],PF:['6\'9"',235],C:['7\'0"',255]};
const HEIGHTS={PG:['5\'10"','6\'8"'],SG:['6\'2"','6\'9"'],SF:['6\'4"','6\'10"'],PF:['6\'7"','7\'0"'],C:['6\'9"','7\'3"']};
const inches=text=>{const m=String(text).match(/(\d)'(\d+)/);return m?Number(m[1])*12+Number(m[2]):77;};
export const heightsFor=position=>{const [a,b]=HEIGHTS[position]||HEIGHTS.SF;return MYCAREER_HEIGHTS.filter(h=>inches(h)>=inches(a)&&inches(h)<=inches(b));};
// How he looks. Skin and hair are colors, and the sleeve is optional.
export {SKINS,HAIRS};
const LOOK={skin:'#a86f48',hair:'#17110e',sleeve:false},hexOr=(value,fallback)=>/^#[0-9a-f]{6}$/i.test(String(value))?String(value).toLowerCase():fallback;
const feet=text=>{const m=String(text).match(/(\d)'(\d+)/);return m?Number(m[1])*12+Number(m[2]):78;};
export function defaultBuild(position='PG'){const [height,weight]=USUAL[position];return {name:'',number:1,position,height,weight,reach:3,style:stylesFor(position)[0].name,hand:'Right',...LOOK};}
export function normalizeBuild(raw){
 const position=USUAL[raw?.position]?raw.position:'PG',base=defaultBuild(position),heights=heightsFor(position),styles=stylesFor(position);
 return {...base,name:String(raw?.name||'').slice(0,24),number:clamp(Math.round(Number(raw?.number)||0),0,99),height:heights.includes(raw?.height)?raw.height:base.height,weight:clamp(Math.round(Number(raw?.weight)||base.weight),160,300),reach:clamp(Math.round(Number(raw?.reach??3)),0,7),style:styles.some(item=>item.name===raw?.style)?raw.style:base.style,hand:raw?.hand==='Left'?'Left':'Right',skin:hexOr(raw?.skin,LOOK.skin),hair:hexOr(raw?.hair,LOOK.hair),sleeve:Boolean(raw?.sleeve),style2:cleanStyle(raw?.style2)};
}
export function capsFor(raw){
 const build=normalizeBuild(raw),item=STYLES.find(row=>row.name===build.style),[height,weight]=USUAL[build.position],tall=inches(build.height)-inches(height),heavy=(build.weight-weight)/12,long=build.reach-3;
 return Object.fromEntries(SKILLS.map(skill=>[skill.id,clamp(Math.round(item.caps[GROUP_ORDER.indexOf(skill.group)]+(TALLER[skill.id]||0)*tall+(LONGER[skill.id]||0)*long+(HEAVIER[skill.id]||0)*heavy),55,99)]));
}
// For now nobody has to build his player up: everybody plays at the top of what his body and play style allow. What he
// had, and the points he earns, stay in the save untouched, so turning this off puts everything back where it was.
export const OPEN_BUILDS=true;
export const attributesOf=(save,open=OPEN_BUILDS)=>open?capsFor(save.build):save.attributes;
export const overallNow=save=>overallOf(attributesOf(save),save.build.position);
export const overallOf=(attributes,position)=>getMyCareerOverall({position,attributes});
export const startingAttributes=build=>Object.fromEntries(Object.entries(capsFor(build)).map(([id,cap])=>[id,Math.round(50+(cap-50)*.42)]));

// ---- badges ---------------------------------------------------------------------------------
// Three levels each, earned by doing the thing over your whole career. `gain` is what every level adds to that skill in
// games. The last two don't touch a skill: one helps you late, the other keeps your legs under you.
export const BADGE_LEVELS=['Bronze','Silver','Gold'];
const adds=(what,by)=>level=>'+'+by*level+' '+what;
export const BADGES=[
 {id:'range',name:'Green Light',need:'threes',unit:'threes',steps:[25,90,220],skill:'three',gain:3,text:adds('on threes',3)},{id:'rim',name:'Rim Pressure',need:'rim',unit:'makes at the rim',steps:[30,110,260],skill:'finish',gain:3,text:adds('at the rim',3)},{id:'mid',name:'Middy Magician',need:'mids',unit:'mid-range makes',steps:[25,90,220],skill:'mid',gain:3,text:adds('on mid-range shots',3)},
 {id:'dimer',name:'Dimer',need:'ast',unit:'assists',steps:[60,220,520],skill:'pass',gain:4,text:adds('passing',4)},{id:'pick',name:'Pickpocket',need:'stl',unit:'steals',steps:[25,90,200],skill:'steal',gain:4,text:adds('on steals',4)},{id:'wall',name:'The Wall',need:'blk',unit:'blocks',steps:[20,75,170],skill:'block',gain:4,text:adds('on blocks',4)},
 {id:'clutch',name:'Ice Cold',need:'clutch',unit:'makes in the fourth',steps:[15,60,140],text:level=>['A little better when it’s late','Better when it’s late','You don’t miss when it’s late'][level-1]},{id:'motor',name:'Endless Motor',need:'games',unit:'games',steps:[40,100,200],text:level=>['You tire a little slower','You tire slower','You barely get tired'][level-1]},
];
export const badgeLevel=(save,badge)=>badge.steps.filter(at=>(save.totals[badge.need]||0)>=at).length;
// How far along the next level is, and how many it takes. Gold is the end.
export function badgeNext(save,badge){const level=badgeLevel(save,badge),have=save.totals[badge.need]||0,at=badge.steps[level];return at?{level,have,at,part:Math.min(1,(have-(badge.steps[level-1]||0))/(at-(badge.steps[level-1]||0)))}:{level,have,at:badge.steps.at(-1),part:1};}
const levelOf=(save,id)=>badgeLevel(save,BADGES.find(b=>b.id===id));

// ---- starting a career -------------------------------------------------------------------------
const zero=()=>({games:0,pts:0,reb:0,ast:0,stl:0,blk:0,threes:0,rim:0,mids:0,clutch:0,wins:0});
export const SEASON_GAMES=20,SHOWCASE_GAMES=3,ROUND_NAMES=['First Round','Conference Semifinals','Conference Finals','The Finals'];
// Added in 0.3: your name on the boardwalk, what you wear there, a uniform of your own, and your court.
export const cleanStreet=raw=>({street:cleanPark(raw?.street),you:cleanYou(raw?.you),design:cleanDesign(raw?.design),home:{code:/^[a-z0-9]{4,10}$/.test(String(raw?.home?.code||''))?raw.home.code:'',each:clamp(Math.round(Number(raw?.home?.each)||3),1,5),to:[7,11,15,21].includes(raw?.home?.to)?raw.home.to:15,word:String(raw?.home?.word??'').replace(/[^\p{L}\p{N} .'&!-]/gu,'').slice(0,14),open:raw?.home?.open!==false}});
export function startCareer(raw,random=Math.random){
 const build=normalizeBuild(raw);if(!build.name.trim())throw new Error('Give your player a name.');
 const attributes=startingAttributes(build);
 return {version:1,seed:Math.floor(random()*1e9),build,attributes,phase:'showcase',year:0,age:19,team:null,pick:null,stock:50,xp:0,level:1,points:3,energy:100,trust:40,fans:120,contract:null,badges:[],season:zero(),totals:zero(),log:[],schedule:[],playoffs:null,awards:[],rings:0,history:[],offers:[],didActivity:false,record:{wins:0,losses:0},...cleanLife({mail:'scout'}),...cleanStreet({}),startedAt:new Date().toISOString()};
}
export function normalizeRoad(raw){
 if(!raw||typeof raw!=='object'||raw.version!==1||!raw.build||!raw.attributes)return null;
 const build=normalizeBuild(raw.build),caps=capsFor(build),n=(value,low,high,fallback)=>{const v=Number(value);return Number.isFinite(v)?clamp(v,low,high):fallback;},list=value=>Array.isArray(value)?value:[],sums=value=>Object.fromEntries(Object.keys(zero()).map(key=>[key,n(value?.[key],0,1e7,0)]));
 return {...raw,...cleanLife(raw),...cleanStreet(raw),build,attributes:Object.fromEntries(SKILLS.map(({id})=>[id,Math.round(n(raw.attributes[id],50,caps[id],50))])),phase:['showcase','draft','season','playoffs','offseason','retired'].includes(raw.phase)?raw.phase:'showcase',year:n(raw.year,0,40,0),age:n(raw.age,18,50,19),xp:n(raw.xp,0,1e6,0),level:n(raw.level,1,99,1),points:n(raw.points,0,999,0),energy:n(raw.energy,0,100,100),trust:n(raw.trust,0,100,40),fans:n(raw.fans,0,1e9,1),stock:n(raw.stock,0,100,50),rings:n(raw.rings,0,40,0),badges:list(raw.badges).filter(id=>BADGES.some(b=>b.id===id)),season:sums(raw.season),totals:sums(raw.totals),log:list(raw.log).slice(0,30),stars:raw.stars&&Number.isFinite(raw.stars.year)?{year:raw.stars.year,score:n(raw.stars.score,0,99,0),place:n(raw.stars.place,1,8,8)}:null,schedule:list(raw.schedule).slice(0,SEASON_GAMES),awards:list(raw.awards),history:list(raw.history),offers:list(raw.offers),live:raw.live&&Array.isArray(raw.live.moments)&&raw.live.line&&(raw.live.over||raw.live.moments[raw.live.at])?raw.live:null,record:{wins:n(raw.record?.wins,0,99,0),losses:n(raw.record?.losses,0,99,0)}};
}

// ---- one game --------------------------------------------------------------------------------------
export const PLAYS={
 drive:{id:'drive',name:'Attack the rim',points:2,base:.5,skills:['drivingLayup','drivingDunk','closeShot','speedWithBall']},
 mid:{id:'mid',name:'Pull up',points:2,base:.46,skills:['midRange','ballHandle','agility']},
 three:{id:'three',name:'Launch a three',points:3,base:.35,skills:['threePoint','agility']},
 pass:{id:'pass',name:'Find a teammate',points:2,base:.52,skills:['passAccuracy','ballHandle']},
};
export const STOPS={
 contest:{id:'contest',name:'Stay in front',base:.52,skills:['perimeterDefense','agility','speed'],text:'Safest. Forces a tough shot.'},
 steal:{id:'steal',name:'Jump the lane',base:.36,skills:['steal','perimeterDefense','speed'],text:'A steal and an easy two, or you get burned.'},
 block:{id:'block',name:'Protect the rim',base:.4,skills:['block','strength'],text:'A block, or they score over you.'},
};
const TIMING={perfect:.26,good:.12,ok:-.02,bad:-.18};
const average=(attributes,skills)=>skills.reduce((sum,id)=>sum+attributes[id],0)/skills.length;
export const roleOf=(save,strength)=>{const gap=overallNow(save)-strength+save.trust*.12;return gap>12?{name:'Star',moments:10,share:1}:gap>4?{name:'Starter',moments:8,share:.75}:gap>-5?{name:'Sixth man',moments:6,share:.5}:{name:'Bench',moments:6,share:.32};};
export function createGame(save,random=Math.random,pool=null){
 const next=nextGame(save),mine=save.team?teamInfo(save.team)[2]+Math.max(0,overallNow(save)-76)*.35:78,role=save.phase==='showcase'?{name:'Prospect',moments:8,share:.6}:roleOf(save,mine-10);
 const order=Array.from({length:role.moments},(_,i)=>i%2===0?'offense':'defense');
 return {id:'g'+save.year+'-'+save.totals.games+'-'+save.phase,opponent:next.opponent,home:next.home,label:next.label,big:next.big,strength:next.strength,mine,role,moments:order.map((kind,i)=>({kind,quarter:Math.min(4,1+Math.floor(i/role.moments*4))})),at:0,you:0,them:0,line:{pts:0,reb:0,ast:0,stl:0,blk:0,made:0,shots:0,threes:0,rim:0,mids:0,clutch:0,good:0},log:[],over:false,goals:goalsFor(save,role.name),foe:matchupFor(save,next.opponent,pool)};
}
export function momentChance(save,game,choice,timing='ok'){
 const moment=game.moments[game.at],item=PLAYS[choice]||STOPS[choice],up=(id,step=.02)=>{const level=levelOf(save,id);return level?.03+step*level:0;};
 const badge={three:'range',drive:'rim',mid:'mid',steal:'pick',block:'wall',pass:'dimer'}[choice],gift=badge?up(badge):0;
 return clamp(item.base+(average(attributesOf(save),item.skills)-game.strength*.86)*.009+TIMING[timing]+gift+(moment.quarter===4?up('clutch',.03):0)-(100-save.energy)*.0012,.05,.95);
}
// The rest of both teams keep playing between your moments.
function flow(game,random){
 const each=104/game.moments.length,share=game.moments[game.at].kind==='offense'?.84:.98,mine=each*share*(1+(game.mine-game.strength)*.006)*(.86+random()*.28),theirs=each*(game.moments[game.at].kind==='defense'?.84:.98)*(1+(game.strength-game.mine)*.006)*(.86+random()*.28);
 return [Math.round(mine),Math.round(theirs)];
}
export function playMoment(save,game,{choice,timing='ok'},random=Math.random){
 if(game.over)return game;
 const moment=game.moments[game.at],offense=moment.kind==='offense';
 if(!(offense?PLAYS:STOPS)[choice])return game;
 const good=random()<momentChance(save,game,choice,timing),line={...game.line},[a,b]=flow(game,random);let you=game.you+a,them=game.them+b,text='';
 if(good)line.good++;
 if(offense&&choice==='pass'){if(good){line.ast++;you+=2;text='Dime. Your teammate finishes.';}else text='The pass gets tipped away.';}
 else if(offense){line.shots++;if(good){const p=PLAYS[choice].points;line.pts+=p;line.made++;you+=p;if(choice==='three')line.threes++;if(choice==='drive')line.rim++;if(choice==='mid')line.mids++;if(moment.quarter===4)line.clutch++;text=choice==='three'?'Splash. Three.':choice==='drive'?'Strong finish at the rim.':'Pull-up, good.';}else text=choice==='three'?'Three rims out.':choice==='drive'?'Can’t finish through contact.':'Off the front of the rim.';}
 else if(choice==='steal'){if(good){line.stl++;line.pts+=2;line.rim++;line.made++;line.shots++;you+=2;text='Picked off, and you take it all the way.';}else{them+=3;text='You gambled and they made you pay.';}}
 else if(choice==='block'){if(good){line.blk++;text='Get that out of here!';}else{them+=2;text='They finish over you.';}}
 else if(good){line.reb++;text='Tough shot, no good. You grab the board.';}else{them+=2;text='They hit it in your face.';}
 const event={at:game.at,quarter:moment.quarter,kind:moment.kind,choice,timing,good,text,you,them},at=game.at+1,next={...game,you,them,line,at,log:[...game.log,event]};
 return at>=game.moments.length?finishGame(save,next,random):next;
}
function finishGame(save,game,random){
 // What you did off camera, scaled by role and ability.
 const o=overallNow(save),share=game.role.share*(.75+save.energy/400),a=attributesOf(save),big=['PF','C'].includes(save.build.position),r=(value,spread=.35)=>Math.max(0,Math.round(value*share*(1-spread+random()*spread*2)));
 const line={...game.line},extra=r((o-55)*.72);line.pts+=extra;line.shots+=Math.round(extra*.85/2*1.1);line.made+=Math.min(line.shots-line.made,Math.round(extra/2.3));line.reb+=r(big?(a.strength-45)*.18:(a.strength-45)*.09);line.ast+=r((a.passAccuracy-48)*(big?.06:.13));line.stl+=r((a.steal-50)*.03,1);line.blk+=r((a.block-50)*(big?.04:.012),1);
 let {you,them}=game,overtime=0;while(you===them){overtime++;you+=Math.round(6+random()*8+(o-70)*.05);them+=Math.round(6+random()*8);}
 return {...game,you,them,line,overtime,over:true,won:you>them,grade:gradeOf(line,game.moments.length,you>them)};
}
export function gradeOf(line,moments,won){
 const value=line.pts*.9+line.reb*1.1+line.ast*1.5+line.stl*2.5+line.blk*2.5-(line.shots-line.made)*.6+line.good/moments*16+(won?4:0);
 return ['D','C','C+','B-','B','B+','A-','A','A+'][clamp(Math.floor(value/6),0,8)];
}
export function simGame(save,random=Math.random,pool=null){
 let game=createGame(save,random,pool);
 while(!game.over){const options=Object.keys(game.moments[game.at].kind==='offense'?PLAYS:STOPS);let best=options[0];for(const id of options)if(momentChance(save,game,id)*(PLAYS[id]?.points||2)>momentChance(save,game,best)*(PLAYS[best]?.points||2))best=id;game=playMoment(save,game,{choice:best,timing:random()<.45?'good':random()<.6?'ok':'bad'},random);}
 return game;
}

// ---- live moments on the court ----------------------------------------------------------------------------
const mean=(a,...ids)=>ids.reduce((sum,id)=>sum+a[id],0)/ids.length;
export function courtSkills(a){return {finish:mean(a,'drivingLayup','drivingDunk','closeShot'),mid:a.midRange,three:a.threePoint,handle:mean(a,'ballHandle','ballHandle','speedWithBall'),pass:a.passAccuracy,steal:a.steal,block:a.block,rebound:mean(a,'strength','strength','block'),defense:mean(a,'perimeterDefense','perimeterDefense','agility'),speed:mean(a,'speed','agility')};}
// Your skills in a real game, badges included.
export function roadSkills(save){const out=courtSkills(attributesOf(save));for(const badge of BADGES)if(badge.skill)out[badge.skill]+=badge.gain*badgeLevel(save,badge);return out;}
const asCard=(player,ovr)=>({id:String(player.id),player,ovr:ovr??player.overall,photo:player.headshotUrl});
// What he wears and looks like, for the 3D side. Your own photo stays on this device and is added there.
export const lookOf=save=>({...save.build.style2,skin:save.build.skin,hair:save.build.hair,sleeve:save.build.sleeve,shoe:save.shoe||null,hand:save.build.hand==='Left'?'left':'right',tall:feet(save.build.height)/80,wide:clamp((save.build.weight-(feet(save.build.height)*6.2-262))*.0011,-.03,.07)});
// Real rosters: your teammates and the other five are the players on those teams right now.
export function fivesFor(save,game,pool){
 const b=save.build,me={id:'me',ovr:overallNow(save),skills:roadSkills(save),nerve:levelOf(save,'clutch'),motor:levelOf(save,'motor'),photo:null,look:lookOf(save),player:{id:'me',name:b.name,position:b.position,team:save.team,number:b.number}};
 const five=(team,skip,taken=[])=>{let list=(pool||[]).filter(p=>!taken.includes(String(p.id))&&(team?p.team===team:p.overall>=62&&p.overall<=73));if(!team){const from=(save.seed+save.totals.games*37+(skip?11:0))%Math.max(1,list.length-12);list=list.slice(from,from+12);}list=[...list].sort((x,y)=>(y.overall||0)-(x.overall||0));const bigs=list.filter(p=>['C','PF'].includes(p.position)).slice(0,1),rest=list.filter(p=>!bigs.includes(p));const out=[...rest.slice(0,5-bigs.length),...bigs];while(out.length<5)out.push({id:'bench-'+(team||'x')+out.length+(skip?'a':'b'),name:'Bench Player',position:['PG','SG','SF','PF','C'][out.length],team:team||null,number:10+out.length,overall:68});return out;};
 const big=['PF','C'].includes(b.position),mates=five(save.team,true),drop=big?mates.length-1:Math.min(3,mates.length-1);mates.splice(drop,1);
 const you=mates.map(p=>asCard(p));you.splice(big?4:0,0,me);
 return {you,cpu:five(game.opponent,false,you.map(c=>c.id)).map(p=>asCard(p)),me:big?4:0};
}
// ---- the stretches you play ---------------------------------------------------------------------------------
// The end of every quarter, five on five with the clock running, both ends of the floor. Everything between them is
// played for you. The last one goes until somebody wins.
export const STRETCHES=4,STRETCH={length:180,left:[60,60,60,90]};
export const stretchOf=game=>Math.min(STRETCHES,1+Math.floor(game.at/game.moments.length*STRETCHES+1e-6));
// Plays the part of the quarter you're not in and leaves the game where you check in. Only once per quarter.
export function openStretch(save,game,random=Math.random){
 const q=stretchOf(game);if(game.over||game.open===q)return game;const base=q===4?16:19,tilt=(game.mine-game.strength)*.12,roll=()=>(random()+random()-1)*6;return {...game,open:q,you:game.you+Math.max(9,Math.round(base+tilt+roll())),them:game.them+Math.max(9,Math.round(base-tilt+roll()))};
}
const lineFrom=(court,me)=>{const row=court.stats[me],mine=court.events.filter(e=>e.kind==='make'&&e.p===me);return {pts:row.pts,made:row.made,shots:row.shots,threes:row.threes||0,reb:row.reb,ast:row.ast,stl:row.stl,blk:row.blk,rim:mine.filter(e=>e.zone==='rim').length,mids:mine.filter(e=>e.zone==='mid').length};};
export function closeStretch(save,game,court,me,random=Math.random){
 if(game.over)return game;const q=stretchOf(game),got=lineFrom(court,me),line={...game.line},you=court.score.you,them=court.score.cpu;for(const [key,value] of Object.entries(got))line[key]=(line[key]||0)+value;if(q===4)line.clutch+=got.made;const good=got.made+got.ast+got.stl+got.blk+(you-game.you>=them-game.them?1:0);line.good=Math.min(game.moments.length,line.good+good);
 const at=q>=STRETCHES?game.moments.length:Math.ceil(game.moments.length*q/STRETCHES),him=game.foe&&court.P.find(p=>p.side==='cpu'&&String(p.card.id)===game.foe.id),next={...game,you,them,line,at,log:[...game.log,{quarter:q,you:you-game.you,them:them-game.them,line:got,...(him?{foe:court.stats[him.id].pts}:{})}]};
 return at>=game.moments.length?finishGame(save,next,random):next;
}
// A full game you really played. Quarters are three minutes, so everything you did counts double toward your season.
export const FULL_GAME={quarters:4,length:180,times:2};
export function playedGame(save,game,court,me){
 const row=court.stats[me],makes=court.events.filter(e=>e.kind==='make'&&e.p===me),threes=row.threes||0,real={pts:row.pts,reb:row.reb,ast:row.ast,stl:row.stl,blk:row.blk,made:row.made,shots:row.shots,threes,rim:makes.filter(e=>e.zone==='rim').length||Math.max(0,Math.round((row.made-threes)*.6)),mids:makes.filter(e=>e.zone==='mid').length,clutch:makes.filter(e=>e.q>=4).length},line=Object.fromEntries(Object.entries(real).map(([key,value])=>[key,value*FULL_GAME.times]));line.good=Math.min(game.moments.length,row.made+row.ast+row.stl+row.blk);
 const you=court.score.you,them=court.score.cpu,won=you>them,him=game.foe&&court.P.find(p=>p.side==='cpu'&&String(p.card.id)===game.foe.id);return {...game,...(him?{foe:{...game.foe,pts:court.stats[him.id].pts*FULL_GAME.times}}:{}),you,them,line,real,over:true,full:true,won,at:game.moments.length,grade:gradeOf(line,game.moments.length,won)};
}
const autoChoice=(save,game)=>{const ids=Object.keys(game.moments[game.at].kind==='offense'?PLAYS:STOPS),value=id=>momentChance(save,game,id)*(PLAYS[id]?.points||2);return ids.reduce((a,b)=>value(b)>value(a)?b:a);};
export function simRest(save,game,random=Math.random){let next=game;
 // You already checked in this quarter, so most of its points are on the board.
 if(!game.over&&game.open===stretchOf(game))next={...game,at:Math.max(game.at,Math.min(game.moments.length,Math.ceil(game.moments.length*game.open/STRETCHES))-1)};
 while(!next.over)next=playMoment(save,next,{choice:autoChoice(save,next),timing:'ok'},random);return next;}

// ---- schedule, results and progress --------------------------------------------------------------------
export function buildSchedule(team,random=Math.random){
 const others=NBA_TEAMS.map(row=>row[0]).filter(code=>code!==team).map(code=>[random(),code]).sort((x,y)=>x[0]-y[0]).map(row=>row[1]);
 return others.slice(0,SEASON_GAMES).map((opponent,i)=>({opponent,home:i%2===0}));
}
export function nextGame(save){
 if(save.phase==='showcase')return {opponent:null,home:true,label:'Showcase '+(save.log.length+1)+' of '+SHOWCASE_GAMES,strength:70+save.log.length*3,big:save.log.length===SHOWCASE_GAMES-1};
 if(save.phase==='playoffs'){const p=save.playoffs;return {opponent:p.opponent,home:(p.wins+p.losses)%2===0,label:ROUND_NAMES[p.round]+', game '+(p.wins+p.losses+1),strength:teamInfo(p.opponent)[2]+1+p.round,big:true};}
 const played=save.record.wins+save.record.losses,game=save.schedule[played];
 return {opponent:game?.opponent,home:game?.home,label:'Game '+(played+1)+' of '+SEASON_GAMES,strength:teamInfo(game?.opponent)[2],big:false};
}
const XP={'A+':150,A:130,'A-':115,'B+':100,B:88,'B-':76,'C+':64,C:54,D:42};
export const xpForLevel=level=>150+level*5;
function gainXp(save,amount){let {xp,level,points}=save;xp+=Math.round(amount);while(xp>=xpForLevel(level)&&level<99){xp-=xpForLevel(level);level++;points+=6;}return {...save,xp,level,points};}
// Answers the text that is waiting. Returns the save and what happened.
// A run on the boardwalk, at the rec or at home. It doesn't cost energy, and it can't hurt your season.
export function streetGame(save,{court,won,people=1,row={},quit=false}){
 const {park,rep}=settlePark(save.street,court,won,people),real=people>1?1.4:1,xp=quit?0:Math.round(((won?46:20)+(row.pts||0)*1.6+(row.reb||0)*1.4+(row.ast||0)*2+((row.stl||0)+(row.blk||0))*3)*real),cash=quit?0:payFor(court,won,save.street.streak,people)*10,fans=quit?0:Math.round((won?60:15)*real+(row.pts||0)*3),next=gainXp({...save,street:park,cash:(save.cash||0)+cash,fans:save.fans+fans},xp);
 return {save:next,rep,text:quit?'':'+'+xp+' XP, +$'+cash.toLocaleString()+' and '+fans+' new fans'+(court.stay&&won&&park.streak>1?', '+park.streak+' in a row':'')+'.'};
}
export function replyTo(save,index){const out=answerMail(save,index);return {save:out.xp?gainXp(out.save,out.xp):out.save,after:out.after,broke:out.broke};}
// A cutscene is over: remember it, and do whatever you answered.
export function sceneDone(save,key,does=null){const next={...(does?applyDoes(save,does):save),scenes:[key,...(save.scenes||[]).filter(id=>id!==key)].slice(0,80),...(key==='press'?{pressAt:save.totals.games}:{})};return does?.xp?gainXp(next,does.xp):next;}
// Forty-five seconds alone in the gym. Every make is XP, and it costs a little energy whatever happens.
export const DRILL_ENERGY=8;
export function finishDrill(save,makes){if(save.didActivity)return save;return gainXp({...save,didActivity:true,drills:(save.drills||0)+1,energy:clamp(save.energy-DRILL_ENERGY,15,100)},Math.round(Math.min(26,makes)*9*(1+[0,.1,.2,.35][crewLevel(save,'trainer')])));}
export const upgradeCost=value=>value>=90?3:value>=80?2:1;
export function upgrade(save,id){
 const value=save.attributes[id],cap=capsFor(save.build)[id];
 if(value===undefined||value>=cap||save.points<upgradeCost(value))return save;
 return {...save,points:save.points-upgradeCost(value),attributes:{...save.attributes,[id]:value+1}};
}
// Spends every point it can, always on the skill furthest below its ceiling.
export function autoSpend(save){
 const caps=capsFor(save.build);let next=save;
 for(;;){
  const id=Object.keys(caps).filter(key=>next.attributes[key]<caps[key]&&upgradeCost(next.attributes[key])<=next.points).sort((a,b)=>(caps[b]-next.attributes[b])-(caps[a]-next.attributes[a]))[0];
  if(!id)return next;next=upgrade(next,id);
 }
}
const add=(totals,game)=>{const out={...totals,games:totals.games+1,wins:totals.wins+(game.won?1:0)};for(const key of ['pts','reb','ast','stl','blk','threes','rim','mids','clutch'])out[key]+=game.line[key]||0;return out;};
export function applyGame(save,game,random=Math.random){
 if(!game.over)return save;
 const great=game.grade.startsWith('A'),poor=['C','D'].includes(game.grade);
 let next=gainXp({...save,season:add(save.season,game),totals:add(save.totals,game),energy:clamp(save.energy-10+[0,3,4,5][levelOf(save,'motor')],20,100),trust:clamp(save.trust+(great?6:poor?-5:2)+(game.won?1:-1),0,100),fans:Math.round(save.fans*(great?1.12:1.02)+(great?900:150)*(game.big?3:1)),didActivity:false,log:[{opponent:game.opponent,home:game.home,label:game.label,won:game.won,you:game.you,them:game.them,line:game.line,grade:game.grade},...save.log].slice(0,30)},XP[game.grade]*(game.big?1.5:1));
 const won=BADGES.filter(badge=>badgeLevel(next,badge)>badgeLevel(save,badge)).map(badge=>badge.id);
 if(won.length)next={...next,badges:[...new Set([...next.badges,...won])]};
 next.newBadges=won;
 const life=afterGame(next,game,random);next={...gainXp(life.save,life.xp),newBadges:won,lifeNotes:life.notes};next.log=[{...next.log[0],goals:life.goals,foe:game.foe?{name:game.foe.name,pts:game.foe.pts}:null},...next.log.slice(1)];
 if(save.phase==='showcase'){next.stock=clamp(save.stock+({A:14,B:6,C:-5,D:-12})[game.grade[0]]+(game.won?3:-2),1,99);if(next.log.length>=SHOWCASE_GAMES)next.phase='draft';return next;}
 if(save.phase==='season'){
  next.record={wins:save.record.wins+(game.won?1:0),losses:save.record.losses+(game.won?0:1)};
  return next.record.wins+next.record.losses>=SEASON_GAMES?endSeason(next,random):next;
 }
 const p={...save.playoffs,wins:save.playoffs.wins+(game.won?1:0),losses:save.playoffs.losses+(game.won?0:1)};
 if(p.losses>=2)return toOffseason({...next,playoffs:{...p,done:'out'}},random);
 if(p.wins<2)return {...next,playoffs:p};
 if(p.round===3){const mvp=next.season.pts/Math.max(1,next.season.games)>=20;return toOffseason({...next,rings:save.rings+1,awards:[...next.awards,{year:save.year,name:'NBA Champion'},...(mvp?[{year:save.year,name:'Finals MVP'}]:[])],playoffs:{...p,done:'champion'}},random);}
 return {...next,energy:clamp(next.energy+15,0,100),playoffs:{round:p.round+1,wins:0,losses:0,opponent:playoffOpponent(next,p.round+1,random),done:null}};
}
function playoffOpponent(save,round,random){
 const east=EAST_TEAMS.includes(save.team),pool=(round===3?(east?WEST_TEAMS:EAST_TEAMS):(east?EAST_TEAMS:WEST_TEAMS)).filter(code=>code!==save.team&&code!==save.playoffs?.opponent).sort((a,b)=>teamInfo(b)[2]-teamInfo(a)[2]).slice(0,8);
 return pool[round>=2?Math.floor(random()*3):3+Math.floor(random()*(pool.length-3))];
}
// ---- draft -------------------------------------------------------------------------------------------------
export function runDraft(save){
 const order=[...NBA_TEAMS].sort((a,b)=>a[2]-b[2]).map(row=>row[0]),pick=clamp(Math.round(61-save.stock*.62),1,60);
 return {...save,pick,team:order[(pick-1)%30],phase:'season',year:1,contract:{years:pick<=30?3:2,salary:pick===1?13:pick<=5?10:pick<=14?6:pick<=30?3:1.5},season:zero(),log:[],record:{wins:0,losses:0},schedule:buildSchedule(order[(pick-1)%30]),energy:100};
}
// ---- between games ---------------------------------------------------------------------------------------------
export const ACTIVITIES=[
 {id:'train',name:'Lift',text:'More XP, costs energy'},{id:'rest',name:'Rest',text:'Get your legs back'},{id:'film',name:'Film room',text:'Coach trusts you more'},{id:'fans',name:'Meet the fans',text:'Grow your following'},
];
export function doActivity(save,id){
 if(save.didActivity||!['season','playoffs'].includes(save.phase))return save;
 const done={...save,didActivity:true};
 return id==='train'?gainXp({...done,energy:clamp(save.energy-12,20,100)},70):id==='rest'?{...done,energy:clamp(save.energy+30,0,100)}:id==='film'?{...done,trust:clamp(save.trust+7,0,100)}:id==='fans'?{...done,fans:Math.round(save.fans*1.08+1500)}:save;
}
// ---- season end --------------------------------------------------------------------------------------------------
function endSeason(save,random){
 const g=Math.max(1,save.season.games),ppg=save.season.pts/g,all=ppg+save.season.reb/g*1.1+save.season.ast/g*1.4+(save.season.stl+save.season.blk)/g*2,awards=[];
 if(save.year===1&&all>=22)awards.push('Rookie of the Year');if(all>=32)awards.push('All-Star');if(all>=40&&save.record.wins>=12)awards.push('MVP');if((save.season.stl+save.season.blk)/g>=4)awards.push('Defensive Player of the Year');
 const next={...save,awards:[...save.awards,...awards.map(name=>({year:save.year,name}))]};
 return save.record.wins>=10?{...next,phase:'playoffs',playoffs:{round:0,wins:0,losses:0,opponent:playoffOpponent(next,0,random),done:null},energy:clamp(save.energy+25,0,100)}:toOffseason({...next,playoffs:null},random);
}
function toOffseason(save,random){
 const g=Math.max(1,save.season.games),result=save.playoffs?.done==='champion'?'Won the ring':save.playoffs?'Lost in the '+ROUND_NAMES[save.playoffs.round]:'Missed the playoffs',left=(save.contract?.years||1)-1;
 const next={...save,phase:'offseason',history:[...save.history,{year:save.year,team:save.team,wins:save.record.wins,losses:save.record.losses,ppg:+(save.season.pts/g).toFixed(1),rpg:+(save.season.reb/g).toFixed(1),apg:+(save.season.ast/g).toFixed(1),result}],contract:{...save.contract,years:left}};
 return {...next,offers:left>0?[]:contractOffers(next,random)};
}
export function contractOffers(save,random=Math.random){
 const o=overallNow(save),worth=+clamp((o-66)*1.9+save.awards.length*1.5+save.rings*2,2,60).toFixed(1),pool=NBA_TEAMS.map(row=>row[0]).filter(code=>code!==save.team).sort((a,b)=>teamInfo(b)[2]-teamInfo(a)[2]),pick=(from,to)=>pool[from+Math.floor(random()*(to-from))];
 return [{team:save.team,years:3,salary:worth,note:'Stay home'},{team:pick(0,7),years:2,salary:+(worth*.78).toFixed(1),note:'Best shot at a ring'},{team:pick(18,29),years:4,salary:+(worth*1.25).toFixed(1),note:'Biggest money'}];
}
export const RETIRE_AT=40;
export function nextSeason(save,offer=null){
 if(save.phase!=='offseason'||(save.offers.length&&!offer))return save;
 const team=offer?.team||save.team,age=save.age+1;
 if(age>RETIRE_AT)return retire(save);
 // Legs go first. Skill stays.
 const attributes={...save.attributes};if(age>=33)for(const id of ['speed','agility','speedWithBall','drivingDunk'])attributes[id]=Math.max(50,attributes[id]-(age>=36?3:2));
 return {...save,phase:'season',year:save.year+1,age,team,attributes,contract:offer?{years:offer.years,salary:offer.salary}:save.contract,offers:[],season:zero(),log:[],record:{wins:0,losses:0},schedule:buildSchedule(team),playoffs:null,energy:100,trust:clamp(offer&&offer.team!==save.team?55:save.trust+5,0,100),points:save.points+4,didActivity:false};
}
// ---- All-Star weekend ------------------------------------------------------------------------------------------
// Halfway through a season the league picks eight shooters for the three-point contest. You get the call if you've been
// hitting threes, or if enough people want to watch you.
export const STAR_GAME=SEASON_GAMES/2;
export function starWeekend(save){
 if(save.phase!=='season'||save.record.wins+save.record.losses!==STAR_GAME||save.live)return null;const threes=save.season.threes/Math.max(1,save.season.games),done=save.stars?.year===save.year?save.stars:null;
 return {done,threes,called:Boolean(done)||threes>=2||save.fans>=1e5||levelOf(save,'range')>0};
}
export function starDone(save,{score,place}){
 if(save.stars?.year===save.year)return save;const win=place===1,next=gainXp({...save,stars:{year:save.year,score,place},fans:Math.round(save.fans*(win?1.3:place<=3?1.12:1.04)+(win?6000:1500)),cash:(save.cash||0)+(win?25e4:place<=3?1e5:4e4),awards:win?[...save.awards,{year:save.year,name:'Three-Point Champion'}]:save.awards},win?420:place<=3?220:110);
 return next;
}
export const retire=save=>({...save,phase:'retired',offers:[]});
export function legacy(save){const names=name=>save.awards.filter(item=>item.name===name).length,score=save.rings*20+names('MVP')*15+names('Finals MVP')*8+names('All-Star')*4+names('Three-Point Champion')*3+save.totals.pts/250;return {score:Math.round(score),title:score>=160?'All-time great':score>=90?'Hall of Famer':score>=45?'Franchise legend':score>=18?'Respected pro':'Journeyman'};}
