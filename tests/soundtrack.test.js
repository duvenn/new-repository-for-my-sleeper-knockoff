import test from 'node:test';import assert from 'node:assert/strict';
import {SOUNDTRACK_SIZE,onSoundtrack,songKey,soundtrackOf} from '../src/data/soundtrack.js';
test('soundtrack songs are found by name, whatever number or copy mark the file has',()=>{
 assert.equal(SOUNDTRACK_SIZE,42);
 for(const name of ['144. Nettspend - Perc Soda.mp3','Nettspend - Perc Soda.m4a','7. nettspend - perc soda (1).mp3','160. ㅤ - birkin (xaviersobased) (prod Xav+sqvd).mp3',"146. SRT MUSIC - Glokk40Spaz - Picking Up Daisy's (prod. Four3va & Holliewood).mp3"])assert.ok(onSoundtrack({fileName:name}),name);
 assert.ok(!onSoundtrack({fileName:'Someone Else - Perc Soda Remix.mp3'}));assert.ok(!onSoundtrack({}));
 const list=[{id:1,fileName:'34. DJ PHAT - Che - Paint [Prod Hitec & swish] [@DJPHATTT EXCLUSIVE] (1).mp3'},{id:2,fileName:'34. DJ PHAT - Che - Paint [Prod Hitec & swish] [@DJPHATTT EXCLUSIVE].mp3'},{id:3,fileName:'x.mp3'}];assert.deepEqual(soundtrackOf(list).map(t=>t.id),[1],'the same song twice is listed once');assert.equal(songKey(null),'');
});
