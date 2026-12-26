import test from 'node:test';
import assert from 'node:assert/strict';
import {getMyNBAPortraitUrls} from '../src/lib/mynbaPlayerPool.js';

test('portrait URL collection removes empty values and duplicates',()=>{
 const urls=getMyNBAPortraitUrls([
  {headshotUrl:'https://cdn.example/player-1.png'},
  {headshot_url:'https://cdn.example/player-2.png'},
  {headshotUrl:'https://cdn.example/player-1.png'},
  {headshotUrl:''},
  {headshotUrl:null},
  {headshotUrl:'javascript:alert(1)'},
 ]);
 assert.deepEqual(urls,[
  'https://cdn.example/player-1.png',
  'https://cdn.example/player-2.png',
 ]);
});

test('portrait URL collection tolerates missing or invalid pools',()=>{
 assert.deepEqual(getMyNBAPortraitUrls(null),[]);
 assert.deepEqual(getMyNBAPortraitUrls({}),[]);
});
