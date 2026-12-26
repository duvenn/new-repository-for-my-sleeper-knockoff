import test from 'node:test';import assert from 'node:assert/strict';
import {fakePool} from './pool.js';
import {CODES,DEADLINE_DAY,confOf,divisionOf,scheduleFor,standings} from '../src/lib/gm/league.js';
import * as S from '../src/lib/gm/season.js';import * as M from '../src/lib/gm/market.js';
import {alive,answerCall,openCall} from '../src/lib/gm/story.js';
import {boxAt} from '../src/lib/gm/game.js';import {startTakeover,takeoverSetup,finishTakeover} from '../src/lib/gm/takeover.js';
import {createCourt,simCourt} from '../src/lib/court.js';
import * as Save from '../src/lib/gm/save.js';import {migrate} from '../src/lib/gm/migrate.js';
import {addToFranchise,makeCreated} from '../src/lib/createdPlayers.js';
const pool=fakePool(),start=(team='BOS',extra={})=>S.createLeague(pool,team,{seed:'test',...extra});
const sum=(list,key)=>list.reduce((n,row)=>n+row[key],0);
const toPlayoffs=(s,phase)=>{while(s.phase!==phase&&s.phase!=='offseason')s=S.advance(s,1);return s;};

test('every team plays 82 games, 41 at home, with the real number of games against each opponent',()=>{
 const {byTeam}=scheduleFor('abc',2026);
 for(const code of CODES){const games=byTeam.get(code);assert.equal(games.length,82);assert.equal(games.filter(g=>g.home===code).length,41);
  const seen={};for(const g of games){const foe=g.home===code?g.away:g.home;seen[foe]=(seen[foe]||0)+1;}assert.equal(Object.keys(seen).length,29);
  for(const [foe,n] of Object.entries(seen))assert.ok(confOf(foe)!==confOf(code)?n===2:divisionOf(foe)===divisionOf(code)?n===4:n===3||n===4,code+' '+foe+' '+n);
  const days=games.map(g=>g.day);assert.equal(new Set(days).size,82,'never two games in a day');for(let i=2;i<days.length;i++)assert.ok(days[i]-days[i-2]>2,'never three days in a row');}
});
test('box scores add up, and the live view ends on the same score',()=>{
 let s=start();for(let i=0;i<12;i++){const got=S.prepareWatch(s);assert.ok(got);const g=got.game;
  for(const [side,rows] of [['homeScore',g.homePlayers],['awayScore',g.awayPlayers]]){assert.equal(sum(rows,'pts'),g[side]);for(const r of rows)assert.equal(r.pts,2*(r.fgm-r.threes)+3*r.threes+r.ftm,r.name);}
  assert.notEqual(g.homeScore,g.awayScore);assert.equal(sum(g.quarterScores.home.map(v=>({v})),'v'),g.homeScore);
  const end=boxAt(g,g.playByPlay.length);assert.deepEqual([end.home,end.away],[g.homeScore,g.awayScore]);s=S.advance(got.state,'game',{result:g});assert.equal(s.games[0].homeScore,g.homeScore,'the result you watched is the one that counts');}
});
test('better teams win more over a season, and scores look like the NBA',()=>{
 const s=toPlayoffs(start(),'playin'),table=standings(s);assert.equal(table.length,30);for(const row of table)assert.equal(row.wins+row.losses,82);
 assert.ok(table[0].wins>=50&&table[0].wins<=74,'best '+table[0].wins);assert.ok(table.at(-1).wins<=30,'worst '+table.at(-1).wins);
 const points=Object.values(s.pointsFor).reduce((a,b)=>a+b,0)/30/82;assert.ok(points>104&&points<122,'points '+points);
 const strong=CODES.map(code=>[M.rosterOf(s,code).slice(0,8).reduce((a,p)=>a+p.overall,0),s.wins[code]]).sort((a,b)=>b[0]-a[0]),avg=l=>l.reduce((a,x)=>a+x[1],0)/l.length;assert.ok(avg(strong.slice(0,10))>avg(strong.slice(-10))+10);
});
test('play-in, sixteen teams, four rounds and one champion',()=>{
 let s=toPlayoffs(start(),'playin');assert.ok(alive(s,s.playoffs.seeds.East[0]),'the top seed is waiting, not out');assert.ok(!alive(s,s.playoffs.seeds.East[12]));
 s=toPlayoffs(s,'playoffs');assert.equal(s.playoffs.playin.length,6);assert.equal(s.playoffs.rounds[0].series.length,8);
 const first=s.playoffs.rounds[0].series;assert.deepEqual(first.filter(x=>x.conf==='East').map(x=>[x.homeSeed,x.awaySeed]),[[1,8],[4,5],[2,7],[3,6]]);assert.equal(new Set(first.flatMap(x=>[x.homeTeam,x.awayTeam])).size,16);
 while(s.phase==='playoffs')s=S.advance(s,1);
 assert.deepEqual(s.playoffs.rounds.map(r=>r.series.length),[8,4,2,1]);for(const r of s.playoffs.rounds)for(const x of r.series){assert.equal(Math.max(x.homeWins,x.awayWins),4);assert.ok(x.games.length>=4&&x.games.length<=7);}
 assert.ok(CODES.includes(s.playoffs.champion));assert.ok(s.people[s.playoffs.mvp]);assert.equal(s.phase,'offseason');
});
test('the whole summer runs, everyone has a legal roster, and the next season starts clean',()=>{
 let s=start('UTA');for(let year=0;year<2;year++){
  while(s.phase!=='offseason')s=S.advance(s,60);assert.equal(s.stage,'review');assert.equal(s.draft.order.length,60);
  s=S.draftOn(S.nextStage(s));const slot=S.onTheClock(s);if(slot){assert.equal(slot.owner,'UTA');const choice=S.prospectsLeft(s)[0];s=S.draftPlayer(s,choice.id);assert.equal(s.people[choice.id].team,'UTA');}
  s=S.nextStage(s);assert.equal(s.stage,'contracts');assert.equal(s.draft.picks.length,60);s=S.nextStage(s);assert.equal(s.stage,'freeagency');s=S.nextStage(s);assert.equal(s.stage,'camp');
  for(const p of M.rosterOf(s,'UTA').slice(M.ROSTER_MAX))s=M.release(s,p.id);const season=s.season;s=S.nextStage(s);assert.equal(s.phase,'regular');assert.ok(s.season>=season);assert.equal(s.day,1);assert.equal(Object.values(s.wins).reduce((a,b)=>a+b,0),0);
  for(const code of CODES){const n=M.rosterOf(s,code).length;assert.ok(n>=M.ROSTER_MIN&&n<=M.ROSTER_MAX,code+' has '+n);}
  for(const p of Object.values(s.people)){assert.ok(p.overall>=40&&p.overall<=99&&Number.isFinite(p.overall));assert.ok(p.skills.every(v=>v>=20&&v<=99));}}
 assert.equal(s.history.length,2);assert.ok(JSON.stringify(s).length<1.6e6,'saves stay small');
});
test('trades need matching money, roster room and real value',()=>{
 const s=start('BOS'),mine=M.rosterOf(s,'BOS'),theirs=M.rosterOf(s,'CHI'),deal=(a,b,p=[],q=[])=>M.judgeTrade(s,'BOS','CHI',{players:a,picks:p},{players:b,picks:q});
 assert.equal(deal([],[]).ok,false);assert.equal(deal([mine.at(-1).id],[theirs[0].id]).ok,false,'the last man on the bench does not get you a star');
 assert.equal(deal([theirs[0].id],[mine[0].id]).ok,false,'you cannot trade players you do not have');
 const offers=mine.slice(0,8).flatMap(p=>M.findOffers(s,p.id).map(o=>[p,o]));assert.ok(offers.length>3);
 const [p,o]=offers[0],give={players:[p.id],picks:[]},take={players:o.players||o.take?.players,picks:o.picks||o.take?.picks||[]},code=o.team||o.code;const said=M.judgeTrade(s,'BOS',code,give,take);assert.ok(said.ok,'an offer they made is one they accept');
 const before=JSON.stringify(s),after=M.makeTrade(s,'BOS',code,give,take);assert.equal(JSON.stringify(s),before);assert.equal(after.people[p.id].team,code);for(const id of take.players)assert.equal(after.people[id].team,'BOS');
 assert.equal(M.findOffers(after,p.id).length,0,'he is not yours any more');
});
test('each player trains once a week, never past his ceiling, and the week unlocks',()=>{
 let s=start('BOS');const kid=M.rosterOf(s,'BOS').find(p=>p.potential>p.overall)||M.rosterOf(s,'BOS')[0],other=M.rosterOf(s,'BOS').find(p=>p.id!==kid.id);const one=S.train(s,kid.id,'Shooting');
 assert.notEqual(one,s);assert.ok(S.trainedThisWeek(one,kid.id)&&S.anyTrainedThisWeek(one));assert.equal(S.train(one,kid.id,'Defense'),one,'a second session that week does nothing');assert.ok(!S.trainedThisWeek(one,other.id));assert.equal(S.train(s,kid.id,'Nope'),s);
 assert.ok(!S.anyTrainedThisWeek({...one,day:one.day+7}));let t=s;for(let w=0;w<200;w++)t=S.train({...t,season:2026+Math.floor(w/20),day:1+(w%20)*7},kid.id,'Shooting');assert.ok(t.people[kid.id].overall<=kid.potential&&t.people[kid.id].skills.every(v=>v<=99));
});
test('phone calls change something, and go away if nobody answers',()=>{
 let s=start('BOS'),call=null;for(let i=0;i<120&&!call;i++){s=S.advance(s,1);call=openCall(s);}assert.ok(call,'the phone rings within a season');
 const done=answerCall(s,call.id,0);assert.notEqual(done,s);assert.equal(openCall(done)?.id===call.id,false);assert.equal(openCall({...s,day:call.day+20}),null);
});
test('a franchise game can move to the court at any moment, and the box score still adds up',()=>{
 const got=S.prepareWatch(start('BOS')),g=got.game;
 for(const index of [0,g.playByPlay.findIndex(p=>p.quarter===4)]){
  const setup=takeoverSetup(got.state,g,index),court=createCourt({you:setup.you,cpu:setup.cpu,bench:setup.bench,timed:setup.timed,real:true,full:true,sharp:setup.sharp});startTakeover(court,setup);simCourt(court);assert.equal(court.over.why,'time');
  const out=finishTakeover(g,setup,court);assert.equal(sum(out.homePlayers,'pts'),out.homeScore);assert.equal(sum(out.awayPlayers,'pts'),out.awayScore);for(const side of ['home','away']){assert.equal(out.quarterScores[side].reduce((a,b)=>a+b,0),out[side+'Score'],side+' quarters');for(const p of out[side+'Players']){assert.ok(p.fgm<=p.fga&&p.threes<=p.threeAtt&&p.fgm>=p.threes,p.name);}const minutes=sum(out[side+'Players'],'minutes');assert.ok(minutes>225&&minutes<310,side+' '+minutes);}
  const at=boxAt(g,index);assert.ok(out.homeScore>=at.home&&out.awayScore>=at.away);assert.ok(out.homeScore>70&&out.homeScore<175,String(out.homeScore));const next=S.advance(got.state,'game',{result:out});assert.equal(next.games[0].homeScore,out.homeScore);
 }
});
test('created players only join the save they are added to',()=>{
 let s=start('LAL');const spare=M.rosterOf(s,'LAL').at(-1);s=M.release(s,spare.id);const p=makeCreated({name:'Kev Duvenn',overall:88,position:'PG'}),before=JSON.stringify(s),after=addToFranchise(s,p);
 assert.equal(JSON.stringify(s),before);assert.equal(after.people[p.id].team,'LAL');assert.equal(addToFranchise(after,p),after);assert.doesNotThrow(()=>S.advance(after,30));
});

const box=()=>{const map=new Map();return {getItem:k=>map.has(k)?map.get(k):null,setItem:(k,v)=>map.set(k,String(v)),removeItem:k=>map.delete(k),map};};
const old=()=>({franchise:'MIA',season:2027,day:30,phase:'regular',introSeen:true,gamesSimulated:1500,wins:Object.fromEntries(CODES.map(c=>[c,14])),losses:Object.fromEntries(CODES.map(c=>[c,15])),pointsFor:{},pointsAgainst:{},playerTransactions:{'p0-0':{team:'MIA'}},playerDevelopment:{'p1-1':{trainingSessions:4}},createdPlayers:[{id:'created-abc',name:'Kev',team:'MIA',position:'PG',overall:85,age:21,stats:{}}],seasonHistory:[{season:2026,champion:'MIA',standings:[]}],news:[]});
const cloud=(rows,{readError=null}={})=>{const writes=[];return {writes,from(){const want={};const q={select:()=>q,eq:(k,v)=>{want[k]=v;return q;},maybeSingle:async()=>({data:rows[want.save_slot]?{save_state:rows[want.save_slot]}:null,error:readError}),upsert:async(row,options)=>{writes.push({row,options});return {error:null};}};return q;}};};
test('an old franchise moves over with its record and people, and the old save is not touched',async()=>{
 globalThis.localStorage=box();const rows={main:old()},before=JSON.stringify(rows.main),db=cloud(rows),found=await Save.loadFranchise(db,'user',pool);
 assert.equal(found.source,'moved');assert.equal(found.state.franchise,'MIA');assert.equal(found.state.season,2027);assert.equal(found.state.wins.MIA,14);assert.equal(found.state.people['created-abc'].team,'MIA');assert.equal(found.state.history[0].champion,'MIA');
 assert.equal(JSON.stringify(rows.main),before);await Save.persist(db,'user',found.state);assert.equal(db.writes.length,1);assert.equal(db.writes[0].row.save_slot,'franchise','the old slot is never written');assert.ok(db.writes[0].row.day>=1&&db.writes[0].row.day<=83);
 const done=toPlayoffs(found.state,'playin');for(const code of CODES)assert.equal(done.wins[code]+done.losses[code],82);
});
test('a save that did not load is never replaced',async()=>{
 globalThis.localStorage=box();const db=cloud({},{readError:new Error('network unavailable')});await assert.rejects(()=>Save.loadFranchise(db,'user',pool),/network unavailable/);assert.equal(db.writes.length,0);
 await assert.rejects(()=>Save.persist(db,'user',{franchise:'BOS'}),/not a franchise/);assert.equal(db.writes.length,0);assert.equal(migrate({franchise:'XYZ'},pool),null);
});
test('the newest copy wins, and another account on this device never sees yours',async()=>{
 globalThis.localStorage=box();const a={...start('BOS'),updatedAt:'2026-12-26T10:00:00Z'},b={...start('NYK'),updatedAt:'2026-12-26T11:00:00Z'};Save.writeLocal(a,'user');
 assert.equal((await Save.loadFranchise(cloud({franchise:b}),'user',pool)).state.franchise,'NYK');assert.equal((await Save.loadFranchise(cloud({franchise:{...b,updatedAt:'2026-12-20T00:00:00Z'}}),'user',pool)).state.franchise,'BOS');
 assert.equal(Save.readLocal('someone-else'),null);assert.equal((await Save.loadFranchise(cloud({}),'someone-else',pool)).state,null);
});
test('the trade deadline is a real date in the season',()=>{const s=S.advance(start('BOS'),DEADLINE_DAY+1);assert.ok(s.day>DEADLINE_DAY);assert.equal(s.phase,'regular');});
