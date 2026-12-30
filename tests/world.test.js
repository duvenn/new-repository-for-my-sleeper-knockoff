// The places you walk around in, and the people in them.
import test from 'node:test';import assert from 'node:assert/strict';
import {LONG,PLACES,RUN,WIDE,besideOf,cleanPark,courtOf,createWalker,crewFor,deskOf,lengthOf,middleOf,nearOf,onSlab,payFor,rankOf,repFor,settle,settlePark,spotsOf,stepWalker} from '../src/lib/places.js';
import {WORLDS,lightAt,worldTime} from '../src/lib/worldVenues.js';
import {cleanInfo,joinRoom,newCode,roomName} from '../src/lib/worldRoom.js';
import {cleanDesign,cleanEmotes,cleanWear,cleanYou,outfitOf} from '../src/lib/wear.js';
import {cardOf,cleanOwn,streetPlayer} from '../src/lib/street.js';
const TONE={paint:'#24545e',you:'#c57bff',cpu:'#ff7a4d',glow:'#4a5a72',fans:'#c57bff'};
test('every spot is off the court, beside its own team, and never on top of another one',()=>{
 for(const [name,P] of Object.entries(PLACES))for(const c of P.courts){if(c.contest)continue;for(const n of c.any?[1,2,3,4,5]:[c.each]){const list=spotsOf(c,n);assert.equal(list.length,n*2,name+' '+c.id);
  for(const s of list){assert.ok(!onSlab(c,s.x,s.y,1.5),c.id+' spot is off the floor');const [x0,y0,x1,y1]=P.bounds;assert.ok(s.x>x0&&s.x<x1&&s.y>y0&&s.y<y1,'and somewhere you can stand');for(const o of list)if(o!==s)assert.ok(Math.hypot(o.x-s.x,o.y-s.y)>4.3);for(const other of P.courts)if(other!==c)assert.ok(!onSlab(other,s.x,s.y,0));
   const near=nearOf(name,s.x,s.y,null,n);assert.equal(near?.kind,'spot');assert.deepEqual([near.court,near.team,near.k],[c.id,s.team,s.k]);}}}
 assert.ok(PLACES.park.courts.filter(c=>c.each===3).every(c=>lengthOf(c)===LONG),'threes are full court');
 // Your own court uses the same circles for every size.
 const home=PLACES.home.courts[0];assert.deepEqual(spotsOf(home,2).map(s=>[s.x,s.y]),spotsOf(home).filter(s=>s.k<2).map(s=>[s.x,s.y]));
});
test('you can walk from where you start to every court, door and tree, and never through one',()=>{
 for(const name of Object.keys(PLACES)){const place=WORLDS[name](TONE,{time:worldTime(new Date(2026,11,29,21)),light:true}),P=PLACES[name],solids=place.solids,goals=[...P.courts.map(c=>c.contest?deskOf(c):spotsOf(c)[0]),...(P.doors||[]),...(P.extras||[])];
  const free=(x,y)=>{const [a,b]=settle(name,x,y,{solids});return Math.hypot(a-x,b-y)<.2;};for(const c of P.courts)for(const s of c.contest?[deskOf(c)]:spotsOf(c))assert.ok(free(s.x,s.y),name+' '+c.id+' spot '+s.team+s.k+' is clear');for(const c of P.courts){const b=besideOf(c);assert.ok(free(b.x,b.y),name+' beside '+c.id);}
  // Flood fill on a two-foot grid, the way feet would.
  const key=(i,j)=>i+','+j,seen=new Set(),q=[[Math.round(P.spawn[0]/2),Math.round(P.spawn[1]/2)]];seen.add(key(...q[0]));while(q.length){const [i,j]=q.pop();for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const k=key(i+a,j+b);if(seen.has(k)||!free((i+a)*2,(j+b)*2))continue;seen.add(k);q.push([i+a,j+b]);}}
  for(const g of goals)assert.ok([[0,0],[1,0],[0,1],[1,1],[-1,0],[0,-1]].some(([a,b])=>seen.has(key(Math.round(g.x/2)+a,Math.round(g.y/2)+b))),name+' can reach '+(g.id||g.x+','+g.y));}
});
test('nobody walks onto a court with a game on it, and everybody can cross an empty one',()=>{
 const c=courtOf('park','main'),busy=new Set(['main']),go=set=>{const me=createWalker('park',()=>.5);Object.assign(me,{x:c.x+25,y:c.y+LONG+12});for(let i=0;i<60*6;i++)stepWalker(me,1/60,{x:0,y:-1,far:true},0,'park',{busy:set});return me;};
 const kept=go(busy);assert.ok(!onSlab(c,kept.x,kept.y,2),'stopped at the line');const crossed=go(new Set());assert.ok(crossed.y<c.y+40,'walked right on');
 const inside=settle('park',c.x+25,c.y+47,{busy});assert.ok(!onSlab(c,...inside,2),'and anybody standing there is moved off');
 const me=createWalker('park',()=>.5);for(let i=0;i<240;i++)stepWalker(me,1/60,{x:.6,y:.8,far:true},0,'park',{});assert.ok(Math.hypot(me.vx,me.vy)<=RUN+.1);assert.equal(nearOf('park',c.x+25,c.y+47,busy)?.kind,'busy');
});
test('the park is at least four times the size it was, and lit',()=>{const [a,b,c,d]=PLACES.park.bounds;assert.ok((c-a)*(d-b)>4*250*148);const night=WORLDS.park(TONE,{time:worldTime(new Date(2026,11,29,22))});assert.equal(night.snow,1);assert.equal(night.fall,1);assert.ok(night.bulbs.length/8>1500);const m=middleOf(courtOf('park','main'));assert.ok(lightAt(night,m.x,m.y)[0]>lightAt(night,-205,-190)[0]+.2,'courts are brighter than the woods');
 const july=WORLDS.park(TONE,{time:worldTime(new Date(2026,6,4,13))});assert.equal(july.snow,0);assert.equal(july.crowd.length,0,'nobody pretending to be a person');assert.equal(night.crowd.length,0);});
test('rep, streaks and pay',()=>{
 const main=courtOf('park','main'),one=courtOf('park','frost');let p=cleanPark({});for(let i=0;i<4;i++)p=settlePark(p,main,true).park;assert.equal(p.streak,4);assert.equal(p.best,4);p=settlePark(p,one,false).park;assert.equal(p.streak,4,'the streak only lives on the main court');p=settlePark(p,main,false).park;assert.equal(p.streak,0);assert.equal(p.best,4);assert.ok(repFor(main,true,3,6)>repFor(main,true,3,1),'real people are worth more');assert.ok(payFor(main,true,5)>payFor(main,true,0));assert.ok(crewFor(main,8,()=>.5).rating>crewFor(main,0,()=>.5).rating);assert.equal(rankOf(0).level,1);assert.equal(rankOf(1e6).next,null);
});
// A pretend server: everybody on the same name hears each other, a little late.
function server(){const rooms=new Map(),later=[];let now=0;const client=()=>({channel(name,o){const me=o.config.presence?.key,on=[],ch={name,on(k,x,f){on.push([k,x.event,f]);return ch;},subscribe(f){const r=rooms.get(name)||rooms.set(name,{who:new Map(),list:new Set()}).get(name);r.list.add(ch);f('SUBSCRIBED');return ch;},track(d){const r=rooms.get(name);r.who.set(me,[JSON.parse(JSON.stringify(d))]);for(const c of r.list)c.fire('presence','sync',{});},presenceState:()=>Object.fromEntries(rooms.get(name).who),send(m){const text=JSON.stringify(m.payload);for(const c of rooms.get(name).list)if(c!==ch)later.push({at:now+.05,run:()=>c.fire('broadcast',m.event,{payload:JSON.parse(text)})});sent[m.event]=(sent[m.event]||0)+1;},fire(k,e,d){for(const [a,b,f] of on)if(a===k&&b===e)f(d);},bye(){const r=rooms.get(name);r.list.delete(ch);r.who.delete(me);for(const c of r.list)c.fire('presence','sync',{});}};return ch;},removeChannel:ch=>ch.bye()});const sent={};return {client,sent,tick(dt){now+=dt;while(later.length&&later[0].at<=now)later.shift().run();}};}
const settleIn=()=>new Promise(r=>setTimeout(r,5));
async function people(n,extra={}){const net=server(),list=[];for(let i=0;i<n;i++){const got=[],asks=[],w=createWalker('park',()=>.5);w.x+=i*4;list.push({w,got,asks,room:joinRoom(net.client(),{room:'winter1',place:'park',userId:'user-'+i,info:{n:'P'+i,v:'c'+i,r:i*10,o:80+i},onGo:g=>got.push(g),onAsk:q=>asks.push(q),now:()=>1000+i*10+performance.now(),...extra})});}await settleIn();const run=(seconds,stick=()=>null)=>{for(let t=0;t<seconds;t+=1/60){net.tick(1/60);list.forEach((q,i)=>{if(q.gone)return;stepWalker(q.w,1/60,stick(i)||{x:0,y:0},0,'park',{});q.room.step(1/60,q.w,q.w.near);});}};return {net,list,run};}
test('people see each other where they really are, and standing still is free',async()=>{
 const {net,list:[a,b,c],run}=await people(3);run(1.5);for(const q of [a,b,c])assert.equal(q.room.others.size,2);const seen=(from,who)=>[...from.room.others.values()].find(o=>o.info.n===who);assert.equal(seen(a,'P1').info.o,81);
 const before=net.sent.w;run(6);assert.ok(net.sent.w-before<=3,'nobody moves, nobody talks: '+(net.sent.w-before));
 run(4,i=>i===1?{x:1,y:.2,far:true}:null);const o=seen(a,'P1');assert.ok(Math.hypot(o.x-b.w.x,o.y-b.w.y)<3.2,'close while running '+Math.hypot(o.x-b.w.x,o.y-b.w.y).toFixed(1));const walked=net.sent.w;run(4,i=>i===1?{x:1,y:0,far:true}:null);assert.ok((net.sent.w-walked)/4<3,'a straight run is about one message a second');run(1.5);assert.ok(Math.hypot(seen(c,'P1').x-b.w.x,seen(c,'P1').y-b.w.y)<.6,'and exact once he stops');
 b.gone=true;b.room.close();run(.5);assert.equal(a.room.others.size,1);
});
test('the first one on a court runs it, nobody shares a spot, and everybody on a spot gets in the game',async()=>{
 const {list:[a,b,c,d],run}=await people(4),court=courtOf('park','main'),at=spotsOf(court),stand=(q,s)=>Object.assign(q.w,{x:s.x,y:s.y,vx:0,vy:0});run(1);stand(a,at[0]);run(.4);stand(b,at[3]);run(.4);stand(c,at[0]);run(.6);
 for(const q of [a,b,c,d]){const claims=q.room.claimsAt('main');assert.equal(claims.size,2,'two spots taken');assert.equal(claims.get('you0').id,a.room.me,'the first one there keeps it');assert.equal(q.room.captainOf('main').id,a.room.me);}
 const seats=[{u:a.room.me,...a.room.info},null,null,{u:b.room.me,...b.room.info},null,null];a.room.start({id:'abc123',court:'main',seats,to:21});run(.3);assert.equal(b.got.length,1);assert.equal(b.got[0].host,a.room.me);assert.equal(b.got[0].to,21);assert.equal(c.got.length,0,'he wasn’t on a spot of his own');assert.equal(d.room.games.get('main').id,'abc123','everybody sees the court is busy');
 a.room.beat({id:'abc123',court:'main',seats,to:21},[7,4]);run(.2);assert.deepEqual(d.room.games.get('main').score,[7,4]);a.room.finish({id:'abc123',court:'main'});run(.2);assert.equal(d.room.games.size,0);
 // The one running it vanishes without a word: the court opens up by itself.
 b.room.start({id:'zzz999',court:'pine',seats,to:15});run(.2);assert.equal(d.room.games.size,1);run(11);assert.equal(d.room.games.size,0);
 d.room.ask(a.room.me,'home','k7p2m9');run(.2);assert.equal(a.asks[0].code,'k7p2m9');assert.equal(a.asks[0].from.info.n,'P3');assert.equal(b.asks.length,0);
});
test('nothing another device sends can break yours',async()=>{
 const junk=cleanInfo({n:'x'.repeat(500),v:{},r:'9e99',o:NaN,f:'no',w:7,own:'hi',hs:['a',99],hc:['red;url(x)']});assert.equal(junk.n.length,18);assert.ok(Number.isFinite(junk.r)&&Number.isFinite(junk.o));assert.deepEqual(junk.hc,['#5b2a86']);assert.ok(junk.hs.every(v=>v>=1&&v<=30));
 const wear=cleanWear({fit:'nope',top:'javascript:1',hat:'santa',shoe:'#12345g'});assert.equal(wear.fit,'kit');assert.equal(wear.top,'#17151c');assert.equal(wear.shoe,null);assert.equal(outfitOf(wear),null);assert.equal(cleanDesign({main:'blue'}),null);const kit=cleanDesign({main:'#112233',word:'<b>HI</b>',collar:'vee',pattern:'x'});assert.equal(kit.word,'bHIb');assert.equal(kit.collar,'vee');assert.equal(kit.pattern,'none');
 assert.deepEqual(cleanEmotes(['3',3,99,-1]).length,4);assert.equal(cleanYou({plate:'zzz'}).plate,'street');const own=cleanOwn({pos:'QB',sk:[1e9,'x'],look:{tall:9,cut:'<'}});assert.equal(own.pos,'SF');assert.equal(own.sk.length,10);assert.ok(own.sk.every(v=>v>=25&&v<=99));assert.ok(own.look.tall<=1.14);assert.ok(cardOf({o:'x',own:null}).skills.speed>0);
 assert.equal(roomName('H-k7 p2!m9xxxxxxxxxx'),'park:hk7p2m9xxxxx');assert.match(newCode(8),/^[a-z0-9]{8}$/);const s=streetPlayer(80,'C');assert.ok(s.o>=70&&s.own.pos==='C');
 const {net,list:[a,b],run}=await people(2);run(1);const ch=net.client().channel('park:winter1',{config:{presence:{key:'bad'}}});ch.subscribe(()=>{});for(const p of [{},{i:b.room.me,x:'NaN',y:{},s:['main',9,99,'x']},{i:'ghost',x:1,y:1},{c:5},{c:'main',g:'a',seats:'no'},null]){for(const e of ['w','c','q'])ch.send({event:e,payload:p});}run(1);for(const o of a.room.others.values())assert.ok(Number.isFinite(o.x+o.y));
});
