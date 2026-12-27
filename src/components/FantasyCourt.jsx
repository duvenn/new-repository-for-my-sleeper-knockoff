import React,{useMemo} from 'react';
import CourtGame from './CourtGame.jsx';
import {teamFrom} from '../lib/seasonTeams.js';

const side=(entries,name)=>teamFrom(entries.map(({player})=>({id:String(player.id),ovr:Number(player.overall)||70,photo:player.headshotUrl||null,player})),{key:name,name});
// Your fantasy matchup as a real game: both rosters on the floor. It is only for fun and never touches the weekly score.
export default function FantasyCourt({me,opponent,mine,theirs,watching=false,onClose}){
 const you=useMemo(()=>side(mine,me?.teamName||'Your team'),[]),cpu=useMemo(()=>side(theirs,opponent?.teamName||'Opponent'),[]);
 return <CourtGame title={you.name+' vs '+cpu.name} text={'Four 2-minute quarters with both rosters. '+(watching?'The computer plays both sides. ':'')+'Your fantasy score and record don’t change.'} you={{...you,color:'#a81f33'}} cpu={{...cpu,color:'#1d5f8a'}} timed={{quarters:4,length:120}} sharp={watching?.75:.6} mateSharp={.64} watching={watching} tone="red" mark="FANTASY" onDone={onClose} onQuit={onClose} doneLabel="Back to the matchup"/>;
}
