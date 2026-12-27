import React,{useMemo,useRef,useState} from 'react';
import {FastForward,Trophy} from 'lucide-react';
import Overlay from './Overlay.jsx';
import CourtStage from './CourtStage.jsx';
import ScoreBug,{benchOf} from './ScoreBug.jsx';
import {PauseMenu} from './VaultGame.jsx';
import {HowTo} from './Controls.jsx';
import {createCourt} from '../lib/court.js';
import {fivesFor,momentOutcome,playCourtMoment,simRest} from '../lib/road.js';
import {sfx} from '../lib/sound.js';

// You control one player the whole way. Each key moment is one live possession.
export default function RoadGame({save,game,pool,mods=[],onChange,onDone,onLeave}){
 const fives=useMemo(()=>fivesFor(save,game,pool),[game.id]),[paused,setPaused]=useState(false),[note,setNote]=useState(null),busy=useRef(false),[ready,setReady]=useState(false);
 const moment=game.moments[game.at],court=useMemo(()=>moment?createCourt({you:fives.you,cpu:fives.cpu,target:999,first:moment.kind==='offense'?'you':'cpu',lock:fives.me,moment:true,sharp:Math.max(.1,Math.min(.95,(game.strength-68)/28)),mateSharp:.35+save.trust*.004,mods}):null,[game.id,game.at]);
 const next=done=>{if(busy.current)return;busy.current=true;const out=momentOutcome(done,fives.me,moment);const after=playCourtMoment(save,game,out);setNote({...out,at:game.at});if(after.over)sfx(after.won?'win':'lose');onChange(after);window.setTimeout(()=>{busy.current=false;},50);window.setTimeout(()=>setNote(null),1500);};
 const over=game.over;
 return <Overlay className="cg ui-lime rr-game" onClose={over?onDone:ready?()=>setPaused(on=>!on):onLeave} label={game.label}>
  {!over&&!ready&&<div className="cg-ready"><h2>{game.label}</h2><p>{game.at?'It’s '+game.you+'–'+game.them+'. ':''}{game.moments.length-game.at} {game.moments.length-game.at===1?'possession is':'possessions are'} yours. Your teammates play the rest.</p><button type="button" className="ui-btn" data-sfx="whistle" onClick={()=>setReady(true)}>{game.at?'Keep playing':'Tip off'}</button><HowTo half/></div>}
  {!over&&ready&&<><ScoreBug game={court} you={benchOf(fives.you,{name:save.team||'You',code:save.team,color:'#5f8a1c'})} cpu={benchOf(fives.cpu,{name:game.opponent||'Opp',code:game.opponent,color:'#8a2f1c'})} score={{you:game.you,cpu:game.them}} middle={['Q'+moment.quarter,(game.at+1)+' of '+game.moments.length]} onMenu={()=>setPaused(true)}/>
   <CourtStage key={game.at} game={court} tone="lime" mark={save.team||'SHOWCASE'} paused={paused} onOver={next}/>
   <p className="rr-line">{note?<b className={note.good?'good':'bad'}>{note.text}</b>:<><span><b>{game.line.pts}</b> pts</span><span><b>{game.line.reb}</b> reb</span><span><b>{game.line.ast}</b> ast</span><span><b>{game.line.stl+game.line.blk}</b> stops</span><span>{game.role.name}</span></>}</p>
   {paused&&<PauseMenu onResume={()=>setPaused(false)}><button type="button" className="ui-btn ghost" onClick={()=>{setPaused(false);onChange(simRest(save,game));}}><FastForward size={18}/> Sim the rest</button><button type="button" className="ui-btn ghost" onClick={onLeave}>Leave and finish later</button></PauseMenu>}</>}
  {over&&<div className="mg-final"><div className={game.won?'won':'lost'}><Trophy size={34}/><h2>{game.won?'You win':'You lose'}</h2><strong>{game.you} – {game.them}</strong><p>Your grade</p><span className="rr-grade">{game.grade}</span></div>
   <dl className="rr-box">{[['Points',game.line.pts],['Rebounds',game.line.reb],['Assists',game.line.ast],['Steals',game.line.stl],['Blocks',game.line.blk],['Shooting',game.line.made+'/'+game.line.shots]].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
   <button type="button" className="ui-btn" onClick={onDone}>Continue</button></div>}
 </Overlay>;
}
