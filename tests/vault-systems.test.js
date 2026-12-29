import test from 'node:test';import assert from 'node:assert/strict';
import * as R from '../src/lib/myteamRules.js';import * as V from '../src/lib/vaultSystems.js';
import {fameOf} from '../src/lib/fame.js';import {skillsOf} from '../src/lib/court.js';import {franchiseOf} from '../src/lib/cardLibrary.js';
import {library,seeded} from './library.js';
const card=id=>library.byId.get(id),best=key=>[...library.people.get(key)].sort((a,b)=>b.ovr-a.ovr)[0],own=(list,extra={})=>list.map((c,i)=>({...c,id:'c'+i,...extra}));
const order=[...library.people.values()].map(list=>list[0]).sort((a,b)=>fameOf(library,b)-fameOf(library,a)),place=new Map(order.map((c,i)=>[c.player.id,i]));
test('names people know come out of packs far more, and nobody is impossible',()=>{
 for(const c of library.list){const f=fameOf(library,c);assert.ok(f>=0&&f<=1);}
 for(const [star,niche] of [['lebronjames','moochienorris'],['stephencurry','sedalethreatt'],['michaeljordan','judbuechler']])assert.ok(fameOf(library,best(star))>fameOf(library,best(niche))+.3,star);
 const random=seeded(21);let n=0,top=0,deep=0;for(let i=0;i<2500;i++)for(const c of R.openVaultPack(library,'tipoff',{random})){n++;const at=place.get(c.player.id);if(at<200)top++;if(at>=1000)deep++;}
 assert.ok(top/n>.42,'top '+top/n);assert.ok(deep/n<.13&&deep>0,'deep '+deep/n);
});
test('headliners and icons only hold big names',()=>{const random=seeded(2);for(let i=0;i<60;i++){for(const c of R.openVaultPack(library,'headliners',{random}))assert.ok(fameOf(library,c)>=.5);for(const c of R.openVaultPack(library,'icons',{random}))assert.ok(!library.active.has(c.player.id));}});
test('real teammates share one team and one season',()=>{const random=seeded(8);for(let i=0;i<80;i++){const cards=R.openVaultPack(library,'realteammates',{random});assert.equal(cards.length,3);assert.equal(new Set(cards.map(c=>c.player.team+c.player.season)).size,1);assert.ok(R.rarityRank(cards[0].rarity)>=R.rarityRank('CRIMSON'));assert.equal(V.matesIn(library,cards).length,3);}});
test('cards level up by playing, and the rating never changes',()=>{
 assert.deepEqual([0,149,150,400,800,1500,9999].map(V.levelFor),[1,1,2,3,4,5,5]);assert.equal(V.levelBar(275).share,.5);assert.equal(V.levelBar(5000).share,1);
 assert.ok(V.xpFor({pts:20,reb:5,ast:5,stl:1,blk:0},true)>V.xpFor({pts:20,reb:5,ast:5,stl:1,blk:0},false));
 const c=card('stephencurry-2016'),[raw]=V.readyLineup(library,[c]),[grown]=V.readyLineup(library,[c],{xp:{[c.v]:900}}),[other]=V.readyLineup(library,[c],{xp:{[c.v]:900},perks:{[c.v]:[1,1,1]}});
 assert.deepEqual(raw.boosts,{});assert.equal(grown.ovr,c.ovr);const role=card(library.people.get('stevekerr')[0].v),a=skillsOf(role),b=skillsOf({...role,boosts:{three:3,drive:4,defense:4}});assert.equal(b.three,Math.min(108,a.three+3));assert.equal(b.finish,a.finish+4);assert.equal(b.defense,a.defense+4);
 assert.deepEqual(grown.boosts,{three:3,mid:2,pass:4,handle:3,speed:4});assert.deepEqual(other.boosts,{drive:4,rebound:4,steal:3,defense:4,block:3});
});
test('running mates are real teammates only, and the help is capped',()=>{
 const [mj,pip,rod,lbj]=['michaeljordan','scottiepippen','dennisrodman','lebronjames'].map(best);assert.ok(V.playedTogether(library,mj,pip)>=5);assert.equal(V.playedTogether(library,mj,lbj),0);assert.equal(V.playedTogether(library,mj,library.people.get('michaeljordan')[0]),0);
 const kerr=best('stevekerr'),line=V.readyLineup(library,[mj,pip,rod,kerr,lbj]);assert.equal(line[0].boosts.three,4,'three mates still give two');assert.equal(line[4].boosts.three,undefined);
});
test('a trade never touches lineup, locked or foil cards, and uses duplicates first',()=>{
 const gold=library.list.filter(c=>c.rarity==='BRASS').slice(0,7),cards=own([...gold,gold[3]]);cards[0].series='clamps';const keep=new Set(['c1']),fill=V.fillTrade(cards,[{min:'BRASS',count:5}],{keep});
 assert.ok(fill.ready);assert.ok(!fill.cards.some(c=>c.id==='c0'||c.id==='c1'));assert.equal(new Set(fill.cards.map(c=>c.id)).size,5);assert.ok(fill.cards.filter(c=>c.v===gold[3].v).length>=1);
 const skipped=V.fillTrade(cards,[{min:'BRASS',count:5}],{keep,skip:new Set([fill.cards[0].id])});assert.ok(!skipped.cards.some(c=>c.id===fill.cards[0].id));assert.equal(V.fillTrade(cards,[{min:'CRIMSON',count:1}],{keep}).ready,false);
 for(const trade of V.TRADES){const list=V.tradeChoices(library,trade.gets,{random:seeded(3)});assert.equal(list.length,3);assert.equal(new Set(list.map(c=>c.player.id)).size,3);assert.ok(list.every(c=>c.rarity===trade.gets));}
});
test('three deals a week, the same for everyone, and each can be paid',()=>{
 for(let w=0;w<60;w++){const now=Date.UTC(2026,11,28,12)+w*7*864e5,deals=V.dealsFor(library,now);assert.deepEqual(deals,V.dealsFor(library,now+864e5*2));assert.equal(new Set(deals.map(d=>d.card.player.id)).size,3);
  for(const deal of deals){assert.ok(fameOf(library,deal.card)>.55);const cards=own(deal.needs.flatMap(need=>library.list.filter(c=>R.rarityRank(c.rarity)>=R.rarityRank(need.min)&&(!need.club||franchiseOf(c.player.team)===need.club)).slice(0,need.count+2)));assert.ok(V.fillTrade(cards,deal.needs).ready,deal.card.v);}}
 const monday=Date.UTC(2026,11,28,5);assert.equal(V.weekOf(monday)-V.weekOf(monday-1),1);assert.equal(V.weekEnds(monday),monday+7*864e5);
});
test('every set can be finished and only gives packs that exist',()=>{
 const sets=V.setsFor(library,library.list.map(c=>({...c,series:undefined})).concat(Object.keys(R.SERIES).map(series=>({...library.list[0],series}))));assert.equal(sets.length,37);
 for(const set of sets){assert.ok(set.have>=set.steps.at(-1)[0],set.id+' '+set.have);assert.ok(set.steps.every(([,pack])=>R.PACK_TYPES[pack]),set.id);assert.ok(V.setReady(set,2));assert.ok(!V.setReady(set,3));}
 assert.ok(V.setsFor(library,[]).every(set=>set.have===0&&!V.setReady(set)));for(const set of sets.filter(s=>s.kind==='team'))assert.equal(set.list.length,10);
});
test('the deal of the day is steady for a day and never a way to print money',()=>{
 const now=Date.UTC(2026,11,28,12);assert.equal(V.dealOfDay(now),V.dealOfDay(now+36e5));assert.ok(new Set(Array.from({length:40},(_,i)=>V.dealOfDay(now+i*864e5))).size>12);
 const random=seeded(4);for(const pack of Object.values(R.PACK_TYPES).filter(p=>p.cost>=1400&&p.cost<=9000)){let back=0;for(let i=0;i<300;i++){const cards=R.openVaultPack(library,pack.id,{random}).map(c=>R.sellCardValue(c.ovr));back+=pack.pick?Math.max(...cards):cards.reduce((a,b)=>a+b,0);}assert.ok(back/300<pack.cost*(1-V.DEAL_OFF),pack.id+' '+back/300/pack.cost);}
});
