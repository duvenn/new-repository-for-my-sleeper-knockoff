import test from 'node:test';
import assert from 'node:assert/strict';
import {fakePool} from './pool.js';
import {fromPool} from '../src/lib/gm/people.js';
import {blend,curve,formKey,fromOldScale,pastLevel} from '../src/lib/gm/form.js';
import {bestOffers,findOffers,judgeTrade,offerSearch,rosterOf} from '../src/lib/gm/market.js';
import * as S from '../src/lib/gm/season.js';
const pool=fakePool();

test('ratings lean on the last three seasons, so a slow start does not sink a star',()=>{
 assert.equal(formKey('Jimmy Butler III'),formKey('Jimmy Butler'));assert.equal(formKey('Nikola Jokić'),'nikolajokic');
 assert.ok(pastLevel('Nikola Jokic')>94&&pastLevel('Stephen Curry')>88);assert.equal(pastLevel('Nobody Atall'),null);
 const base={position:'PG',team:'GSW',age:30,stats:{gamesPlayed:10,minutes:20,ppg:6,rpg:2,apg:2,statsAvailable:true}},people=fromPool([...pool,{...base,id:'slow',name:'Stephen Curry'},{...base,id:'nobody',name:'Nobody Atall'},{...base,id:'out',name:'Nikola Jokic',stats:{}}]);
 assert.ok(people.slow.overall>=people.nobody.overall+10,'a star in a slump is still a star');assert.ok(people.out.overall>=93,'a star who has not played yet is not a rookie');
 assert.ok(blend(97,10,80,30)<blend(97,70,80,30),'a hot start counts for more the longer it lasts');assert.ok(blend(90,30,80,20)>blend(90,30,80,30),'and sooner for young players');
});
test('the scale looks like a 2K roster',()=>{
 assert.ok(curve(0)>97&&curve(0)<98);assert.ok(Math.round(curve(20))>=89&&Math.round(curve(45))===85&&Math.round(curve(100))===81);let last=99;for(let i=0;i<640;i+=5){assert.ok(curve(i)<=last);last=curve(i);}
 let prev=0;for(let v=50;v<=99;v++){const x=fromOldScale(v);assert.ok(x>=prev&&x<=99,'moving to the new scale keeps the order at '+v);prev=x;}
});
test('looking for offers is quick, and finds the same deals one team at a time',()=>{
 const s=S.createLeague(pool,'LAL',{seed:'offers'}),mine=rosterOf(s,'LAL');
 for(const p of [mine[0],mine[3],mine[8]]){const t=performance.now(),list=findOffers(s,p.id);assert.ok(performance.now()-t<1500,'one search took '+Math.round(performance.now()-t)+' ms');
  const steps=[...offerSearch(s,p.id)];assert.equal(steps.length,29);assert.deepEqual(bestOffers(steps.map(x=>x.offer)).map(o=>o.code),list.map(o=>o.code));
  for(const o of list){assert.ok(judgeTrade(s,'LAL',o.code,o.give,o.take).ok,'every offer can really be accepted');assert.deepEqual(o.give.players,[p.id]);}}
 assert.ok(mine.slice(0,9).some(p=>findOffers(s,p.id).length));
});
test('an older save moves to the new ratings once, and keeps what you did',()=>{
 let s=S.createLeague(pool,'BOS',{seed:'old'});const me=rosterOf(s,'BOS'),kid=me.find(p=>p.age<=24&&p.potential>p.overall+3)||me[5];
 s={...s,build:17,people:Object.fromEntries(Object.entries(s.people).map(([id,p])=>[id,{...p,overall:Math.max(50,p.overall-3)}])),training:{[kid.id]:{week:'x',progress:20,count:6,focus:'Shooting'}},wins:{BOS:9},trust:77};
 const next=S.refresh(s,pool);assert.notEqual(next,s);assert.equal(next.trust,77);assert.equal(next.wins.BOS,9);assert.ok(next.people[kid.id].overall>=fromPool(pool)[kid.id].overall+1,'training still counts');
 assert.equal(next.people[me[0].id].overall,fromPool(pool)[me[0].id].overall);assert.equal(S.refresh(next,pool),next,'only once');
 const later=S.refresh({...s,season:2028,build:17},pool),order=o=>Object.values(o.people).filter(p=>!p.created).sort((a,b)=>b.overall-a.overall||a.id.localeCompare(b.id)).map(p=>p.overall);const list=order(later);assert.ok(list[0]<=99&&list.at(-1)>=50);
 const a=Object.values(s.people),pairs=a.slice(0,60);for(let i=1;i<pairs.length;i++)if(pairs[i-1].overall>pairs[i].overall)assert.ok(later.people[pairs[i-1].id].overall>=later.people[pairs[i].id].overall,'nobody passes anybody');
});
test('no player takes every shot, even on a thin team',()=>{
 let s=S.createLeague(pool,'LAL',{seed:'share'});const stars=Object.values(s.people).sort((a,b)=>b.overall-a.overall).slice(0,1),people={...s.people};for(const p of rosterOf(s,stars[0].team))if(p.id!==stars[0].id)people[p.id]={...p,fit:{...p.fit,use:.25}};
 s=S.advance({...s,people},30);const row=s.stats[stars[0].id];assert.ok(row.pts/row.gp<44,'he averaged '+(row.pts/row.gp).toFixed(1));
});
