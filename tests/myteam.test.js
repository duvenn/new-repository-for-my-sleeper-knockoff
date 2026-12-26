import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ratingOf,rarityOf,fitsPosition,packTierForRoll,PACK_TYPES,rarityBounds,assignCardToLineup,
  canSellCard,sellCardValue,packCostFor,buildEditionPool,cardKey,cardRating,drawPack,boostOdds,perfectChance
} from '../src/lib/myteamRules.js';

test('player ratings are normalized to the 55–99 card scale',()=>{
  assert.equal(ratingOf({overall:96}),96);
  assert.equal(ratingOf({stats:{overall:85}}),85);
  assert.equal(ratingOf({overall:140}),99);
  assert.equal(ratingOf({overall:10}),55);
});

test('card rarity boundaries create a five-tier collection ladder',()=>{
  assert.equal(rarityOf(99),'GALAXY');
  assert.equal(rarityOf(95),'GALAXY');
  assert.equal(rarityOf(94),'DIAMOND');
  assert.equal(rarityOf(90),'DIAMOND');
  assert.equal(rarityOf(89),'GOLD');
  assert.equal(rarityOf(80),'GOLD');
  assert.equal(rarityOf(79),'SILVER');
  assert.equal(rarityOf(70),'SILVER');
  assert.equal(rarityOf(69),'BRONZE');
  assert.deepEqual(rarityBounds('GALAXY'),[95,99]);
  assert.deepEqual(rarityBounds('BRONZE'),[55,69]);
});

test('pack market prices, card counts and base odds are consistent',()=>{
  // The first thirteen packs keep the price and size they launched with.
  const launch={scouting:[250,3],pro:[750,5],elite:[1500,5],christmas:[1800,5],newyears:[2200,6],backcourt:[900,4],frontcourt:[900,4],galaxy:[4000,3],christmascheer:[5000,7],newyearspecial:[6500,7],startingfive:[2500,5],primetime:[3000,4],perfect99:[12000,1]};
  for(const [id,[cost,count]] of Object.entries(launch))assert.deepEqual([PACK_TYPES[id].cost,PACK_TYPES[id].count],[cost,count],id);
  for(const pack of Object.values(PACK_TYPES)){
    assert.equal(Object.values(pack.odds).reduce((sum,value)=>sum+value,0),100);
    assert.equal(Object.values(pack.guarantee.odds).reduce((sum,value)=>sum+value,0),100);
  }
});

test('Scouting, Pro and Elite packs apply their advertised guaranteed-card floors',()=>{
  assert.equal(packTierForRoll(0,'scouting',true),'GALAXY');
  assert.equal(packTierForRoll(.02,'scouting',true),'DIAMOND');
  assert.equal(packTierForRoll(.1,'scouting',true),'GOLD');
  assert.equal(packTierForRoll(.31,'scouting',true),'SILVER');

  assert.equal(packTierForRoll(0,'pro',true),'GALAXY');
  assert.equal(packTierForRoll(.1,'pro',true),'DIAMOND');
  assert.equal(packTierForRoll(.3,'pro',true),'GOLD');

  assert.equal(packTierForRoll(0,'elite',true),'GALAXY');
  assert.equal(packTierForRoll(.3,'elite',true),'DIAMOND');
});

test('normal pack cards follow the published Pro odds boundaries',()=>{
  assert.equal(packTierForRoll(0,'pro'),'GALAXY');
  assert.equal(packTierForRoll(.03,'pro'),'DIAMOND');
  assert.equal(packTierForRoll(.11,'pro'),'GOLD');
  assert.equal(packTierForRoll(.31,'pro'),'SILVER');
  assert.equal(packTierForRoll(.7,'pro'),'BRONZE');
});

test('lineup slots only accept eligible player positions',()=>{
  assert.equal(fitsPosition({position:'PG'},'PG'),true);
  assert.equal(fitsPosition({position:'G'},'SG'),true);
  assert.equal(fitsPosition({position:'C'},'PF'),true);
  assert.equal(fitsPosition({position:'C'},'PG'),false);
  assert.equal(fitsPosition({position:'SF'},'C'),false);
});

test('a lineup card is removed from its previous slot when reassigned',()=>{
  const next=assignCardToLineup({PG:'card-a',SG:'card-b',SF:null},'card-a','SG');
  assert.equal(next.PG,null);
  assert.equal(next.SG,'card-a');
  assert.equal(canSellCard('card-a',next),false);
  assert.equal(canSellCard('card-b',next),true);
});

test('card sale values scale with overall rating and respect the minimum',()=>{
  assert.equal(sellCardValue(95),380);
  assert.equal(sellCardValue(70),280);
  assert.equal(sellCardValue(40),220);
});


test('Christmas and New Year packs expose themed balanced odds and their guaranteed floors',()=>{
  assert.equal(PACK_TYPES.christmas.theme,'christmas');
  assert.equal(PACK_TYPES.newyears.theme,'newyears');
  assert.equal(packTierForRoll(0,'christmas',true),'GALAXY');
  assert.equal(packTierForRoll(.15,'christmas',true),'DIAMOND');
  assert.equal(packTierForRoll(.5,'christmas',true),'GOLD');
  assert.equal(packTierForRoll(0,'newyears',true),'GALAXY');
  assert.equal(packTierForRoll(.5,'newyears',true),'DIAMOND');
  for(const pack of [PACK_TYPES.christmas,PACK_TYPES.newyears]){
    assert.equal(Object.values(pack.odds).reduce((sum,value)=>sum+value,0),100);
    assert.equal(Object.values(pack.guarantee.odds).reduce((sum,value)=>sum+value,0),100);
  }
});

test('private beta MyTeam packs are free but public catalog pricing stays intact',()=>{
  for(const packId of Object.keys(PACK_TYPES)){
    assert.equal(packCostFor(packId,'developer'),0);
    assert.equal(packCostFor(packId,'tester'),0);
    assert.equal(packCostFor(packId,'public'),PACK_TYPES[packId].cost);
  }
});

// Mirrors production: 530 players, nobody rated above 88.
const livePool=Array.from({length:530},(_,i)=>({id:'p'+i,name:'Player '+i,position:['PG','SG','SF','PF','C'][i%5],overall:i<15?88-Math.floor(i/2):i<93?79-Math.floor((i-15)/8):Math.max(59,69-Math.floor((i-93)/40))}));

test('every rarity can be pulled even though no live player is rated 90+',()=>{
  const editions=buildEditionPool(livePool);
  for(const [tier,cards] of Object.entries(editions)){
    assert.ok(cards.length>=5,tier+' has cards');
    for(const card of cards)assert.equal(rarityOf(card.ovr),tier);
  }
});

test('packs always honour their guarantee and never repeat a player',()=>{
  const order=['BRONZE','SILVER','GOLD','DIAMOND','GALAXY'];
  for(const [id,pack] of Object.entries(PACK_TYPES))for(let n=0;n<300;n++){
    const cards=drawPack(livePool,id);
    assert.equal(cards.length,pack.count);
    assert.ok(order.indexOf(cards[0].rarity)>=order.indexOf(pack.guarantee.min),id+' guarantee');
    assert.equal(new Set(cards.map(card=>card.player.id)).size,cards.length);
    for(const card of cards){
      assert.equal(rarityOf(card.ovr),card.rarity);
      if(pack.positions)assert.ok(pack.positions.includes(card.player.position));
    }
  }
});

test('pulled rarities match the published odds',()=>{
  const tally={};let total=0;
  for(let n=0;n<6000;n++)for(const card of drawPack(livePool,'pro').slice(1)){tally[card.rarity]=(tally[card.rarity]||0)+1;total++;}
  for(const [tier,odds] of Object.entries(PACK_TYPES.pro.odds))assert.ok(Math.abs(tally[tier]/total*100-odds)<1.5,tier);
});

test('duplicates are tracked per edition and old cards keep their player rating',()=>{
  const first=drawPack(livePool,'pro',{random:()=>0});
  const owned=new Set(first.map(card=>cardKey({name:card.player.name,id:'other-id'},card.rarity)));
  assert.ok(drawPack(livePool,'pro',{random:()=>0,owned}).every(card=>card.isDuplicate));
  assert.equal(cardRating({player:{overall:84}}),84);
  assert.equal(cardRating({player:{overall:84},ovr:97}),97);
});

test('99 OVR cards come out at the published rate from any Galaxy player',()=>{
  let galaxy=0,perfect=0;const names=new Set();
  for(let n=0;n<5000;n++)for(const card of drawPack(livePool,'galaxy'))if(card.rarity==='GALAXY'){galaxy++;if(card.ovr===99){perfect++;names.add(card.player.id);}}
  assert.ok(Math.abs(perfect/galaxy-perfectChance('galaxy'))<.05);
  assert.ok(names.size>30,'many different players can be a 99');
  for(let n=0;n<200;n++)assert.equal(drawPack(livePool,'perfect99')[0].ovr,99);
});
test('Starting Five gives one card for each position',()=>{
  for(let n=0;n<200;n++)assert.deepEqual(drawPack(livePool,'startingfive').map(card=>card.player.position),['PG','SG','SF','PF','C']);
});
test('boosted odds raise the top tiers and still add up to 100',()=>{
  for(const pack of Object.values(PACK_TYPES))for(const boost of [1,1.5,2,3,5,99])for(const odds of [pack.odds,pack.guarantee.odds]){
    const next=boostOdds(odds,boost);
    assert.ok(Math.abs(Object.values(next).reduce((a,b)=>a+b,0)-100)<.01,pack.id+' x'+boost);
    assert.ok(Object.values(next).every(value=>value>=0));
    assert.ok(next.GALAXY>=odds.GALAXY);
  }
  assert.equal(boostOdds(PACK_TYPES.pro.odds,2).GALAXY,4);
});
