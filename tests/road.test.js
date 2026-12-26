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
