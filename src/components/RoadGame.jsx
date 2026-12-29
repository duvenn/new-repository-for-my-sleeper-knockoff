import React,{useMemo,useRef,useState} from 'react';
import {FastForward,Flag,Play,Timer,Trophy,Zap} from 'lucide-react';
import Overlay from './Overlay.jsx';
import CourtStage from './CourtStage.jsx';
import ScoreBug,{QuarterLine,benchOf} from './ScoreBug.jsx';
import {PauseMenu} from './VaultGame.jsx';
import {HowTo} from './Controls.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {Goals} from './road/RoadLife.jsx';
import {callTimeout,canTimeout,createCourt} from '../lib/court.js';
import {FULL_GAME,fivesFor,momentOutcome,playCourtMoment,playedGame,simRest} from '../lib/road.js';
import {beatHim,goalDone} from '../lib/roadLife.js';
import {sfx} from '../lib/sound.js';

const FACE={A:'You were special tonight.',B:'Coach noticed.',C:'You can play better than that.',D:'Forget this one.'};
// You control one player the whole way. Play the possessions that matter, or play every minute.
export default function RoadGame({save,game,pool,face=null,mods=[],onChange,onDone,onLeave}){
 const fives=useMemo(()=>{const out=fivesFor(save,game,pool);if(face)out.you=out.you.map(card=>card.id==='me'?{...card,photo:face,look:{...card.look,face}}:card);return out;},[game.id]),[paused,setPaused]=useState(false),[note,setNote]=useState(null),busy=useRef(false),[mode,setMode]=useState(null),full=useRef(null),[live,setLive]=useState(null);
 const moment=game.moments[game.at],sharp=Math.max(.1,Math.min(.95,(game.strength-68)/28)),mate=.35+save.trust*.004;
 const court=useMemo(()=>moment&&mode==='key'?createCourt({you:fives.you,cpu:fives.cpu,target:999,first:moment.kind==='offense'?'you':'cpu',lock:fives.me,moment:true,sharp,mateSharp:mate,mods}):null,[game.id,game.at,mode]);
 const next=done=>{if(busy.current)return;busy.current=true;const out=momentOutcome(done,fives.me,moment);const after=playCourtMoment(save,game,out);setNote({...out,at:game.at});if(after.over)sfx(after.won?'win':'lose');onChange(after);window.setTimeout(()=>{busy.current=false;},50);window.setTimeout(()=>setNote(null),1500);};
 const begin=kind=>{if(kind==='full'){const s=full.current=createCourt({you:fives.you,cpu:fives.cpu,lock:fives.me,full:true,timed:{quarters:FULL_GAME.quarters,length:FULL_GAME.length},sharp,mateSharp:mate,mods,tip:true});s.human={you:true};setLive({...s.stats[fives.me]});}setMode(kind);};
 const finish=s=>{const after=playedGame(save,game,s,fives.me);sfx(after.won?'win':'lose');onChange(after);};
 const where=save.team?game.home===false?game.opponent:save.team:null,over=game.over,kits={you:save.team?{code:save.team}:{colors:['#4f7a1a','#ffffff'],word:'PROSPECTS'},cpu:game.opponent?{code:game.opponent}:{colors:['#8a2f1c','#ffffff'],word:'PROSPECTS'}},left=useMemo(()=>benchOf(fives.you,{name:save.team||'You',code:save.team,color:'#5f8a1c'}),[game.id]),right=useMemo(()=>benchOf(fives.cpu,{name:game.opponent||'Opp',code:game.opponent,color:'#8a2f1c'}),[game.id]),foe=game.foe,won=beatHim(game);
 return <Overlay className="cg ui-lime rr-game" onClose={over?onDone:mode?()=>setPaused(on=>!on):onLeave} label={game.label}>
  {!over&&!mode&&<div className="cg-ready rg-ready"><h2>{game.label}</h2><p>{game.at?'It’s '+game.you+'–'+game.them+'. ':''}{game.role.name==='Bench'?'You’re coming off the bench tonight.':game.role.name==='Sixth man'?'First one off the bench.':game.role.name==='Star'?'This team goes as far as you take it.':''}</p>
   {foe&&<div className="rg-foe"><CardPhoto url={foe.photo} name={foe.name} width={260}/><span><small>Tonight you’re up against</small><b>{foe.name}</b><em>Outscore him. He’s good for about {foe.pts}.</em></span></div>}
   {!!game.goals?.length&&<section className="rg-goals"><h3>What Coach wants</h3><Goals goals={game.goals}/></section>}
   <button type="button" className="ui-btn" data-sfx="whistle" onClick={()=>begin('key')}><Zap size={19}/> {game.at?'Keep playing':'Key moments'}</button>{!game.at&&<button type="button" className="ui-btn ghost" data-sfx="whistle" onClick={()=>begin('full')}><Play size={18}/> Full game</button>}
   <p className="rg-small">{game.at?game.moments.length-game.at+' left.':game.moments.length+' possessions that matter, about three minutes. A full game is four '+FULL_GAME.length/60+'-minute quarters, and everything you do counts double.'}</p><details><summary>How to play</summary><HowTo half={mode==='key'}/></details></div>}
  {!over&&mode==='key'&&court&&<><ScoreBug game={court} you={left} cpu={right} score={{you:game.you,cpu:game.them}} middle={['Q'+moment.quarter,(game.at+1)+' of '+game.moments.length]} onMenu={()=>setPaused(true)}/>
   <CourtStage key={game.at} game={court} tone="lime" home={where} mark={where||'SHOWCASE'} teams={kits} paused={paused} onOver={next}/>
   <p className="rr-line">{note?<b className={note.good?'good':'bad'}>{note.text}</b>:<><span><b>{game.line.pts}</b> pts</span><span><b>{game.line.reb}</b> reb</span><span><b>{game.line.ast}</b> ast</span><span><b>{game.line.stl+game.line.blk}</b> stops</span></>}</p>
   {paused&&<PauseMenu onResume={()=>setPaused(false)}><Goals goals={game.goals} line={game.line}/><button type="button" className="ui-btn ghost" onClick={()=>{setPaused(false);onChange(simRest(save,game));}}><FastForward size={18}/> Sim the rest</button><button type="button" className="ui-btn ghost" onClick={onLeave}>Leave and finish later</button></PauseMenu>}</>}
  {!over&&mode==='full'&&<><ScoreBug game={full.current} you={left} cpu={right} note={live?live.pts+' pts, '+live.reb+' reb, '+live.ast+' ast':null} onMenu={()=>setPaused(true)}/>
   <CourtStage game={full.current} tone="lime" home={where} mark={where||'SHOWCASE'} teams={kits} paused={paused} onEvent={event=>{if(['make','free','rebound','steal','block'].includes(event.kind))setLive({...full.current.stats[fives.me]});}} onOver={finish}/>
   {paused&&<PauseMenu onResume={()=>setPaused(false)}><Goals goals={game.goals} line={live} half={FULL_GAME.times}/><button type="button" className="ui-btn ghost" disabled={!canTimeout(full.current,'you')} onClick={()=>{callTimeout(full.current,'you');setPaused(false);}}><Timer size={18}/> Timeout, {full.current.time.outs.you} left</button><button type="button" className="ui-btn ghost" onClick={()=>{setPaused(false);setMode(null);full.current=null;}}><Flag size={17}/> Quit this one and start over</button></PauseMenu>}</>}
  {over&&<div className="mg-final rg-final"><div className={game.won?'won':'lost'}><Trophy size={34}/><h2>{game.won?'You win':'You lose'}</h2><strong>{game.you} – {game.them}</strong><span className="rr-grade">{game.grade}</span><p>{FACE[game.grade[0]]}</p></div>
   <Goals goals={game.goals} done={(game.goals||[]).map(goal=>({...goal,done:goalDone(goal,game)}))}/>
   {foe&&<div className={'rg-foe '+(won?'won':'lost')}><CardPhoto url={foe.photo} name={foe.name} width={260}/><span><small>{won?'You outscored':'He outscored you'}</small><b>{foe.name}</b><em>{game.line.pts} to {foe.pts}</em></span></div>}
   {full.current&&<QuarterLine game={full.current} you={left} cpu={right}/>}
   <dl className="rr-box">{[['Points',game.line.pts],['Rebounds',game.line.reb],['Assists',game.line.ast],['Steals',game.line.stl],['Blocks',game.line.blk],['Shooting',game.line.made+'/'+game.line.shots]].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>{game.full&&<p className="rg-small">Full games count double toward your season, and that’s what you see here.</p>}
   <button type="button" className="ui-btn" onClick={onDone}>Continue</button></div>}
 </Overlay>;
}
