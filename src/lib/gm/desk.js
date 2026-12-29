// Your desk: a goal and a practice every week, now and then an offer, the people you hire and the building you play in.
// All of it is paid from the team fund, and all of it does something real to the season.
import {ALL_STAR_DAY,CODES,DEADLINE_DAY,nick,scheduleFor,seeded} from './league.js';
import {judgeTrade,makeTrade,offerFrom,pickName,rosterOf} from './market.js';
import {madeName} from './people.js';
import {rotationFor} from './game.js';
import {baseHeat} from './heat.js';

const {min,max,round,ceil}=Math,clamp=(v,a,b)=>max(a,min(b,v)),M=1e6;
export const week=state=>ceil(state.day/7),deskKey=state=>state.season+'-'+week(state);
export const START_FUND=12*M,fundOf=state=>Number.isFinite(state.fund)?state.fund:START_FUND;
export const fundText=n=>n<0?'−'+fundText(-n):n>=99.5*M?'$'+round(n/M)+'M':n>=.95*M?'$'+(n/M).toFixed(1).replace('.0','')+'M':'$'+round(n/1e3)+'K';
const pay=(state,by)=>({...state,fund:max(0,round(fundOf(state)+by))});

// ---- the people you hire -------------------------------------------------------------------------------------------
export const STAFF={
 coach:{name:'Head coach',does:['Costs you a point or so a night','Runs an average team','Worth about half a point a night','Worth about a point a night','Worth about two points a night']},
 trainer:{name:'Trainer',does:['Players tire and get hurt more','Players rest normally','Fewer injuries, fresher legs','A lot fewer injuries, fresher legs','Hardly anyone gets hurt or tired']},
 skills:{name:'Skills coach',does:['Training goes 10% slower','Training goes normally','Training goes 12% faster','Training goes 24% faster','Training goes 36% faster']},
 scout:{name:'Head scout',does:['1 scouting trip a week','2 scouting trips a week','3 scouting trips a week','3 scouting trips, and he starts every class knowing 6 players','4 scouting trips, and he starts every class knowing 12 players']},
};
const FEE=[0,0,1.5,4,8,15];
export const staffLevel=(state,job)=>clamp(round(Number(state.staff?.[job]?.level)||2),1,5);
export function firstStaff(seed){const random=seeded(seed+'staff');return Object.fromEntries(Object.keys(STAFF).map(job=>[job,{name:madeName(random),level:2}]));}
// Three people want each job. New ones apply every four weeks.
export function applicants(state,job){const random=seeded(state.seed+job+state.season+'-'+Math.floor((state.day-1)/28)+(state.phase==='offseason'?'summer':'')),now=state.staff?.[job]?.name;return [0,1,2].map(i=>{const level=clamp([2,3,4][i]+(random()<.35?1:0)-(random()<.2?1:0),1,5);return {name:madeName(random),level,fee:round(FEE[level]*(.85+random()*.3)*10)/10*M};}).filter(a=>a.name!==now);}
export function hireStaff(state,job,name){const him=applicants(state,job).find(a=>a.name===name);if(!STAFF[job]||!him||fundOf(state)<him.fee)return state;return {...pay(state,-him.fee),staff:{...(state.staff||{}),[job]:{name:him.name,level:him.level}}};}
export const scoutTrips=state=>[1,2,3,3,4][staffLevel(state,'scout')-1];
export const trainRate=state=>[.9,1,1.12,1.24,1.36][staffLevel(state,'skills')-1]*(1+.08*built(state,'gym'));
export const restRate=state=>(staffLevel(state,'trainer')-2)*1.3+built(state,'med')*1.4;
export const hurtRate=state=>clamp(1-(staffLevel(state,'trainer')-2)*.14-built(state,'med')*.08,.3,1.2);

// ---- the building ----------------------------------------------------------------------------------------------------
export const ARENA={
 gym:{name:'Practice gym',does:'Training goes 8% faster for every level.'},
 med:{name:'Recovery room',does:'Players get their legs back quicker and miss less time.'},
 bowl:{name:'More seats',does:'15% more money from every home game for each level.'},
 loud:{name:'Student section',does:'A fuller, louder building. You play better at home.'},
};
export const BUILD_COST=[8*M,16*M,28*M],built=(state,id)=>clamp(round(Number(state.arena?.[id])||0),0,3);
export const buildCost=(state,id)=>built(state,id)>=3?null:BUILD_COST[built(state,id)];
export function build(state,id){const cost=buildCost(state,id);if(!ARENA[id]||cost===null||fundOf(state)<cost)return state;return {...pay(state,-cost),arena:{...(state.arena||{}),[id]:built(state,id)+1}};}
export const PRICES={cheap:['Cheap',.72,.11],fair:['Fair',1,0],high:['Expensive',1.34,-.16]};
export const priceOf=state=>PRICES[state.arena?.price]?state.arena.price:'fair';
export const setPrice=(state,price)=>PRICES[price]?{...state,arena:{...(state.arena||{}),price}}:state;
// How full the building is, from 30% up. Winning and stars sell tickets, and so does a fair price.
export function crowd(state,roster=rosterOf(state,state.franchise)){const form=(state.form?.[state.franchise]||[]),pct=form.length?form.filter(Boolean).length/form.length:.5;return clamp(.7+(pct-.5)*.42+((roster[0]?.overall||80)-86)*.013+PRICES[priceOf(state)][2]+built(state,'loud')*.05+clamp(state.hype||0,-.2,.2),.3,1);}
export const gate=(state,roster)=>round(crowd(state,roster)*PRICES[priceOf(state)][1]*(1+.15*built(state,'bowl'))*.7*M);
// Everything on this page that changes a game, for one side of it. `lift` works at both ends, `att` on offense, `guard` on defense.
export function deskEdge(state,home,roster){const p=state.practice?.key===deskKey(state)&&state.phase==='regular'?state.practice.kind:null;return {lift:(staffLevel(state,'coach')-2)*.0014+(home?(crowd(state,roster)-.7)*.011+built(state,'loud')*.0011:0),att:p==='shooting'?.011:0,guard:p==='defense'?.011:0};}

// ---- practice ------------------------------------------------------------------------------------------------------------
export const PRACTICE={
 shooting:['Shooting','You shoot better in every game this week.'],defense:['Defense','They shoot worse in every game this week.'],
 rest:['Day off','Everyone gets his legs back.'],kids:['Young guys','Everyone 23 and under gets a good workout in. They’ll be tired.'],
 together:['Team day','No basketball. Everyone’s mood goes up.'],scrimmage:['Scrimmage','Starters against the bench, and you play in it.'],
};
export const practiced=state=>state.practice?.key===deskKey(state)?state.practice:null;
const mood=(state,ids,by)=>{const players={...(state.morale?.players||{})};for(const id of ids)players[id]=clamp((players[id]??70)+by,5,99);return {...(state.morale||{}),players};};
export function practice(state,kind,random=Math.random){
 if(state.phase!=='regular'||!PRACTICE[kind]||practiced(state))return state;const list=rosterOf(state,state.franchise),people={...state.people},done={...state,practice:{key:deskKey(state),kind}};
 if(kind==='rest'){for(const p of list)people[p.id]={...p,fatigue:max(0,p.fatigue-26)};return {...done,people};}
 if(kind==='together')return {...done,morale:mood(state,list.map(p=>p.id),5)};
 if(kind==='kids'){const training={...(state.training||{})},names=[];for(const p of list){if(p.age>23||p.injury||p.overall>=p.potential)continue;const row=training[p.id]||{},spot=Math.floor(random()*p.skills.length),skills=[...p.skills];skills[spot]=min(99,skills[spot]+1);people[p.id]={...p,skills,fatigue:min(100,p.fatigue+12)};training[p.id]={...row,progress:min(99,(row.progress||0)+round(14*trainRate(state)))};names.push(p.name);}return {...done,people,training,practice:{...done.practice,names}};}
 return done;
}
// Starters against the bench. The winners feel good, the best player out there gets better, and everyone's a little tired.
export function squads(state){const list=rosterOf(state,state.franchise).filter(p=>!p.injury),five=rotationFor(list,state.rotation).starters.map(id=>state.people[id]).filter(p=>p&&!p.injury),first=five.length===5?five:list.slice(0,5),rest=list.filter(p=>!first.includes(p));return rest.length>=5?{first,second:[...rest].slice(0,5).sort((a,b)=>'PG SG SF PF C'.split(' ').indexOf(a.position)-'PG SG SF PF C'.split(' ').indexOf(b.position))}:null;}
export function afterScrimmage(state,{winners=[],best=null,all=[]}){
 const people={...state.people};for(const id of all)if(people[id])people[id]={...people[id],fatigue:min(100,people[id].fatigue+7)};let text='';
 if(best&&people[best]){const p=people[best],low=p.skills.slice(0,5).indexOf(min(...p.skills.slice(0,5))),skills=[...p.skills];skills[low]=min(99,skills[low]+1);people[best]={...p,skills};text=p.name+' was the best player out there. He got better today.';}
 const next={...state,people,morale:mood(state,winners,4),practice:{key:deskKey(state),kind:'scrimmage'}};return {state:next,text};
}

// ---- this week's goal --------------------------------------------------------------------------------------------------------
const weekGames=(state,n=week(state))=>scheduleFor(state.seed,state.season).byTeam.get(state.franchise).filter(g=>ceil(g.day/7)===n);
const mineOf=(state,g)=>g.home===state.franchise?{own:g.homeScore,foe:g.awayScore,lines:g.homePlayers,code:g.away}:{own:g.awayScore,foe:g.homeScore,lines:g.awayPlayers,code:g.home};
const played=(state,goal)=>state.games.filter(g=>g.season===goal.season&&g.phase==='regular'&&!g.slot&&ceil(g.day/7)===goal.week).map(g=>mineOf(state,g));
const most=(list,read)=>list.length?max(...list.map(read)):0,sum=(lines,key)=>(lines||[]).reduce((n,l)=>n+(l[key]||0),0);
const KINDS={
 wins:{now:list=>list.filter(g=>g.own>g.foe).length,unit:'won'},
 hold:{now:list=>list.length?min(...list.map(g=>g.foe)):0,done:(v,need,list)=>list.length>0&&v<=need,part:(v,need)=>v?min(1,need/v):0,unit:'best so far'},
 score:{now:list=>most(list,g=>g.own),unit:'best so far'},
 margin:{now:list=>max(0,most(list,g=>g.own-g.foe)),unit:'best so far'},
 threes:{now:list=>most(list,g=>sum(g.lines,'threes')),unit:'best so far'},
 assists:{now:list=>most(list,g=>sum(g.lines,'ast')),unit:'best so far'},
 star:{now:(list,goal)=>most(list,g=>(g.lines||[]).find(l=>l.id===goal.who)?.pts||0),unit:'best so far'},
 kid:{now:(list,goal)=>most(list,g=>round((g.lines||[]).find(l=>l.id===goal.who)?.minutes||0)),unit:'best so far'},
 rival:{now:(list,goal)=>list.filter(g=>g.code===goal.who&&g.own>g.foe).length,unit:'won'},
};
export function makeGoal(state){
 const n=week(state),games=weekGames(state,n),random=seeded(state.seed+'goal'+state.season+'-'+n),roster=rosterOf(state,state.franchise),row=state.stats||{},avg=(id,key)=>row[id]?.gp?row[id][key]/row[id].gp:null,out=[];if(!games.length)return null;
 const last10=state.games.filter(g=>g.season===state.season&&g.phase==='regular'&&g.homePlayers).slice(0,10).map(g=>mineOf(state,g)),usual=(read,start)=>last10.length>=3?last10.reduce((n,g)=>n+read(g),0)/last10.length:start,five=v=>round(v/5)*5;
 const heat=code=>state.rivals?.[code]??baseHeat(state.franchise,code),foe=games.map(g=>g.home===state.franchise?g.away:g.home).sort((a,b)=>heat(b)-heat(a))[0],star=roster.find(p=>!p.injury),kid=roster.find(p=>p.age<=22&&!p.injury&&p.potential-p.overall>=5&&(avg(p.id,'min')??12)<20),pct=(state.form?.[state.franchise]||[]),good=pct.length?pct.filter(Boolean).length/pct.length:.5;
 const add=(kind,text,need,extra={})=>out.push({kind,text,need,...extra});
 add('wins','Win '+min(games.length,max(1,round(games.length*(good>.65?.75:good<.35?.34:.5))))+' of your '+games.length+' games',min(games.length,max(1,round(games.length*(good>.65?.75:good<.35?.34:.5)))));
 const low=round(usual(g=>g.foe,114)-9),high=five(usual(g=>g.own,115)+9),deep=round(usual(g=>sum(g.lines,'threes'),13)*1.22),dimes=round(usual(g=>sum(g.lines,'ast'),26)*1.13);
 add('hold','Hold a team to '+low+' or less',low);add('score','Score '+high+' in a game',high);add('margin','Win a game by 14',14);add('threes','Hit '+deep+' threes in a game',deep);add('assists','Hand out '+dimes+' assists in a game',dimes);
 if(heat(foe)>=46)add('rival','Beat the '+nick(foe),1,{who:foe});if(star)add('star','Get '+star.name+' to '+max(24,round((avg(star.id,'pts')??22)+7))+' points in a game',max(24,round((avg(star.id,'pts')??22)+7)),{who:star.id});if(kid)add('kid','Play '+kid.name+' 22 minutes in a game',22,{who:kid.id});
 const last=state.week?.kind,list=out.filter(g=>g.kind!==last),goal=list[Math.floor(random()*list.length)];return {...goal,key:state.season+'-'+n,week:n,season:state.season,prize:2*M,trust:2};
}
export const goalNow=state=>state.week?.key===deskKey(state)?state.week:makeGoal(state);
export function goalLook(state,goal){const k=KINDS[goal?.kind];if(!k)return null;const list=played(state,goal),v=k.now(list,goal),done=k.done?k.done(v,goal.need,list):v>=goal.need,left=weekGames(state,goal.week).length-list.length;return {done,part:done?1:k.part?k.part(v,goal.need):clamp(v/goal.need,0,1),left:max(0,left),text:list.length?v+' '+k.unit:'Not started'};}
// Pays out the week that just ended and sets up the next one.
export function closeWeek(state,say){const goal=goalNow(state),look=goal&&goalLook(state,goal);if(look?.done){state.fund=round(fundOf(state)+goal.prize);state.trust=clamp(state.trust+goal.trust,0,100);state.goalsHit=(state.goalsHit||0)+1;say('goal','Weekly goal done: '+goal.text.charAt(0).toLowerCase()+goal.text.slice(1)+'. '+fundText(goal.prize)+' for the team fund.');}state.week=makeGoal({...state,day:state.day+1});state.hype=(state.hype||0)*.6;}

// ---- somebody wants one of your players --------------------------------------------------------------------------------------
export function bringOffer(state,random){
 if(state.day<9||state.day>DEADLINE_DAY-1||offerNow(state)||random()>.5)return state;const roster=rosterOf(state,state.franchise),bag=roster.slice(1).filter(p=>p.contract&&p.id!==state.offer?.who);if(!bag.length)return state;
 const who=bag[Math.floor(random()*bag.length)],others=CODES.filter(code=>code!==state.franchise);let o=null;for(let tries=0;tries<4&&!o;tries++)o=offerFrom(state,who.id,others[Math.floor(random()*others.length)]);if(!o)return state;return {...state,offer:{key:state.season+'-'+state.day,season:state.season,day:state.day,who:who.id,code:o.code,give:o.give,take:o.take}};
}
export function offerNow(state){const o=state.offer;if(!o||o.done||o.season!==state.season||state.phase!=='regular'||state.day>DEADLINE_DAY||state.day-o.day>7||state.people[o.who]?.team!==state.franchise||o.take.players.some(id=>state.people[id]?.team!==o.code))return null;return o;}
export const offerText=(state,o)=>[...o.take.players.map(id=>state.people[id].name),...o.take.picks.map(id=>'their '+pickName(id,state))].join(' and ');
export const passOffer=state=>state.offer?{...state,offer:{...state.offer,done:true}}:state;
export function takeOffer(state){const o=offerNow(state);if(!o||!judgeTrade(state,state.franchise,o.code,o.give,o.take).ok)return null;return {...makeTrade(state,state.franchise,o.code,o.give,o.take),offer:{...o,done:true}};}

// ---- the All-Star Game ------------------------------------------------------------------------------------------------------------
export const allStarOpen=state=>state.phase==='regular'&&state.allStars?.season===state.season&&state.day>=ALL_STAR_DAY&&state.day<=ALL_STAR_DAY+10&&state.starGame?.season!==state.season;
export function afterStarGame(state,{east,west,best}){const p=state.people[best],mine=p?.team===state.franchise;return {...state,starGame:{season:state.season,east,west,mvp:best||null,name:p?.name||null},...(mine?{morale:mood(state,[best],10)}:{}),fund:round(fundOf(state)+M)};}

// ---- numbers in the rafters -----------------------------------------------------------------------------------------------------------
// Anyone who gave you four seasons and has moved on, or retired, can have his number go up. Nobody wears it again.
export const servedHere=(state,id)=>(state.career?.[id]||[]).filter(row=>row.team===state.franchise).length;
export function legendsOf(state){const up=new Set((state.rafters||[]).map(r=>r.id)),out=[...(state.legends||[])];for(const id of Object.keys(state.career||{})){const p=state.people[id];if(p&&p.team!==state.franchise&&servedHere(state,id)>=4)out.push({id,name:p.name,number:p.number,seasons:servedHere(state,id)});}return out.filter((p,i)=>!up.has(p.id)&&out.findIndex(q=>q.id===p.id)===i).sort((a,b)=>b.seasons-a.seasons);}
export function raiseNumber(state,id){const p=legendsOf(state).find(x=>x.id===id);if(!p||(state.rafters||[]).length>=20)return state;return {...state,rafters:[...(state.rafters||[]),{id:p.id,name:p.name,number:p.number??null,season:state.season}],hype:clamp((state.hype||0)+.12,-.2,.2),morale:mood(state,rosterOf(state,state.franchise).map(x=>x.id),3)};}
export const banners=state=>[...(state.history||[])].filter(h=>h.franchise===state.franchise).flatMap(h=>[h.reached>=4?{season:h.season,kind:'title',text:'Champions'}:h.reached===3?{season:h.season,kind:'conf',text:'Conference champions'}:null,h.cup===state.franchise?{season:h.season,kind:'cup',text:'Cup champions'}:null]).filter(Boolean).concat(state.cup?.champion===state.franchise&&!(state.history||[]).some(h=>h.season===state.cup.season)?[{season:state.cup.season,kind:'cup',text:'Cup champions'}]:[]);
// Things waiting for you, for the little number on the Home tab.
export function deskCount(state){if(state.phase!=='regular')return 0;return (practiced(state)?0:1)+(offerNow(state)?1:0)+((state.draft?.points||0)>=4?1:0)+(allStarOpen(state)?1:0);}
