// Trades, contracts and free agents. The rules are the ones 2K uses: a soft cap, a tax line,
// salary matching, 15-man rosters, and front offices that know what they want.
import {CODES,capFor,money,nick,standings} from './league.js';
import {marketPay,rookiePay} from './people.js';
import {teamRating} from './game.js';

const {min,max,round}=Math,clamp=(v,a,b)=>max(a,min(b,v));
export const ROSTER_MAX=15,ROSTER_MIN=13;
export const rosterOf=(state,code)=>Object.values(state.people).filter(p=>p.team===code).sort((a,b)=>b.overall-a.overall||a.name.localeCompare(b.name));
export function rosters(state){const map=Object.fromEntries(CODES.map(code=>[code,[]]));for(const p of Object.values(state.people))if(p.team)map[p.team]?.push(p);for(const code of CODES)map[code].sort((a,b)=>b.overall-a.overall);return map;}
export const freeAgents=state=>Object.values(state.people).filter(p=>!p.team&&!p.prospect).sort((a,b)=>b.overall-a.overall);
export const payroll=(state,code,list=rosterOf(state,code))=>list.reduce((sum,p)=>sum+(p.contract?.pay||0),0)+(state.dead?.[code]||0);
// The owner spends more when the front office has earned it.
export const budgetFor=state=>{const c=capFor(state.season);return round(c.tax+clamp((state.trust-50)/50,-.6,1)*42e6*c.k);};

// ---- draft picks ------------------------------------------------------------------------------------------
export const PICK_YEARS=4;
export const pickId=(season,round,team)=>season+'-'+round+'-'+team;
export const pickOwner=(state,id)=>state.pickOwners?.[id]||id.split('-')[2];
export function picksOf(state,code){const out=[],first=state.season+(state.phase==='offseason'&&['contracts','freeagency','camp'].includes(state.stage)?2:1);for(let y=first;y<first+PICK_YEARS;y++)for(const r of [1,2])for(const team of CODES){const id=pickId(y,r,team);if(pickOwner(state,id)===code)out.push(id);}return out;}
export const pickName=id=>{const [season,r,team]=id.split('-');return season+' '+(r==='1'?'1st':'2nd')+' ('+team+')';};

// ---- what things are worth ------------------------------------------------------------------------------------
const mood=(state,code)=>{const rows=standings(state),i=rows.findIndex(r=>r.team===code),played=rows[i].games;return played>=15?1-i/29:null;};
// 1 is all-in on winning now, 0 is a full rebuild.
export function direction(state,code,list=rosterOf(state,code)){const rating=teamRating(list).overall,place=mood(state,code),talent=clamp((rating-72)/18,0,1);return place===null?talent:talent*.45+place*.55;}
export function playerValue(p,season,want=.5){
 const young=p.age<=26,climb=young?(p.potential-p.overall)*clamp((28-p.age)/8,.15,.95)*(1.05-want*.45):0,fade=p.age>=30?(p.age-29)*(.55+(1-want)*.75):0,level=p.overall+climb-fade;
 const raw=Math.exp((level-70)/7.2),c=capFor(season),years=min(4,p.contract?.years||1),surplus=(marketPay(p,season)-(p.contract?.pay||0))/c.cap*years;
 return max(-6,raw*(p.injury?.days>40?.8:1)+clamp(surplus*9,-7,6));
}
export function pickValue(state,id,want=.5){
 const [season,r,team]=id.split('-'),away=Number(season)-state.season,rows=standings(state),place=rows.findIndex(row=>row.team===team),strength=rows[place].games>=15&&away<=1?1-place/29:clamp((teamRating(rosterOf(state,team)).overall-70)/22,0,1);
 const base=r==='1'?1.7+(1-strength)**1.6*5.6:.34+(1-strength)*.3;return base*(away>1?.93**(away-1):1)*(1.18-want*.36);
}
const valueOf=(state,assets,want)=>assets.players.reduce((sum,p)=>sum+playerValue(p,state.season,want),0)+assets.picks.reduce((sum,id)=>sum+pickValue(state,id,want),0);
const HARD={rookie:.86,pro:.98,allstar:1.05,hof:1.12};
export const DIFFICULTY={rookie:'Rookie',pro:'Pro',allstar:'All-Star',hof:'Hall of Fame'};

// ---- trades -------------------------------------------------------------------------------------------------------
// give and take are {players:[ids],picks:[ids]}, seen from team a.
export function judgeTrade(state,a,b,give,take){
 const list=ids=>ids.map(id=>state.people[id]).filter(Boolean),out={players:list(give.players),picks:give.picks},back={players:list(take.players),picks:take.picks},problems=[];
 if(!(out.players.length+out.picks.length)||!(back.players.length+back.picks.length))return {ok:false,interest:0,problems:['Add something from both teams.'],reason:''};
 if(out.players.some(p=>p.team!==a)||back.players.some(p=>p.team!==b)||out.picks.some(id=>pickOwner(state,id)!==a)||back.picks.some(id=>pickOwner(state,id)!==b))return {ok:false,interest:0,problems:['Someone in this trade has already moved.'],reason:''};
 const cap=capFor(state.season),sum=x=>x.players.reduce((s,p)=>s+(p.contract?.pay||0),0),sent=sum(out),got=sum(back);
 for(const [code,leaving,coming,n] of [[a,sent,got,back.players.length-out.players.length],[b,got,sent,out.players.length-back.players.length]]){
  const roster=rosterOf(state,code),after=payroll(state,code,roster)-leaving+coming,limit=after>cap.apron?leaving+1e5:leaving*1.25+.25e6;
  if(roster.length+n>ROSTER_MAX&&n>0)problems.push('The '+nick(code)+' would have '+(roster.length+n)+' players. The limit is '+ROSTER_MAX+'.');
  if(after>cap.cap&&coming>limit)problems.push('Salaries don’t match for the '+nick(code)+'. They can take back up to '+money(limit)+'.');
 }
 if(a===state.franchise){const after=payroll(state,a)-sent+got,budget=budgetFor(state);if(after>budget&&got>sent)problems.push('The owner won’t go past a '+money(budget)+' payroll.');}
 const roster=rosterOf(state,b),want=direction(state,b,roster),theirs=valueOf(state,back,want),mine=valueOf(state,out,want),top=x=>max(0,...x.players.map(p=>playerValue(p,state.season,want)),...x.picks.map(id=>pickValue(state,id,want)));
 // Four role players do not add up to a star.
 const best=top(back),offered=top(out),star=best>6&&offered<best*.62?1.16:1,positions=roster.filter(p=>!back.players.includes(p)).concat(out.players),thin=['C','PG'].some(pos=>positions.filter(p=>p.position===pos).length<1)?1.06:1;
 const needed=max(.4,theirs)*(HARD[state.rules?.difficulty]||HARD.pro)*star*thin,ratio=mine/needed,interest=round(clamp(ratio*100-(theirs<0?-20:0),0,100));
 const reason=ratio>=1.35?'They love it.':ratio>=1?'They’re in.':ratio>=.88?'Close. They want a little more.':star>1?'They won’t move their best player for depth.':want>.62&&out.players.every(p=>p.overall<76)?'They want help that can play right now.':want<.38&&!out.picks.length&&out.players.every(p=>p.age>26)?'They want picks or young players.':ratio>=.65?'Not enough value.':'They hung up.';
 return {ok:!problems.length&&ratio>=1,interest,problems,reason,ratio,theirs,mine,want,sent,got};
}
export function makeTrade(state,a,b,give,take,auto=false){
 const people={...state.people},pickOwners={...(state.pickOwners||{})},day=state.day,moved=[];
 for(const [ids,from,to] of [[give.players,a,b],[take.players,b,a]])for(const id of ids){people[id]={...people[id],team:to};moved.push({id,name:people[id].name,from,to});}
 for(const id of give.picks)pickOwners[id]=b;for(const id of take.picks)pickOwners[id]=a;
 const say=x=>[...x.players.map(id=>people[id].name),...x.picks.map(pickName)].join(', '),row={id:'trade-'+state.season+'-'+day+'-'+(state.transactions?.length||0),type:'trade',season:state.season,day,a,b,sent:say(give),received:say(take),auto};
 return {...state,people,pickOwners,transactions:[row,...(state.transactions||[])].slice(0,120),news:[{id:row.id,type:'trade',text:'The '+nick(a)+' send '+row.sent+' to the '+nick(b)+' for '+row.received+'.',mine:[a,b].includes(state.franchise)},...state.news].slice(0,90)};
}
// Everything teams would give you for one player right now.
export function findOffers(state,id,limit=6){
 const me=state.franchise,player=state.people[id];if(!player||player.team!==me)return [];const offers=[];
 for(const code of CODES){if(code===me)continue;const roster=rosterOf(state,code),want=direction(state,code,roster),worthIt=playerValue(player,state.season,want),options=[];
  const near=roster.filter(p=>playerValue(p,state.season,want)<worthIt*1.05+.6);
  for(let i=0;i<near.length;i++){options.push([near[i]]);for(let j=i+1;j<near.length;j++)options.push([near[i],near[j]]);}
  const picks=picksOf(state,code).filter(x=>x.split('-')[1]==='1').slice(0,3);let best=null;
  for(const set of options){const value=set.reduce((s,p)=>s+playerValue(p,state.season,want),0);if(value>worthIt)continue;
   for(const extra of [[],...picks.map(p=>[p]),picks.length>1?picks.slice(0,2):null].filter(Boolean)){const total=value+extra.reduce((s,p)=>s+pickValue(state,p,want),0);if(total>worthIt*1.0||(best&&total<=best.total))continue;
    const take={players:set.map(p=>p.id),picks:extra},give={players:[id],picks:[]};if(judgeTrade(state,me,code,give,take).ok)best={code,give,take,total,mine:set.reduce((s,p)=>s+playerValue(p,state.season,.5),0)+extra.reduce((s,p)=>s+pickValue(state,p,.5),0)};}}
  if(best)offers.push(best);
 }
 return offers.sort((x,y)=>y.mine-x.mine).slice(0,limit);
}
// Other front offices make deals with each other too.
export function cpuTrade(state,random){
 const codes=CODES.filter(code=>code!==state.franchise),map=rosters(state),pick=list=>list[Math.floor(random()*list.length)];
 for(let attempt=0;attempt<70;attempt++){
  const a=pick(codes),b=pick(codes);if(a===b)continue;const wa=direction(state,a,map[a]),wb=direction(state,b,map[b]);if(Math.abs(wa-wb)<.12)continue;
  const [now,later]=wa>wb?[a,b]:[b,a],vet=pick(map[later].filter(p=>p.age>=26&&p.overall>=72)),back=map[now].filter(p=>p.age<=26||p.overall<76);if(!vet||!back.length)continue;
  const kid=pick(back),filler=random()<.55?pick(map[now].filter(p=>p!==kid&&p.overall<80)):null,first=picksOf(state,now).filter(id=>id.split('-')[1]==='1'),give={players:[kid.id,...(filler?[filler.id]:[])],picks:random()<.45&&first.length?[pick(first)]:[]},take={players:[vet.id],picks:[]};
  if(kid.overall>=88||vet.overall>=93)continue;const seen=judgeTrade(state,now,later,give,take);if(!seen.ok||seen.ratio>1.7)continue;const mirror=judgeTrade(state,later,now,take,give);if(mirror.ratio<.66||mirror.problems.length)continue;
  return makeTrade(state,now,later,give,take,true);
 }
 return state;
}

// ---- signing people ---------------------------------------------------------------------------------------------------
// What a player asks a team for. Winners and teams that offer minutes get a discount.
export function askingPrice(state,player,code){
 const base=marketPay(player,state.season),cap=capFor(state.season),want=direction(state,code),same=player.lastTeam===code||player.team===code,late=state.phase!=='offseason'?.82:1,mood=same&&code===state.franchise?((state.morale?.players?.[player.id]??70)-70)/29*-.09:0;
 const pay=max(cap.min*(player.years>=7?1.7:player.years>=3?1.3:1),base*late*(1.06-want*.14)*(same?.97:1)*(1+mood)*(state.season>player.askedOut?1.12:1));
 return {pay:round(pay/1e4)*1e4,years:player.age>=35?1:player.age>=32?2:player.overall>=80?4:3};
}
export function signLimit(state,code,player,resign=false){
 const cap=capFor(state.season),used=payroll(state,code),room=max(0,cap.cap-used),least=cap.min*(player.years>=7?1.7:player.years>=3?1.3:1),mid=state.midUsed?.[code]?0:used>cap.apron2?0:used>cap.apron?6.064e6*cap.k:15.05e6*cap.k,own=resign||player.lastTeam===code?cap.cap*.35:0;
 let limit=max(room,least,mid,own),how=own>=limit?'Bird rights':room>=limit?'cap space':mid>=limit?'mid-level exception':'minimum contract';
 if(code===state.franchise){const left=budgetFor(state)-used;if(left<limit&&limit>least){limit=max(least,left);how='the owner’s budget';}}
 return {limit:round(limit/1e4)*1e4,how,least:round(least/1e4)*1e4};
}
export function offerChance(state,player,code,pay,years){const ask=askingPrice(state,player,code),k=pay/ask.pay+(years>=ask.years?0:(ask.years-years)*-.035)+(years>ask.years?.012*(years-ask.years):0);return k>=1?1:k<.8?0:(k-.8)/.2*.75;}
export function sign(state,id,code,pay,years,extra={}){
 const p=state.people[id],cap=capFor(state.season),least=cap.min*1.75,used=payroll(state,code),own=p.lastTeam===code,mid=pay>least&&!own&&used+pay>cap.cap;
 return {...state,people:{...state.people,[id]:{...p,team:code,contract:{pay:round(pay),years},lastTeam:undefined,...extra}},...(mid?{midUsed:{...(state.midUsed||{}),[code]:true}}:{}),transactions:[{id:'sign-'+state.season+'-'+state.day+'-'+id,type:'sign',season:state.season,day:state.day,a:code,name:p.name,pay:round(pay),years},...(state.transactions||[])].slice(0,120)};
}
export function release(state,id){
 const p=state.people[id],code=p.team;if(!code)return state;
 return {...state,people:{...state.people,[id]:{...p,team:null,lastTeam:undefined,contract:null}},dead:{...(state.dead||{}),[code]:(state.dead?.[code]||0)+round(p.contract?.pay||0)},transactions:[{id:'cut-'+state.season+'-'+state.day+'-'+id,type:'cut',season:state.season,day:state.day,a:code,name:p.name,pay:p.contract?.pay||0,years:p.contract?.years||0},...(state.transactions||[])].slice(0,120)};
}
export {rookiePay};
