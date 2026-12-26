import React,{useMemo,useRef,useState} from 'react';
import {FastForward,Trophy} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import CourtStage from '../CourtStage.jsx';
import {BoxScore,CourtTop,Five,PauseMenu} from '../VaultGame.jsx';
import {HowTo} from '../Controls.jsx';
import {createCourt,simCourt} from '../../lib/court.js';
import {finishTakeover,takeoverSetup} from '../../lib/gm/takeover.js';
import {nick} from '../../lib/gm/league.js';
import {sfx} from '../../lib/sound.js';

// The last minutes of a franchise game, played by you. First to the target score wins, so every game ends on a basket.
export default function TakeOver({state,game,index,onDone}){
 const setup=useMemo(()=>takeoverSetup(state,game,index),[]),court=useRef(null);
 if(!court.current){court.current=createCourt({you:setup.you,cpu:setup.cpu,target:setup.target,sharp:setup.sharp,mateSharp:.62,full:true});court.current.score={you:setup.score.you,cpu:setup.score.cpu};court.current.P.forEach((p,i)=>{p.en=setup.energy[i];});}
 const [stage,setStage]=useState('ready'),[paused,setPaused]=useState(false),[score,setScore]=useState(setup.score),ended=useRef(false);
 const finish=s=>{if(ended.current)return;ended.current=true;setScore({...s.score});setStage('over');sfx(s.score.you>s.score.cpu?'win':'lose');},won=score.you>score.cpu;
 return <Overlay className="cg ui-lime" onClose={()=>stage==='live'?setPaused(on=>!on):stage==='over'?onDone(finishTakeover(game,setup,court.current)):onDone(null)} label="Take over">
  {stage==='ready'&&<div className="cg-ready"><h2>Take over</h2><p>{setup.score.you===setup.score.cpu?'Tied at '+setup.score.you:setup.score.you>setup.score.cpu?'Up '+setup.score.you+'–'+setup.score.cpu:'Down '+setup.score.you+'–'+setup.score.cpu}. First team to {setup.target} wins.</p><Five cards={setup.you} name={nick(setup.me)} side="you"/><em>VS</em><Five cards={setup.cpu} name={nick(setup.foe)} side="cpu"/><button type="button" className="ui-btn" data-sfx="whistle" onClick={()=>setStage('live')}>Finish it</button><button type="button" className="ui-btn ghost" onClick={()=>onDone(null)}>Back to watching</button><details><summary>How to play</summary><HowTo/></details></div>}
  {stage==='live'&&<><CourtTop you={setup.me} cpu={setup.foe} score={score} middle={'First to '+setup.target} onMenu={()=>setPaused(true)}/><CourtStage game={court.current} tone="lime" paused={paused} mark={nick(setup.home).toUpperCase()} onEvent={event=>{if(event.kind==='make')setScore({...court.current.score});}} onOver={finish}/>{paused&&<PauseMenu onResume={()=>setPaused(false)}><button type="button" className="ui-btn ghost" onClick={()=>{setPaused(false);finish(simCourt(court.current));}}><FastForward size={18}/> Let the team finish it</button></PauseMenu>}</>}
  {stage==='over'&&<div className="mg-final"><div className={won?'won':'lost'}><Trophy size={34}/><h2>{won?'You closed it':'It got away'}</h2><strong>{score.you} – {score.cpu}</strong></div><BoxScore rows={setup.you.map((c,i)=>({card:c,row:court.current.stats[i]}))}/><button type="button" className="ui-btn" onClick={()=>onDone(finishTakeover(game,setup,court.current))}>Continue</button></div>}
 </Overlay>;
}
