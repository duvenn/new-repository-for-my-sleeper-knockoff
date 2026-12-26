import test from 'node:test';
import assert from 'node:assert/strict';
import {createUniverse,advanceUniverse,getTeamRoster,tradePackage,NBA_TEAMS} from '../src/lib/mynba.js';
import {seedPlayers} from '../src/data/players.js';
import {daysUntil,lastMeeting,moraleAfterGame,moraleEdge,playerMorale,talkToPlayer,teamMeeting,teamMorale,promiseFor} from '../src/lib/morale.js';

const roster=[{id:'a',name:'A'},{id:'b',name:'B'},{id:'c',name:'C'}];
const game=won=>({id:'g',home:'CHA',away:'BOS',homeScore:won?110:90,awayScore:100,homePlayers:roster.map(p=>({id:p.id,pts:15})),awayPlayers:[]});
const with_=value=>({...createUniverse(),morale:{players:Object.fromEntries(roster.map(p=>[p.id,value]))}});
const play=(state,won,n)=>{for(let i=0;i<n;i++)state=moraleAfterGame(state,game(won),roster);return state;};

test('old saves without morale start neutral and do not change results',()=>{
 const state=createUniverse();assert.equal(teamMorale(state,roster),70);assert.equal(moraleEdge(state,roster),0);
});
test('winning lifts morale, losing drops it, and it never leaves 5 to 99',()=>{
 const up=play(createUniverse(),true,10),down=play(createUniverse(),false,10);
 assert.ok(teamMorale(up,roster)>78);assert.ok(teamMorale(down,roster)<62);
 for(const won of [true,false])for(const p of roster){const value=playerMorale(play(createUniverse(),won,300),p.id);assert.ok(value>=5&&value<=99);}
});
test('morale changes how often the franchise wins, within limits',()=>{
 const players=seedPlayers,five=getTeamRoster('BOS',{},players);
 const rate=value=>{let wins=0;for(let n=0;n<500;n++){const s=advanceUniverse({...createUniverse(),franchise:'BOS',morale:{players:Object.fromEntries(five.map(p=>[p.id,value]))}},1,NBA_TEAMS,players);wins+=s.wins.BOS||0;}return wins/500;};
 const high=rate(99),low=rate(10);
 assert.ok(high>low+.1,high+' vs '+low);assert.ok(high<.78&&low>.22,high+' vs '+low);
});
test('team meetings and talks have a cooldown',()=>{
 const met=teamMeeting(createUniverse(),roster,()=>0);
 assert.equal(playerMorale(met.state,'a'),76);assert.equal(daysUntil(met.state,lastMeeting(met.state),7),7);
 assert.equal(teamMeeting(met.state,roster,()=>0).state,met.state);
 const talk=talkToPlayer(createUniverse(),roster[0],'challenge',()=>.99);assert.equal(playerMorale(talk.state,'a'),63);
 assert.equal(talkToPlayer(talk.state,roster[0],'praise').state,talk.state);
});
test('a kept promise helps and a broken one hurts more',()=>{
 const start=talkToPlayer(createUniverse(),roster[0],'promise').state;assert.ok(promiseFor(start,'a'));
 const kept=play(start,true,2),broken=play(start,false,2);
 assert.equal(promiseFor(kept,'a'),null);assert.equal(promiseFor(broken,'a'),null);
 assert.ok(playerMorale(kept,'a')>playerMorale(kept,'b'));assert.ok(playerMorale(broken,'a')<playerMorale(broken,'b'));
});
test('trading a star upsets teammates, and other teams are not tracked',()=>{
 const p=(id,team,overall)=>({id,name:id,team,position:'G',age:25,overall,potential:overall,stats:{}}),players=[p('star','CHA',88),p('mate','CHA',75),p('new','LAL',88),p('else','BOS',88)];
 const after=tradePackage(createUniverse(),'CHA','LAL',['star'],['new'],players);
 assert.equal(playerMorale(after,'mate'),64);assert.equal(playerMorale(after,'new'),74);
 assert.equal(tradePackage(createUniverse(),'BOS','LAL',['else'],['new'],players).morale,undefined);
});
