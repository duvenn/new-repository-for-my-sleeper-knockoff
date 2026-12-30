import React from 'react';
import {RARITIES} from '../../lib/myteamRules.js';
import {plateOf} from '../../lib/wear.js';
import {rankOf} from '../../lib/places.js';
import {CardPhoto} from '../MyTeamCards.jsx';

// The plate people know you by: your name, how much rep you have, the overall of whoever you're playing as, and one card
// you want everybody to see. The same one in the park, before a game and during it.
// info is what worldRoom.js sends around; shown is the card on display ({name, photo, ovr, rarity}).
export default function PlayerPlate({info,shown=null,big=false,flip=false,cpu=false,note='',style}){
 const rank=rankOf(info.r||0),bg=plateOf(info.p)[3],tier=shown?.rarity?RARITIES[shown.rarity]:null;
 return <div className={'plt'+(big?' big':'')+(flip?' flip':'')+(cpu?' cpu':'')} style={{'--plate':cpu?'linear-gradient(100deg,#22202a,#3a3743)':bg,...style}}>
  {!cpu&&shown&&<span className={'plt-card tier-'+String(shown.rarity||'').toLowerCase()} title={shown.name+(tier?', '+tier.name:'')}><CardPhoto url={shown.photo} name={shown.name} width={260}/><i>{shown.ovr}</i></span>}
  <span className="plt-who"><b>{info.n}</b><small>{note||(cpu?'CPU':<><u>{rank.level}</u>{rank.name}</>)}</small></span>
  <span className="plt-ovr"><b>{info.o||'–'}</b><small>OVR</small></span>
 </div>;
}
