import test from 'node:test';import assert from 'node:assert/strict';
import * as C from '../src/lib/court.js';
const seeded=(a=7)=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
const five=(ovr,n=5)=>['PG','SG','SF','PF','C'].filter((_,i)=>n===5||i%2===0).map((position,i)=>({id:position+i+ovr,ovr,player:{id:position,name:position,position,stats:{}}}));
const play=(a,b,extra={})=>C.simCourt(C.createCourt({you:five(a,extra.n),cpu:five(b,extra.n),sharp:.6,mateSharp:.6,...extra}));
test('every game finishes at the target and the box score adds up',()=>{
 const random=seeded(11);
 for(const options of [{},{n:3,target:11},{mods:['moon','turbo','fourpoint','hothand','bighead']}])for(let i=0;i<14;i++){
  const s=play(85,85,{...options,random}),target=options.target||15,best=Math.max(s.score.you,s.score.cpu);
  assert.equal(s.phase,'over');assert.notEqual(s.over.why,'time','no game gets stuck');assert.ok(best>=target&&best<=target+3,String(best));
  for(const side of ['you','cpu'])assert.equal(s.P.reduce((sum,p,k)=>sum+(p.side===side?s.stats[k].pts:0),0),s.score[side]);
  assert.ok(s.stats.every(row=>row.made<=row.shots));
 }
});
test('better cards and a duller CPU both win more',()=>{
 const random=seeded(5),rate=(a,b,extra)=>{let wins=0;for(let i=0;i<100;i++)wins+=play(a,b,{...extra,random}).over.winner==='you';return wins/100;};
 assert.ok(rate(92,82)>.7);assert.ok(rate(82,92)<.3);assert.ok(rate(85,85,{sharp:.1})>rate(85,85,{sharp:.95})+.3);
});
test('nobody leaves the floor or turns into NaN',()=>{
 const s=C.createCourt({you:five(85),cpu:five(85),random:seeded(3)});let steps=0;
 while(s.phase!=='over'&&steps++<12000){C.stepCourt(s,1/60,{x:Math.sin(steps/40),y:Math.cos(steps/55),shoot:steps%90<30,pass:steps%130===0,move:steps%170===0,steal:steps%60===0,jump:steps%75===0,swap:steps%200===0});for(const p of s.P)assert.ok(p.x>=-3&&p.x<=53&&p.y>=-3&&p.y<=48,`${p.x},${p.y}`);}
 assert.ok(s.events.some(event=>event.kind==='shot'));
});
test('timing and a hand in your face change the shot',()=>{
 const s=C.createCourt({you:five(85),cpu:five(85),random:seeded(2)}),p=s.P[0],at={x:25,y:22};
 const chance=(timing,contest)=>C.makeChance(s,p,{timing,contest,at});
 assert.ok(chance('perfect',0)>chance('good',0)&&chance('good',0)>chance('ok',0)&&chance('ok',0)>chance('bad',0));assert.ok(chance('good',0)>chance('good',1));
 assert.equal(C.gradeOf(p,C.METER),'perfect');assert.equal(C.gradeOf(p,.3),'bad');
});
test('full court: the floor turns with the ball, everyone stays on it, and nobody has to take it back',()=>{
 const s=C.createCourt({you:five(85),cpu:five(85),full:true,random:seeded(4)});let last=null,steps=0,turns=0,side=s.side;
 while(s.phase!=='over'&&steps++<40000){
  const input={x:Math.sin(steps/40),y:-Math.abs(Math.cos(steps/55)),shoot:steps%140<40,pass:steps%130===0,move:steps%170===0,steal:steps%60===0,jump:steps%75===0};C.stepCourt(s,1/60,input);assert.equal(s.clear,false);
  const now=s.P.map(p=>C.worldOf(s,p));if(s.side!==side){turns++;side=s.side;}
  if(last)now.forEach((p,i)=>assert.ok(Math.hypot(p.x-last[i].x,p.y-last[i].y)<4,'nobody jumps across the floor when the ball changes hands'));last=now;
  for(const p of s.P)assert.ok(p.x>=-3&&p.x<=53&&p.y>=-3&&p.y<=97,`${p.x},${p.y}`);
 }
 assert.equal(s.phase,'over');assert.ok(turns>10);assert.ok(s.events.some(event=>event.kind==='inbound'));
});
test('full court: both sides attack their own basket',()=>{
 const s=C.simCourt(C.createCourt({you:five(85),cpu:five(85),full:true,random:seeded(8)}));assert.equal(s.phase,'over');
 const t=C.createCourt({you:five(85),cpu:five(85),full:true,first:'cpu',random:seeded(8)});for(let i=0;i<4000&&!t.events.some(event=>event.kind==='make'&&t.P[event.p].side==='cpu');i++){C.stepCourt(t,1/60,null);if(t.ball.s==='shot'){const spot=C.worldOf(t,t.ball.from),mine=t.P[t.ball.shooter].side==='you';if(C.fromHoop(t.ball.from)<30)assert.equal(spot.y<47,mine);}}
});
test('two people can play at once, and neither side has an edge',()=>{
 const random=seeded(21);let wins=0;const N=60;
 for(let i=0;i<N;i++){const s=C.createCourt({you:five(85),cpu:five(85),full:true,pvp:true,sharp:.6,mateSharp:.6,random,first:i%2?'you':'cpu'}),a={x:0,y:0},b={x:0,y:0};
  while(s.phase!=='over'&&s.t<900){for(const [input,seat,key] of [[a,'you','ctrl'],[b,'cpu','ctrl2']]){const me=s.P[s[key]],mine=s.ball.s==='held'&&s.ball.h===me.id;assert.equal(me.side,seat);input.x=0;input.y=mine?-1:0;input.shoot=mine&&(me.shot?me.shot.t<me.shot.dur*.8:C.fromHoop(me)<18);}C.stepCourt(s,1/60,a,b);}
  wins+=s.over?.winner==='you';}
 assert.ok(wins>N*.3&&wins<N*.7,String(wins));
});

const still=(s,ticks,input={x:0,y:0})=>{const me=()=>s.P[s.ctrl];let id=me().id,at={...C.worldOf(s,me())},worst=0;for(let i=0;i<ticks&&s.phase!=='over';i++){C.stepCourt(s,1/60,input);const now=C.worldOf(s,me());if(me().id!==id){id=me().id;at={...now};continue;}if(!me().shot&&me().dash<=0&&s.phase!=='ft')worst=Math.max(worst,Math.hypot(now.x-at.x,now.y-at.y)-2);else at={...now};}return worst;};
test('your player only moves when you move him: let go of the stick and he stays there, on offense, defense and dead balls',()=>{
 for(const first of ['you','cpu'])for(let seed=1;seed<7;seed++){const s=C.createCourt({you:five(85),cpu:five(85),full:true,first,random:seeded(seed)});for(let i=0;i<90;i++)C.stepCourt(s,1/60,{x:0,y:0});
  // Bodies still bump, so a few feet over a whole minute is fine. Walking back on defense would be dozens.
  let drift=0;for(let k=0;k<12;k++)drift=Math.max(drift,still(s,120));assert.ok(drift<5,first+' '+seed+' drifted '+drift.toFixed(1));}
});
test('holding the stick goes that way in every phase of the game, even right after a basket',()=>{
 const s=C.createCourt({you:five(85),cpu:five(85),full:true,first:'cpu',random:seeded(12)});let tried=0;for(let i=0;i<60*90&&s.phase!=='over';i++){const input={x:Math.sin(i/70)>0?1:-1,y:0},me=s.P[s.ctrl],before=C.worldOf(s,me).x,id=me.id,phase=s.phase;C.stepCourt(s,1/60,input);if(phase==='dead'&&s.phase==='dead'&&s.P[s.ctrl].id===id&&before>1.5&&before<48.5){const now=C.worldOf(s,s.P[s.ctrl]).x;if(Math.sign(s.P[s.ctrl].vx)*C.facing(s)===input.x){tried++;assert.ok((now-before)*input.x>=-.01);}}}
 assert.ok(tried>20,'moved during dead balls '+tried);
});
test('a game with a clock plays four quarters, keeps score by quarter, and goes to overtime when it is tied',()=>{
 let overtimes=0;for(let seed=1;seed<=60;seed++){const s=C.simCourt(C.createCourt({you:five(85),cpu:five(85),full:true,timed:{quarters:4,length:40},random:seeded(seed)}));assert.equal(s.over.why,'time');assert.notEqual(s.score.you,s.score.cpu);assert.equal(s.over.winner,s.score.you>s.score.cpu?'you':'cpu');assert.ok(s.time.q>=4);if(s.time.q>4)overtimes++;
  for(const side of ['you','cpu'])assert.equal(s.time.lines[side].reduce((a,b)=>a+b,0),s.score[side]);assert.equal(s.events.filter(e=>e.kind==='quarter').length,s.time.q);}
 assert.ok(overtimes>0,'some of them were tied');
});
test('benches check in, nobody plays twice, and every point belongs to somebody',()=>{
 const bench=n=>five(76).map((c,i)=>({...c,id:n+i,share:.3})),s=C.simCourt(C.createCourt({you:five(85).map(c=>({...c,share:.6})),cpu:five(85).map(c=>({...c,share:.6})),bench:{you:bench('yb'),cpu:bench('cb')},full:true,real:true,timed:{quarters:4,length:300,rate:1.75},random:seeded(4)})),lines=C.everyLine(s);
 assert.equal(lines.length,20);assert.ok(s.events.some(e=>e.kind==='sub'));for(const side of ['you','cpu']){const mine=lines.filter(l=>l.side===side);assert.equal(mine.reduce((n,l)=>n+l.row.pts,0),s.score[side]);assert.equal(new Set(mine.map(l=>l.card)).size,10);const played=mine.reduce((n,l)=>n+l.mins,0)/5,clock=s.time.of*s.time.len+(s.time.q-4)*s.time.ot;assert.ok(Math.abs(played-clock)<2,played+' '+clock);assert.ok(mine.filter(l=>!l.on||l.mins>0).length>5);}
});
test('a timeout stops play, costs one, and gives you your legs back',()=>{
 const s=C.createCourt({you:five(85),cpu:five(85),full:true,first:'you',timed:{quarters:4,length:120},random:seeded(2)});while(!(s.phase==='live'&&s.side==='you'&&s.ball.s==='held'))C.stepCourt(s,1/60,{x:0,y:0});s.P.forEach(p=>{p.en=20;});assert.equal(C.callTimeout(s,'cpu'),false,'only the team with the ball');
 assert.equal(C.callTimeout(s,'you'),true);assert.equal(s.time.outs.you,2);assert.equal(s.phase,'dead');assert.ok(s.P[0].en>=60);const left=s.time.left;for(let i=0;i<60;i++)C.stepCourt(s,1/60,{x:0,y:0});assert.equal(s.time.left,left,'the clock waits');while(s.phase!=='live')C.stepCourt(s,1/60,{x:0,y:0});assert.equal(s.side,'you');
 const plain=C.createCourt({you:five(85),cpu:five(85),full:true});assert.equal(C.callTimeout(plain,'you'),false);
});
// ---- the rules ----
const live=(extra={},seed=3,first='you')=>{const s=C.createCourt({you:five(85),cpu:five(85),full:true,first,random:seeded(seed),...extra});for(let i=0;i<1200&&!(s.phase==='live'&&s.ball.s==='held'&&s.side==='you'&&s.ball.h===s.ctrl&&s.P[s.ctrl].y<40);i++)C.stepCourt(s,1/60,{x:0,y:-1});return s;};
const calledFor=(s,input,ticks=900)=>{for(let i=0;i<ticks;i++){C.stepCourt(s,1/60,typeof input==='function'?input(s,i):{...input});const e=s.events.findLast(e=>e.kind==='turnover');if(e)return e;}return null;};
test('stepping on the line with the ball gives it away, and it comes back in from that side',()=>{
 let seen=0;for(let seed=1;seed<9;seed++){const s=live({},seed);if(s.phase!=='live')continue;const e=calledFor(s,{x:1,y:0});if(e?.why!=='out')continue;seen++;assert.equal(s.phase,'dead');assert.equal(s.side,'cpu');for(let i=0;i<120&&s.phase!=='inbound';i++)C.stepCourt(s,1/60,{x:0,y:0});assert.equal(s.phase,'inbound');assert.equal(s.throwIn.side,true);const at=C.worldOf(s,s.P[s.throwIn.from].goal);assert.ok(at.x>45,'from the side he stepped out on: '+at.x);}
 assert.ok(seen>2,'called '+seen);
});
test('going back over half court with the ball is a violation, and so is camping in the paint',()=>{
 let back=0,three=0;for(let seed=1;seed<14;seed++){const s=live({},seed);if(s.phase==='live'&&calledFor(s,{x:0,y:1},500)?.why==='back')back++;}
 for(let seed=1;seed<14;seed++){const s=live({},seed+30);if(s.phase!=='live')continue;const me=s.P[s.ctrl];C.stepCourt(s,1/60,{x:0,y:0,pass:true});let e=null;s.lock=me.id;s.ctrl=me.id;for(let i=0;i<700&&!e&&s.side==='you';i++){const d=Math.hypot(25-me.x,12-me.y);C.stepCourt(s,1/60,d>1.5?{x:(25-me.x)/d,y:(12-me.y)/d}:{x:0,y:0});e=s.events.findLast(q=>q.kind==='turnover'&&q.p===me.id);}if(e?.why==='three')three++;}
 assert.ok(back>4,'back '+back);assert.ok(three>0,'three '+three);
});
test('coming down with the ball is a travel, but only where rules are called',()=>{
 const hold=s=>{const seen=[];for(let i=0;i<400;i++){C.stepCourt(s,1/60,{x:0,y:0,shoot:true});for(const e of s.events.slice(-2))if(e.kind==='turnover'||e.kind==='shot')seen.push(e.why||e.kind);if(seen.length)return seen[0];}return null;};
 let travel=0,shots=0;for(let seed=1;seed<10;seed++){const a=live({},seed),b=live({rules:'street'},seed);for(const s of [a,b]){const p=s.P[s.ctrl];if(C.fromHoop(p)<14)p.y+=12;}if(hold(a)==='travel')travel++;if(hold(b)==='shot')shots++;}
 assert.ok(travel>5,'travel '+travel);assert.ok(shots>5,'shots '+shots);
});
test('teams use screens and skip passes, bodies meet at the rim, and most of that is not a foul',()=>{
 const count={};for(let seed=1;seed<=6;seed++){const s=C.simCourt(C.createCourt({you:five(85),cpu:five(85),full:true,timed:{quarters:4,length:300},random:seeded(seed*5)}));for(const e of s.events){count[e.kind]=(count[e.kind]||0)+1;if(e.kind==='pass'&&e.skip)count.skip=(count.skip||0)+1;if(e.kind==='foul'&&e.why==='shot')count.shotFoul=(count.shotFoul||0)+1;}}
 assert.ok(count.pick>90,'picks '+count.pick);assert.ok(count.screened>30,'used '+count.screened);assert.ok(count.skip>60,'skips '+count.skip);assert.ok(count.contact>40&&count.contact>count.shotFoul*1.5,'contact '+count.contact+' fouls '+count.shotFoul);
});
test('free throws are shot at the basket the shooter attacks, from the line, after everybody has walked there',()=>{
 let lines=0;for(let seed=1;seed<=10;seed++){const s=C.createCourt({you:five(85),cpu:five(85),full:true,tune:{foul:3},random:seeded(seed)});let last=null;for(let i=0;i<60*150&&s.phase!=='over';i++){C.stepCourt(s,1/60,null);const now=s.P.map(p=>C.worldOf(s,p));if(s.phase==='ft'&&last)now.forEach((q,k)=>assert.ok(Math.hypot(q.x-last[k].x,q.y-last[k].y)<.7,'nobody slides to the line'));last=now;const e=s.events.at(-1);if(e?.kind==='shot'&&e.shot==='free'&&s.phase==='ft'){const p=s.P[e.p],at=C.worldOf(s,p);lines++;assert.ok(Math.abs(at.x-25)<1.5&&Math.abs((p.side==='you'?at.y:94-at.y)-19.6)<1.6,JSON.stringify(at));}}}
 assert.ok(lines>5);
});
test('a steal ends the shot: no release, no meter, and a button still held down does nothing until it comes up',()=>{
 for(const kind of ['jump','fade','layup','dunk','euro','floater','hook','turn'])for(const mine of [true,false]){
  const s=C.createCourt({you:five(85),cpu:five(85),random:seeded(4),first:mine?'you':'cpu',pvp:mine,tune:{steal:20,foul:0}});for(let i=0;i<600&&s.phase!=='live';i++)C.stepCourt(s,1/60,{});assert.equal(s.phase,'live');
  const h=s.P[s.ball.h],d=s.P.find(p=>p.side!==h.side);for(const p of s.P)if(p!==h&&p!==d){p.x=p.side==='you'?5:45;p.y=40;}h.x=25;h.y=20;d.x=25;d.y=17.5;d.cool=d.stun=d.air=0;h.shot={kind,t:.1,dur:.6,by:mine?'you':'ai',goal:1};
  s[mine?'ctrl2':'ctrl']=d.id;const from=s.events.length;let got=false;
  for(let i=0;i<40&&!got;i++){C.stepCourt(s,1/60,mine?{shoot:true}:{steal:true,shoot:true},mine?{steal:true}:null);got=s.events.slice(from).some(e=>e.kind==='steal');h.x=25;h.y=20;}
  assert.ok(got,kind+' was never stolen');assert.equal(s.P.filter(p=>p.shot).length,0,kind+': somebody is still shooting');assert.equal(s.ball.h,d.id);
  const after=s.events.length;for(let i=0;i<20;i++)C.stepCourt(s,1/60,mine?{shoot:true}:{shoot:true});
  assert.ok(!s.events.slice(after).some(e=>e.kind==='shot'&&e.p===h.id),kind+': the ball left the wrong hands');if(!mine)assert.ok(!s.events.slice(after).some(e=>e.kind==='gather'&&e.p===d.id),kind+': the steal turned straight into a shot');
 }
});
test('weight: a big man takes longer to get going and to stop, and the lighter one feels a collision more',()=>{
 const run=index=>{const s=C.createCourt({you:five(85),cpu:five(85),random:seeded(4)});let n=0;while(s.phase!=='live'&&n++<900)C.stepCourt(s,1/60,{});const p=s.P[index];s[p.side==='you'?'ctrl':'ctrl2']=index;s.P.forEach((q,i)=>{if(i!==index){q.x=2+i;q.y=45;}});p.x=25;p.y=30;p.vx=p.vy=0;let up=0,most=0;for(let i=0;i<40;i++){C.stepCourt(s,1/60,{x:0,y:-1});most=Math.max(most,Math.hypot(p.vx,p.vy));if(most<8)up++;}return {up,p};};
 const guard=run(0),center=run(4);assert.ok(center.up>=guard.up,center.up+' and '+guard.up);assert.ok(guard.up<=16,'he still answers the stick right away: '+guard.up+' steps');
 const s=C.createCourt({you:five(85),cpu:five(85),random:seeded(8)});let hits=0,right=0;for(let n=0;n<9000&&s.phase!=='over';n++){C.stepCourt(s,1/60,{x:Math.sin(n/30),y:Math.cos(n/41),sprint:true});const hit=s.P.filter(p=>p.jolt&&p.felt===s.t);if(hit.length===2){hits++;const [a,b]=hit;assert.ok(Number.isFinite(a.jolt.x+b.jolt.y));right++;}}
 assert.ok(hits>3&&right===hits,'bodies meet '+hits+' times');
});
test('a whistle stops everybody: a pass thrown in the same moment as the foul never leaves his hands',()=>{
 let trips=0;for(let seed=1;seed<=140;seed++){const s=C.createCourt({you:five(85),cpu:five(85),full:true,real:true,pvp:true,first:'cpu',random:seeded(seed)});let n=0;while(s.phase!=='live'&&n++<900)C.stepCourt(s,1/60,{},{});const h=C.holder(s);if(!h||s.side!=='cpu')continue;
  s.fouls.you=s.fouls.cpu=9;s.ctrl2=h.id;const d=s.P[s.ctrl],mate=s.P.find(p=>p.side==='cpu'&&p!==h);d.x=h.x;d.y=h.y-2.2;C.stepCourt(s,1/60,{steal:true},{passTo:mate.id+1});if(s.phase!=='ft')continue;
  trips++;assert.equal(s.ball.s,'held');assert.equal(s.ball.h,s.ft.p);n=0;while(s.phase==='ft'&&n++<2400)C.stepCourt(s,1/60,{},{});assert.notEqual(s.phase,'ft','the game goes on');}
 assert.ok(trips>5,trips+' trips');
});
