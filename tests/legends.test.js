import test from 'node:test';import assert from 'node:assert/strict';
import {LEGENDS,legendFace} from '../src/data/legends.js';import {faceUrl} from '../src/lib/faces.js';
test('every legend has his own league photo, in two sizes',()=>{
 assert.equal(LEGENDS.length,51);assert.equal(new Set(LEGENDS.map(p=>p.headshotUrl)).size,51,'no two legends share a photo');
 for(const p of LEGENDS){assert.match(p.headshotUrl,/^https:\/\/cdn\.nba\.com\/headshots\/nba\/latest\/1040x760\/\d+\.png$/);assert.match(faceUrl(p.headshotUrl,260),/260x190\/\d+\.png$/);assert.equal(faceUrl(p.headshotUrl,480),p.headshotUrl);}
 const espn='https://a.espncdn.com/i/headshots/nba/players/full/1.png';assert.match(faceUrl(espn,260),/combiner.*w=260/);assert.equal(faceUrl(null),null);
});
test('cards saved before legends had photos still find one, and nobody else gets a legend’s face',()=>{
 const mj=LEGENDS[0];assert.equal(legendFace({...mj,headshotUrl:null}),mj.headshotUrl);assert.equal(legendFace({id:'o1',name:mj.name,injuryStatus:'Retired'}),mj.headshotUrl);assert.equal(legendFace({id:'77',name:'Gary Payton',injuryStatus:'Healthy'}),null);assert.equal(legendFace(null),null);
});
