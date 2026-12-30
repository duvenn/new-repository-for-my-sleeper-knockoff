// Runs a franchise day by day: regular season, play-in, playoffs, awards, draft, free agency, next season.
import {ALL_STAR_DAY,CODES,DEADLINE_DAY,LAST_DAY,PLAYIN_DAY,PLAYOFF_DAY,capFor,confOf,nick,scheduleFor,seeded,seasonLabel,standings} from './league.js';
import {bump,fromPool,healthy,invent,marketPay,retires,rookiePay,summer} from './people.js';
import {autoRotation,gameScore,playGame,teamRating,tuneTeam,winChance} from './game.js';
import {ROSTER_MAX,ROSTER_MIN,askingPrice,capYear,cpuTrade,direction,freeAgents,offerChance,payroll,pickId,pickOwner,playerValue,release,rosterLimit,rosterOf,rosters,settlePicks,sign,signLimit} from './market.js';
import {has,traitsFor} from './traits.js';
import {fromOldScale} from './form.js';
import {coolDown,goalStatus,heatUp,heatWith,RIVALRY_AT,ring,setGoals} from './story.js';
import {CUP_PRIZE,cupGames,cupOn,cupResult,newCup,runCup} from './cup.js';
import {START_FUND,bringOffer,closeWeek,deskEdge,firstStaff,fundOf,gate,hurtRate,makeGoal,restRate,scoutTrips,servedHere,staffLevel,trainRate} from './desk.js';
import {moraleAfterGame,moraleEdge,moraleForNewSeason,teamMorale} from '../morale.js';

const {min,max,round}=Math,clamp=(v,a,b)=>max(a,min(b,v));
export const VERSION=3;
// Goes up when saves need something changed. Opening an older one brings it up to date, once.
const BUILD=18;
const BOOST={rookie:.012,pro:0,allstar:-.007,hof:-.015};
const note=(state,type,text,mine=false)=>{state.news=[{id:type+'-'+state.season+'-'+state.day+'-'+(state.count=(state.count||0)+1),type,text,mine,season:state.season,day:state.day},...state.news].slice(0,90);};
const calm=state=>seeded(state.seed+':'+state.season+':'+state.day+':'+(state.stage||'')+(state.count||0));

// ---- a new franchise ----------------------------------------------------------------------------------------
// `people` and `mod` are for a league that starts from a roster file (rosterFile.js) instead of the real NBA.
export function createLeague(pool,franchise='CHA',{season=2026,seed=Math.random().toString(36).slice(2,9),difficulty='pro',people:given=null,mod=null}={}){
 const people=given||fromPool(pool,season);let state={version:VERSION,seed,season,first:season,day:1,phase:'regular',stage:null,franchise,people,wins:{},losses:{},confWins:{},pointsFor:{},pointsAgainst:{},form:{},games:[],slate:[],stats:{},poStats:{},career:{},history:[],news:[],transactions:[],pickOwners:{},pickTerms:{},dead:{},midUsed:{},rivals:{},calls:[],goals:[],trust:60,morale:{},rotation:{auto:true},plan:{pace:'normal',attack:'balanced',defense:'balanced'},rules:{difficulty,injuries:true,cpuTrades:true,calls:true},playoffs:null,draft:null,createdPlayers:[],gamesSimulated:0,introSeen:false,count:0,build:BUILD,fund:START_FUND,staff:firstStaff(seed),arena:{},cup:newCup(season),practice:null,week:null,offer:null,hype:0,rafters:[],legends:[],...(mod?{mod}:{})};
 state=trimAll(state,true);for(const list of Object.values(rosters(state)))tuneTeam(list);state.draft=draftClass(state);state=setGoals(state);state.week=makeGoal(state);
 note(state,'league','Welcome to the front office. The '+nick(franchise)+' are yours.',true);return state;
}
// Real training camps carry extra bodies. Only 15 make a franchise roster, and the rest start as free agents.
function trimAll(state,everyone){const next={...state,people:{...state.people}},map=rosters(next);for(const code of CODES){if(!everyone&&code===state.franchise)continue;for(const p of [...map[code]].sort((a,b)=>playerValue(b,state.season,.4)-playerValue(a,state.season,.4)).slice(ROSTER_MAX))next.people[p.id]={...p,team:null,contract:null};}return next;}

// ---- the draft class ------------------------------------------------------------------------------------------
export function draftClass(state){
 const season=state.season+1,random=seeded(state.seed+'class'+season),names=new Set(),deep=.85+random()*.3,list=[];
 for(let i=0;i<72;i++){
  const spot=i+random()*7,overall=clamp(64.5+15*Math.exp(-spot/17)*deep+(random()-.5)*3.2,61,83),potential=clamp(overall+3+16*Math.exp(-spot/26)*(.35+random()*.95),overall+1,99),age=random()<.55?19:random()<.6?20:random()<.7?21:22;
  let p;do p=invent('d'+season+'-'+i,season,random,{age,overall,potential});while(names.has(p.name));names.add(p.name);list.push({...p,prospect:true});
 }
 // Where scouts have them now. The order is roughly right, and sometimes very wrong.
 const guess=list.map(p=>({id:p.id,v:p.overall*.45+p.potential*.55+(random()-.5)*6.5})).sort((a,b)=>b.v-a.v),known=[0,0,0,6,12][staffLevel(state,'scout')-1];
 return {season,class:guess.map((g,i)=>({...list.find(p=>p.id===g.id),mock:i+1})),scout:Object.fromEntries(guess.slice(0,known).map(g=>[g.id,1])),points:2,order:null,at:0,picks:[]};
}
// What you can see of a prospect. More scouting narrows the ranges until you know exactly what he is.
export function scoutView(state,p){const level=state.draft?.scout?.[p.id]||0,random=seeded(state.seed+p.id),spread=[7,4,2,0][level],shift=(random()-.5)*spread,at=(v,k)=>[round(clamp(v+shift*k-spread*.6,50,99)),round(clamp(v+shift*k+spread*.6,50,99))];return {level,overall:at(p.overall,.6),potential:at(p.potential,1)};}
export function scout(state,id){const d=state.draft,level=d?.scout?.[id]||0;if(!d||d.points<1||level>=3)return state;return {...state,draft:{...d,points:d.points-1,scout:{...d.scout,[id]:level+1}}};}

// ---- one day --------------------------------------------------------------------------------------------------------
const INJURIES=[['Sore knee',2,6,30],['Rolled ankle',3,10,30],['Back tightness',2,8,20],['Hamstring strain',8,24,16],['Sprained wrist',6,20,12],['Concussion protocol',4,10,8],['Calf strain',10,30,9],['Broken hand',25,50,4],['MCL sprain',25,60,4],['High ankle sprain',20,45,6],['Torn meniscus',45,90,1.6],['Torn ACL',180,260,.5]];
function hurt(player,state,random){let roll=random()*INJURIES.reduce((s,r)=>s+r[3],0);for(const [type,lo,hi,w] of INJURIES){roll-=w;if(roll<=0){player.injury={type,days:round(lo+random()*(hi-lo))};return;}}}
const emptyRow=(p,team)=>({id:p.id,team,gp:0,gs:0,min:0,pts:0,reb:0,ast:0,stl:0,blk:0,tov:0,fgm:0,fga:0,threes:0,threeAtt:0,ftm:0,fta:0});
function addStats(book,game){for(const [team,list] of [[game.home,game.homePlayers],[game.away,game.awayPlayers]])list.forEach((l,i)=>{const row=book[l.id]={...(book[l.id]||emptyRow(l,team))};row.team=team;row.gp++;if(i<5)row.gs++;row.min+=l.minutes;for(const key of ['pts','reb','ast','stl','blk','tov','fgm','fga','threes','threeAtt','ftm','fta'])row[key]+=l[key]||0;});}
export const myBoost=(state,foe,list)=>{const heat=heatWith(state,foe),mood=teamMorale(state,list);return moraleEdge(state,list)*.62+(BOOST[state.rules.difficulty]||0)+(heat>=RIVALRY_AT?(mood>=60?.004:-.003):0);};
function sideFor(state,code,list,foe,home){const mine=code===state.franchise,desk=mine?deskEdge(state,home,list):null;return {code,roster:list,rotation:mine?state.rotation:null,plan:mine?state.plan:cpuPlan(list),boost:mine?myBoost(state,foe,list)+desk.lift:0,att:desk?.att||0,guard:desk?.guard||0};}
function cpuPlan(list){const five=list.slice(0,8),avg=i=>five.reduce((s,p)=>s+p.skills[i],0)/Math.max(1,five.length);return {attack:avg(2)>84?'threes':avg(0)>87?'paint':'balanced',defense:avg(6)>79?'paint':'balanced',pace:avg(9)>76?'fast':'normal'};}
export function simulate(state,home,away,{random=Math.random,watch=false,id,playoffs=false,map}={}){map??=rosters(state);return playGame({home:sideFor(state,home,map[home],away,true),away:sideFor(state,away,map[away],home,false),random,watch,id,playoffs});}
const light=game=>({id:game.id,home:game.home,away:game.away,homeScore:game.homeScore,awayScore:game.awayScore,ot:game.quarterScores.home.length-4});

function settleGame(state,game,map,slot){
 const homeWon=game.homeScore>game.awayScore,winner=homeWon?game.home:game.away,loser=homeWon?game.away:game.home,me=state.franchise,mine=[game.home,game.away].includes(me),regular=state.phase==='regular'&&!slot;
 state.gamesSimulated++;state.slate.push(light(game));
 if(regular){
  state.wins[winner]=(state.wins[winner]||0)+1;state.losses[loser]=(state.losses[loser]||0)+1;if(confOf(winner)===confOf(loser))state.confWins[winner]=(state.confWins[winner]||0)+1;
  for(const [code,own,other] of [[game.home,game.homeScore,game.awayScore],[game.away,game.awayScore,game.homeScore]]){state.pointsFor[code]=(state.pointsFor[code]||0)+own;state.pointsAgainst[code]=(state.pointsAgainst[code]||0)+other;state.form[code]=[code===winner,...(state.form[code]||[])].slice(0,10);}
  addStats(state.stats,game);if(cupOn(state))cupResult(state.cup,game);
 }else if(state.phase==='playoffs')addStats(state.poStats,game);
 const random=calm(state),care=hurtRate(state);state.count++;
 for(const list of [game.homePlayers,game.awayPlayers])for(const l of list){const p=state.people[l.id];if(!p)continue;p.fatigue=min(100,p.fatigue+l.minutes*(state.phase==='playoffs'?.5:.6)*(has(p,'ironman')?.7:1));if(state.rules.injuries&&random()<(p.team===me?care:1)*(has(p,'ironman')?.0019:.0034)*(l.minutes/30)*(1+p.fatigue/85)*(p.age>=33?1.3:1)){hurt(p,state,random);if(p.team===me)note(state,'injury',p.name+' is out '+(p.injury.days>=14?'about '+round(p.injury.days/7)+' weeks':p.injury.days+' days')+' with a '+p.injury.type.toLowerCase()+'.',true);else if(p.overall>=89&&p.injury.days>=14)note(state,'injury',p.name+' ('+p.team+') will miss about '+round(p.injury.days/7)+' weeks.');}}
 const top=[...game.homePlayers,...game.awayPlayers].sort((a,b)=>gameScore(b)-gameScore(a))[0];
 if(mine){
  const foe=winner===me?loser:winner,won=winner===me,rating=code=>teamRating(map[code],code===me?state.rotation:null).overall,expected=winChance(rating(me),rating(foe),game.home===me),margin=Math.abs(game.homeScore-game.awayScore),heat=heatWith(state,foe),rival=heat>=RIVALRY_AT;
  state.trust=clamp(state.trust+((won?1:0)-expected)*1.5*(rival?1.4:1),0,100);
  const nextState=moraleAfterGame(state,{...game},map[me]);state.morale=nextState.morale;state.news=nextState.news;
  if(rival)for(const p of map[me])state.morale.players[p.id]=clamp((state.morale.players[p.id]??70)+(won?1.4:-1.2),5,99);
  if(margin<=5||state.phase!=='regular')Object.assign(state,{rivals:heatUp(state,foe,state.phase==='playoffs'?3.5:1.6).rivals});
  if(state.vow){const vow={games:state.vow.games-1,wins:state.vow.wins+(won?1:0)};if(vow.games<=0){if(vow.wins===0){state.trust=clamp(state.trust-14,0,100);note(state,'owner','The owner remembers what you promised him.',true);}state.vow=null;}else state.vow=vow;}
  if(game.home===me)state.fund=fundOf(state)+gate(state,map[me])*(state.phase==='regular'?1:2);
  if(slot&&won){state.fund=fundOf(state)+CUP_PRIZE[slot[0]];if(slot[0]==='F'){state.trust=clamp(state.trust+8,0,100);for(const p of map[me])state.morale.players[p.id]=clamp((state.morale.players[p.id]??70)+7,5,99);}}
  const {playByPlay,...kept}=game;state.games=[{...kept,...(slot?{slot}:{}),season:state.season,day:state.day,phase:state.phase,rival},...state.games].slice(0,110).map((g,i)=>i>=24&&g.homePlayers?thin(g):g);
  note(state,'game',(won?'Win':'Loss')+(slot?' in the Courtside Cup':rival?' in a rivalry game':'')+': '+nick(winner)+' '+max(game.homeScore,game.awayScore)+', '+nick(loser)+' '+min(game.homeScore,game.awayScore)+(game.quarterScores.home.length>4?' in overtime':'')+'.',true);
 }else if(regular){const gap=teamRating(map[loser]).overall-teamRating(map[winner]).overall;if(gap>=13&&random()<.6)note(state,'upset','Upset: the '+nick(winner)+' beat the '+nick(loser)+' '+max(game.homeScore,game.awayScore)+'–'+min(game.homeScore,game.awayScore)+'.');}
 if(top.pts>=50||(mine&&top.pts>=42))note(state,'player',top.name+' goes for '+top.pts+' against the '+nick([...game.homePlayers].includes(top)?game.away:game.home)+'.',mine);
 return {winner,loser};
}
// Older games keep the score and your best line, which is all any screen shows of them.
const thin=({homePlayers,awayPlayers,quarterScores,...g})=>{const best=list=>{const p=[...list].sort((a,b)=>b.pts-a.pts)[0];return {id:p.id,name:p.name,pts:p.pts};};return {...g,ot:quarterScores.home.length-4,tops:{home:best(homePlayers),away:best(awayPlayers)}};};
// Copies everything a day can touch, so the state React holds is never changed underneath it.
function open(state){const people={};for(const id in state.people){const p=state.people[id];people[id]={...p,injury:p.injury?{...p.injury}:null};}return {...state,people,wins:{...state.wins},losses:{...state.losses},confWins:{...state.confWins},pointsFor:{...state.pointsFor},pointsAgainst:{...state.pointsAgainst},form:{...state.form},stats:{...state.stats},poStats:{...state.poStats},news:[...state.news],games:[...state.games],morale:{...state.morale,players:{...(state.morale?.players||{})}},rivals:{...state.rivals},playoffs:state.playoffs?structuredClone(state.playoffs):null,cup:state.cup?structuredClone(state.cup):null,draft:state.draft?{...state.draft}:null};}
function rest(state){const extra=restRate(state);for(const id in state.people){const p=state.people[id];p.fatigue=max(0,p.fatigue-11-(p.team===state.franchise?extra:0));if(p.injury){p.injury.days--;if(p.injury.days<=0){if(p.team===state.franchise&&p.injury.type!=='Rest')note(state,'injury',p.name+' is back.',true);p.injury=null;}}}}

function dayOfGames(state,list,result,playoffs){
 const map=rosters(state),out=[];for(const g of list){const game=result&&result.home===g.home&&result.away===g.away?{...result,id:g.id}:simulate(state,g.home,g.away,{random:calm({...state,count:g.id}),id:g.id,playoffs,map});out.push([g,game,settleGame(state,game,map,g.slot)]);}return out;
}
function step(state,result){
 state.slate=[];
 if(state.phase==='regular'){
  const list=scheduleFor(state.seed,state.season).byDay.get(state.day)||[];dayOfGames(state,list,result,false);
  for(const g of cupGames(state,state.day)){const [[,,done]]=dayOfGames(state,[g],result,false);g.winner=done.winner;const score=state.slate[state.slate.length-1];g.homeScore=score.homeScore;g.awayScore=score.awayScore;}
  runCup(state,(text,mine)=>note(state,'cup',text,mine));rest(state);
  const random=calm(state);
  if(state.rules.cpuTrades&&state.day>12&&state.day<=DEADLINE_DAY&&random()<(state.day>DEADLINE_DAY-9?.75:.1)){const next=cpuTrade(state,random);if(next!==state){Object.assign(state,{people:next.people,pickOwners:next.pickOwners,pickTerms:next.pickTerms,transactions:next.transactions,news:next.news});}}
  if(state.day%7===0){fillRosters(state);state.draft.points=min(12,state.draft.points+scoutTrips(state));closeWeek(state,(type,text)=>note(state,type,text,true));Object.assign(state,ring({...state,nextRival:nextFoe(state)},random));Object.assign(state,bringOffer(state,random));}
  if(state.day===ALL_STAR_DAY)allStars(state);
  if(state.day===DEADLINE_DAY)note(state,'league','The trade deadline has passed.');
  state.day++;
  if(state.day>LAST_DAY){state.awards=seasonAwards(state);for(const line of awardLines(state))note(state,'award',line);startPlayIn(state);}
  return state;
 }
 if(state.phase==='playin'){playInDay(state,result);rest(state);state.day++;return state;}
 if(state.phase==='playoffs'){playoffDay(state,result);rest(state);state.day++;if(state.phase==='offseason')beginOffseason(state);return state;}
 return state;
}
const nextFoe=state=>{const g=scheduleFor(state.seed,state.season).byTeam.get(state.franchise).find(x=>x.day>state.day);return g?(g.home===state.franchise?g.away:g.home):null;};
// Nobody plays with fewer than 13. Short teams sign the best free agent for the minimum.
function fillRosters(state,all=true){for(const code of CODES){let list=rosterOf(state,code),guard=0;while(list.length<ROSTER_MIN&&guard++<14){const pool=freeAgents(state),need=['C','PG','PF','SG','SF'].find(pos=>!list.some(p=>p.position===pos)),p=(need&&pool.find(x=>x.position===need))||pool[0];if(!p)break;const least=signLimit(state,code,p).least,next=sign(state,p.id,code,least,1);state.people=next.people;state.transactions=next.transactions;if(code===state.franchise)note(state,'sign',p.name+' signs for the minimum so you have 13 players.',true);list=rosterOf(state,code);}}}

// What you would play next, wherever the season is.
export function nextGame(state){
 const me=state.franchise;
 if(state.phase==='regular'){const a=scheduleFor(state.seed,state.season).byTeam.get(me).find(x=>x.day>=state.day),c=cupGames(state).find(x=>x.day>=state.day&&(x.home===me||x.away===me)),g=c&&(!a||c.day<=a.day)?c:a;return g?{...g,foe:g.home===me?g.away:g.home}:null;}
 if(state.phase==='playin'){const g=playInGames(state).find(x=>x.home===me||x.away===me);return g?{...g,foe:g.home===me?g.away:g.home}:null;}
 if(state.phase==='playoffs'){const r=state.playoffs.rounds[state.playoffs.roundIndex],s=r?.series.find(x=>x.status!=='complete'&&(x.homeTeam===me||x.awayTeam===me));if(!s)return null;const n=s.games.length+1,atHome=[1,2,5,7].includes(n),home=atHome?s.homeTeam:s.awayTeam,away=atHome?s.awayTeam:s.homeTeam;let day=state.day;while(!plays(state,s,day))day++;return {id:s.id+'-'+n,day,home,away,foe:home===me?away:home,series:s,number:n};}
 return null;
}
// Moves forward. until: a number of days, or 'game', 'deadline', 'allstar', 'season', 'round', 'title'.
export function advance(state,until=1,{result=null,maxDays=400}={}){
 if(['offseason'].includes(state.phase))return state;
 const next=open(state),start=next.day,round=next.playoffs?.roundIndex,phase=next.phase,mine=nextGame(next);let used=false;
 for(let n=0;n<maxDays;n++){
  const day=next.day,playing=mine&&next.phase===phase&&mine.day===day;step(next,result&&playing&&!used?result:null);if(playing)used=true;
  if(next.phase==='offseason')break;
  if(typeof until==='number'){if(next.day-start>=until)break;}
  else if(until==='game'){if(used||(!mine&&n>=0))break;}
  else if(until==='deadline'){if(next.day>=DEADLINE_DAY||next.phase!=='regular')break;}
  else if(until==='allstar'){if(next.day>ALL_STAR_DAY||next.phase!=='regular')break;}
  else if(until==='season'){if(next.phase!=='regular')break;}
  else if(until==='round'){if(next.phase!==phase||next.playoffs?.roundIndex!==round)break;}
 }
 return next;
}
// Brings the league to the morning of your next game and plays that game out for watching.
export function prepareWatch(state){
 let ready=state;for(let guard=0;guard<30;guard++){const g=nextGame(ready);if(!g)return null;if(g.day<=ready.day)break;ready=advance(ready,1);}
 const g=nextGame(ready);if(!g)return null;return {state:ready,game:{...simulate(ready,g.home,g.away,{random:Math.random,watch:true,id:g.id,playoffs:ready.phase!=='regular'}),day:ready.day,season:ready.season,phase:ready.phase}};
}

// ---- play-in and playoffs -------------------------------------------------------------------------------------------------
const rowsFor=(state,conf)=>standings(state,conf);
function startPlayIn(state){
 state.phase='playin';state.day=PLAYIN_DAY;state.nextRival=null;const seeds={East:rowsFor(state,'East').map(r=>r.team),West:rowsFor(state,'West').map(r=>r.team)};
 state.playoffs={status:'playin',seeds,playin:[],rounds:[],roundIndex:0,champion:null,mvp:null};
 note(state,'playoffs','The regular season is over. The play-in starts now.');
}
function playInGames(state){const p=state.playoffs,out=[];for(const conf of ['East','West']){const s=p.seeds[conf],mine=p.playin.filter(g=>g.conf===conf),a=mine.find(g=>g.slot==='A'),b=mine.find(g=>g.slot==='B');if(!a)out.push({id:'pi-'+state.season+conf+'A',conf,slot:'A',home:s[6],away:s[7],day:state.day},{id:'pi-'+state.season+conf+'B',conf,slot:'B',home:s[8],away:s[9],day:state.day});else if(!mine.some(g=>g.slot==='C'))out.push({id:'pi-'+state.season+conf+'C',conf,slot:'C',home:a.loser,away:b.winner,day:state.day});}return out;}
function playInDay(state,result){
 const list=playInGames(state);for(const [g,game,done] of dayOfGames(state,list,result,true))state.playoffs.playin.push({...light(game),conf:g.conf,slot:g.slot,...done});
 if(state.playoffs.playin.length<6)return;
 const pairs=[];for(const conf of ['East','West']){const s=state.playoffs.seeds[conf],get=slot=>state.playoffs.playin.find(g=>g.conf===conf&&g.slot===slot),line=[...s.slice(0,6),get('A').winner,get('C').winner];state.playoffs.seeds={...state.playoffs.seeds,[conf]:[...line,...s.filter(t=>!line.includes(t))]};for(const [a,b] of [[1,8],[4,5],[2,7],[3,6]])pairs.push(series(line[a-1],line[b-1],a,b,conf,0));}
 state.phase='playoffs';state.playoffs.status='active';state.playoffs.rounds=[{name:ROUNDS_NAMES[0],series:pairs}];state.playoffs.roundIndex=0;state.playoffs.from=PLAYOFF_DAY;state.day=PLAYOFF_DAY-1;note(state,'playoffs','Sixteen teams left. The playoffs are here.');
}
export const ROUNDS_NAMES=['First Round','Conference Semifinals','Conference Finals','NBA Finals'];
const series=(homeTeam,awayTeam,homeSeed,awaySeed,conf,r)=>({id:'r'+r+'-'+homeTeam+'-'+awayTeam,homeTeam,awayTeam,homeSeed,awaySeed,conf,homeWins:0,awayWins:0,games:[],winner:null,status:'ready'});
// East and West take turns, so every team rests a day between games.
const plays=(state,s,day)=>s.status!=='complete'&&((day-state.playoffs.from)%2===(s.conf==='West'?1:0));
function playoffDay(state,result){
 const p=state.playoffs,r=p.rounds[p.roundIndex],list=r.series.filter(s=>plays(state,s,state.day)).map(s=>{const n=s.games.length+1,atHome=[1,2,5,7].includes(n);return {id:s.id+'-'+n,home:atHome?s.homeTeam:s.awayTeam,away:atHome?s.awayTeam:s.homeTeam,s,n};});
 for(const [g,game,done] of dayOfGames(state,list,result,true)){
  const s=g.s;s.games.push({...light(game),number:g.n,day:state.day});if(done.winner===s.homeTeam)s.homeWins++;else s.awayWins++;
  if(max(s.homeWins,s.awayWins)===4){s.status='complete';s.winner=done.winner;const lost=done.loser;note(state,'playoffs','The '+nick(s.winner)+' beat the '+nick(lost)+' in '+s.games.length+'.',[s.winner,lost].includes(state.franchise));if([s.winner,lost].includes(state.franchise)){const foe=s.winner===state.franchise?lost:s.winner;state.rivals=heatUp(state,foe,s.games.length>=6?16:9).rivals;}}
 }
 if(!r.series.every(s=>s.status==='complete'))return;
 const w=r.series.map(s=>s.winner),seedOf=t=>{const i=p.seeds[confOf(t)].indexOf(t);return i<0?9:i+1;},record=t=>state.wins[t]||0,pair=(a,b,conf,i)=>{const first=i===3?record(a)>record(b)||(record(a)===record(b)&&seedOf(a)<=seedOf(b)):seedOf(a)<=seedOf(b);return first?series(a,b,seedOf(a),seedOf(b),conf,i):series(b,a,seedOf(b),seedOf(a),conf,i);};
 if(p.roundIndex===3){p.champion=w[0];p.status='complete';p.mvp=finalsMvp(state,w[0]);state.phase='offseason';note(state,'champion','The '+nick(w[0])+' are NBA champions. '+(state.people[p.mvp]?.name||'')+' is Finals MVP.',w[0]===state.franchise);return;}
 const i=p.roundIndex+1,next=[];for(let k=0;k<w.length;k+=2)next.push(pair(w[k],w[k+1],i===3?'Finals':confOf(w[k]),i));
 p.rounds.push({name:ROUNDS_NAMES[i],series:next});p.roundIndex=i;p.from=state.day+2;note(state,'playoffs',ROUNDS_NAMES[i]+(i===3?': '+nick(next[0].homeTeam)+' vs. '+nick(next[0].awayTeam)+'.':' are set.'));
}
const finalsMvp=(state,team)=>Object.values(state.poStats).filter(r=>r.team===team&&r.gp>5).map(r=>({id:r.id,v:gameScore(r)/r.gp})).sort((a,b)=>b.v-a.v)[0]?.id||null;

// ---- awards ----------------------------------------------------------------------------------------------------------------------
const per=(row,key)=>row.gp?row[key]/row.gp:0;
function ranking(state){const pct=Object.fromEntries(standings(state).map(r=>[r.team,r.pct])),most=max(1,...Object.values(state.stats).map(r=>r.gp));return Object.values(state.stats).filter(r=>r.gp>=most*.7&&state.people[r.id]).map(r=>({id:r.id,row:r,p:state.people[r.id],pct:pct[r.team]||0,mvp:per(r,'pts')+per(r,'reb')*.75+per(r,'ast')*1.15+per(r,'stl')*1.6+per(r,'blk')*1.5-per(r,'tov')+(pct[r.team]||0)*21,def:per(r,'stl')*2.3+per(r,'blk')*2.7+per(r,'reb')*.28+state.people[r.id].skills[8]*.17+(pct[r.team]||0)*5}));}
function allStars(state){const rows=ranking(state).sort((a,b)=>b.mvp-a.mvp),pick=conf=>rows.filter(r=>confOf(r.p.team||r.row.team)===conf).slice(0,12).map(r=>r.id);state.allStars={season:state.season,East:pick('East'),West:pick('West')};const mine=[...state.allStars.East,...state.allStars.West].map(id=>state.people[id]).filter(p=>p.team===state.franchise);note(state,'award','All-Star rosters are out.'+(mine.length?' '+mine.map(p=>p.name).join(' and ')+' made it.':' Nobody from your team made it.'),true);}
export function seasonAwards(state){
 const rows=ranking(state),best=(list,key)=>[...list].sort((a,b)=>b[key]-a[key])[0]?.id||null,last=id=>{const c=state.career?.[id]?.[0];return c&&c.season===state.season-1?c.pts:null;};
 const rookies=rows.filter(r=>r.p.years===0),bench=rows.filter(r=>r.row.gs<r.row.gp*.35),jump=rows.map(r=>({...r,up:last(r.id)===null?-9:per(r.row,'pts')-last(r.id)})),order=[...rows].sort((a,b)=>b.mvp-a.mvp),defs=[...rows].sort((a,b)=>b.def-a.def);
 const looseRookies=rookies.length?rookies:Object.values(state.stats).filter(r=>state.people[r.id]?.years===0&&r.gp>=20).map(r=>({id:r.id,mvp:per(r,'pts')+per(r,'reb')*.75+per(r,'ast')}));
 return {mvp:best(rows,'mvp'),dpoy:best(rows,'def'),roy:best(looseRookies,'mvp'),sixth:best(bench,'mvp'),mip:jump.some(r=>r.up>0)?best(jump,'up'):null,allNba:[0,1,2].map(i=>order.slice(i*5,i*5+5).map(r=>r.id)),allDefense:defs.slice(0,5).map(r=>r.id),scoring:[...rows].sort((a,b)=>per(b.row,'pts')-per(a.row,'pts'))[0]?.id||null};
}
export const AWARD_NAMES={mvp:'Most Valuable Player',dpoy:'Defensive Player of the Year',roy:'Rookie of the Year',sixth:'Sixth Man of the Year',mip:'Most Improved Player',scoring:'Scoring champion'};
const awardLines=state=>Object.entries(AWARD_NAMES).filter(([key])=>state.awards[key]).reverse().map(([key,name])=>name+': '+state.people[state.awards[key]].name+' ('+state.people[state.awards[key]].team+').');

// ---- the summer ----------------------------------------------------------------------------------------------------------------------
export const STAGES=[['review','Season review'],['draft','Draft'],['contracts','Your free agents'],['freeagency','Free agency'],['camp','Training camp']];
function beginOffseason(state){
 state.stage='review';const table=standings(state),goals=state.goals.map(goal=>({...goal,...goalStatus(state,goal)}));
 let change=0;for(const goal of goals)change+=goal.met?goal.worth:-goal.worth*.7;if(state.playoffs.champion===state.franchise)change+=12;
 state.fund=fundOf(state)+goals.filter(goal=>goal.met).length*4e6+(state.playoffs.champion===state.franchise?25e6:0);
 state.review={goals,before:round(state.trust),change:round(change)};state.trust=clamp(55+(state.trust-55)*.8+change,5,100);
 const me=table.find(r=>r.team===state.franchise);
 state.history=[{season:state.season,champion:state.playoffs.champion,finalsMvp:state.people[state.playoffs.mvp]?.name||null,mvp:state.people[state.awards?.mvp]?.name||null,wins:me.wins,losses:me.losses,franchise:state.franchise,cup:state.cup?.champion||null,reached:state.playoffs.champion===state.franchise?4:state.playoffs.rounds.reduce((best,r,i)=>r.series.some(s=>[s.homeTeam,s.awayTeam].includes(state.franchise))?i:best,-1)},...(state.history||[])].slice(0,40);
 const career={...(state.career||{})};for(const row of Object.values(state.stats)){if(!state.people[row.id])continue;career[row.id]=[{season:state.season,team:row.team,gp:row.gp,min:+per(row,'min').toFixed(1),pts:+per(row,'pts').toFixed(1),reb:+per(row,'reb').toFixed(1),ast:+per(row,'ast').toFixed(1)},...(career[row.id]||[])].slice(0,12);}state.career=career;
 // The lottery: the 14 teams that missed the playoffs draw for the top four picks.
 const random=calm(state),inside=new Set(state.playoffs.rounds[0].series.flatMap(s=>[s.homeTeam,s.awayTeam])),bottom=[...table].reverse(),missed=bottom.filter(r=>!inside.has(r.team)).map(r=>r.team),made=bottom.filter(r=>inside.has(r.team)).map(r=>r.team),odds=[140,140,140,125,105,90,75,60,45,30,20,15,10,5],left=missed.map((team,i)=>({team,w:odds[i]||5})),top=[];
 while(top.length<4&&left.length){let roll=random()*left.reduce((s,x)=>s+x.w,0);const i=left.findIndex(x=>(roll-=x.w)<=0);top.push(left.splice(i<0?0:i,1)[0].team);}
 const first=[...top,...left.map(x=>x.team),...made],settled=settlePicks(state,first,state.season+1);state.pickOwners=settled.pickOwners;state.pickTerms=settled.pickTerms;
 const second=bottom.map(r=>r.team),year=state.season+1,line=[...first.map((team,i)=>({n:i+1,round:1,team})),...second.map((team,i)=>({n:i+31,round:2,team}))].map(row=>({...row,owner:pickOwner(state,pickId(year,row.round,row.team)),was:row.round===1?missed.indexOf(row.team)+1||null:null}));
 state.draft={...state.draft,order:line,at:0,picks:[],lottery:top};note(state,'draft','The '+nick(first[0])+' win the lottery.',first[0]===state.franchise);for(const x of settled.stories)note(state,'draft',x.text,[x.team,x.owed].includes(state.franchise));
}
const available=draft=>draft.class.filter(p=>!draft.picks.some(x=>x.id===p.id));
function choose(state,random){const slot=state.draft.order[state.draft.at],list=rosterOf(state,slot.owner),count=pos=>list.filter(p=>p.position===pos&&p.overall>=76).length;return available(state.draft).slice(0,14).map(p=>({p,v:p.overall*.42+p.potential*.58-p.mock*.09-count(p.position)*.35+(random()-.5)*2.2})).sort((a,b)=>b.v-a.v)[0].p.id;}
function take(state,id){
 const d=state.draft,slot=d.order[d.at],p=d.class.find(x=>x.id===id),{prospect,mock,...body}=p,player={...body,team:slot.owner,years:0,drafted:{season:d.season,pick:slot.n,team:slot.owner},contract:{pay:rookiePay(slot.n,d.season),years:slot.round===1?4:2,rookie:true},bird:0};
 return {...state,people:{...state.people,[id]:player},draft:{...d,at:d.at+1,picks:[...d.picks,{...slot,id,name:p.name,position:p.position,mock:p.mock}]}};
}
export const onTheClock=state=>state.stage==='draft'&&state.draft.order[state.draft.at]||null;
export function draftPlayer(state,id){const slot=onTheClock(state);if(!slot||slot.owner!==state.franchise||!available(state.draft).some(p=>p.id===id))return state;const next={...take(state,id),news:[...state.news],count:state.count};note(next,'draft','With pick '+slot.n+', you take '+next.people[id].name+'.',true);return next;}
export function draftOn(state,{toEnd=false,one=false}={}){let next=state;while(onTheClock(next)&&(toEnd||onTheClock(next).owner!==state.franchise)){next=take(next,choose(next,calm({...next,count:'pick'+next.draft.at})));if(one)break;}return next;}
export const prospectsLeft=state=>available(state.draft);

// After the draft: contracts run down, and anyone at zero is a free agent.
function expire(state){
 const people={};for(const id in state.people){const p=state.people[id];if(!p.contract||!p.team){people[id]=p;continue;}const years=p.contract.years-1;people[id]=years>0?{...p,contract:{...p.contract,years,pay:round(p.contract.pay*(1+(p.contract.up??.05)))}}:{...p,team:null,lastTeam:p.team,contract:null,was:p.contract.pay};}
 for(const p of available(state.draft)){const {prospect,mock,...body}=p;people[p.id]={...body,team:null,years:0};}
 return {...state,people,midUsed:{},dead:{}};
}
export const myExpiring=state=>Object.values(state.people).filter(p=>!p.team&&p.lastTeam===state.franchise).sort((a,b)=>b.overall-a.overall);
// Your offer. A fair one is always taken; a low one might be, and a no costs you.
export function offerContract(state,id,pay,years,random=Math.random){
 const p=state.people[id],code=state.franchise,own=p.lastTeam===code,list=rosterOf(state,code),lid=signLimit(state,code,p);
 if(list.length>=rosterLimit(state))return {state,ok:false,text:'Your roster is full. Release or trade someone first.'};if(pay>lid.limit+1)return {state,ok:false,text:'That is more than '+(lid.by||lid.how)+' allows.'};if(years>lid.years)return {state,ok:false,text:'The '+lid.how.toLowerCase()+' only goes up to '+lid.years+' years.'};
 const chance=offerChance(state,p,code,pay,years);if(random()<=chance){const next=sign(state,id,code,pay,years);next.news=[...state.news];note(next,'sign',p.name+(own?' re-signs':' signs')+' with you for '+years+(years===1?' year.':' years.'),true);return {state:next,ok:true,text:p.name+' is in.'};}
 const cold=(p.no||0)+1;return {state:{...state,people:{...state.people,[id]:{...p,no:cold,askedOut:cold>=2?state.season-1:p.askedOut}}},ok:false,text:cold>=2?p.name+' is insulted. He wants more now.':p.name+' says no. Come back with a better number.'};
}
function cpuKeeps(state,random){let next=state;for(const p of Object.values(state.people).filter(x=>!x.team&&x.lastTeam&&x.lastTeam!==state.franchise).sort((a,b)=>b.overall-a.overall)){const code=p.lastTeam,list=rosterOf(next,code),want=direction(next,code,list),cap=capFor(capYear({...state,stage:'contracts'}));if(list.length>=ROSTER_MAX||p.age>=38)continue;const ask=askingPrice(next,p,code),lid=signLimit(next,code,p),after=payroll(next,code,list)+ask.pay;if(p.overall<73||after>(want>.7||p.overall>=89?cap.apron2:cap.tax*1.03)||(p.age>=31&&want<.35)||random()>(p.overall>=87?.86:p.overall>=80?.66:.42))continue;next=sign(next,p.id,code,min(lid.limit,ask.pay*(.96+random()*.1)),min(ask.years,lid.years));}return next;}
export function marketDay(state,random=calm(state)){
 let next=state;const day=state.marketDay||1,signed=[];
 for(const p of freeAgents(state).slice(0,60)){
  if(day<=2&&p.overall<82&&random()<.45||day<=1&&p.overall<78)continue;let best=null;
  for(const code of CODES){if(code===state.franchise)continue;const list=rosterOf(next,code);if(list.length>=ROSTER_MAX)continue;const lid=signLimit(next,code,p),ask=askingPrice(next,p,code),heavy=payroll(next,code,list)>capFor(capYear(next)).tax&&direction(next,code,list)<.75;if(heavy&&ask.pay>lid.least*1.3)continue;const need=list.filter(x=>x.position===p.position&&x.overall>=p.overall-3).length,pay=min(lid.limit,ask.pay*(.95+random()*.12));if(offerChance(next,p,code,pay,ask.years)<.5&&!(day>=5&&pay>=lid.least))continue;const pull=pay/1e6+direction(next,code,list)*(has(p,'winner')?20:has(p,'business')?2:9)+(p.lastTeam===code?has(p,'loyal')?14:4:0)-need*4+random()*7;if(!best||pull>best.pull)best={pull,code,pay,years:ask.years};}
  if(!best||(p.lastTeam===state.franchise&&day<3&&random()<.7))continue;if(random()<(day>=6?.95:p.overall>=82?.5+day*.08:.3+day*.1)){next=sign(next,p.id,best.code,best.pay,day>=5?1:best.years);signed.push({id:p.id,name:p.name,overall:p.overall,code:best.code,pay:best.pay,years:best.years});}
 }
 next={...next,news:[...next.news],marketDay:day+1,marketNews:signed};for(const s of signed.filter(x=>x.overall>=84).reverse())note(next,'sign',s.name+' signs with the '+nick(s.code)+'.');return next;
}
function camp(state){
 const next=open(state),random=calm(state),changes=[],gone=[];next.season++;
 for(const id of Object.keys(next.people)){const p=next.people[id];if(!p.drafted||p.drafted.season!==next.season||p.years>0||p.team===null){const s=state.stats[id],m=s?.gp?s.min/s.gp:0;if(retires(p,random)){gone.push(p);const years=servedHere(state,id);if(years>=4)next.legends=[...(next.legends||[]),{id,name:p.name,number:p.number,seasons:years}].slice(-40);delete next.people[id];continue;}const by=summer(p,m,random);if(p.team===state.franchise)changes.push({id,name:p.name,by,overall:p.overall});if(p.no)delete p.no;delete p.lastTeam;delete p.was;if(!p.team)p.bird=0;}else{p.fatigue=0;}}
 for(const p of Object.values(next.people))if(p.team===state.franchise&&p.drafted?.season===next.season&&!changes.some(c=>c.id===p.id))changes.push({id:p.id,name:p.name,by:0,overall:p.overall,rookie:true});
 for(const p of gone.filter(x=>x.overall>=80||x.team===state.franchise))note(next,'retire',p.name+' retires at '+p.age+'.',p.team===state.franchise);
 // The bottom of the free agent pool goes overseas, so the save stays small.
 for(const p of freeAgents(next).slice(90))delete next.people[p.id];
 const trimmed=trimAll(next,false);next.people=trimmed.people;const spare=[...freeAgents(next)];void spare;fillRosters(next);
 next.camp=changes.sort((a,b)=>b.by-a.by);return next;
}
export function nextStage(state){
 if(state.phase!=='offseason')return state;
 if(state.stage==='review')return {...state,stage:'draft'};
 if(state.stage==='draft'){const done=expire(draftOn(state,{toEnd:true})),random=calm({...state,count:'keeps'});return cpuKeeps({...done,stage:'contracts'},random);}
 if(state.stage==='contracts')return {...state,stage:'freeagency',marketDay:1,marketNews:[]};
 if(state.stage==='freeagency'){let next=state;while((next.marketDay||1)<=6)next=marketDay(next);return {...camp(next),stage:'camp'};}
 if(state.stage==='camp')return newSeason(state);
 return state;
}
export const rosterProblem=state=>{const n=rosterOf(state,state.franchise).length;return n>ROSTER_MAX?'You have '+n+' players. Release or trade '+(n-ROSTER_MAX)+' to get to '+ROSTER_MAX+'.':null;};
function newSeason(state){
 if(rosterProblem(state))return state;
 let next=coolDown({...state,day:1,phase:'regular',stage:null,wins:{},losses:{},confWins:{},pointsFor:{},pointsAgainst:{},form:{},games:[],slate:[],stats:{},poStats:{},playoffs:null,awards:null,allStars:null,review:null,camp:null,marketNews:null,marketDay:null,vow:null,midUsed:{},dead:{},cup:newCup(state.season),practice:null,offer:null,hype:0,news:[...state.news]});
 next=moraleForNewSeason(next);const owners={};for(const [id,owner] of Object.entries(next.pickOwners||{}))if(Number(id.split('-')[0])>next.season)owners[id]=owner;next.pickOwners=owners;next.pickTerms=Object.fromEntries(Object.entries(next.pickTerms||{}).filter(([id])=>owners[id]));
 // One more year with the same team, one step closer to full Bird rights.
 next.people=Object.fromEntries(Object.entries(next.people).map(([id,p])=>[id,p.team?{...p,bird:(p.bird||0)+1}:p]));
 next.draft=draftClass(next);next=setGoals(next);next.week=makeGoal(next);next.news=[...next.news];fillRosters(next);note(next,'season','The '+seasonLabel(next.season)+' season is here.',true);return next;
}

// ---- training ------------------------------------------------------------------------------------------------------------------------------
// Once a week for each player. Progress adds up, faster for the young and the unfinished, and stops at his ceiling.
export const weekKey=state=>state.season+'-'+state.phase+'-'+Math.ceil(state.day/7);
export const trainedThisWeek=(state,id)=>state.training?.[id]?.week===weekKey(state);
export const anyTrainedThisWeek=state=>state.phase==='regular'&&Object.entries(state.training||{}).some(([id,row])=>row.week===weekKey(state)&&state.people[id]?.team===state.franchise);
export const FOCUS={Shooting:[1,2],Playmaking:[3,4],Defense:[8,5,6],Rebounding:[7],Athleticism:[9,0]};
export const trainGain=(p,state)=>p.overall>=p.potential?0:round(clamp((p.potential-p.overall)*.045+(p.age<=22?.16:p.age<=25?.11:p.age<=28?.06:.02),.05,.62)*(has(p,'gymrat')?1.35:has(p,'easygoing')?.85:1)*(p.age<24&&state&&Object.values(state.people).some(q=>q.team===p.team&&q.id!==p.id&&has(q,'mentor'))?1.15:1)*100);
export function train(state,id,focus){
 const p=state.people[id];if(!p||p.team!==state.franchise||trainedThisWeek(state,id)||!FOCUS[focus]||p.injury&&!healthy(p))return state;
 const gain=round(trainGain(p,state)*trainRate(state)),row=state.training?.[id]||{},total=(row.progress||0)+gain,next={...p,skills:[...p.skills],fatigue:min(100,p.fatigue+7)},spots=FOCUS[focus],spot=spots[(row.count||0)%spots.length];
 next.skills[spot]=min(99,next.skills[spot]+1);let progress=total,up=0;if(total>=100){progress=total-100;up=next.overall<next.potential?1:0;if(up)bump(next,1);}
 const out={...state,people:{...state.people,[id]:next},training:{...(state.training||{}),[id]:{week:weekKey(state),progress,count:(row.count||0)+1,focus}},news:[...state.news]};if(up)note(out,'development',p.name+' is up to '+next.overall+' overall.',true);return out;
}
// Brings a save from an earlier version up to date. Real averages, real salaries and personalities come from the
// live player pool, and anything you signed, traded or trained yourself is left alone.
export function refresh(state,pool){
 if(!state?.people)return state;const from=state.build||0,first=state.season===2026&&state.first===2026,old=from<17,rescale=from<18,needsPay=first&&!state.mod&&Object.values(state.people).some(p=>p.contract&&!p.contract.real&&!p.contract.up);
 if(!rescale&&!needsPay)return state;
 const fresh=fromPool(pool||[],2026),known=Object.keys(fresh).length>100,signed=new Set((state.transactions||[]).filter(t=>t.type==='sign'||t.type==='cut').map(t=>t.id.split('-').slice(3).join('-'))),people={};let changed=rescale;
 for(const [id,p] of Object.entries(state.people)){const f=fresh[id];let next={...p};
  if(old){next.traits=p.traits||traitsFor(id,p);next.bird=p.bird??(p.team?f?.bird||1:0);}
  // 0.3 moved everyone to a fairer rating scale. In a first season players get their new rating outright, plus whatever
  // you trained into them. Later on the whole league is moved over together, so nobody passes anybody.
  if(rescale&&!p.created)next=first&&known&&f?rerate(next,f,state.training?.[id]?.count||0):rescaled(next);
  if(old&&f?.fit&&!p.fit){next.fit=f.fit;next.mins=f.mins;}
  // Opening-year deals switch to the player's real one as soon as the league data has it.
  if(first&&f&&p.contract&&!p.contract.real&&!signed.has(id)&&(f.contract?.real||old)){next.contract=f.contract;next.years=f.years;changed=true;}
  people[id]=next;}
 if(!changed)return state;const next={...state,people,build:BUILD,pickTerms:state.pickTerms||{},rules:{calls:true,...state.rules}};
 if(rescale&&state.draft?.class)next.draft={...state.draft,class:state.draft.class.map(rescaled)};
 if(rescale&&state.phase==='regular')for(const list of Object.values(rosters(next)))tuneTeam(list);return next;
}
function rerate(p,f,trained){const lift=min(6,round(trained*.35)),skills=f.skills.map((v,i)=>min(99,max(v,p.skills?.[i]>v&&trained?v+min(3,p.skills[i]-v):v))),overall=min(99,f.overall+(p.team&&trained?lift:0));return {...p,overall,potential:max(overall,f.potential,p.potential>p.overall?overall+min(12,p.potential-p.overall)*.8|0:0),skills,load:f.load,...(f.fit?{fit:f.fit,mins:f.mins}:{})};}
function rescaled(p){const overall=round(fromOldScale(p.overall)),by=overall-p.overall;return {...p,overall,potential:max(overall,round(fromOldScale(p.potential))),skills:(p.skills||[]).map(v=>clamp(v+round(by*.8),25,99))};}
export {autoRotation,marketPay};
