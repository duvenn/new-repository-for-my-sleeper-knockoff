import React,{useMemo} from 'react';
import CourtGame from './CourtGame.jsx';
import {teamFrom} from '../lib/seasonTeams.js';
import {normalizeNBAPlayerRecord} from '../lib/playerRatings.js';

// Leagues keep a player's numbers but not always his rating, so it is worked out the same way MyFranchise does it.
const rate=player=>Number(player.overall)||Number(normalizeNBAPlayerRecord(player).overall)||70;
const side=(entries,name)=>teamFrom(entries.map(({player})=>({id:String(player.id),ovr:rate(player),photo:player.headshotUrl||null,player})),{key:name,name});
// Your fantasy matchup as a real game: both rosters on the floor. It is only for fun and never touches the weekly score.
export default function FantasyCourt({me,opponent,mine,theirs,watching=false,onClose}){
 const you=useMemo(()=>side(mine,me?.teamName||'Your team'),[]),cpu=useMemo(()=>side(theirs,opponent?.teamName||'Opponent'),[]);
 return <CourtGame title={you.name+' vs '+cpu.name} text={'Four 2-minute quarters with both rosters. '+(watching?'The computer plays both sides. ':'')+'Your fantasy score and record don’t change.'} you={{...you,color:'#a81f33',colors:['#a81f33','#ffffff'],word:'HOME'}} cpu={{...cpu,color:'#1d5f8a',colors:['#1d5f8a','#ffffff'],word:'AWAY'}} timed={{quarters:4,length:120}} sharp={watching?.75:.6} mateSharp={.64} watching={watching} tone="red" mark="FANTASY" onDone={onClose} onQuit={onClose} doneLabel="Back to the matchup"/>;
}
