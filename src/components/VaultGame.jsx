import React,{useMemo,useRef,useState} from 'react';
import {FastForward,Flag,Pause,Play,Trophy,Volume2,VolumeX,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import CourtStage from './CourtStage.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {MODS,createCourt,simCourt} from '../lib/court.js';
import {PACK_TYPES,cardRating} from '../lib/myteamRules.js';
import {TARGET,buildOpponent,levelOf,settleMatch} from '../lib/myteamGame.js';
import {setSoundPrefs,sfx,soundPrefs} from '../lib/sound.js';

const average=cards=>Math.round(cards.reduce((sum,card)=>sum+cardRating(card),0)/cards.length);
export const Five=({cards,name,side})=><div className={'cg-five '+side}><small>{name}</small><b>{average(cards)}</b><div>{cards.map(card=><span key={card.id}><CardPhoto url={card.photo} name={card.player.name}/><i>{cardRating(card)}</i></span>)}</div></div>;
export const HowTo=()=><ul className="cg-how"><li><b>Move</b> with the left pad or arrow keys.</li><li><b>Shoot:</b> hold, then let go on green. A quick tap is a pump fake. Tap near the rim to finish.</li><li><b>Pass</b> goes where you’re aiming. <b>Move</b> is a crossover that can freeze your man.</li><li><b>Defense:</b> stay in front, time your Block, and don’t reach too much.</li><li>After a steal or rebound, take it back past the arc.</li></ul>;
export function CourtTop({you,cpu,score,middle,onMenu,label='Pause'}){return <header className="cg-top"><span><small>{you}</small><b key={'y'+score.you}>{score.you}</b></span><strong>{middle}</strong><span><b key={'c'+score.cpu}>{score.cpu}</b><small>{cpu}</small></span>{onMenu&&<button type="button" onClick={onMenu} aria-label={label}><Pause size={19}/></button>}</header>;}
export function PauseMenu({children,onResume}){const [sound,setSound]=useState(soundPrefs().on);return <div className="cg-pause" role="dialog" aria-label="Paused"><h2>Paused</h2><button type="button" className="ui-btn" onClick={onResume}><Play size={18}/> Keep playing</button>{children}<button type="button" className="ui-btn ghost" onClick={()=>{const next=setSoundPrefs({on:!sound}).on;setSound(next);if(next)sfx('on');}}>{sound?<Volume2 size={18}/>:<VolumeX size={18}/>} Sound {sound?'on':'off'}</button><HowTo/></div>;}
export function BoxScore({rows}){return <table className="cg-box"><thead><tr><th scope="col">Your team</th>{['PTS','FG','REB','AST','STL','BLK'].map(name=><th scope="col" key={name}>{name}</th>)}</tr></thead><tbody>{rows.map(({card,row})=><tr key={card.id}><th scope="row"><CardPhoto url={card.photo} name={card.player.name}/><b>{card.player.name}</b></th><td>{row.pts}</td><td>{row.made}/{row.shots}</td><td>{row.reb}</td><td>{row.ast}</td><td>{row.stl}</td><td>{row.blk}</td></tr>)}</tbody></table>;}

export default function VaultGame({lineup,pool,level,record,photoFor,onFinish,onClose,onRematch,target=TARGET,slots,settle,again='Play again',mods=[],credit=1}){
 const info=levelOf(level),judge=won=>{const out=settle?{record,...settle(won)}:settleMatch(record,level,won);return {...out,credits:out.credits*credit};};
 const teams=useMemo(()=>({you:lineup.map(card=>({...card,photo:photoFor(card)})),cpu:buildOpponent(pool,level,Math.random,slots).map(card=>({...card,photo:photoFor(card)}))}),[]);
 const game=useRef(null);game.current??=createCourt({...teams,target,sharp:info.sharp,mods});
 const [stage,setStage]=useState('ready'),[paused,setPaused]=useState(false),[score,setScore]=useState({you:0,cpu:0}),[result,setResult]=useState(null),settled=useRef(false);
 const finish=court=>{if(settled.current)return;settled.current=true;const won=court.over.winner==='you',outcome=judge(won);setScore({...court.score});setResult({...outcome,won});setStage('over');sfx(won?'win':'lose');onFinish(outcome);};
 const forfeit=()=>{if(!settled.current&&stage==='live'){settled.current=true;onFinish(judge(false));}onClose();};
 const leave=()=>stage==='live'?setPaused(true):onClose();
 return <Overlay className="cg ui-purple" onClose={leave} label={'HardwoodVault game, '+info.name}>
  {stage==='ready'&&<div className="cg-ready"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>{info.name}</h2><p>First to {target}</p><Five cards={teams.you} name="Your five" side="you"/><em>VS</em><Five cards={teams.cpu} name="CPU" side="cpu"/>{mods.length>0&&<p className="cg-mods">{mods.map(id=>MODS[id]?.name).join(', ')} is on right now</p>}<button type="button" className="ui-btn" data-sfx="whistle" onClick={()=>setStage('live')}>Tip off</button><details><summary>How to play</summary><HowTo/></details></div>}
  {stage==='live'&&<><CourtTop you="You" cpu="CPU" score={score} middle={'First to '+target} onMenu={()=>setPaused(true)}/><CourtStage game={game.current} paused={paused} mark="HARDWOOD" onEvent={event=>{if(event.kind==='make')setScore({...game.current.score});}} onOver={finish}/>
   {paused&&<PauseMenu onResume={()=>setPaused(false)}><button type="button" className="ui-btn ghost" onClick={()=>{setPaused(false);finish(simCourt(game.current));}}><FastForward size={18}/> Sim to the end</button><button type="button" className="ui-btn ghost" onClick={forfeit}><Flag size={17}/> Leave, counts as a loss</button></PauseMenu>}</>}
  {stage==='over'&&result&&<div className="mg-final"><div className={result.won?'won':'lost'}><Trophy size={34}/><h2>{result.won?'You win':'You lose'}</h2><strong>{score.you} – {score.cpu}</strong><p>+{result.credits.toLocaleString()} credits{result.record.streak>1?', '+result.record.streak+' wins in a row':''}{result.pack?', plus a free '+(PACK_TYPES[result.pack]?.name||'pack'):''}</p>{result.note&&<p>{result.note}</p>}</div>
   <BoxScore rows={teams.you.map((card,i)=>({card,row:game.current.stats[i]}))}/><div className="mg-again"><button type="button" className="ui-btn" onClick={onRematch}>{result.again||again}</button><button type="button" className="ui-btn ghost" onClick={onClose}>Done</button></div></div>}
 </Overlay>;
}
