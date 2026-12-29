import test from 'node:test';import assert from 'node:assert/strict';
import {SCENES,sceneFor,scenesFor} from '../src/lib/packScenes.js';import {RARITY_ORDER,rarityRank} from '../src/lib/rarity.js';
const card=(rarity,season=2010)=>({rarity,player:{season}});
test('every rarity from Brass up has its own scene, and the clues always come before the card',()=>{
 const scenes=RARITY_ORDER.map((name,i)=>sceneFor(card(name),i));assert.deepEqual(scenes.slice(0,2),[null,null]);assert.equal(new Set(scenes.slice(2)).size,14,'no two rarities share one');assert.equal(sceneFor(card('GLACIER',1965),rarityRank('GLACIER')),'film');assert.equal(sceneFor(card('IMMORTAL',1965),rarityRank('IMMORTAL')),'throne');
 for(const id of [...scenes.slice(2),'film']){const scene=SCENES[id];assert.ok(scene,id);assert.equal(scene.beats.length,3,id);const order=[0,...scene.beats,scene.end];for(let i=1;i<order.length;i++)assert.ok(order[i]>order[i-1],id);assert.ok(scene.sounds.every(([at],i,list)=>at<=scene.end&&(!i||at>=list[i-1][0])),id);}
});
test('a big pack plays each scene once, except for the best ones',()=>{
 const pack=['STEEL','BRASS','BRASS','CRIMSON','CRIMSON','AURORA','AURORA'].map(name=>card(name));assert.deepEqual(scenesFor(pack,c=>rarityRank(c.rarity)),[null,null,'clock',null,'fire','aurora','aurora']);
});
