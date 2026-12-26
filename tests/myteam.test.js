import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ratingOf,rarityOf,fitsPosition,packTierForRoll,assignCardToLineup,
  canSellCard,sellCardValue
} from '../src/lib/myteamRules.js';

test('player ratings are normalized to the 40–99 card scale',()=>{
  assert.equal(ratingOf({overall:96}),96);
  assert.equal(ratingOf({stats:{overall:85}}),85);
  assert.equal(ratingOf({overall:140}),99);
  assert.equal(ratingOf({overall:10}),40);
});

test('card rarity uses consistent rating boundaries',()=>{
  assert.equal(rarityOf(90),'DIAMOND');
  assert.equal(rarityOf(89),'GOLD');
  assert.equal(rarityOf(85),'GOLD');
  assert.equal(rarityOf(84),'SILVER');
  assert.equal(rarityOf(80),'SILVER');
  assert.equal(rarityOf(79),'BRONZE');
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
