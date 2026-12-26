import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ratingOf,rarityOf,fitsPosition,packTierForRoll,PACK_TYPES,rarityBounds,assignCardToLineup,
  canSellCard,sellCardValue
} from '../src/lib/myteamRules.js';

test('player ratings are normalized to the 55–99 card scale',()=>{
  assert.equal(ratingOf({overall:96}),96);
  assert.equal(ratingOf({stats:{overall:85}}),85);
  assert.equal(ratingOf({overall:140}),99);
  assert.equal(ratingOf({overall:10}),65);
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
  assert.deepEqual(Object.values(PACK_TYPES).map(pack=>pack.cost),[250,750,1500]);
  assert.deepEqual(Object.values(PACK_TYPES).map(pack=>pack.count),[3,5,5]);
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

test('pack rarity odds have exact tier boundaries and first-card guarantee',()=>{
  assert.equal(packTierForRoll(0,true),'DIAMOND');
  assert.equal(packTierForRoll(.2499,true),'DIAMOND');
  assert.equal(packTierForRoll(.25,true),'GOLD');
  assert.equal(packTierForRoll(0),'DIAMOND');
  assert.equal(packTierForRoll(.06),'GOLD');
  assert.equal(packTierForRoll(.22),'SILVER');
  assert.equal(packTierForRoll(.55),'BRONZE');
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
  assert.equal(sellCardValue(40),160);
});
