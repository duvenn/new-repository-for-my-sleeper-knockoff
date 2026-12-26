import test from 'node:test';import assert from 'node:assert/strict';
import {SCENES,sceneFor,scenesFor} from '../src/lib/packScenes.js';import {RARITY_ORDER,rarityRank} from '../src/lib/rarity.js';
const card=(rarity,season=2010)=>({rarity,player:{season}});
test('every rarity from Gold up has its own scene, and the clues always come before the card',()=>{
 const scenes=RARITY_ORDER.map((name,i)=>sceneFor(card(name),i));assert.deepEqual(scenes.slice(0,2),[null,null]);assert.equal(new Set(scenes.slice(2)).size,8,'no two rarities share one');assert.equal(sceneFor(card('DIAMOND',1965),7),'film');assert.equal(sceneFor(card('SUPERNOVA',1965),9),'lights');
 for(const id of [...scenes.slice(2),'film']){const scene=SCENES[id];assert.ok(scene,id);assert.equal(scene.beats.length,3,id);const order=[0,...scene.beats,scene.end];for(let i=1;i<order.length;i++)assert.ok(order[i]>order[i-1],id);assert.ok(scene.sounds.every(([at],i,list)=>at<=scene.end&&(!i||at>=list[i-1][0])),id);}
});
test('a big pack plays each scene once, except for Diamond and up',()=>{
 const pack=['SILVER','GOLD','GOLD','RUBY','RUBY','DIAMOND','DIAMOND'].map(name=>card(name));assert.deepEqual(scenesFor(pack,c=>rarityRank(c.rarity)),[null,null,'clock',null,'fire','banners','banners']);
});
