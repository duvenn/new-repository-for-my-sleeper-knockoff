import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ratingOf,rarityOf,fitsPosition,packTierForRoll,PACK_TYPES,rarityBounds,assignCardToLineup,
  canSellCard,sellCardValue,packCostFor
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
  assert.deepEqual(Object.values(PACK_TYPES).map(pack=>pack.cost),[250,750,1500,1800,2200]);
  assert.deepEqual(Object.values(PACK_TYPES).map(pack=>pack.count),[3,5,5,5,6]);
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
