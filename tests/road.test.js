import test from 'node:test';import assert from 'node:assert/strict';import * as R from '../src/lib/road.js';
const seeded=(a=7)=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const make=(position='PG',style)=>R.startCareer({...R.defaultBuild(position),name:'Test',...(style?{style}:{})},seeded());
test('every position has styles, and body changes move the ceilings both ways',()=>{
 for(const p of ['PG','SG','SF','PF','C']){assert.ok(R.stylesFor(p).length>=3,p);for(const s of R.stylesFor(p)){const save=make(p,s.name),o=R.overallOf(save.attributes,p),top=R.overallOf(R.capsFor(save.build),p);assert.ok(o>=60&&o<=72,p+' '+s.name+' starts '+o);assert.ok(top>=79&&top<=95,p+' '+s.name+' tops at '+top);}}
 const short=R.capsFor({...R.defaultBuild('PG'),height:'6\'0"'}),tall=R.capsFor({...R.defaultBuild('PG'),height:'6\'8"'});assert.ok(tall.block>short.block&&tall.speed<short.speed);
 assert.throws(()=>R.startCareer(R.defaultBuild('C')),/name/);
});
test('upgrades cost more near the top and stop at the ceiling',()=>{
 let save={...make(),points:500};const cap=R.capsFor(save.build).passAccuracy;for(let i=0;i<80;i++)save=R.upgrade(save,'passAccuracy');
 assert.equal(save.attributes.passAccuracy,cap);const broke={...make(),points:0};assert.equal(R.upgrade(broke,'speed'),broke);assert.equal(R.upgradeCost(95),3);
 const spent=R.autoSpend({...make(),points:60}),full=R.autoSpend({...make(),points:5000});assert.ok(spent.points<3&&R.overallOf(spent.attributes,'PG')>R.overallOf(make().attributes,'PG'));assert.deepEqual(full.attributes,R.capsFor(full.build));
});
test('a full career runs from showcase to retirement without getting stuck',()=>{
 for(let s=1;s<=6;s++){
  const random=seeded(s*31);let save=make(['PG','SG','SF','PF','C'][s%5]),guard=0;const seen=new Set();
  while(save.phase!=='retired'&&guard++<3000){
   seen.add(save.phase);
   if(save.phase==='draft'){save=R.runDraft(save);assert.ok(save.pick>=1&&save.pick<=60&&save.team);continue;}
   if(save.phase==='offseason'){save=R.nextSeason(save,save.offers[1]||null);continue;}
   if(save.phase!=='showcase')save=R.doActivity(save,save.energy<60?'rest':'train');
   const game=R.simGame(save,random);assert.ok(game.over&&game.you!==game.them);assert.ok(game.line.made<=game.line.shots&&game.line.pts>=0,JSON.stringify(game.line));
   save=R.applyGame(save,game,random);for(const id of ['threePoint','passAccuracy','perimeterDefense','drivingLayup','midRange','speed','closeShot','block','strength'])save=R.upgrade(save,id);
   assert.deepEqual(R.normalizeRoad(JSON.parse(JSON.stringify(save))).attributes,save.attributes);
  }
  assert.equal(save.phase,'retired');assert.ok(['showcase','draft','season','offseason'].every(p=>seen.has(p)));assert.equal(save.history.length,save.year);assert.ok(R.legacy(save).title);
 }
});
test('better play earns a better draft pick',()=>{
 const pick=stock=>R.runDraft({...make(),phase:'draft',stock}).pick;assert.ok(pick(99)<=1&&pick(50)>pick(80)&&pick(1)===60);
});
test('winning two games moves you on, losing two ends the run, and the last round is the ring',()=>{
 const base={...R.runDraft({...make(),phase:'draft',stock:80}),phase:'playoffs',playoffs:{round:3,wins:1,losses:1,opponent:'BOS',done:null}},line={pts:30,reb:5,ast:5,stl:1,blk:0,made:10,shots:18,threes:3,rim:3,mids:2,clutch:2,good:8},game=won=>({over:true,won,you:won?110:99,them:won?99:110,grade:'A',line,opponent:'BOS',home:true,label:'x',big:true});
 const champ=R.applyGame(base,game(true),seeded());assert.equal(champ.rings,1);assert.equal(champ.phase,'offseason');assert.ok(champ.awards.some(a=>a.name==='NBA Champion'));
 const out=R.applyGame(base,game(false),seeded());assert.equal(out.rings,0);assert.equal(out.phase,'offseason');
 const on=R.applyGame({...base,playoffs:{...base.playoffs,round:0}},game(true),seeded());assert.equal(on.playoffs.round,1);assert.equal(on.playoffs.wins,0);
});
test('a damaged save is refused instead of guessed at',()=>{assert.equal(R.normalizeRoad(null),null);assert.equal(R.normalizeRoad({version:9}),null);});
test('badges have three levels, and every level counts in a real game',()=>{
 const base={...R.startCareer({...R.defaultBuild('SG'),name:'A B'},()=>.5),phase:'season',team:'CHA',year:1},range=R.BADGES.find(b=>b.id==='range'),at=threes=>({...base,totals:{...base.totals,threes}});
 assert.deepEqual([0,24,25,89,90,220,900].map(n=>R.badgeLevel(at(n),range)),[0,0,1,1,2,3,3]);const plain=R.courtSkills(R.attributesOf(base)).three;assert.deepEqual([0,25,90,220].map(n=>Math.round(R.roadSkills(at(n)).three-plain)),[0,3,6,9]);
 assert.equal(R.badgeNext(at(57),range).at,90);assert.equal(R.badgeNext(at(500),range).part,1);const me=R.fivesFor({...at(90),totals:{...base.totals,threes:90,clutch:60,games:200}},R.createGame({...base,schedule:R.buildSchedule('CHA',()=>.5)},()=>.5),[]).you.find(c=>c.id==='me');assert.deepEqual([me.nerve,me.motor],[2,3]);assert.equal(Math.round(me.skills.three-plain),6);
 for(const b of R.BADGES){assert.equal(b.steps.length,3);assert.ok(b.steps[0]<b.steps[1]&&b.steps[1]<b.steps[2]);for(const n of [1,2,3])assert.ok(b.text(n));}
 let s={...at(89),schedule:R.buildSchedule('CHA',()=>.5)};const g=R.createGame(s,()=>.5),done={...g,over:true,won:true,grade:'A',you:100,them:90,line:{...g.line,threes:4,pts:12,made:4,shots:8}};const next=R.applyGame(s,done,()=>.5);assert.ok(next.newBadges.includes('range'));assert.equal(new Set(next.badges).size,next.badges.length);
});
test('All-Star weekend comes once a season, halfway through, to people who hit threes',()=>{
 const base={...R.startCareer({...R.defaultBuild('SG'),name:'A B'},()=>.5),phase:'season',team:'CHA',year:2,schedule:R.buildSchedule('CHA',()=>.5),record:{wins:6,losses:4}},season=threes=>({...base,season:{...base.season,games:10,threes}});
 assert.equal(R.starWeekend({...season(30),record:{wins:5,losses:4}}),null);assert.equal(R.starWeekend(season(5)).called,false);assert.equal(R.starWeekend(season(25)).called,true);
 const won=R.starDone(season(25),{score:31,place:1});assert.ok(won.awards.some(a=>a.name==='Three-Point Champion'));assert.ok(won.fans>base.fans&&won.cash>=25e4&&won.xp+won.level*1e4>base.xp+base.level*1e4);assert.equal(R.starDone(won,{score:40,place:1}),won,'only once a year');assert.deepEqual(R.starWeekend(won).done,{year:2,score:31,place:1});
 const kept=R.normalizeRoad(JSON.parse(JSON.stringify(won)));assert.deepEqual(kept.stars,won.stars);assert.equal(R.normalizeRoad({...won,stars:'x'}).stars,null);
});
test('nobody has to build his player up for now, and nothing he earned is lost',async()=>{
 const R=await import('../src/lib/road.js');
 for(const position of ['PG','SF','C']){const save=R.startCareer({...R.defaultBuild(position),name:'A B'},()=>.5);
  assert.deepEqual(R.attributesOf(save),R.capsFor(save.build));assert.deepEqual(R.attributesOf(save,false),save.attributes);assert.ok(R.overallNow(save)>=R.overallOf(save.attributes,save.build.position)+6);
  const back=R.normalizeRoad(JSON.parse(JSON.stringify(save)));assert.deepEqual(back.attributes,save.attributes);assert.equal(back.points,save.points);assert.equal(R.overallNow(back),R.overallNow(save));}
});
