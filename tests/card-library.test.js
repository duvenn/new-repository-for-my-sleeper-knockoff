import test from 'node:test';import assert from 'node:assert/strict';
import {library,seeded} from './library.js';import {NIGHTS} from '../src/data/nights.js';
import {TYPES,franchiseOf,isRetired,seasonLabel,teamName,versionsOf} from '../src/lib/cardLibrary.js';
import {RARITIES,RARITY_ORDER,rarityOf,sellCardValue} from '../src/lib/rarity.js';
import {seasonTeams,CLASSICS,shuffleTeams} from '../src/lib/seasonTeams.js';import {PACK_TYPES,shelfOf,packStar,openVaultPack} from '../src/lib/myteamRules.js';import {faceUrl} from '../src/lib/faces.js';import {PHOTO_FOCUS} from '../src/data/photoFocus.js';import {TEAM_PHOTOS} from '../src/data/teamPhotos.js';import {teamPhoto} from '../src/lib/teamPhotos.js';import {existsSync,readdirSync} from 'node:fs';
const who=key=>library.people.get(key),best=key=>Math.max(...who(key).filter(c=>!c.night).map(c=>c.ovr));
test('sixteen rarities cover every rating once, and better ones sell for more',()=>{
 assert.equal(RARITY_ORDER.length,16);let next=55;for(const name of RARITY_ORDER){assert.equal(RARITIES[name].min,next,name);next=RARITIES[name].max+1;}assert.equal(next,103);
 for(let r=55;r<=102;r++)assert.ok(r>=RARITIES[rarityOf(r)].min&&r<=RARITIES[rarityOf(r)].max);assert.ok(RARITY_ORDER.every((name,i)=>!i||RARITIES[name].sell>RARITIES[RARITY_ORDER[i-1]].sell));assert.ok(sellCardValue(99)>sellCardValue(60));for(const row of Object.values(RARITIES))assert.match(row.color,/^#[0-9a-f]{6}$/);
});
test('every season of every player is its own card, with a team, a photo and a rarity that matches',()=>{
 assert.ok(library.list.length>15000);assert.equal(library.byId.size,library.list.length,'no two cards share an id');
 for(const card of library.list){assert.ok(card.ovr>=55&&card.ovr<=(card.night?102:99),card.id);assert.equal(card.rarity,rarityOf(card.ovr));assert.ok(TYPES[card.type],card.type);assert.match(card.player.headshotUrl,/^https:\/\/(a\.espncdn\.com|cdn\.nba\.com)\//);assert.ok(['PG','SG','SF','PF','C'].includes(card.player.position));}
});
test('a player’s best season is his best card, and he only has one of them',()=>{
 for(const all of library.people.values()){const cards=all.filter(c=>!c.night),primes=cards.filter(c=>c.prime);assert.equal(primes.length,1,cards[0].player.name);assert.ok(cards.every(c=>c===primes[0]||c.ovr<primes[0].ovr),cards[0].player.name);}
});
test('active stars keep a card for right now that is lower than their prime',()=>{
 const lebron=who('lebronjames').filter(c=>!c.night),now=lebron.find(c=>c.type==='CURRENT');assert.ok(now);assert.equal(Math.max(...lebron.map(c=>c.ovr)),99);assert.ok(now.ovr<=93);assert.ok(lebron.length>=20);assert.ok(new Set(lebron.map(c=>c.player.team)).size>=3,'Cleveland, Miami and Los Angeles');
 assert.equal(isRetired(library,now),false);assert.equal(isRetired(library,who('michaeljordan')[0]),true);
});
test('career role players never get above 89',()=>{for(const key of ['dannygreen','kylekorver','robertohorry','derekfisher','shanebattier','brucebowen','roberthorry'])if(who(key))assert.ok(best(key)<=89,key+' '+best(key));for(const key of ['michaeljordan','kobebryant','shaquilleoneal','stephencurry','timduncan'])assert.ok(best(key)>=97,key+' '+best(key));});
test('old teams keep their names and still count for today’s franchise',()=>{
 assert.equal(teamName('SEA'),'SuperSonics');assert.equal(franchiseOf('SEA'),'OKC');assert.equal(teamName('POR'),'Trail Blazers');assert.equal(seasonLabel(1996),'1995–96');assert.equal(seasonLabel(2000),'1999–00');
 assert.ok([...shelfOf(library,'teamokc').AURORA,...shelfOf(library,'teamokc').ROSE].some(c=>c.player.team==='SEA'),'a Thunder pack has Sonics in it');assert.equal(versionsOf(library,who('kevingarnett')[0]).length,who('kevingarnett').length);
});
test('real teams from any season can take the floor',()=>{
 const teams=seasonTeams(library);assert.ok(teams.size>800);for(const team of teams.values()){assert.equal(team.cards.length,5,team.key);assert.equal(new Set([...team.cards,...team.bench].map(c=>c.id)).size,5+team.bench.length,team.key);}
 assert.ok(CLASSICS.filter(([a,b])=>teams.has(a)&&teams.has(b)).length>=8);assert.ok(teams.get('CHI-1996').cards.some(c=>c.player.name==='Michael Jordan'));const [a,b]=shuffleTeams(library);assert.notEqual(a.code,b.code);
});
test('every pack has somebody on the front, and never the same face twice in a row of the store',()=>{
 const rows={};for(const pack of Object.values(PACK_TYPES)){const star=packStar(library,pack.id);assert.ok(star,pack.id);(rows[pack.group]??=[]).push(star.player.id);}for(const [group,faces] of Object.entries(rows))assert.equal(new Set(faces).size,faces.length,group);
});
test('photos come in a small size and a big one',()=>{const url='https://cdn.nba.com/headshots/nba/latest/1040x760/893.png';assert.match(faceUrl(url,260),/260x190\/893\.png$/);assert.equal(faceUrl(url,480),url);assert.match(faceUrl('https://a.espncdn.com/i/headshots/nba/players/full/1.png',260),/combiner.*w=260/);assert.equal(faceUrl(null),null);});
test('a card from another team never shows the photo jersey, and one-team players keep theirs',()=>{
 const flag=id=>Boolean(library.byId.get(id).player.otherJersey);
 assert.ok(flag('lebronjames-2010'));assert.ok(flag('michaeljordan-1996'),'a retired player could be photographed in either');for(const id of ['kobebryant-2006','stephencurry-2016','larrybird-1986','timduncan-2003'])assert.ok(!flag(id),id);
 const last=key=>library.people.get(key).filter(c=>!c.night).at(-1);assert.ok(!last('lebronjames').player.otherJersey);assert.ok(!last('kevindurant').player.otherJersey);
});
test('team photos only go on that team, exist, and carry a full credit',()=>{
 const used=new Set(library.list.map(card=>teamPhoto(card.player)).filter(Boolean));assert.equal(used.size,Object.keys(TEAM_PHOTOS).length,'each one belongs to a real card');
 for(const url of used)assert.ok(existsSync('public'+url),url);assert.equal(readdirSync('public/assets/card-photos').length,used.size);
 for(const credit of Object.values(TEAM_PHOTOS))assert.ok(credit.by&&credit.license&&/^https:/.test(credit.licenseUrl)&&/^https:/.test(credit.source));
 for(const card of library.people.get('lukadoncic'))assert.equal(Boolean(teamPhoto(card.player)),['DAL','LAL'].includes(card.player.team),card.v);
 for(const card of library.people.get('kevindurant'))assert.equal(Boolean(teamPhoto(card.player)),card.player.team==='OKC',card.v);
});
test('One Night cards are real seasons, only at the very top, and never change who a player was',()=>{
 const nights=library.list.filter(card=>card.night);assert.equal(nights.length,NIGHTS.length,'every one found its season');assert.ok(nights.length>=60);
 for(const card of nights){assert.ok(['CENTURY','UNTOUCHABLE','IMMORTAL'].includes(card.rarity),card.id);assert.equal(card.type,'NIGHT');const base=library.byId.get(card.id.replace(/-night$/,''));assert.ok(base,card.id);assert.equal(base.player.team,card.player.team);assert.ok(base.ovr<card.ovr);assert.match(card.night.date,/, \d{4}$/,card.id);assert.ok(card.night.title.length<=26,card.night.title);assert.ok(Object.keys(card.night.boost||{}).length,card.id);}
 for(const name of ['CENTURY','UNTOUCHABLE','IMMORTAL'])assert.ok(library.list.filter(card=>card.rarity===name).every(card=>card.night),name+' is only for nights');
 for(const team of seasonTeams(library).values())assert.equal(new Set([...team.cards,...team.bench].map(c=>c.player.id)).size,5+team.bench.length,team.key+' has nobody twice');
 const random=seeded(3);for(let i=0;i<40;i++)assert.ok(openVaultPack(library,'onenight',{random})[0].night);
});
test('every in-game photo is framed on its card, and the picture always covers the space above his name',()=>{
 assert.deepEqual(Object.keys(PHOTO_FOCUS).sort(),Object.keys(TEAM_PHOTOS).sort());
 for(const [key,[size,left,top]] of Object.entries(PHOTO_FOCUS)){assert.ok(size>=1&&size<=1.5,key);assert.ok(left<=0&&left+size*100>=100,key+' leaves a gap on a side');assert.ok(top<=3&&top+size*140>=84,key+' leaves a gap above or below');}
});
