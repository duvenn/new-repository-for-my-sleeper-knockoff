import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';
import {SOUND_URL,looksLikeSoundCloud,playerSrc,soundFrom} from '../src/lib/soundcloud.js';
const answer=(inner,title='Courtside')=>({title,html:`<iframe width="100%" height="450" src="https://w.soundcloud.com/player/?visual=true&url=${encodeURIComponent(inner)}&show_artwork=true"></iframe>`});
test('a pasted SoundCloud link becomes one safe playlist address',()=>{
 for(const good of ['https://soundcloud.com/me/sets/courtside','https://on.soundcloud.com/AbC12','https://m.soundcloud.com/me/sets/x?si=1',' https://soundcloud.com/me/sets/x '])assert.ok(looksLikeSoundCloud(good),good);
 for(const bad of ['','soundcloud','http://soundcloud.com/x','https://soundcloud.com.evil.example/x','https://evil.example/soundcloud.com','javascript:alert(1)'])assert.ok(!looksLikeSoundCloud(bad),bad);
 assert.deepEqual(soundFrom(answer('https://api.soundcloud.com/playlists/123456')),{url:'https://api.soundcloud.com/playlists/123456',title:'Courtside'});
 assert.equal(soundFrom(answer('https://api.soundcloud.com/playlists/123?secret_token=s-AbC9')).url,'https://api.soundcloud.com/playlists/123?secret_token=s-AbC9');
 assert.equal(soundFrom(answer('https://evil.example/playlists/1')).url,'https://api.soundcloud.com/playlists/1','only the number is kept, never the host');
 for(const bad of [null,{},{html:'<p>'},answer('https://api.soundcloud.com/users/9'),answer('nope')])assert.equal(soundFrom(bad),null);
 assert.ok(playerSrc('https://api.soundcloud.com/playlists/1').startsWith('https://w.soundcloud.com/player/?url=https%3A%2F%2Fapi.soundcloud.com%2Fplaylists%2F1'));
});
test('the app and the database agree on what a soundtrack address is',()=>{
 const sql=fs.readFileSync(new URL('../supabase/migrations/20261226235500_shared_soundtrack.sql',import.meta.url),'utf8'),rule=new RegExp(/key = 'soundtrack' and value ~ '([^']+)'/.exec(sql)[1]);
 for(const value of ['https://api.soundcloud.com/playlists/1','https://api.soundcloud.com/tracks/9?secret_token=s-a','https://api.soundcloud.com/playlists/soundcloud%3Aplaylists%3A7','https://soundcloud.com/x','https://api.soundcloud.com/users/1','https://api.soundcloud.com/playlists/1"><script>',''])assert.equal(rule.test(value),SOUND_URL.test(value),value);
});
