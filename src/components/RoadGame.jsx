import React,{useMemo,useRef,useState} from 'react';
import {FastForward,Flag,Play,Timer,Trophy,Zap} from 'lucide-react';
import Overlay from './Overlay.jsx';
import CourtStage from './CourtStage.jsx';
import ScoreBug,{QuarterLine,benchOf,quarterName} from './ScoreBug.jsx';
import {PauseMenu} from './VaultGame.jsx';
import {HowTo} from './Controls.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {Goals} from './road/RoadLife.jsx';
import {callTimeout,canTimeout,createCourt,simCourt} from '../lib/court.js';
import {FULL_GAME,STRETCH,STRETCHES,closeStretch,fivesFor,openStretch,playedGame,simRest,stretchOf} from '../lib/road.js';
import {beatHim,goalDone} from '../lib/roadLife.js';
import {facePicture} from '../lib/ownFace.js';
import {sfx} from '../lib/sound.js';

const FACE={A:'You were special tonight.',B:'Coach noticed.',C:'You can play better than that.',D:'Forget this one.'};
const BREAK=[(g,d)=>d>0?'Good start. Keep going.':'Long way to go. Settle in.',(g,d)=>d>8?'Halfway there. Don’t let up.':d<-8?'We’ve been here before. Get stops.':'Anybody’s game at the half.',(g,d)=>Math.abs(d)<9?'This is it. The ball’s coming to you.':d>0?'Close it out.':'Twelve minutes. Go get it back.'];
// You control one player the whole way. Check in for the end of every quarter, or play every minute of it.
export default function RoadGame({save,game,pool,face=null,mods=[],onChange,onDone,onLeave}){
 const fives=useMemo(()=>{const out=fivesFor(save,game,pool);if(face)out.you=out.you.map(card=>card.id==='me'?{...card,photo:facePicture(face),look:{...card.look,face}}:card);return out;},[game.id]),[paused,setPaused]=useState(false),[mode,setMode]=useState(null),court=useRef(null),[live,setLive]=useState(null),[count,setCount]=useState(0),done=useRef(false);
 const sharp=Math.max(.1,Math.min(.95,(game.strength-68)/28)),mate=.35+save.trust*.004,q=stretchOf(game),base={you:fives.you,cpu:fives.cpu,lock:fives.me,full:true,sharp,mateSharp:mate,mods,feature:game.role.share};
 // Everybody's legs are as heavy as they would be by now, and yours remember last night too.
 const tire=(s,quarter)=>{for(const p of s.P){p.wind=Math.max(62,100-(quarter-1)*7-(p.id===s.lock?(100-save.energy)*.22:0));p.en=Math.min(p.en,p.wind);}return s;};
 const checkIn=()=>{const open=openStretch(save,game),at=stretchOf(open),s=createCourt({...base,first:at%2?'you':'cpu',timed:{quarters:STRETCHES,length:STRETCH.length,q:at,left:STRETCH.left[at-1],stop:at<STRETCHES?at:0,ot:60,outs:2}});
  s.score={you:open.you,cpu:open.them};s.human={you:true};if(s.fouls)s.fouls={you:3,cpu:3};tire(s,at);court.current=s;done.current=false;setLive({...s.stats[fives.me]});setCount(n=>n+1);if(open!==game)onChange(open);setMode('key');};
 const horn=()=>{if(done.current)return;done.current=true;const after=closeStretch(save,game,court.current,fives.me);if(after.over)sfx(after.won?'win':'lose');setPaused(false);setMode(after.over?'done':'break');onChange(after);};
 const skip=()=>{done.current=true;const s=court.current;setPaused(false);s.human=null;const after=closeStretch(save,game,simCourt(s),fives.me),end=simRest(save,after);sfx(end.won?'win':'lose');setMode('done');onChange(end);};
 const begin=()=>{const s=court.current=tire(createCourt({...base,timed:{quarters:FULL_GAME.quarters,length:FULL_GAME.length},tip:true}),1);s.human={you:true};setLive({...s.stats[fives.me]});setMode('full');};
 const finish=s=>{const after=playedGame(save,game,s,fives.me);sfx(after.won?'win':'lose');setMode('done');onChange(after);};
 const total=live?Object.fromEntries(Object.keys(game.line).map(key=>[key,(game.line[key]||0)+(Number(live[key])||0)])):game.line,hear=event=>{if(['make','free','miss','rebound','steal','block'].includes(event.kind))setLive({...court.current.stats[fives.me]});};
 const where=save.team?game.home===false?game.opponent:save.team:null,over=game.over,kits={you:save.team?{code:save.team}:{colors:['#4f7a1a','#ffffff'],word:'PROSPECTS'},cpu:game.opponent?{code:game.opponent}:{colors:['#8a2f1c','#ffffff'],word:'PROSPECTS'}},left=useMemo(()=>benchOf(fives.you,{name:save.team||'You',code:save.team,color:'#5f8a1c'}),[game.id]),right=useMemo(()=>benchOf(fives.cpu,{name:game.opponent||'Opp',code:game.opponent,color:'#8a2f1c'}),[game.id]),foe=game.foe,won=beatHim(game),last=game.log.at(-1),playing=mode==='key'||mode==='full';
 return <Overlay className="cg ui-lime rr-game" onClose={over?onDone:playing?()=>setPaused(on=>!on):onLeave} label={game.label}>
  {!over&&!mode&&<div className="cg-ready rg-ready"><h2>{game.label}</h2><p>{game.at||game.open?'It’s '+game.you+'–'+game.them+' in the '+quarterName(q)+'. ':''}{game.role.name==='Bench'?'You’re coming off the bench tonight.':game.role.name==='Sixth man'?'First one off the bench.':game.role.name==='Star'?'This team goes as far as you take it.':''}</p>
   {foe&&<div className="rg-foe"><CardPhoto url={foe.photo} name={foe.name} width={260}/><span><small>Tonight you’re up against</small><b>{foe.name}</b><em>Outscore him. He’s good for about {foe.pts}.</em></span></div>}
   {!!game.goals?.length&&<section className="rg-goals"><h3>What Coach wants</h3><Goals goals={game.goals}/></section>}
   <button type="button" className="ui-btn" data-sfx="whistle" onClick={checkIn}><Zap size={19}/> {game.at||game.open?'Check back in':'Big minutes'}</button>{!game.at&&!game.open&&<button type="button" className="ui-btn ghost" data-sfx="whistle" onClick={begin}><Play size={18}/> Full game</button>}
   <p className="rg-small">{game.at||game.open?'You play the end of every quarter.':'Big minutes is the end of every quarter, five on five with the clock running, about five minutes in all. A full game is four '+FULL_GAME.length/60+'-minute quarters, and everything you do counts double.'}</p><details><summary>How to play</summary><HowTo/></details></div>}
  {!over&&mode==='key'&&court.current&&<><ScoreBug game={court.current} you={left} cpu={right} note={total.pts+' pts, '+total.reb+' reb, '+total.ast+' ast'} onMenu={()=>setPaused(true)}/>
   <CourtStage key={count} game={court.current} tone="lime" home={where} mark={where||'SHOWCASE'} teams={kits} paused={paused} onEvent={hear} onOver={horn}/>
   {paused&&<PauseMenu onResume={()=>setPaused(false)}><Goals goals={game.goals} line={total}/><button type="button" className="ui-btn ghost" disabled={!canTimeout(court.current,'you')} onClick={()=>{callTimeout(court.current,'you');setPaused(false);}}><Timer size={18}/> Timeout, {court.current.time.outs.you} left</button><button type="button" className="ui-btn ghost" onClick={skip}><FastForward size={18}/> Sim the rest</button><button type="button" className="ui-btn ghost" onClick={onLeave}>Leave and finish later</button></PauseMenu>}</>}
  {!over&&mode==='break'&&last&&<div className="cg-ready rg-break"><small>End of the {quarterName(last.quarter)}</small><strong>{game.you}<i>–</i>{game.them}</strong><p>{BREAK[last.quarter-1]?.(game,game.you-game.them)}</p>
   <dl className="rr-box">{[['PTS',total.pts],['REB',total.reb],['AST',total.ast],['STL',total.stl],['BLK',total.blk],['FG',total.made+'/'+total.shots]].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl><Goals goals={game.goals} line={game.line}/>
   <button type="button" className="ui-btn" data-sfx="whistle" onClick={checkIn}><Zap size={19}/> {q===STRETCHES?'Close it out':'Check back in'}</button><button type="button" className="ui-btn ghost" onClick={()=>{const end=simRest(save,game);sfx(end.won?'win':'lose');setMode('done');onChange(end);}}><FastForward size={18}/> Sim the rest</button></div>}
  {!over&&mode==='full'&&<><ScoreBug game={court.current} you={left} cpu={right} note={live?live.pts+' pts, '+live.reb+' reb, '+live.ast+' ast':null} onMenu={()=>setPaused(true)}/>
   <CourtStage game={court.current} tone="lime" home={where} mark={where||'SHOWCASE'} teams={kits} paused={paused} onEvent={hear} onOver={finish}/>
   {paused&&<PauseMenu onResume={()=>setPaused(false)}><Goals goals={game.goals} line={live} half={FULL_GAME.times}/><button type="button" className="ui-btn ghost" disabled={!canTimeout(court.current,'you')} onClick={()=>{callTimeout(court.current,'you');setPaused(false);}}><Timer size={18}/> Timeout, {court.current.time.outs.you} left</button><button type="button" className="ui-btn ghost" onClick={()=>{setPaused(false);setMode(null);court.current=null;setLive(null);}}><Flag size={17}/> Quit this one and start over</button></PauseMenu>}</>}
  {over&&<div className="mg-final rg-final"><div className={game.won?'won':'lost'}><Trophy size={34}/><h2>{game.won?'You win':'You lose'}</h2><strong>{game.you} – {game.them}</strong><span className="rr-grade">{game.grade}</span><p>{FACE[game.grade[0]]}</p></div>
   <Goals goals={game.goals} done={(game.goals||[]).map(goal=>({...goal,done:goalDone(goal,game)}))}/>
   {foe&&<div className={'rg-foe '+(won?'won':'lost')}><CardPhoto url={foe.photo} name={foe.name} width={260}/><span><small>{won?'You outscored':'He outscored you'}</small><b>{foe.name}</b><em>{game.line.pts} to {foe.pts}</em></span></div>}
   {game.full&&court.current&&<QuarterLine game={court.current} you={left} cpu={right}/>}
   <dl className="rr-box">{[['Points',game.line.pts],['Rebounds',game.line.reb],['Assists',game.line.ast],['Steals',game.line.stl],['Blocks',game.line.blk],['Shooting',game.line.made+'/'+game.line.shots]].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl><p className="rg-small">{game.full?'Full games count double toward your season, and that’s what you see here.':'Your numbers from the minutes you weren’t on screen are in here too.'}</p>
   <button type="button" className="ui-btn" onClick={onDone}>Continue</button></div>}
 </Overlay>;
}
