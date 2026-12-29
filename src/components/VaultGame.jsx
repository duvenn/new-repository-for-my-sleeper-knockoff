import React,{useMemo,useRef,useState} from 'react';
import {FastForward,Flag,Play,Timer,Trophy,Volume2,VolumeX,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import CourtStage from './CourtStage.jsx';
import ScoreBug,{QuarterLine,benchOf} from './ScoreBug.jsx';
import {HowTo} from './Controls.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {CourtTimeGains} from './VaultDesk.jsx';
import {MODS,callTimeout,canTimeout,createCourt,simCourt} from '../lib/court.js';
import {PACK_TYPES,cardRating} from '../lib/myteamRules.js';
import {TARGET,buildOpponent,levelOf,settleMatch} from '../lib/myteamGame.js';
import {setSoundPrefs,sfx,soundPrefs} from '../lib/sound.js';

const CREW_KITS=[['#22232b','#f0b545'],['#c0392b','#f1efe9'],['#2c5f8a','#f1efe9'],['#3f7d4a','#f1efe9'],['#d97b2b','#17151c']],average=cards=>Math.round(cards.reduce((sum,card)=>sum+cardRating(card),0)/cards.length);
export const Five=({cards,name,side})=><div className={'cg-five '+side}><small>{name}</small><b>{average(cards)}</b><div>{cards.map(card=><span key={card.id}><CardPhoto url={card.photo} name={card.player.name}/><i>{cardRating(card)}</i></span>)}</div></div>;
export function PauseMenu({children,onResume,title='Paused'}){const [sound,setSound]=useState(soundPrefs().on);return <div className="cg-pause" role="dialog" aria-label={title}><h2>{title}</h2><button type="button" className="ui-btn" data-pad="start" onClick={onResume}><Play size={18}/> Keep playing</button>{children}<button type="button" className="ui-btn ghost" onClick={()=>{const next=setSoundPrefs({on:!sound}).on;setSound(next);if(next)sfx('on');}}>{sound?<Volume2 size={18}/>:<VolumeX size={18}/>} Sound {sound?'on':'off'}</button><HowTo/></div>;}
export function BoxScore({rows}){return <table className="cg-box"><thead><tr><th scope="col">Your team</th>{['PTS','FG','FT','REB','AST','STL','BLK'].map(name=><th scope="col" key={name}>{name}</th>)}</tr></thead><tbody>{rows.map(({card,row})=><tr key={card.id}><th scope="row"><CardPhoto url={card.photo} name={card.player.name}/><b>{card.player.name}</b></th><td>{row.pts}</td><td>{row.made}/{row.shots}</td><td>{row.fta?row.ftm+'/'+row.fta:'0'}</td><td>{row.reb}</td><td>{row.ast}</td><td>{row.stl}</td><td>{row.blk}</td></tr>)}</tbody></table>;}

export default function VaultGame({lineup,library,level,record,photoFor,onFinish,onClose,onRematch,target=TARGET,slots,settle,again='Play again',mods=[],credit=1,timed=null,kit=null,tune=null,venue='arena',half=false,title=null,home=null}){
 const info=levelOf(level),judge=won=>{const out=settle?{record,...settle(won)}:settleMatch(record,level,won);return {...out,credits:out.credits*credit*(timed?2:1)};};
 const teams=useMemo(()=>({you:lineup.map(card=>({...card,photo:photoFor(card)})),cpu:buildOpponent(library,level,Math.random,slots)}),[]);teams.cpu.forEach(card=>{card.photo=photoFor(card);});if(title){teams.cpu.label=title;teams.cpu.code=undefined;}
 const game=useRef(null);game.current??=createCourt({...teams,target,timed,sharp:info.sharp,mods,tune,full:!half,tip:Boolean(timed)&&!half});if(timed)game.current.human={you:true};
 const bugs=useMemo(()=>[benchOf(teams.you,{name:'You',color:'#7a2fa8'}),benchOf(teams.cpu,{name:teams.cpu.label||'CPU',code:teams.cpu.code,color:'#8a2f1c'})],[]);
 const kits=useMemo(()=>({you:kit||{colors:['#7a2fa8','#ffffff'],word:'VAULT'},cpu:teams.cpu.code?{code:teams.cpu.code}:{colors:title?CREW_KITS[title.length%CREW_KITS.length]:['#c8501f','#ffffff'],word:title?'PARK':'RIVALS'}}),[]);
 const [stage,setStage]=useState('ready'),[paused,setPaused]=useState(false),[score,setScore]=useState({you:0,cpu:0}),[result,setResult]=useState(null),settled=useRef(false),dunks=useRef(0);
 const finish=court=>{if(settled.current)return;settled.current=true;const won=court.over.winner==='you',outcome=judge(won);const earned=onFinish(outcome,{won,dunks:dunks.current,lines:teams.you.map((card,i)=>({card,row:court.stats[i]}))});setScore({...court.score});setResult({...outcome,won,earned});setStage('over');sfx(won?'win':'lose');};
 const forfeit=()=>{if(!settled.current&&stage==='live'){settled.current=true;onFinish(judge(false));}onClose();};
 const leave=()=>stage==='live'?setPaused(on=>!on):onClose();
 return <Overlay className="cg ui-purple" onClose={leave} label={'HardwoodVault game, '+info.name}>
  {stage==='ready'&&<div className="cg-ready"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>{title||info.name}</h2><p>{timed?'Four '+timed.length/60+'-minute quarters':'First to '+target+(half?', one basket. Take it back past the arc after a miss.':'')}</p><Five cards={teams.you} name={teams.you.length===5?'Your five':teams.you.length===1?'You':'Your three'} side="you"/><em>VS</em><Five cards={teams.cpu} name={teams.cpu.label||'CPU'} side="cpu"/>{mods.length>0&&<p className="cg-mods">{mods.map(id=>MODS[id]?.name).join(', ')} is on right now</p>}<button type="button" className="ui-btn" data-sfx="whistle" onClick={()=>setStage('live')}>Tip off</button><details><summary>How to play</summary><HowTo half={half}/></details></div>}
  {stage==='live'&&<><ScoreBug game={game.current} you={bugs[0]} cpu={bugs[1]} onMenu={()=>setPaused(true)}/><CourtStage game={game.current} paused={paused} mark={venue==='park'?'THE PARK':venue==='threes'?'3s':'HARDWOOD'} venue={venue} home={home} teams={kits} onEvent={event=>{if(event.kind==='make'&&event.shot==='dunk'&&game.current.P[event.p].side==='you')dunks.current++;if(event.kind==='make'||event.kind==='free')setScore({...game.current.score});}} onOver={finish}/>
   {paused&&<PauseMenu onResume={()=>setPaused(false)}>{timed&&<button type="button" className="ui-btn ghost" disabled={!canTimeout(game.current,'you')} onClick={()=>{callTimeout(game.current,'you');setPaused(false);}}><Timer size={18}/> Timeout, {game.current.time.outs.you} left</button>}<button type="button" className="ui-btn ghost" onClick={()=>{setPaused(false);finish(simCourt(game.current));}}><FastForward size={18}/> Sim to the end</button><button type="button" className="ui-btn ghost" onClick={forfeit}><Flag size={17}/> Leave, counts as a loss</button></PauseMenu>}</>}
  {stage==='over'&&result&&<div className="mg-final"><div className={result.won?'won':'lost'}><Trophy size={34}/><h2>{result.won?'You win':'You lose'}</h2><strong>{score.you} – {score.cpu}</strong><p>+{result.credits.toLocaleString()} credits{result.record.streak>1?', '+result.record.streak+' wins in a row':''}{result.pack?', plus a free '+(PACK_TYPES[result.pack]?.name||'pack'):''}</p>{result.note&&<p>{result.note}</p>}{result.earned?.daily&&<p>First win of the day: a free {PACK_TYPES[result.earned.daily].name} pack.</p>}</div>
   {result.earned?.gains?.length>0&&<CourtTimeGains gains={result.earned.gains}/>}
   <QuarterLine game={game.current} you={bugs[0]} cpu={bugs[1]}/><BoxScore rows={teams.you.map((card,i)=>({card,row:game.current.stats[i]}))}/><div className="mg-again"><button type="button" className="ui-btn" onClick={onRematch}>{result.again||again}</button><button type="button" className="ui-btn ghost" onClick={onClose}>Done</button></div></div>}
 </Overlay>;
}
