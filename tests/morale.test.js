import test from 'node:test';
import assert from 'node:assert/strict';
import {fakePool} from './pool.js';
import {advance,createLeague} from '../src/lib/gm/season.js';
import {rosterOf} from '../src/lib/gm/market.js';
import {daysUntil,lastMeeting,moraleAfterGame,moraleEdge,playerMorale,talkToPlayer,teamMeeting,teamMorale,promiseFor} from '../src/lib/morale.js';

const createUniverse=()=>({franchise:'CHA',season:2026,day:1,news:[]});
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
 const base=createLeague(fakePool(),'CHA',{seed:'mood'}),ids=rosterOf(base,'CHA').map(p=>p.id);
 const rate=value=>{let wins=0,games=0;for(let n=0;n<14;n++){let s={...base,seed:'mood'+n};for(let k=0;k<20;k++){s={...s,morale:{players:Object.fromEntries(ids.map(id=>[id,value]))}};s=advance(s,'game');}wins+=s.wins.CHA||0;games+=(s.wins.CHA||0)+(s.losses.CHA||0);}return wins/games;};
 const high=rate(99),low=rate(10);assert.ok(high>low+.02,high+' vs '+low);assert.ok(high-low<.4,'morale matters, talent matters more');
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
