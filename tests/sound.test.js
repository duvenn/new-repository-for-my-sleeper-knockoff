import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {SOUND_NAMES,setSoundPrefs,sfx,soundPrefs} from '../src/lib/sound.js';
test('sound never breaks the app where there is no audio, and the setting sticks to safe values',()=>{
 for(const name of [...SOUND_NAMES,'nope'])assert.doesNotThrow(()=>sfx(name));
 assert.equal(setSoundPrefs({volume:9}).volume<=1,true);assert.equal(setSoundPrefs({on:false}).on,false);assert.equal(soundPrefs().on,false);setSoundPrefs({on:true,volume:.6});
});
test('every sound the app asks for exists',()=>{
 const used=new Set();for(const dir of ['src','src/components','src/lib'])for(const file of fs.readdirSync(dir)){if(!/\.jsx?$/.test(file))continue;const text=fs.readFileSync(dir+'/'+file,'utf8');for(const m of text.matchAll(/\bsfx\('([a-z]+)'/g))used.add(m[1]);for(const m of text.matchAll(/data-sfx="([a-z]+)"/g))if(m[1]!=='none')used.add(m[1]);}
 assert.ok(used.size>15);for(const name of used)assert.ok(SOUND_NAMES.includes(name),name);
});
test('the drawn figures are gone for good',()=>{
 for(const dir of ['src','src/components','src/lib'])for(const file of fs.readdirSync(dir))if(/\.(jsx?|css)$/.test(file))assert.doesNotMatch(fs.readFileSync(dir+'/'+file,'utf8'),/athleteArt|MyTeamGame|athleteSvg/,file);
});
test('music stops once for a game and comes back once after it, even when the court is drawn again',async()=>{
 const heard=[],old=globalThis.window;globalThis.window={dispatchEvent:event=>heard.push(event.detail),addEventListener(){}};
 try{const {holdMusic,musicHeld}=await import('../src/lib/introSong.js'),wait=ms=>new Promise(done=>setTimeout(done,ms));
  let free=holdMusic();assert.equal(musicHeld(),true);free();free();free=holdMusic();await wait(450);assert.deepEqual(heard,[true]);const second=holdMusic();free();await wait(450);assert.deepEqual(heard,[true],'still one game on');second();await wait(450);assert.deepEqual(heard,[true,false]);assert.equal(musicHeld(),false);
 }finally{globalThis.window=old;}
});
