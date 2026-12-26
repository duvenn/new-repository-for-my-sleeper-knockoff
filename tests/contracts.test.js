import test from 'node:test';import assert from 'node:assert/strict';
import {fakePool} from './pool.js';
import * as S from '../src/lib/gm/season.js';import * as M from '../src/lib/gm/market.js';import {capFor} from '../src/lib/gm/league.js';
import {fromPool,leastPay,marketPay,maxPay} from '../src/lib/gm/people.js';import {TRAITS,traitsFor} from '../src/lib/gm/traits.js';import {openCall} from '../src/lib/gm/story.js';
const pool=fakePool(),start=(team='BOS')=>S.createLeague(pool,team,{seed:'money'}),with_=(s,id,change)=>({...s,people:{...s.people,[id]:{...s.people[id],...change}}});
const summer=team=>{let s=start(team);while(s.phase!=='offseason')s=S.advance(s,60);return S.nextStage(S.draftOn(S.nextStage(s),{toEnd:true}));};

test('pay follows the real rules: 25, 30 and 35 percent of the cap, and a minimum that grows with experience',()=>{
 const p=(overall,years,age=27)=>({overall,potential:overall,years,age}),cap=capFor(2026).cap;
 assert.equal(maxPay(p(95,4),2026),Math.round(cap*.25/1e4)*1e4);assert.equal(maxPay(p(95,8),2026),Math.round(cap*.3/1e4)*1e4);assert.equal(maxPay(p(95,12),2026),Math.round(cap*.35/1e4)*1e4);
 assert.equal(marketPay(p(97,12),2026),maxPay(p(97,12),2026),'superstars get the max');assert.ok(marketPay(p(78,6),2026)>14e6&&marketPay(p(78,6),2026)<21e6,'a solid starter');assert.equal(marketPay(p(64,3),2026),leastPay(p(64,3),2026));
 let last=0;for(let o=60;o<=99;o++){const v=marketPay(p(o,12),2026);assert.ok(v>=last);last=v;}assert.ok(leastPay(p(60,11),2026)>leastPay(p(60,0),2026)*2);
 const real=fromPool([{...pool[0],stats:{...pool[0].stats,salary:48728845,contractYears:3,experience:7}}]);assert.deepEqual([real[pool[0].id].contract.pay,real[pool[0].id].contract.years,real[pool[0].id].contract.real,real[pool[0].id].years],[48728845,3,true,7]);
});
test('Bird rights decide how far past the cap you can go, and leaving starts the count over',()=>{
 let s=summer('BOS');const id=S.myExpiring(s)[0]?.id||null,p=id?s.people[id]:null;if(!p){const any=M.rosterOf(s,'BOS')[0];s=with_(s,any.id,{team:null,lastTeam:'BOS',was:10e6,contract:null});}
 const who=S.myExpiring(s)[0].id,on=(bird,was=10e6)=>with_(s,who,{bird,was,years:8,overall:90,potential:90,age:27}),lim=bird=>{const x=on(bird);return M.birdLimit(x.people[who],M.capYear(x),M.birdOf(x.people[who],'BOS'));};
 const year=M.capYear(s),k=capFor(year).k;assert.equal(year,s.season+1,'summer deals use next season’s cap');
 assert.equal(lim(3),maxPay(on(3).people[who],year));assert.ok(Math.abs(lim(2)-Math.max(17.5e6,14.4e6*1.05*k))<2);assert.ok(Math.abs(lim(1)-12e6)<2);
 assert.equal(M.signLimit(on(3),'BOS',on(3).people[who]).years,5);assert.equal(M.signLimit(on(1),'BOS',on(1).people[who]).years,4);
 const kept=M.sign(on(3),who,'BOS',20e6,4),left=M.sign(on(3),who,'CHI',20e6,4);assert.equal(kept.people[who].bird,3);assert.equal(kept.people[who].contract.up,.08);assert.equal(left.people[who].bird,0);assert.equal(left.people[who].contract.up,.05);
 assert.equal(M.payIn(kept.people[who].contract,1),Math.round(20e6*1.08));assert.equal(M.payIn(kept.people[who].contract,4),0);
 const free=M.renounce(on(3),who);assert.equal(M.birdOf(free.people[who],'BOS'),null);assert.ok(M.holdsOf(on(3),'BOS')>M.holdsOf(free,'BOS'),'renouncing frees the cap hold');
});
test('a protected pick stays home when it lands high, rolls over, and finally turns into seconds',()=>{
 let s=start('BOS');const id=M.pickId(2027,1,'CHI');for(const code of ['CHI','UTA','WAS','SAC'])for(let i=1,last=M.pickValue(s,M.pickId(2027,1,code),.5,0);i<5;i++){const v=M.pickValue(s,M.pickId(2027,1,code),.5,[0,3,5,10,14][i]);assert.ok(v<=last+1e-9,'more protection is never worth more');last=v;}
 const mine=M.rosterOf(s,'BOS')[8].id;s=M.makeTrade(s,'BOS','CHI',{players:[mine],picks:[]},{players:[],picks:[id],protect:{[id]:5}});assert.equal(M.pickOwner(s,id),'BOS');assert.deepEqual(s.pickTerms[id],{top:5,left:2});assert.match(M.pickName(id,s),/top 5 protected/);
 const order=(spot)=>{const rest=['ATL','BKN','BOS','CHA','CLE','DAL','DEN','DET','GSW','HOU','IND','LAC','LAL','MEM','MIA','MIL','MIN','NOP','NYK','OKC','ORL','PHI','PHX','POR','SAC','SAS','TOR','UTA','WAS'];rest.splice(spot-1,0,'CHI');return rest;};
 const sent=M.settlePicks(s,order(9),2027);assert.equal(sent.pickOwners[id],'BOS','9th is outside the protection, so it moves');
 const kept=M.settlePicks(s,order(3),2027),next=M.pickId(2028,1,'CHI');assert.equal(kept.pickOwners[id],undefined);assert.equal(kept.pickOwners[next],'BOS');assert.deepEqual(kept.pickTerms[next],{top:5,left:1});assert.equal(kept.stories.length,1);
 let t={...s,...kept};t={...t,...M.settlePicks(t,order(1),2028)};const third=M.pickId(2029,1,'CHI');assert.equal(t.pickOwners[third],'BOS');const end=M.settlePicks(t,order(2),2029);assert.equal(end.pickOwners[M.pickId(2030,1,'CHI')],undefined);assert.equal(end.pickOwners[M.pickId(2030,2,'CHI')],'BOS');assert.equal(end.pickOwners[M.pickId(2031,2,'CHI')],'BOS');
});
test('nobody can trade first-rounders in back-to-back years',()=>{
 const s=start('BOS'),star=M.rosterOf(s,'CHI')[3],mine=M.rosterOf(s,'BOS')[3],ask=years=>M.judgeTrade(s,'BOS','CHI',{players:[mine.id],picks:years.map(y=>M.pickId(y,1,'BOS'))},{players:[star.id],picks:[]}).problems.some(x=>/two years in a row/.test(x));
 assert.equal(ask([2027]),false);assert.equal(ask([2027,2029]),false);assert.equal(ask([2027,2028]),true);
});
test('trades got harder: depth does not buy a star, faces of teams stay, and going back again costs more',()=>{
 const s=start('BOS'),mine=M.rosterOf(s,'BOS'),theirs=M.rosterOf(s,'DEN');const best=with_(s,theirs[0].id,{overall:95,potential:96,age:26}),deal=(st,a,b)=>M.judgeTrade(st,'BOS','DEN',{players:a,picks:[]},{players:b,picks:[]});
 assert.ok(deal(best,mine.slice(3,7).map(p=>p.id),[theirs[0].id]).ratio<.6);
 const one=mine[2].id,other=theirs[2].id,first=deal(s,[one],[other]).ratio,later=deal({...s,transactions:[1,2,3].map(i=>({id:'t'+i,type:'trade',season:s.season,a:'BOS',b:'DEN'}))},[one],[other]).ratio;assert.ok(later<first*.9);
 const at=d=>deal({...s,rules:{...s.rules,difficulty:d}},[one],[other]).ratio;assert.ok(at('rookie')>at('pro')&&at('pro')>at('allstar')&&at('allstar')>at('hof'));
});
test('sign-and-trades only work in the summer, for 3 or 4 years, with a team under the apron',()=>{
 const season=start('BOS'),any=M.rosterOf(season,'BOS')[0];assert.equal(M.canSignTrade(season,any),false);
 let s=summer('BOS');const mine=M.rosterOf(s,'BOS')[1]||M.rosterOf(s,'BOS')[0];s=with_(s,mine.id,{team:null,lastTeam:'BOS',was:18e6,bird:3,contract:null,overall:82,potential:83,age:27,years:6,traits:[]});
 const to=['CHI','UTA','WAS','DET','ORL'].sort((a,b)=>M.payroll(s,a)-M.payroll(s,b))[0],ask=M.askingPrice(s,s.people[mine.id],to),back=M.rosterOf(s,to)[2],look=(pay,years)=>M.judgeSignTrade(s,mine.id,to,pay,years,{players:[mine.id],picks:[]},{players:[back.id],picks:[]});
 assert.ok(look(ask.pay,2).problems.some(x=>/3 or 4 years/.test(x)));assert.ok(look(1e6,3).problems.some(x=>/wants about/.test(x)),JSON.stringify(look(1e6,3).problems));
 const good=look(ask.pay*1.03,Math.max(3,ask.years));assert.ok(good.ready);assert.ok(!good.problems.some(x=>/wants about|3 or 4/.test(x)));
 const done=M.makeTrade(good.ready,'BOS',to,{players:[mine.id],picks:[]},{players:[back.id],picks:[]});assert.equal(done.people[mine.id].team,to);assert.equal(done.people[mine.id].snt,undefined);assert.equal(done.people[mine.id].lastTeam,undefined);assert.equal(done.people[back.id].team,'BOS');assert.equal(s.people[mine.id].team,null,'nothing changes until you confirm');
 const rich={...s,dead:{[to]:300e6}};assert.ok(M.judgeSignTrade(rich,mine.id,to,ask.pay,3,{players:[mine.id],picks:[]},{players:[back.id],picks:[]}).problems.some(x=>/apron/.test(x)));
});
test('personalities are steady, sensible and matter',()=>{
 for(let i=0;i<300;i++){const t=traitsFor('p'+i,{age:20+i%18,overall:65+i%30});assert.ok(t.length>=1&&t.length<=2&&t.every(x=>TRAITS[x]));assert.deepEqual(t,traitsFor('p'+i,{age:20+i%18,overall:65+i%30}));assert.ok(!(t.includes('fiery')&&t.includes('easygoing')));if(t.includes('mentor'))assert.ok(20+i%18>=30);}
 let s=summer('BOS');const p=M.freeAgents(s)[0],price=(traits,code='BOS')=>M.askingPrice(with_(s,p.id,{traits,lastTeam:'BOS',years:12,age:28,overall:80,potential:80}),{...p,traits,lastTeam:'BOS',years:12,age:28,overall:80,potential:80},code).pay;assert.ok(price(['loyal'])<price([]));assert.ok(price(['bigcity'],'NYK')<price(['bigcity'],'UTA'));
 const kid={...M.rosterOf(s,'BOS')[0],overall:75,potential:88,age:21};assert.ok(S.trainGain({...kid,traits:['gymrat']})>S.trainGain({...kid,traits:[]}));
});
test('phone calls can be turned off',()=>{let s=start('BOS');s={...s,rules:{...s.rules,calls:false}};s=S.advance(s,60);assert.equal(openCall(s),null);assert.equal(s.calls.length,0);});
test('an earlier save gets real averages, personalities and real pay, and your own signings stay',()=>{
 const paid=pool.map((p,i)=>i%2?p:{...p,stats:{...p.stats,salary:12345678,contractYears:2,experience:5}});let s=S.advance(start('BOS'),20);const mine=M.rosterOf(s,'BOS')[0].id,signed=M.freeAgents(s)[0];if(M.rosterOf(s,'BOS').length>=15)s=M.release(s,M.rosterOf(s,'BOS').at(-1).id);s=M.sign(s,signed.id,'BOS',5e6,2);
 const old={...s,build:undefined,people:Object.fromEntries(Object.entries(s.people).map(([id,{traits,bird,fit,mins,...p}])=>[id,p]))},before=JSON.stringify(old),next=S.refresh(old,paid);
 assert.equal(JSON.stringify(old),before);for(const p of Object.values(next.people)){assert.ok(p.traits.length);assert.ok(p.bird>=0);}assert.equal(next.wins.BOS,s.wins.BOS);assert.equal(next.people[signed.id].contract.pay,5e6);
 const even=Object.values(next.people).filter(p=>p.contract?.real);assert.ok(even.length>100&&even.every(p=>p.contract.pay===12345678));assert.equal(S.refresh(next,paid),next,'a current save is left alone');void mine;
});
