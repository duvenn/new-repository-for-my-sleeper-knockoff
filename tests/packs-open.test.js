import test from 'node:test';import assert from 'node:assert/strict';
import {SCENES,sceneFor} from '../src/lib/packScenes.js';
test('every good card gets a scene, and the clues always come before the card',()=>{
 const card=(rarity,series)=>({rarity,series});
 assert.equal(sceneFor(card('BRONZE'),70,0),null);assert.equal(sceneFor(card('SILVER'),76,1),null);assert.equal(sceneFor(card('GOLD'),84,2),'clock');assert.equal(sceneFor(card('DIAMOND'),92,3),'banners');assert.equal(sceneFor(card('GALAXY'),97,4),'glass');assert.equal(sceneFor(card('GALAXY'),99,4),'lights');assert.equal(sceneFor(card('GALAXY','legend'),99,4),'film');
 for(const [id,scene] of Object.entries(SCENES)){assert.equal(scene.beats.length,3,id);const order=[0,...scene.beats,scene.end];for(let i=1;i<order.length;i++)assert.ok(order[i]>order[i-1],id);assert.ok(scene.sounds.every(([at],i,list)=>at<=scene.end&&(!i||at>=list[i-1][0])),id);}
});
