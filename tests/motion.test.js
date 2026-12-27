import test from 'node:test';import assert from 'node:assert/strict';
import {judge} from '../src/lib/motion.js';
test('effects step down only when frames are really slow',()=>{
 assert.equal(judge(Array(30).fill(16.7),2),0);
 assert.equal(judge(Array(30).fill(33),2),-1);
 assert.equal(judge([...Array(20).fill(16),...Array(10).fill(60)],2),-1);
 assert.equal(judge(Array(30).fill(50),0),0,'already at the lightest level');
 assert.equal(judge(Array(5).fill(90),2),0,'too few frames to judge');
});
import {isWinter,winterOn} from '../src/lib/season.js';import {addSong,checkSong,isMp3,nextSong,parseName} from '../src/lib/music.js';
test('winter turns itself off, and the setting always wins',()=>{
 assert.ok(isWinter(new Date(2026,11,26)));assert.ok(isWinter(new Date(2027,0,15)));assert.ok(!isWinter(new Date(2027,0,16)));assert.ok(!isWinter(new Date(2027,6,4)));
 assert.ok(!winterOn({winter:'off'},new Date(2026,11,26)));assert.ok(winterOn({winter:'on'},new Date(2027,6,4)));
});
test('song names are read, never invented',()=>{
 assert.deepEqual(parseName('Some Artist - A Song.mp3'),{artist:'Some Artist',title:'A Song'});
 assert.deepEqual(parseName('03 - Track_name.mp3'),{artist:'',title:'Track name'});
 assert.deepEqual(parseName('randomfile.m4a'),{artist:'',title:'randomfile'});
});
const mp3=(name,head=[0x49,0x44,0x33,4])=>new File([new Uint8Array([...head,...Array(60).fill(0)])],name);
test('only real MP3s get in, whatever the file is called',async()=>{
 assert.equal(await checkSong(mp3('a.mp3')),'');assert.equal(await checkSong(mp3('b.mp3',[0xff,0xfb,0x90,0])),'');assert.match(await checkSong(mp3('movie.mp3',[0,0,0,0x18])),/isn’t an MP3/);assert.match(await checkSong(new File([],'x.mp3')),/empty/);
 assert.ok(!isMp3([0xff,0xf1,0x50,0x80]),'AAC');assert.match(await checkSong({size:21*1024*1024}),/20 MB/);
});
test('a song whose list entry fails does not leave its file behind',async()=>{
 const log=[],make=error=>({storage:{from:()=>({upload:async path=>{log.push('up '+path);return {error:null};},remove:async([path])=>{log.push('gone '+path);return {error:null};}})},from:()=>({insert:async row=>{log.push(row);return {error};}})});
 await assert.rejects(addSong(make(new Error('no')),mp3('X - Y.mp3')),/no/);assert.equal(log.length,3);assert.equal(log[2],log[0].replace('up','gone'));
 log.length=0;await addSong(make(null),mp3('X - Y.mp3'));assert.equal(log.length,2);assert.equal(log[1].title,'Y');assert.equal(log[1].artist,'X');assert.match(log[1].path,/^[0-9a-f-]{36}\.mp3$/);
});
test('skipping goes around the list, and shuffle never repeats a song right away',()=>{
 const list=[1,2,3].map(id=>({id}));assert.equal(nextSong(list,list[2],1).id,1);assert.equal(nextSong(list,list[0],-1).id,3);assert.equal(nextSong([],null,1),null);assert.equal(nextSong(list,{id:9},1).id,1);assert.equal(nextSong([list[0]],list[0],1,{shuffle:true}).id,1);
 for(let i=0;i<50;i++)assert.notEqual(nextSong(list,list[1],1,{shuffle:true}).id,2);
});
