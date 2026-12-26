import test from 'node:test';import assert from 'node:assert/strict';
import {judge} from '../src/lib/motion.js';
import {POSES,athleteSvg,cardAthlete,poseFor} from '../src/lib/athleteArt.js';
test('effects step down only when frames are really slow',()=>{
 assert.equal(judge(Array(30).fill(16.7),2),0);
 assert.equal(judge(Array(30).fill(33),2),-1);
 assert.equal(judge([...Array(20).fill(16),...Array(10).fill(60)],2),-1);
 assert.equal(judge(Array(30).fill(50),0),0,'already at the lightest level');
 assert.equal(judge(Array(5).fill(90),2),0,'too few frames to judge');
});
test('every pose draws, and a player always keeps the same pose',()=>{
 for(const pose of Object.keys(POSES)){const svg=athleteSvg({pose});assert.match(svg,/^<svg/);assert.doesNotMatch(svg,/NaN|undefined/);}
 assert.equal(poseFor('Stephen Curry','PG'),poseFor('Stephen Curry','PG'));
 const url=cardAthlete({rarity:'GOLD',player:{name:'A B',position:'C',team:'???'}});assert.ok(url.startsWith('data:image/svg+xml'));
});
import {isWinter,winterOn} from '../src/lib/season.js';import {isAudio,parseName} from '../src/lib/music.js';
test('winter turns itself off, and the setting always wins',()=>{
 assert.ok(isWinter(new Date(2026,11,26)));assert.ok(isWinter(new Date(2027,0,15)));assert.ok(!isWinter(new Date(2027,0,16)));assert.ok(!isWinter(new Date(2027,6,4)));
 assert.ok(!winterOn({winter:'off'},new Date(2026,11,26)));assert.ok(winterOn({winter:'on'},new Date(2027,6,4)));
});
test('song names are read, never invented',()=>{
 assert.deepEqual(parseName('Some Artist - A Song.mp3'),{artist:'Some Artist',title:'A Song'});
 assert.deepEqual(parseName('03 - Track_name.mp3'),{artist:'',title:'Track name'});
 assert.deepEqual(parseName('randomfile.m4a'),{artist:'',title:'randomfile'});
 assert.ok(isAudio({name:'x.MP3',type:''}));assert.ok(!isAudio({name:'x.pdf',type:'application/pdf'}));
});
import {toTracks} from '../src/lib/dropbox.js';
test('Dropbox lists only audio, in number order, without repeat uploads',()=>{
 const file=(name,size=10)=>({'.tag':'file',id:'id:'+name,name,size});
 const tracks=toTracks([file('34. A - B (1).mp3'),file('34. A - B.mp3'),file('notes.txt'),{'.tag':'folder',id:'f',name:'x.mp3'},file('2. C - D.mp3'),file('160. \u3164 - Song.mp3')]);
 assert.deepEqual(tracks.map(track=>track.title),['D','B','Song']);assert.equal(tracks[2].artist,'');assert.equal(tracks[1].fileName,'34. A - B.mp3');
});
