import React,{useMemo} from 'react';
import Stage3D from '../Stage3D.jsx';
import {portraitShot} from '../../lib/sets.js';
import {teamKit} from '../../lib/cast.js';
import {toneOf} from '../../lib/openings.js';

// A player you made, turning in front of you. Everything you change shows up on him right away. `move` plays one of his
// moves over and over: a jumper, a dunk, a celebration.
export default function MyGuy({look,name='You',position='SF',number=1,team=null,pose='hips',className='',children,far,cover,aim,low,move=null,close=false,theme='mycareer'}){
 const tone=toneOf(theme);
 const {face,...rest}=look,cast=useMemo(()=>[{card:{v:'me',look,player:{id:'me',name:name||'You',position,team,number}},kit:teamKit(team)}],[JSON.stringify(rest),face,name,position,number,team]),head=6.05*(look.tall||1),set=useMemo(()=>portraitShot(close&&!move?{glow:tone.you,pose:'easy',far:3.9,aim:head-.12,low:head+.05,room:.95}:{glow:tone.you,pose,far,cover,aim,low,move}),[pose,far,cover,aim,low,move?.kind,move?.id,close,head,theme]);
 return <Stage3D className={'rl-stage '+className} cast={cast} set={set} look={(team||'none')+(move?move.kind:'')+(close&&!move?'close':'')} tone={tone} mark={team?'':theme==='mycareer'?'PROSPECT':'COURTSIDE'} label="Your player. Drag to turn him around." fallback={<div className={'rl-stage rl-flat '+className}><b>{number}</b><span>{name}</span></div>}>{children}</Stage3D>;
}
