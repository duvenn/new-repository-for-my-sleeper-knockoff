import React,{useMemo} from 'react';
import CourtGame from '../CourtGame.jsx';
import {finishTakeover,startTakeover,takeoverSetup} from '../../lib/gm/takeover.js';
import {nick} from '../../lib/gm/league.js';
import {gameClock,quarterName} from '../ScoreBug.jsx';

// A franchise game on the live court, from wherever the sim has got to. Play the rest, or watch the players do it.
// Either way the final score and the box score are what really happened out there.
export default function TakeOver({state,game,index,watching=false,onDone}){
 const setup=useMemo(()=>takeoverSetup(state,game,index),[]),{you,cpu}=setup.score,where=index?quarterName(setup.timed.q)+' quarter, '+gameClock(setup.timed.left)+' left':'Opening tip';
 return <CourtGame title={watching?nick(setup.me)+' vs '+nick(setup.foe):'Take over'} text={where+(index?you===cpu?'. Tied at '+you+'.':you>cpu?'. Up '+you+'–'+cpu+'.':'. Down '+you+'–'+cpu+'.':'. All 48 minutes.')+' This one counts.'} you={{cards:setup.you,bench:setup.bench.you,name:nick(setup.me),code:setup.me}} cpu={{cards:setup.cpu,bench:setup.bench.cpu,name:nick(setup.foe),code:setup.foe}} timed={setup.timed} real sharp={watching?.72:setup.sharp} mateSharp={.62} watching={watching} tone="lime" home={setup.home} mark={nick(setup.home).toUpperCase()} start={court=>startTakeover(court,setup)} startLabel={watching?'Watch':'Finish it'} doneLabel="Continue" onDone={court=>onDone(finishTakeover(game,setup,court))} onQuit={()=>onDone(null)}/>;
}
