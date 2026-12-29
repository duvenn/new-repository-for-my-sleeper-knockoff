import test from 'node:test';import assert from 'node:assert/strict';
import {fakePool} from './pool.js';import * as S from '../src/lib/gm/season.js';import * as D from '../src/lib/gm/desk.js';import * as C from '../src/lib/gm/cup.js';
import {rosterOf} from '../src/lib/gm/market.js';import {answerCall,ring} from '../src/lib/gm/story.js';import {confOf,scheduleFor,seeded} from '../src/lib/gm/league.js';import * as Save from '../src/lib/gm/save.js';
const pool=fakePool(),start=(team='MIL',seed='desk')=>S.createLeague(pool,team,{seed}),frozen=s=>JSON.stringify(s);
test('one practice a week, and each kind does what it says',()=>{
 const s=start(),before=frozen(s);for(const kind of Object.keys(D.PRACTICE)){const n=D.practice(s,kind,()=>.5);assert.equal(D.practiced(n).kind,kind);assert.equal(D.practice(n,'rest'),n,'only once a week');}
 assert.equal(frozen(s),before,'your save isn’t changed behind your back');
 const tired={...s,people:{...s.people}};for(const p of rosterOf(s,'MIL'))tired.people[p.id]={...p,fatigue:50};assert.ok(rosterOf(D.practice(tired,'rest'),'MIL').every(p=>p.fatigue===24));
 assert.ok(D.deskEdge(D.practice(s,'shooting'),true).att>0);assert.ok(D.deskEdge(D.practice(s,'defense'),true).guard>0);const later=S.advance(D.practice(s,'shooting'),7);assert.equal(D.practiced(later),null);assert.equal(D.deskEdge(later,false).att,0);
 const kid=rosterOf(s,'MIL').find(p=>p.age<=23&&p.overall<p.potential);if(kid){const n=D.practice(s,'kids',()=>.3);assert.ok(n.training[kid.id].progress>0);}
});
test('staff and buildings cost real money and do real things',()=>{
 let s=start();const row=D.applicants(s,'trainer');assert.ok(row.length>=2);assert.deepEqual(D.applicants(s,'trainer'),row,'the same people until next month');
 const broke={...s,fund:0};assert.equal(D.hireStaff(broke,'trainer',row.find(a=>a.fee>0).name),broke);assert.equal(D.build(broke,'gym'),broke);
 const rich={...s,fund:9e8},who=[...row].sort((a,b)=>b.level-a.level)[0],n=D.hireStaff(rich,'trainer',who.name);assert.equal(D.staffLevel(n,'trainer'),who.level);assert.equal(n.fund,9e8-who.fee);assert.ok(who.level<3||D.hurtRate(n)<1);
 let b=rich;for(let i=0;i<5;i++)b=D.build(b,'gym');assert.equal(D.built(b,'gym'),3);assert.equal(b.fund,9e8-D.BUILD_COST.reduce((x,y)=>x+y));assert.equal(D.buildCost(b,'gym'),null);assert.ok(D.trainRate(b)>D.trainRate(s));
 const cheap=D.setPrice(s,'cheap'),high=D.setPrice(s,'high');assert.ok(D.crowd(cheap)>D.crowd(high));assert.equal(D.setPrice(s,'free'),s);
});
test('the week’s goal is judged by the games you played, then pays once',()=>{
 let hits=0,weeks=0;for(const team of ['MIL','BOS']){let s=start(team,'goal'+team);for(let i=0;i<14;i++){const goal=D.goalNow(s),look=D.goalLook(s,goal);assert.ok(goal.text.length>5&&look.part>=0&&look.part<=1);assert.equal(look.done,false,goal.text+' can’t be done before a game');const had=s.goalsHit||0,n=S.advance(s,7-((s.day-1)%7));weeks++;hits+=(n.goalsHit||0)-had;assert.ok((n.goalsHit||0)-had<=1);assert.notEqual(n.week.key,goal.key);s=n;}}
 assert.ok(hits>3&&hits<weeks,'hit '+hits+' of '+weeks);
});
test('the cup: four from each side, nobody plays twice in a night, one champion, and none of it counts in the standings',()=>{
 let s=start('NYK','cup');while(s.day<=C.CUP_TO)s=S.advance(s,1);const four=conf=>C.cupTable(s,conf).slice(0,4).map(r=>r.team).sort(),first=s.cup.games;assert.equal(first.length,4);for(const conf of ['East','West'])assert.deepEqual(first.filter(g=>confOf(g.home)===conf).flatMap(g=>[g.home,g.away]).sort(),four(conf));
 while(!s.cup.champion&&s.day<130)s=S.advance(s,3);assert.equal(s.cup.games.length,7);assert.ok(s.cup.champion);const {byTeam}=scheduleFor(s.seed,s.season);for(const g of s.cup.games){assert.ok([g.home,g.away].includes(g.winner));for(const code of [g.home,g.away])assert.ok(!byTeam.get(code).some(x=>x.day===g.day),'night off before '+g.id);}
 s=S.advance(s,'season');for(const code of Object.keys(s.wins))assert.equal((s.wins[code]||0)+(s.losses[code]||0),82,code);
});
test('your own cup game comes up as your next game, can be watched, and pays when you win',()=>{
 let found=null;for(const seed of ['a','b','c','d','e','f','g','h']){for(const team of ['MIL','CHA','NYK']){let s=start(team,seed);while(s.day<=C.CUP_TO)s=S.advance(s,1);const mine=s.cup.games.find(g=>[g.home,g.away].includes(team));if(mine){found={s,mine,team};break;}}if(found)break;}
 assert.ok(found,'somebody made it');let {s,mine,team}=found;while(S.nextGame(s).id!==mine.id)s=S.advance(s,'game');const got=S.prepareWatch(s);assert.equal(got.game.id,mine.id);const played=got.state.wins[team]||0,fund=D.fundOf(got.state),win={...got.game,...(mine.home===team?{homeScore:120,awayScore:100}:{homeScore:100,awayScore:120})},n=S.advance(got.state,'game',{result:win});
 assert.equal(n.cup.games.find(g=>g.id===mine.id).winner,team);assert.equal(n.wins[team]||0,played);assert.ok(D.fundOf(n)>=fund+C.CUP_PRIZE.Q);assert.equal(n.games[0].slot,mine.slot);
});
test('offers are fair, go stale, and only move the players they name',()=>{
 let s=start('LAL','offers'),o=null;for(let i=0;i<14&&!o;i++){s=S.advance(s,7);o=D.offerNow(s);}assert.ok(o,'someone called');assert.ok(D.offerText(s,o).length>3);const n=D.takeOffer(s);assert.ok(n);assert.equal(n.people[o.who].team,o.code);for(const id of o.take.players)assert.equal(n.people[id].team,'LAL');assert.equal(D.offerNow(n),null);assert.equal(D.offerNow(D.passOffer(s)),null);assert.equal(D.offerNow({...s,day:s.day+9}),null);assert.equal(D.offerNow({...s,people:{...s.people,[o.who]:{...s.people[o.who],team:'BOS'}}}),null);
});
test('scrimmage and the All-Star Game leave their mark once',()=>{
 let s=start();const two=D.squads(s);assert.equal(two.first.length,5);assert.equal(two.second.length,5);assert.ok(!two.first.some(p=>two.second.includes(p)));
 const ids=two.second.map(p=>p.id),out=D.afterScrimmage(s,{winners:ids,best:ids[0],all:[...ids,...two.first.map(p=>p.id)]}),sum=p=>p.skills.reduce((a,b)=>a+b,0);assert.ok(sum(out.state.people[ids[0]])>sum(s.people[ids[0]]));assert.equal(D.practiced(out.state).kind,'scrimmage');
 s=S.advance(s,'allstar');assert.equal(D.allStarOpen(s),true);const n=D.afterStarGame(s,{east:110,west:101,best:s.allStars.East[0]});assert.equal(D.allStarOpen(n),false);assert.equal(n.starGame.mvp,s.allStars.East[0]);
});
test('banners and retired numbers',()=>{
 let s=start('MIL');s={...s,history:[{season:2028,franchise:'MIL',reached:4,cup:'MIL'},{season:2027,franchise:'MIL',reached:3},{season:2026,franchise:'BOS',reached:4}],career:{x1:[1,2,3,4].map(i=>({season:2026+i,team:'MIL'}))},people:{...s.people,x1:{...rosterOf(s,'BOS')[0],id:'x1',name:'Old Timer',number:44}}};
 assert.deepEqual(D.banners(s).map(b=>b.kind),['title','cup','conf']);assert.equal(D.legendsOf(s)[0].name,'Old Timer');const n=D.raiseNumber(s,'x1');assert.equal(n.rafters[0].number,44);assert.deepEqual(D.legendsOf(n),[]);assert.equal(D.raiseNumber(n,'x1'),n);
});
test('every phone call can be answered every way without breaking the save',()=>{
 const seen=new Set();for(const team of ['MIL','UTA','NYK','CHA']){let s=start(team,'calls'+team);const random=seeded(team);for(let i=0;i<25&&s.phase==='regular';i++){s=S.advance(s,7);for(let k=0;k<6;k++){const r=ring({...s,calls:(s.calls||[]).map(c=>({...c,answer:'x'})),nextRival:'BOS'},random),c=r.calls[0];if(!c||c.answer)continue;seen.add(c.kind);c.choices.forEach((_,n)=>{const out=answerCall(r,c.id,n);assert.equal(out.calls[0].answer,c.choices[n].label);assert.ok(Object.values(out.people).every(p=>p.fatigue>=0&&p.fatigue<=100));assert.ok(D.fundOf(out)>=0&&out.trust>=0&&out.trust<=100);JSON.parse(JSON.stringify(out));});}}}
 assert.ok(seen.size>=15,'calls seen: '+[...seen].join());
});
test('a franchise from before all this opens and gets the new things as it goes',()=>{
 const old=JSON.parse(JSON.stringify(start('BOS','old')));for(const key of ['fund','staff','arena','cup','practice','week','offer','hype','rafters','legends'])delete old[key];const s=S.refresh(old,pool);assert.equal(D.fundOf(s),D.START_FUND);assert.equal(D.staffLevel(s,'coach'),2);assert.ok(D.goalNow(s));assert.deepEqual(C.cupTable(s,'East').length,15);assert.equal(C.cupOn(s,20),false);
 let n=S.advance(s,'season');assert.equal((n.wins.BOS||0)+(n.losses.BOS||0),82);assert.ok(D.fundOf(n)>D.START_FUND);n=S.advance(n,'title');while(n.phase==='offseason'){const next=S.nextStage(n);if(next===n){const cut=rosterOf(n,'BOS').slice(15);n={...n,people:{...n.people,...Object.fromEntries(cut.map(p=>[p.id,{...p,team:null,contract:null}]))}};}else n=next;}assert.equal(n.cup.season,n.season);assert.ok(n.week);
});
