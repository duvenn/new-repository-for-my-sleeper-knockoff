// Trades, contracts and free agents. The rules are the ones 2K uses: a soft cap, a tax line,
// salary matching, 15-man rosters, and front offices that know what they want.
import {CODES,capFor,divisionOf,money,nick,standings} from './league.js';
import {leastPay,marketPay,maxPay,rookiePay} from './people.js';
import {BIG_CITY,has} from './traits.js';
import {teamRating} from './game.js';

const {min,max,round}=Math,clamp=(v,a,b)=>max(a,min(b,v));
export const ROSTER_MAX=15,ROSTER_MIN=13,SUMMER_MAX=18;
// Summer rosters can run bigger. Everyone is back to 15 for opening night.
export const rosterLimit=state=>state.phase==='offseason'?SUMMER_MAX:ROSTER_MAX;
export const rosterOf=(state,code)=>Object.values(state.people).filter(p=>p.team===code).sort((a,b)=>b.overall-a.overall||a.name.localeCompare(b.name));
export function rosters(state){const map=Object.fromEntries(CODES.map(code=>[code,[]]));for(const p of Object.values(state.people))if(p.team)map[p.team]?.push(p);for(const code of CODES)map[code].sort((a,b)=>b.overall-a.overall);return map;}
// Once the draft is over, deals are for the coming season, so they use its cap.
export const capYear=state=>state.season+(state.phase==='offseason'&&['contracts','freeagency'].includes(state.stage)?1:0);
export const freeAgents=state=>Object.values(state.people).filter(p=>!p.team&&!p.prospect).sort((a,b)=>b.overall-a.overall);
export const payroll=(state,code,list=rosterOf(state,code))=>list.reduce((sum,p)=>sum+(p.contract?.pay||0),0)+(state.dead?.[code]||0);
// The owner spends more when the front office has earned it.
export const budgetFor=state=>{const c=capFor(capYear(state));return round(c.tax+clamp((state.trust-50)/50,-.6,1)*42e6*c.k);};

// ---- draft picks ------------------------------------------------------------------------------------------
export const PICK_YEARS=4;
export const pickId=(season,round,team)=>season+'-'+round+'-'+team;
export const pickOwner=(state,id)=>state.pickOwners?.[id]||id.split('-')[2];
const firstPickYear=state=>state.season+(state.phase==='offseason'&&['contracts','freeagency','camp'].includes(state.stage)?2:1);
export function picksOf(state,code){const out=[],first=firstPickYear(state);for(let y=first;y<first+PICK_YEARS;y++)for(const r of [1,2])for(const team of CODES){const id=pickId(y,r,team);if(pickOwner(state,id)===code)out.push(id);}return out;}
export const pickName=(id,state)=>{const [season,r,team]=id.split('-'),guard=state?.pickTerms?.[id];return season+' '+(r==='1'?'1st':'2nd')+' ('+team+(guard?', '+protectName(guard.top).toLowerCase():'')+')';};
// Protection: if the pick lands this high, the team that traded it keeps it and owes next year's instead.
// After two tries it turns into two second-rounders.
export const PROTECT=[[0,'No protection'],[3,'Top 3'],[5,'Top 5'],[10,'Top 10'],[14,'Lottery']];
export const protectName=top=>top===14?'Lottery protected':top?'Top '+top+' protected':'Unprotected';
export const canProtect=(state,id,code)=>id.split('-')[1]==='1'&&id.split('-')[2]===code&&!state.pickTerms?.[id]&&!(state.draft?.order&&Number(id.split('-')[0])===state.draft.season);
// The chance a team's first lands in the protected range, from how good that team looks.
const landsHigh=(strength,top)=>{if(!top)return 0;const slot=1+strength*29,spread=5.5;return clamp(1/(1+Math.exp((slot-top-.5)/(spread*.45))),.01,.97);};

// ---- what things are worth ------------------------------------------------------------------------------------
const mood=(state,code)=>{const rows=standings(state),i=rows.findIndex(r=>r.team===code),played=rows[i].games;return played>=15?1-i/29:null;};
// 1 is all-in on winning now, 0 is a full rebuild.
export function direction(state,code,list=rosterOf(state,code)){const rating=teamRating(list).overall,place=mood(state,code),talent=clamp((rating-72)/18,0,1);return place===null?talent:talent*.45+place*.55;}
export function playerValue(p,season,want=.5){
 const young=p.age<=26,climb=young?(p.potential-p.overall)*clamp((28-p.age)/8,.15,.95)*(1.05-want*.45):0,fade=p.age>=30?(p.age-29)*(.55+(1-want)*.75):0,level=p.overall+climb-fade;
 const raw=Math.exp((level-72)/6.9),c=capFor(season),years=min(4,p.contract?.years||1),surplus=(marketPay(p,season)-(p.contract?.pay||0))/c.cap*years;
 return max(-6,raw*(p.injury?.days>40?.8:1)+clamp(surplus*9,-7,6));
}
const strengthOf=(state,team,away)=>{const rows=standings(state),place=rows.findIndex(row=>row.team===team),now=clamp((teamRating(rosterOf(state,team)).overall-70)/22,0,1),seen=rows[place].games>=15&&away<=1?1-place/29:now;return away>1?lerp(seen,.5,Math.min(.6,(away-1)*.22)):seen;};
const lerp=(a,b,t)=>a+(b-a)*t;
export function pickValue(state,id,want=.5,top=state.pickTerms?.[id]?.top||0,strengthAt=(team,away)=>strengthOf(state,team,away)){
 const [season,r,team]=id.split('-'),spot=state.draft?.order&&Number(season)===state.draft.season?state.draft.order.find(x=>x.round===Number(r)&&x.team===team)?.n:0;if(spot)return (r==='1'?1.5+(1-(spot-1)/30)**1.7*7.4:.34+(1-(spot-31)/30)*.3)*(1.18-want*.36);
 const away=Number(season)-state.season,strength=strengthAt(team,away),worth=k=>r==='1'?1.7+(1-k)**1.6*5.6:.34+(1-k)*.3,base=worth(strength),kept=r==='1'?landsHigh(strength,top):0;
 // Protected: the chance it comes over this year, plus something smaller later.
 return (base*(1-kept)*(1-.14*min(1,kept*3))+kept*1.25)*(away>1?.93**(away-1):1)*(1.18-want*.36);
}
// Judging a trade asks the same questions about a team over and over. A plain look works them out each time.
const plainBook=state=>({roster:code=>rosterOf(state,code),picks:code=>picksOf(state,code),want:(code,list)=>direction(state,code,list),value:(p,want)=>playerValue(p,capYear(state),want),pick:(id,want,top)=>pickValue(state,id,want,top)});
// Looking for offers judges hundreds of swaps in one league, so this one answers each question once and remembers it.
export function tradeBook(state){
 const map=rosters(state),rows=standings(state),spot=new Map(rows.map((r,i)=>[r.team,i])),year=capYear(state),memo=fn=>{const seen=new Map();return (key,...rest)=>{if(!seen.has(key))seen.set(key,fn(key,...rest));return seen.get(key);};};
 const owned=Object.fromEntries(CODES.map(code=>[code,[]])),first=firstPickYear(state);for(let y=first;y<first+PICK_YEARS;y++)for(const r of [1,2])for(const team of CODES){const id=pickId(y,r,team);owned[pickOwner(state,id)]?.push(id);}
 const rate=memo(code=>teamRating(map[code]).overall),wants=memo(code=>{const i=spot.get(code),talent=clamp((rate(code)-72)/18,0,1);return rows[i].games>=15?talent*.45+(1-i/29)*.55:talent;});
 const strength=(team,away)=>{const i=spot.get(team),now=clamp((rate(team)-70)/22,0,1),seen=rows[i].games>=15&&away<=1?1-i/29:now;return away>1?lerp(seen,.5,min(.6,(away-1)*.22)):seen;};
 const people=memo((key,p,want)=>playerValue(p,year,want)),picks=memo((key,id,want,top)=>pickValue(state,id,want,top,strength));
 return {roster:code=>map[code],picks:code=>owned[code],want:code=>wants(code),value:(p,want)=>people(p.id+want,p,want),pick:(id,want,top=state.pickTerms?.[id]?.top||0)=>picks(id+'/'+want+'/'+top,id,want,top)};
}
const valueOf=(state,assets,want,book)=>assets.players.reduce((sum,p)=>sum+book.value(p,want),0)+assets.picks.reduce((sum,id)=>sum+book.pick(id,want,assets.protect?.[id]??state.pickTerms?.[id]?.top??0),0);
const HARD={rookie:.96,pro:1.1,allstar:1.2,hof:1.32};
export const DIFFICULTY={rookie:'Rookie',pro:'Pro',allstar:'All-Star',hof:'Hall of Fame'};

// ---- trades -------------------------------------------------------------------------------------------------------
// give and take are {players:[ids],picks:[ids]}, seen from team a.
// protect is {pickId: top}, for first-rounders that go out with a protection on them.
const tradesWith=(state,code)=>(state.transactions||[]).filter(t=>t.type==='trade'&&t.season===state.season&&[t.a,t.b].includes(state.franchise)&&[t.a,t.b].includes(code)).length;
const futureFirsts=(book,code,gone,got)=>new Set([...book.picks(code).filter(id=>!gone.includes(id)),...got].filter(id=>id.split('-')[1]==='1').map(id=>Number(id.split('-')[0])));
export function judgeTrade(state,a,b,give,take,book=plainBook(state)){
 const list=ids=>ids.map(id=>state.people[id]).filter(Boolean),out={players:list(give.players),picks:give.picks,protect:give.protect},back={players:list(take.players),picks:take.picks,protect:take.protect},problems=[];
 if(!(out.players.length+out.picks.length)||!(back.players.length+back.picks.length))return {ok:false,interest:0,problems:['Add something from both teams.'],reason:''};
 if(out.players.some(p=>p.team!==a)||back.players.some(p=>p.team!==b)||out.picks.some(id=>pickOwner(state,id)!==a)||back.picks.some(id=>pickOwner(state,id)!==b))return {ok:false,interest:0,problems:['Someone in this trade has already moved.'],reason:''};
 const year=capYear(state),cap=capFor(year),sum=x=>x.players.reduce((s,p)=>s+(p.contract?.pay||0),0),sent=sum(out),got=sum(back),most=rosterLimit(state);
 for(const [code,leaving,coming,n,inbound,mine,theirs] of [[a,sent,got,back.players.length-out.players.length,back.players,out.picks,back.picks],[b,got,sent,out.players.length-back.players.length,out.players,back.picks,out.picks]]){
  const roster=book.roster(code),after=payroll(state,code,roster)-leaving+coming,limit=after>cap.apron?leaving+1e5:leaving<7.5e6*cap.k?leaving*2+.25e6:leaving*1.25+.25e6;
  if(roster.length+n>most&&n>0)problems.push('The '+nick(code)+' would have '+(roster.length+n)+' players. The limit is '+most+'.');
  if(after>cap.cap&&coming>limit)problems.push('Salaries don’t match for the '+nick(code)+'. They can take back up to '+money(limit)+'.');
  if(inbound.some(p=>p.snt)&&after>cap.apron)problems.push('A team that gets a player in a sign-and-trade can’t go over the '+money(cap.apron)+' apron. The '+nick(code)+' would be at '+money(after)+'.');
  // The rule against trading firsts in back-to-back years.
  if(mine.some(id=>id.split('-')[1]==='1')){const have=futureFirsts(book,code,mine,theirs),years=[...new Set(book.picks(code).map(id=>Number(id.split('-')[0])))].sort();if(years.some((y,i)=>i&&!have.has(y)&&!have.has(years[i-1])))problems.push('The '+nick(code)+' can’t go two years in a row without a first-round pick.');}
 }
 if(a===state.franchise){const after=payroll(state,a,book.roster(a))-sent+got,budget=budgetFor(state);if(after>budget&&got>sent)problems.push('The owner won’t go past a '+money(budget)+' payroll.');}
 const roster=book.roster(b),want=book.want(b,roster),worth=p=>book.value(p,want),theirs=valueOf(state,back,want,book),ranked=out.players.map(worth).sort((x,y)=>y-x);
 // Depth is worth less than it looks: they only have so many minutes and roster spots.
 const pieces=ranked.reduce((n,v,i)=>n+(v>0?v*[1,.92,.7,.45,.3][min(4,i)]:v),0),mine=pieces+valueOf(state,{players:[],picks:out.picks,protect:out.protect},want,book),top=x=>max(0,...x.players.map(worth),...x.picks.map(id=>book.pick(id,want,x.protect?.[id]??0)));
 const best=top(back),offered=top(out),star=best>6&&offered<best*.68?1.32:best>12&&offered<best*.85?1.12:1,positions=roster.filter(p=>!back.players.includes(p)).concat(out.players),thin=['C','PG'].some(pos=>positions.filter(p=>p.position===pos).length<1)?1.08:1;
 // Nobody trades the face of the franchise unless they're starting over or getting another one back.
 const face=back.players.find(p=>roster.indexOf(p)===0&&p.overall>=89&&p.age<=31),wall=face&&!out.players.some(p=>p.overall>=face.overall-3&&p.age<=face.age+3)?1.12+.28*want:1,near=a===state.franchise&&divisionOf(a)===divisionOf(b)?1.05:1,again=a===state.franchise?1+min(.18,tradesWith(state,b)*.06):1;
 const needed=max(.4,theirs)*(HARD[state.rules?.difficulty]||HARD.pro)*star*thin*wall*near*again,ratio=mine/needed,interest=round(clamp(ratio*100-(theirs<0?-20:0),0,100));
 const reason=ratio>=1.35?'They love it.':ratio>=1?'They’re in.':ratio>=.9?'Close. They want a little more.':wall>1?'He’s the face of the team. They’d need a star back.':star>1?'They won’t move their best player for depth.':want>.62&&out.players.every(p=>p.overall<78)?'They want help that can play right now.':want<.38&&!out.picks.length&&out.players.every(p=>p.age>26)?'They want picks or young players.':ratio>=.65?'Not enough value.':'They hung up.';
 return {ok:!problems.length&&ratio>=1,interest,problems,reason,ratio,theirs,mine,want,sent,got};
}
export function makeTrade(state,a,b,give,take,auto=false){
 const people={...state.people},pickOwners={...(state.pickOwners||{})},pickTerms={...(state.pickTerms||{})},day=state.day,moved=[];
 for(const [ids,from,to] of [[give.players,a,b],[take.players,b,a]])for(const id of ids){const {snt,...p}=people[id];people[id]={...p,team:to};moved.push({id,name:p.name,from,to});}
 for(const [side,from,to] of [[give,a,b],[take,b,a]])for(const id of side.picks){pickOwners[id]=to;const top=side.protect?.[id];if(top&&canProtect(state,id,from))pickTerms[id]={top,left:2};if(id.split('-')[2]===to){delete pickOwners[id];delete pickTerms[id];}}
 // On draft night the board itself changes hands.
 const order=state.draft?.order?.map((row,i)=>i<state.draft.at?row:{...row,owner:pickOwners[pickId(state.draft.season,row.round,row.team)]||row.team});
 const named={pickTerms},say=x=>[...x.players.map(id=>people[id].name),...x.picks.map(id=>pickName(id,named))].join(', '),row={id:'trade-'+state.season+'-'+day+'-'+(state.transactions?.length||0),type:'trade',season:state.season,day,a,b,sent:say(give),received:say(take),auto};
 return {...state,people,pickOwners,pickTerms,...(order?{draft:{...state.draft,order}}:{}),transactions:[row,...(state.transactions||[])].slice(0,120),news:[{id:row.id,type:'trade',text:'The '+nick(a)+' send '+row.sent+' to the '+nick(b)+' for '+row.received+'.',mine:[a,b].includes(state.franchise)},...state.news].slice(0,90)};
}
// Draft night: works out who really picks where, once the order is known.
export function settlePicks(state,first,year){
 const pickOwners={...(state.pickOwners||{})},pickTerms={...(state.pickTerms||{})},stories=[];
 first.forEach((team,i)=>{const id=pickId(year,1,team),guard=pickTerms[id],owed=pickOwners[id];if(!guard)return;delete pickTerms[id];if(!owed||owed===team||i+1>guard.top)return;
  delete pickOwners[id];const next=pickId(year+1,1,team),free=!pickOwners[next]||pickOwners[next]===team;
  if(guard.left>0&&free){pickOwners[next]=owed;pickTerms[next]={top:guard.top,left:guard.left-1};stories.push({team,owed,text:'The '+nick(team)+' keep pick '+(i+1)+' because it was '+protectName(guard.top).toLowerCase()+'. They owe the '+nick(owed)+' next year’s first instead.'});}
  else{for(const y of [year+1,year+2]){const second=pickId(y,2,team);if(!pickOwners[second]||pickOwners[second]===team)pickOwners[second]=owed;}stories.push({team,owed,text:'The '+nick(team)+' keep pick '+(i+1)+'. The '+nick(owed)+' get two second-round picks instead.'});}});
 return {pickOwners,pickTerms,stories};
}
// The best thing one team would give you for one player right now. Packages are tried from the richest down, so the
// first one they agree to is their best.
export function offerFrom(state,id,code,book=tradeBook(state)){
 const me=state.franchise,player=state.people[id];if(!player||player.team!==me||code===me)return null;
 const roster=book.roster(code),want=book.want(code),worthIt=book.value(player,want),mineNow=book.value(player,.5),near=roster.filter(p=>book.value(p,want)<worthIt*1.05+.6).sort((a,b)=>book.value(b,want)-book.value(a,want)),room=rosterLimit(state)-book.roster(me).length+1;
 const cap=capFor(capYear(state)),pay=p=>p.contract?.pay||0,owe=payroll(state,code,roster),mine=payroll(state,me,book.roster(me)),fits=(paid,back)=>{const [a,b]=[mine-pay(player)+back,paid-back+pay(player)],ok=(after,out,into)=>after<=cap.cap||into<=(after>cap.apron?out+1e5:out<7.5e6*cap.k?out*2+.25e6:out*1.25+.25e6);return ok(a,pay(player),back)&&ok(b,back,pay(player));};
 const picks=book.picks(code).filter(x=>x.split('-')[1]==='1').slice(0,3),extras=[[],...picks.map(p=>[p]),...(picks.length>1?[picks.slice(0,2)]:[])].map(list=>[list,list.reduce((s,p)=>s+book.pick(p,want),0)]),options=[];
 const add=set=>{if(set.length>room)return;const value=set.reduce((s,p)=>s+book.value(p,want),0);if(value>worthIt*.96||!fits(owe,set.reduce((s,p)=>s+pay(p),0)))return;for(const [extra,more] of extras)if(value+more<=worthIt*.96)options.push({set,extra,total:value+more});};
 for(let i=0;i<near.length;i++){add([near[i]]);for(let j=i+1;j<near.length;j++){add([near[i],near[j]]);if(j<9)for(let k=j+1;k<min(9,near.length);k++)add([near[i],near[j],near[k]]);}}
 options.sort((x,y)=>y.total-x.total||x.set.length-y.set.length);
 for(const o of options.slice(0,260)){
  const back=o.set.reduce((s,p)=>s+book.value(p,.5),0)+o.extra.reduce((s,p)=>s+book.pick(p,.5),0);if(back<mineNow*.5)continue;
  const take={players:o.set.map(p=>p.id),picks:o.extra},give={players:[id],picks:[]};if(judgeTrade(state,me,code,give,take,book).ok)return {code,give,take,total:o.total,mine:back};}
 return null;
}
// What everyone would give, best first. offerSearch does one team at a time, so a screen can keep moving while it looks.
export function* offerSearch(state,id){const book=tradeBook(state);for(const code of CODES){if(code!==state.franchise)yield {code,offer:offerFrom(state,id,code,book)};}}
export const bestOffers=(list,limit=6)=>list.filter(Boolean).sort((x,y)=>y.mine-x.mine).slice(0,limit);
export const findOffers=(state,id,limit=6)=>bestOffers([...offerSearch(state,id)].map(x=>x.offer),limit);
// Other front offices make deals with each other too.
export function cpuTrade(state,random){
 const codes=CODES.filter(code=>code!==state.franchise),map=rosters(state),pick=list=>list[Math.floor(random()*list.length)];
 for(let attempt=0;attempt<70;attempt++){
  const a=pick(codes),b=pick(codes);if(a===b)continue;const wa=direction(state,a,map[a]),wb=direction(state,b,map[b]);if(Math.abs(wa-wb)<.12)continue;
  const [now,later]=wa>wb?[a,b]:[b,a],vet=pick(map[later].filter(p=>p.age>=26&&p.overall>=74)),back=map[now].filter(p=>p.age<=26||p.overall<78);if(!vet||!back.length)continue;
  const kid=pick(back),filler=random()<.55?pick(map[now].filter(p=>p!==kid&&p.overall<82)):null,first=picksOf(state,now).filter(id=>id.split('-')[1]==='1'),give={players:[kid.id,...(filler?[filler.id]:[])],picks:random()<.45&&first.length?[pick(first)]:[]},take={players:[vet.id],picks:[]};
  for(const id of give.picks)if(canProtect(state,id,now)&&random()<.6)give.protect={...(give.protect||{}),[id]:[3,5,10,14][Math.floor(random()*4)]};
  if(kid.overall>=89||vet.overall>=93)continue;const seen=judgeTrade(state,now,later,give,take);if(!seen.ok||seen.ratio>1.9)continue;const mirror=judgeTrade(state,later,now,take,give);if(mirror.ratio<.55||mirror.problems.length)continue;
  return makeTrade(state,now,later,give,take,true);
 }
 return state;
}

// ---- signing people ---------------------------------------------------------------------------------------------------
// Bird rights: the longer a player has been with a team, the further past the cap that team can go to keep him.
// Trades carry them along. Leaving as a free agent starts the count over.
export const BIRD={full:'Bird rights',early:'Early Bird rights',non:'Non-Bird rights'};
export const birdOf=(p,code)=>p.lastTeam!==code?null:p.bird>=3?'full':p.bird===2?'early':'non';
const AVERAGE=14.4e6;
export function birdLimit(p,season,kind){const cap=capFor(season),was=p.was||0,most=maxPay(p,season),least=leastPay(p,season);return min(most,kind==='full'?most:kind==='early'?max(was*1.75,AVERAGE*1.05*cap.k):max(was*1.2,least*1.2));}
export const birdYears={full:5,early:4,non:4};
// Until you sign or renounce him, your own free agent still takes up cap room.
export const capHold=(p,season)=>{const cap=capFor(season),was=p.was||0;return round(clamp(p.bird>=3?was*(was>AVERAGE*cap.k?1.5:1.9):p.bird===2?was*1.3:was*1.2,leastPay(p,season),maxPay(p,season)));};
export const holdsOf=(state,code,except)=>code!==state.franchise||state.phase!=='offseason'?0:Object.values(state.people).reduce((n,p)=>!p.team&&p.lastTeam===code&&p.id!==except?n+capHold(p,capYear(state)):n,0);
export function renounce(state,id){const p=state.people[id];if(!p||p.team||p.lastTeam!==state.franchise)return state;return {...state,people:{...state.people,[id]:{...p,lastTeam:undefined,bird:0}}};}
// What a player asks a team for. Winners and teams that offer minutes get a discount, and so do the places he loves.
export function askingPrice(state,player,code){
 const base=marketPay(player,capYear(state)),want=direction(state,code),same=player.lastTeam===code||player.team===code,late=state.phase!=='offseason'?.82:1,mood=same&&code===state.franchise?((state.morale?.players?.[player.id]??70)-70)/29*-.09:0;
 const self=(same&&has(player,'loyal')?.9:1)*(has(player,'winner')?1.14-want*.26:1)*(has(player,'bigcity')?(BIG_CITY.has(code)?.94:1.07):1),deal=has(player,'business')?1.04:(1.06-want*.14)*(same?.97:1);
 const pay=clamp(base*late*deal*self*(1+mood)*(state.season>player.askedOut?1.12:1),leastPay(player,capYear(state)),maxPay(player,capYear(state)));
 return {pay:round(pay/1e4)*1e4,years:player.age>=35?1:player.age>=32?2:player.overall>=82?4:3};
}
export function signLimit(state,code,player){
 const cap=capFor(capYear(state)),used=payroll(state,code),room=max(0,cap.cap-used-holdsOf(state,code,player.id)),least=leastPay(player,capYear(state)),mid=state.midUsed?.[code]?0:used>cap.apron2?0:used>cap.apron?6.064e6*cap.k:15.05e6*cap.k,bird=birdOf(player,code),own=bird?birdLimit(player,capYear(state),bird):0,most=maxPay(player,capYear(state));
 let limit=min(most,max(room,least,mid,own)),how=own>=limit?BIRD[bird]:room>=limit?'cap space':mid>=limit?'mid-level exception':'minimum contract',years=own>=limit?birdYears[bird]:how==='minimum contract'?2:4,by='';
 if(limit>=most-1)by='the most a player with '+player.years+(player.years===1?' year':' years')+' in the league can make';
 if(code===state.franchise){const left=budgetFor(state)-used;if(left<limit&&limit>least){limit=max(least,left);by='the owner’s budget';}}
 return {limit:round(limit/1e4)*1e4,how,by,bird,years,least:round(least/1e4)*1e4};
}
export function offerChance(state,player,code,pay,years){const ask=askingPrice(state,player,code),k=pay/ask.pay+(years>=ask.years?0:(ask.years-years)*-.035)+(years>ask.years?.012*(years-ask.years):0);return k>=1?1:k<.8?0:(k-.8)/.2*.75;}
export function sign(state,id,code,pay,years,extra={}){
 const p=state.people[id],cap=capFor(capYear(state)),used=payroll(state,code),own=p.lastTeam===code,mid=pay>leastPay(p,capYear(state))*1.05&&!own&&used+pay>cap.cap,{lastTeam,was,snt,...body}=p;
 // Raises: 8% a year with your own team, 5% anywhere else.
 return {...state,people:{...state.people,[id]:{...body,team:code,bird:own?p.bird||1:state.phase==='offseason'?0:1,contract:{pay:round(pay),years,up:own&&p.bird>=2?.08:.05},...extra}},...(mid?{midUsed:{...(state.midUsed||{}),[code]:true}}:{}),transactions:[{id:'sign-'+state.season+'-'+state.day+'-'+id,type:'sign',season:state.season,day:state.day,a:code,name:p.name,pay:round(pay),years},...(state.transactions||[])].slice(0,120)};
}
// What he makes in a given year of his deal.
export const payIn=(contract,n)=>contract&&contract.years>n?round(contract.pay*(1+(contract.up??.05))**n):0;
export function release(state,id){
 const p=state.people[id],code=p.team;if(!code)return state;const {lastTeam,was,...body}=p;
 return {...state,people:{...state.people,[id]:{...body,team:null,contract:null,bird:0}},dead:{...(state.dead||{}),[code]:(state.dead?.[code]||0)+round(p.contract?.pay||0)},transactions:[{id:'cut-'+state.season+'-'+state.day+'-'+id,type:'cut',season:state.season,day:state.day,a:code,name:p.name,pay:p.contract?.pay||0,years:p.contract?.years||0},...(state.transactions||[])].slice(0,120)};
}

// ---- sign-and-trade -------------------------------------------------------------------------------------------------------
// His old team signs him for the new one and gets something back. Three or four years, and only in the summer.
export const canSignTrade=(state,p)=>state.phase==='offseason'&&['contracts','freeagency'].includes(state.stage)&&p&&!p.team&&Boolean(p.lastTeam);
export function prepSignTrade(state,id,pay,years){
 const p=state.people[id],from=p?.lastTeam;if(!canSignTrade(state,p))return null;
 const {lastTeam,was,...body}=p;return {...state,people:{...state.people,[id]:{...body,team:from,snt:true,contract:{pay:round(pay),years,up:.05}}}};
}
export function judgeSignTrade(state,id,to,pay,years,give,take){
 const p=state.people[id],from=p?.lastTeam,ready=prepSignTrade(state,id,pay,years);if(!ready)return {ok:false,interest:0,problems:['Sign-and-trades happen after the draft, before training camp.'],reason:''};
 const me=state.franchise,mine=from===me,look=judgeTrade(ready,me,mine?to:from,give,take),problems=[...look.problems],lid=birdLimit(p,capYear(state),birdOf(p,from)||'non');
 if(years<3||years>4)problems.push('A sign-and-trade has to be for 3 or 4 years.');
 if(pay>lid+1)problems.push('The '+nick(from)+' only have '+BIRD[birdOf(p,from)||'non']+' on him. The most they can sign him for is '+money(lid)+'.');
 const chance=offerChance(state,p,to,pay,years);if(chance<1)problems.push(p.name+' wants about '+money(askingPrice(state,p,to).pay)+' for '+Math.max(3,askingPrice(state,p,to).years)+' years to go to the '+nick(to)+'.');
 return {...look,problems,ok:look.ok&&!problems.length,ready,chance};
}
export {rookiePay};
