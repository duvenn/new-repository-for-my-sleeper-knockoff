import test from 'node:test';
import assert from 'node:assert/strict';
import { advancePlayoffBracket, createPlayoffBracket, recordPlayoffGame } from './playoffs.js';

const teams = count => Array.from({length:count},(_,index)=>({
 userId:'manager-'+(index+1),teamName:'Team '+(index+1),displayName:'Manager '+(index+1),
 wins:20-index,losses:index,pointsFor:1000-index*10,pointsAgainst:900+index*10,
}));
const factory = () => {let index=0;return ()=> 'playoff-'+(++index);};

test('four-team bracket seeds 1v4 and 2v3, then advances winners to finals',()=>{
 const bracket=createPlayoffBracket(teams(8),4,factory());
 const semi=bracket.rounds[0].games;
 assert.deepEqual(semi.map(g=>[g.homeUserId,g.awayUserId]),[['manager-1','manager-4'],['manager-2','manager-3']]);
 assert.equal(bracket.rounds[1].games[0].status,'waiting');
 recordPlayoffGame(bracket,semi[0].id,110,100);
 assert.equal(semi[0].winnerId,null);
 recordPlayoffGame(bracket,semi[0].id,108,101);
 recordPlayoffGame(bracket,semi[1].id,98,105);
 recordPlayoffGame(bracket,semi[1].id,99,104);
 const final=bracket.rounds[1].games[0];
 assert.equal(final.status,'ready');
 assert.deepEqual([final.homeUserId,final.awayUserId],['manager-1','manager-3']);
});

test('six-team bracket gives seeds one and two semifinal byes',()=>{
 const bracket=createPlayoffBracket(teams(8),6,factory());
 const quarters=bracket.rounds[0].games;
 assert.deepEqual(quarters.map(g=>[g.homeUserId,g.awayUserId]),[['manager-3','manager-6'],['manager-4','manager-5']]);
 const semis=bracket.rounds[1].games;
 assert.equal(semis[0].homeUserId,'manager-1');
 assert.equal(semis[1].homeUserId,'manager-2');
 assert.equal(semis[0].status,'waiting');
 recordPlayoffGame(bracket,quarters[0].id,95,91);
 recordPlayoffGame(bracket,quarters[0].id,99,90);
 recordPlayoffGame(bracket,quarters[1].id,100,101);
 recordPlayoffGame(bracket,quarters[1].id,98,104);
 assert.equal(semis[0].awayUserId,'manager-5');
 assert.equal(semis[1].awayUserId,'manager-3');
 assert.equal(semis[0].status,'ready');
});

test('eight-team bracket advances the four quarterfinal winners correctly',()=>{
 const bracket=createPlayoffBracket(teams(8),8,factory());
 const quarter=bracket.rounds[0].games;
 assert.deepEqual(quarter.map(g=>[g.homeUserId,g.awayUserId]),[
  ['manager-1','manager-8'],['manager-4','manager-5'],['manager-2','manager-7'],['manager-3','manager-6'],
 ]);
 for(const [index,game] of quarter.entries()){
  recordPlayoffGame(bracket,game.id,120-index,100);
  recordPlayoffGame(bracket,game.id,115-index,100);
 }
 const semi=bracket.rounds[1].games;
 assert.equal(semi[0].status,'ready');
 assert.deepEqual([semi[0].homeUserId,semi[0].awayUserId],['manager-1','manager-4']);
 assert.deepEqual([semi[1].homeUserId,semi[1].awayUserId],['manager-2','manager-3']);
});

test('two-team final crowns a champion after two series wins',()=>{
 const bracket=createPlayoffBracket(teams(2),2,factory());
 const final=bracket.rounds[0].games[0];
 recordPlayoffGame(bracket,final.id,102,99);
 assert.equal(bracket.status,'active');
 recordPlayoffGame(bracket,final.id,98,97);
 assert.equal(bracket.status,'complete');
 assert.equal(bracket.championId,'manager-1');
});

test('playoff games reject tied or invalid scores',()=>{
 const bracket=createPlayoffBracket(teams(2),2,factory());
 const game=bracket.rounds[0].games[0];
 assert.throws(()=>recordPlayoffGame(bracket,game.id,100,100),/cannot end tied/);
 assert.throws(()=>recordPlayoffGame(bracket,game.id,-1,100),/score is invalid/);
 const copy={...bracket,rounds:[{...bracket.rounds[0],games:[{...game,status:'waiting'}]}]};
 advancePlayoffBracket(copy);
 assert.equal(copy.rounds[0].games[0].status,'ready');
});
