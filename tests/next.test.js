// The 0.2 update: legs, the post, shot feedback, scenes, scans, seasons, the park, the contest and New Year's.
import test from 'node:test';import assert from 'node:assert/strict';
import {COVERAGE,TIMINGS,canPost,coverOf,createCourt,simCourt,stepCourt,timingOf} from '../src/lib/court.js';
import * as R from '../src/lib/road.js';import * as S from '../src/lib/scenes.js';import {cleanLook,randomLook,CUTS,DUNKS,FORMS} from '../src/lib/playerLook.js';
import {isSkin,readFeatures,skinBox} from '../src/lib/ownFace.js';import {addToFranchise,makeCreated} from '../src/lib/createdPlayers.js';
import * as T from '../src/lib/threes.js';import * as Y from '../src/lib/newYear.js';import * as Q from '../src/lib/seasons.js';import * as W from '../src/lib/parkWorld.js';
import {CALLS,allClips,clipId,partsOf} from '../src/data/calls.js';import {groupFor} from '../src/lib/callPick.js';import {POINTS,man,shapeMan} from '../src/lib/man.js';import {BONE_FLOATS,lay,newPose,palmAt,reachArm,solve} from '../src/lib/skeleton.js';import {clip,clipNames,sample} from '../src/lib/moves.js';import {DUNKS as SLAMS,LAYUPS,createActor,moveActor,perform} from '../src/lib/actors.js';
const seeded=(seed=7)=>()=>{seed=seed*16807%2147483647;return seed/2147483647;};
const five=(side,ovr=78)=>['PG','SG','SF','PF','C'].map((position,i)=>({id:side+i,ovr,player:{id:side+i,name:side+' '+i,position,team:null,number:i}}));
const pool=Array.from({length:90},(_,i)=>({id:'p'+i,name:'Player '+i,team:['BOS','DEN','LAL'][i%3],position:['PG','SG','SF','PF','C'][i%5],overall:66+i%20,stats:{}}));
const pro=(extra={})=>{let s=R.startCareer({name:'Kev Duvenn',position:'SF'},seeded());for(let i=0;i<3;i++)s=R.applyGame(s,R.simGame(s,seeded(i+3)),seeded());s=R.runDraft(s);return {...s,team:'BOS',schedule:R.buildSchedule('BOS',seeded()),...extra};};

test('legs come back while you play, and get heavier as the night goes on',()=>{
 const s=createCourt({you:five('a'),cpu:five('b'),full:true,timed:{quarters:4,length:180},random:seeded()});s.human={you:true};const me=s.P[0];
 for(let i=0;i<400&&s.phase!=='live';i++)stepCourt(s,1/30,{x:0,y:0});me.en=30;s.lock=0;s.ctrl=0;const before=me.en;for(let i=0;i<90;i++)stepCourt(s,1/30,{x:.35*(i%30<15?1:-1),y:0});assert.ok(me.en>before+3,'a jog still gives it back, got '+me.en);
 const g=simCourt(createCourt({you:five('a'),cpu:five('b'),full:true,timed:{quarters:4,length:180},random:seeded(9)}));assert.ok(g.P.every(p=>p.wind<100&&p.wind>=50),'nobody is fresh at the end');assert.ok(g.P.every(p=>p.en<=p.wind+.01&&p.en>=0));
});
test('the post works, for you and for the other team',()=>{
 let posts=0,hooks=0;for(let n=1;n<9;n++){const s=createCourt({you:five('a',86),cpu:five('b',86),full:true,timed:{quarters:4,length:180},random:seeded(n*31)});simCourt(s);posts+=s.events.filter(e=>e.kind==='post').length;hooks+=s.events.filter(e=>(e.kind==='make'||e.kind==='miss')&&['hook','turn','step'].includes(e.shot)).length;}
 assert.ok(posts>10,'the AI backs people down, '+posts);assert.ok(hooks>3,'and shoots out of it, '+hooks);
 const s=createCourt({you:five('a'),cpu:five('b'),target:15,random:seeded(4),first:'you'});for(let i=0;i<300&&s.phase!=='live';i++)stepCourt(s,1/30,{x:0,y:0});const me=s.P[s.ctrl];s.clear=false;Object.assign(me,{x:33,y:12,shot:null,stun:0});s.ball={s:'held',h:me.id,x:33,y:12,z:3};const g=s.P[Object.keys(s.marks).find(id=>s.marks[id]===me.id)];Object.assign(g,{x:31.5,y:10});assert.ok(canPost(s,me));stepCourt(s,1/60,{x:0,y:0,post:true});assert.ok(me.post,'holding the button turns your back to him');stepCourt(s,1/60,{x:0,y:0,post:false});assert.equal(me.post,null,'and letting go faces up');
});
test('every shot says how open it was and how the timing was',()=>{
 const s=simCourt(createCourt({you:five('a'),cpu:five('b'),full:true,timed:{quarters:4,length:120},random:seeded(5)})),shots=s.events.filter(e=>e.kind==='shot'&&e.read);assert.ok(shots.length>20);
 for(const e of shots){assert.ok(COVERAGE[e.read.cover]);assert.ok(e.read.far>=0&&e.read.far<94);if(e.zone==='free')assert.ok(e.read.pct>20&&e.read.pct<=100);assert.ok(e.read.when==null||TIMINGS[e.read.when]);}
 assert.equal(COVERAGE[coverOf(0)][1],'Wide open');assert.equal(COVERAGE[coverOf(1)][1],'Smothered');assert.equal(TIMINGS[timingOf(0,.05)],'Perfect');assert.ok(/early/i.test(TIMINGS[timingOf(-.15,.05)]));assert.ok(/late/i.test(TIMINGS[timingOf(.15,.05)]));
});
test('every scene has something to look at from start to end',()=>{
 const save={...pro(),rival:{id:'p1',name:'Player 1',team:'DEN',photo:null,you:1,him:2},rings:1,history:[{year:1,team:'BOS'}],playoffs:{round:1,wins:0,losses:1}},ctx={save,pool,face:null,team:'BOS',pick:4,award:'MVP',game:{...save.log[0],...R.simGame(save,seeded(4),pool)}};
 const fine=v=>Array.isArray(v)?v.every(fine):typeof v==='number'?Number.isFinite(v):true;
 for(const id of Object.keys(S.SCENE_NAMES)){const scene=S.buildScene(id,ctx);assert.ok(scene.beats.length>1,id);assert.ok(scene.cast[0].card.player.id==='me',id);
  for(const mesh of Object.values(scene.props||{}))assert.ok(mesh.length&&mesh.length%10===0&&mesh.every(Number.isFinite),id+' has a broken shape');
  scene.beats.forEach((beat,b)=>{assert.ok(beat.text&&!/undefined|NaN|null/.test(beat.text),id+': '+beat.text);assert.ok(S.lineTime(beat)>=2.5);for(const k of [0,.7,2,4,6.5]){const f=scene.view(b*4+k,b,k),c=beat.cam(k,k);assert.ok(fine(c.eye)&&fine(c.look)&&c.need>0,id);assert.ok(f.people.length<=scene.cast.length&&f.people.some(Boolean),id);for(const p of f.people.filter(Boolean))assert.ok(fine([p.x,p.y,p.look.x,p.look.y]),id);}});
  if(scene.ask){assert.equal(scene.ask.length,3);for(const row of scene.ask){assert.ok(row.say&&row.after&&Object.keys(row.does).length);const next=R.sceneDone(save,id,row.does);assert.ok(R.normalizeRoad(next)&&next.scenes[0]===id);}}}
 assert.equal(S.buildScene('nope',ctx),null);
});
test('scenes come up when they should and only once',()=>{
 const rookie=R.startCareer({name:'A',position:'PG'},seeded());assert.equal(S.sceneNow(rookie,'game').id,'dawn');assert.equal(S.sceneNow(R.sceneDone(rookie,'dawn'),'game'),null);
 const save=pro();assert.equal(S.sceneNow(save,'game').id,'debut');const met={...R.sceneDone(save,'debut'),season:{...save.season,games:2}},game={foe:{id:'p1'}};assert.equal(S.sceneNow(met,'game',{game}),null);const mad={...met,rival:{id:'p1',name:'P',team:'DEN',you:0,him:1}};assert.deepEqual(S.sceneNow(mad,'game',{game}),{id:'faceoff',key:'face-1-s'});assert.equal(S.sceneNow(R.sceneDone(mad,'face-1-s'),'game',{game}),null);
 assert.equal(S.sceneNow({...met,phase:'playoffs',playoffs:{round:0,wins:0,losses:0}},'game').key,'huddle-1');
 const after=R.applyGame(met,R.simGame(met,seeded(2)),seeded());assert.ok(['press',undefined].includes(S.sceneNow({...after,pressAt:0},'after',{game:{grade:'A',big:true}})?.id));assert.equal(S.sceneNow({...after,pressAt:after.totals.games},'after',{game:{grade:'A'}}),null,'not every night');
 const before=R.sceneDone(met,'x',{xp:0,trust:5});assert.equal(before.trust,Math.min(100,met.trust+5));assert.equal(R.normalizeRoad({...met,scenes:'junk',pressAt:'x'}).scenes.length,0);
});
test('looks are kept inside what the game can draw',()=>{
 const bad=cleanLook({cut:'mullet',beard:99,brows:-4,eye:'red',jumper:'x',dunk:null,party:3,handle:{},skin:'url(x)',hand:'both'});assert.ok(CUTS.some(([id])=>id===bad.cut)&&FORMS.some(f=>f.id===bad.jumper)&&DUNKS.some(([id])=>id===bad.dunk));assert.ok(/^#[0-9a-f]{6}$/.test(bad.skin)&&/^#[0-9a-f]{6}$/.test(bad.eye));assert.equal(bad.hand,'right');
 for(let i=1;i<30;i++)assert.deepEqual(cleanLook(randomLook(seeded(i*77))),randomLook(seeded(i*77)));
 const build=R.normalizeBuild({name:'A',position:'PG',style2:{cut:'locs',jumper:'high',face:'data:image/png;base64,x'}});assert.equal(build.style2.cut,'locs');assert.ok(!JSON.stringify(build).includes('data:image'),'a face scan never gets into the cloud save');
 const made=makeCreated({name:'Test',position:'C',overall:80,look:{cut:'afro'},height:500});assert.equal(made.look.cut,'afro');assert.equal(made.height,89);const old=makeCreated({name:'Old',position:'PG',overall:70});assert.equal(old.height,75);
 const state=addToFranchise({people:{},franchise:'BOS',season:2027,day:1,news:[]},made);assert.equal(state.people[made.id].look.cut,'afro');assert.equal(state.people[made.id].height,89);
});
test('a scan finds the face in a plain photo',()=>{
 const W=160,H=200,d=new Uint8ClampedArray(W*H*4),set=(x,y,c)=>{const i=(y*W+x)*4;[d[i],d[i+1],d[i+2],d[i+3]]=[...c,255];},skin=[176,122,88],dark=[60,38,30];
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)set(x,y,[120,140,165]);const cx=84,half=50,eye=100,chin=170,u=chin-eye;
 for(let y=20;y<196;y++)for(let x=0;x<W;x++){const in1=((x-cx)/half)**2+((y-96)/76)**2<1,neck=y>150&&Math.abs(x-cx)<26;if(in1||neck)set(x,y,skin);}
 const line=(y,x0,x1,t=3)=>{for(let k=-t;k<=t;k++)for(let x=x0;x<=x1;x++)set(Math.round(x),Math.round(y+k),dark);};for(const s of [-1,1]){line(eye,cx+s*19-9,cx+s*19+9,2);line(eye-u*.19,cx+s*19-12,cx+s*19+12,2);line(eye+u*.42,cx+s*6-3,cx+s*6+3,1);}line(eye+u*.615,cx-13,cx+13,2);line(chin,cx-16,cx+16,2);
 const f=readFeatures(d,W,H);assert.ok(Math.abs(f.cx-cx)<5,'middle '+f.cx);assert.ok(Math.abs(f.half-half)<8,'side '+f.half);assert.ok(Math.abs(f.eye-eye)<7,'eyes '+f.eye);assert.ok(Math.abs(f.mouth-(eye+u*.615))<8,'mouth '+f.mouth);assert.ok(f.eye<f.nose&&f.nose<f.mouth&&f.mouth<f.chin);
 const box=skinBox(d,W,H);assert.ok(box&&Math.abs(box.x+box.w/2-cx)<14,'box '+JSON.stringify(box));assert.equal(skinBox(new Uint8ClampedArray(W*H*4).fill(130),W,H),null,'a wall is not a face');
 assert.ok(isSkin(70,46,34)&&isSkin(236,196,170)&&!isSkin(120,140,165)&&!isSkin(40,160,60));
});
test('the three-point contest adds up to forty',()=>{
 const best=T.STATIONS.reduce((sum,s)=>sum+Array.from({length:s.balls},(_,i)=>T.worthOf(s,i,'top')).reduce((a,b)=>a+b,0),0);assert.equal(best,T.PERFECT_ROUND);assert.equal(T.STATIONS.reduce((n,s)=>n+s.balls,0),27);
 const lots=skill=>Array.from({length:300},(_,i)=>{const r=T.simRound(skill,seeded(i*13+1));return typeof r==='number'?r:r.score;}),mean=a=>a.reduce((x,y)=>x+y,0)/a.length;assert.ok(mean(lots(95))>mean(lots(75))+3);assert.ok(Math.max(...lots(99))<=40&&Math.min(...lots(70))>=0);
 const r=T.createRound({skill:90,random:seeded()});let n=0;while(!r.over&&n++<9000){if(r.phase==='ready'||r.phase==='set')T.press(r);else if(r.phase==='shoot'&&r.meter>=T.GREEN)T.letGo(r);T.stepRound(r,1/60);}assert.ok(r.over&&r.score>0&&r.score<=40,'a round ends, with '+r.score);
});
test('seasons pay every level once and roll over',()=>{
 let xp=0,last=0;for(let level=1;level<=Q.LEVELS_IN;level++){xp+=Q.needFor(level);const now=Q.progress(xp);assert.equal(now.level,level);assert.ok(Object.keys(Q.rewardAt(level)).length,'level '+level);assert.ok(level>last);last=level;}
 assert.equal(Q.waitingLevels({n:1,xp,got:[1,2]}).length,Q.LEVELS_IN-2);assert.equal(Q.seasonAt(Q.SEASON_ONE).n,1);assert.equal(Q.seasonAt(Q.SEASON_ONE+Q.SEASON_DAYS*864e5).n,2);assert.equal(Q.seasonAt(Q.SEASON_ONE-864e5*3).n,1);assert.deepEqual(Q.cleanSeason({n:1,xp:'12',got:[1,1,99,'2']}),{n:1,xp:12,got:[1,2]});assert.ok(Q.gameXp([{pts:20}],true)>Q.gameXp([{pts:20}],false));
});
test('New Year’s starts and ends by itself',()=>{
 const at=(y,m,d,h=0,min=0)=>Y.newYearAt(new Date(y,m,d,h,min));assert.equal(at(2026,11,30,23),null);assert.equal(at(2026,11,31,11,59),null);const eve=at(2026,11,31,12);assert.ok(eve?.eve&&eve.year===2027&&eve.day===0);assert.ok(at(2026,11,31,23,59).eve);const day=at(2027,0,1);assert.ok(day&&!day.eve&&day.day===1&&day.year===2027);assert.equal(day.key,eve.key);assert.equal(at(2027,0,2,23,59).day,2);assert.equal(at(2027,0,3),null);assert.equal(at(2027,5,1),null);
 const gift=Y.giftNow(eve,[]);assert.ok(gift);assert.equal(Y.giftNow(eve,[Y.giftId(eve)]),null);assert.ok(Y.giftNow(day,[Y.giftId(eve)]),'a new one the next day');assert.ok(Y.nyWait(new Date(2026,11,31,11,59))<=6e4);
});
test('the park keeps your streak and your name',()=>{
 const run=Object.values(W.RUNS).find(r=>r.streak);let p=W.blankPark();for(let i=0;i<4;i++)p=W.settlePark(p,run,true);assert.deepEqual([p.wins,p.streak,p.best],[4,4,4]);const rep=p.rep;p=W.settlePark(p,run,false);assert.deepEqual([p.losses,p.streak,p.best],[1,0,4]);assert.ok(p.rep>rep);assert.ok(W.crewFor(run,8,seeded()).rating>W.crewFor(run,0,seeded()).rating);assert.equal(W.rankOf(0).level,1);assert.equal(W.cleanPark({rep:-4,streak:'x'}).rep,0);
});
test('every commentary line can be made once and played in pieces',()=>{
 const clips=allClips();assert.ok(clips.length>200);assert.equal(new Set(clips.map(c=>c.voice+c.id)).size,clips.length);for(const c of clips){assert.ok(c.text.length>1&&!c.text.includes('@'));if(!c.id.startsWith('n-'))assert.equal(c.id,clipId(c.text));}
 for(const [name,[voice,,lines]] of Object.entries(CALLS)){assert.ok(['play','color'].includes(voice),name);for(const line of lines)if(line.includes('@'))assert.ok(partsOf(line).some(Boolean),line);}
 const s=simCourt(createCourt({you:five('a'),cpu:five('b'),full:true,timed:{quarters:4,length:120},random:seeded(8)})),mem={passes:0,roll:seeded(3),score:{you:0,cpu:0}};for(const e of s.events){const group=groupFor(e,s,mem);for(const id of [group].flat(2).filter(v=>typeof v==='string'))assert.ok(CALLS[id],'no lines for '+id);}
});
test('the body is one clean mesh at every level of detail',()=>{const m=man();assert.ok(m.pos.every(Number.isFinite)&&m.nor.every(Number.isFinite));assert.equal(m.index.length,3);for(const list of m.index){assert.equal(list.length%3,0);assert.ok(list.every(i=>i<POINTS));}assert.ok(m.index[0].length>m.index[1].length&&m.index[1].length>m.index[2].length);const s=shapeMan({noseW:1,jawW:-1},{muscle:.8});assert.ok(s.pos.every(Number.isFinite)&&s.nor.every(Number.isFinite));});
test('an arm reaches the point it is told to, and bones stay numbers',()=>{const o=newPose();lay(o);reachArm(o,'R',[.9,1.2,5],[1,-1,0]);lay(o);const p=palmAt('R');assert.ok(Math.hypot(p[0]-.9,p[1]-1.2,p[2]-5)<.55);const b=new Float32Array(BONE_FLOATS);solve(b,o,{x:10,y:20,fx:0,fy:-1,size:1.1});assert.ok(b.every(Number.isFinite));});
test('every recorded move plays from start to finish',()=>{const o=newPose();for(const name of clipNames()){const c=clip(name);for(let i=0;i<=20;i++){sample(name,c.loops?i/20:c.time*i/20,o,i%2>0);assert.ok(o.every(Number.isFinite),name);}}});
const stand={x:25,y:12,vx:0,vy:0,size:1,hoop:{x:25,y:5.3},look:{x:25,y:5},ball:false,shot:null,air:0,airMax:0,stun:0,guard:0};
test('nobody falls out of the sky: the first frame is already the pose',()=>{const a=createActor(0,-1);moveActor(a,stand,1/60);const first=Float32Array.from(a.bones);for(let i=0;i<3;i++)moveActor(a,stand,1/60);assert.ok(first.every((v,i)=>Math.abs(v-a.bones[i])<.12));assert.ok(a.hips[2]>3&&a.hips[2]<4.2);});
test('every dunk brings the ball to the rim, and a reverse lands facing the way he went up',()=>{for(const [style] of SLAMS){const a=createActor(0,-1);let ball=null;for(let i=0;i<150;i++){const shot=i<30?{kind:'dunk',t:i/60,dur:.5,style}:null,y=12-Math.min(i,28)/28*4.4;if(i===36)perform(a,'hang',.6);moveActor(a,{...stand,y,ball:Boolean(shot),shot},1/60);if(shot&&a.ball)ball=a.ball;assert.ok(a.bones.every(Number.isFinite),style);if(i===95&&(style==='reverse'||style==='back360'))assert.ok(a.fy>.6,style+' should still face away');}assert.ok(Math.hypot(ball[0]-25,ball[1]-5.3)<1.1&&ball[2]>9.8,style+' '+ball);assert.ok(a.hips[2]<4.3);}});
test('layups and jumpers let go of the ball above the head',()=>{for(const [kind,way] of [...LAYUPS.map(way=>['layup',way]),['floater'],['euro'],['jump'],['fade'],['hook']]){const a=createActor(0,-1),n=kind==='jump'||kind==='fade'?34:26;let ball=null;for(let i=0;i<n;i++){moveActor(a,{...stand,x:26.5,ball:true,shot:{kind,way,t:i/60,dur:n/60/(kind==='layup'||kind==='floater'||kind==='euro'?1:.8),turn:1}},1/60);ball=a.ball||ball;}assert.ok(ball[2]>6.6,kind+' '+way+' '+ball);}});
