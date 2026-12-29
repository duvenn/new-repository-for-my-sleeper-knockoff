import test from 'node:test';import assert from 'node:assert/strict';import * as R from '../src/lib/road.js';import * as L from '../src/lib/roadLife.js';import {isSkin} from '../src/lib/ownFace.js';import {createCourt,simCourt} from '../src/lib/court.js';
const seeded=(a=7)=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const pool=['BOS','NYK','LAL','MIL'].flatMap((team,t)=>['PG','SG','SF','PF','C','SG','SF'].map((position,i)=>({id:team+i,name:team+' '+position+i,team,position,overall:88-i*2-t,headshotUrl:null})));
const pro=(extra={})=>({...R.runDraft({...R.startCareer({...R.defaultBuild('SG'),name:'Test'},seeded()),phase:'draft',stock:80}),...extra});
test('every text can be answered, does what it says, and never breaks the save',()=>{
 const ids=new Set();let save=pro({cash:5e6,energy:60,awards:[{name:'MVP',year:1}],brands:['northpaw'],rival:{id:'1',name:'X',you:0,him:1},log:[{grade:'A'},{grade:'A'}]});const random=seeded(3);
 for(let i=0;i<400;i++){const id=L.nextMail({...save,mail:null,phase:i%3?'season':'showcase',log:i%2?[{grade:'D'}]:save.log,year:1+i%3,energy:i%90},random);if(id)ids.add(id);}assert.ok(ids.size>=17,'texts seen: '+ids.size);
 for(const id of ids){const mail=L.mailById(id);assert.ok(mail.answers.length>=2,id);mail.answers.forEach((answer,i)=>{const before={...save,mail:id},out=R.replyTo(before,i),after=R.normalizeRoad(JSON.parse(JSON.stringify(out.save)));assert.equal(out.save.mail,null,id);assert.ok(out.after.length>3);assert.ok(after.trust>=0&&after.trust<=100&&after.energy>=0&&after.energy<=100&&after.cash>=0);if(answer.does.cash)assert.equal(out.save.cash,Math.max(0,before.cash+answer.does.cash));});}
 const poor={...save,cash:0,mail:'house'};assert.equal(R.replyTo(poor,0).broke,true);assert.equal(R.replyTo(poor,0).save,poor);
});
test('coach’s goals fit your role and are judged by what you really did',()=>{
 for(const role of ['Bench','Prospect','Sixth man','Starter','Star'])for(let g=0;g<20;g++){const goals=L.goalsFor(pro({totals:{games:g}}),role);assert.equal(goals.length,3);assert.equal(new Set(goals.map(x=>x.id)).size,3);}
 const line={pts:20,reb:4,ast:7,stl:1,blk:2,made:8,shots:15,threes:2};assert.ok(L.goalDone({id:'pts',need:20},{line}));assert.ok(L.goalDone({id:'stops',need:3},{line}));assert.ok(L.goalDone({id:'clean'},{line}));assert.ok(!L.goalDone({id:'reb',need:5},{line}));assert.ok(!L.goalDone({id:'win'},{line,won:false}));
});
test('a game pays you, moves your deal along and keeps score with their best player',()=>{
 let save=pro({fans:20000,phase:'season'});const offer=L.dealOffers(save)[0];assert.ok(offer.pay>0&&offer.need>=2);save=L.signDeal(save,offer);assert.deepEqual(L.dealOffers(save),[]);
 const foe=L.matchupFor(save,'NYK',pool);assert.equal(foe.team,'NYK');assert.equal(L.matchupFor(save,null,pool),null);const line={pts:foe.pts+5,reb:20,ast:20,stl:9,blk:9,made:9,shots:14,threes:9,rim:3,mids:2,clutch:1,good:5},game={over:true,won:true,you:110,them:100,grade:'A',line,foe,goals:L.goalsFor(save,'Starter'),opponent:'NYK',home:true,label:'x'};
 let next=save;for(let i=0;i<3;i++)next=R.applyGame({...next,phase:'season'},game,()=>.99);assert.equal(next.deal,null);assert.deepEqual(next.brands,[offer.id]);assert.ok(next.cash>=offer.pay);assert.equal(next.duels.you,3);assert.equal(next.log[0].goals.length,3);
 const lost=R.applyGame(save,{...game,line:{...line,pts:0}},()=>.99);assert.equal(lost.rival.name,foe.name);assert.equal(lost.rival.him,1);
});
test('money buys a better crew, one level at a time, and never on credit',()=>{
 let save=pro({cash:4e5});save=L.hire(save,'trainer');assert.equal(L.crewLevel(save,'trainer'),1);assert.equal(save.cash,0);assert.equal(L.hire(save,'trainer'),save);save={...save,cash:1e9};for(let i=0;i<6;i++)save=L.hire(save,'trainer');assert.equal(L.crewLevel(save,'trainer'),3);assert.equal(L.crewCost(save,'trainer'),null);
});
test('a full game counts double, a drill pays by makes, and both only once',()=>{
 const save=pro(),game=R.createGame(save,seeded(),pool),fives=R.fivesFor(save,game,pool),court=createCourt({you:fives.you,cpu:fives.cpu,lock:fives.me,full:true,timed:{quarters:4,length:60},sharp:.5,random:seeded(4)});simCourt(court);
 const out=R.playedGame(save,game,court,fives.me);assert.ok(out.over&&out.full);assert.equal(out.line.pts,court.stats[fives.me].pts*2);assert.equal(out.you,court.score.you);assert.equal(out.won,court.score.you>court.score.cpu);assert.ok(R.applyGame(save,out,seeded()).totals.games===1);
 const some=R.finishDrill(save,5),many=R.finishDrill(save,20),score=s=>s.level*1e4+s.xp;assert.ok(score(many)>score(some));assert.equal(some.didActivity,true);assert.equal(R.finishDrill(some,20),some);
});
test('older careers without any of this still open, and junk is cleaned out',()=>{
 const old=JSON.parse(JSON.stringify(pro()));for(const key of ['cash','crew','brands','deal','rival','duels','mail','mailSeen','shoe'])delete old[key];const now=R.normalizeRoad(old);assert.equal(now.cash,0);assert.equal(now.mail,null);assert.equal(now.build.skin.length,7);
 const bad=R.normalizeRoad({...old,cash:'lots',shoe:'javascript:',deal:{id:'nope'},mail:'nope',crew:{trainer:99},brands:['x','kinetic'],build:{...old.build,skin:'url(x)'}});assert.equal(bad.cash,0);assert.equal(bad.shoe,null);assert.equal(bad.deal,null);assert.equal(bad.mail,null);assert.equal(bad.crew.trainer,3);assert.deepEqual(bad.brands,['kinetic']);assert.match(bad.build.skin,/^#[0-9a-f]{6}$/);
});
test('skin is found on every tone and not on walls',()=>{for(const hex of R.SKINS){const n=parseInt(hex.slice(1),16);assert.ok(isSkin(n>>16&255,n>>8&255,n&255),hex);}for(const rgb of [[120,140,160],[200,200,200],[30,30,34],[250,180,20],[30,120,50]])assert.ok(!isSkin(...rgb),rgb.join());});
