import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Camera,FastForward,Flag,Gamepad2,Pause,Play,Timer,Trophy,Tv,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import CourtStage from './CourtStage.jsx';
import ScoreBug,{QuarterLine,benchOf} from './ScoreBug.jsx';
import {Five,PauseMenu} from './VaultGame.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {HowTo} from './Controls.jsx';
import {callTimeout,canTimeout,createCourt,everyLine,simCourt,simQuarter} from '../lib/court.js';
import {sfx} from '../lib/sound.js';

const photo=cards=>cards.map(card=>({...card,photo:card.photo||card.player.headshotUrl}));
// Everybody's line, one team at a time.
export function FullBox({game,you,cpu,seat='you'}){
 const [side,setSide]=useState(seat),rows=everyLine(game).filter(l=>l.side===side&&(l.on||l.mins>0||l.row.shots));
 return <section className="sb-box"><div className="ui-seg" role="group" aria-label="Team">{[[seat,you],[seat==='you'?'cpu':'you',cpu]].map(([id,team])=><button type="button" key={id} className={side===id?'active':''} aria-pressed={side===id} onClick={()=>setSide(id)}>{team.name}</button>)}</div>
  <div className="sb-scroll"><table className="cg-box"><thead><tr><th scope="col">Player</th>{[...(game.time?['MIN']:[]),'PTS','FG','3PT','FT','REB','AST','STL','BLK',...(game.fouls?['PF']:[])].map(name=><th scope="col" key={name}>{name}</th>)}</tr></thead><tbody>{rows.sort((a,b)=>b.row.pts-a.row.pts).map(({card,row,mins})=><tr key={card.id}><th scope="row"><CardPhoto url={card.photo||card.player.headshotUrl} name={card.player.name}/><b>{card.player.name}</b></th>{game.time&&<td>{Math.round(mins/60)}</td>}<td>{row.pts}</td><td>{row.made}/{row.shots}</td><td>{row.threes}</td><td>{row.fta?row.ftm+'/'+row.fta:'0'}</td><td>{row.reb}</td><td>{row.ast}</td><td>{row.stl}</td><td>{row.blk}</td>{game.fouls&&<td>{row.pf}</td>}</tr>)}</tbody></table></div></section>;
}
// One court game with a real clock. You can play it, or sit back and watch the computer play both sides, and change your
// mind in the middle. team: {name, code, cards, bench}. Whoever opens it decides what the result is worth.
export default function CourtGame({title,text,you,cpu,timed,target=15,sharp=.6,mateSharp=.62,real=false,watching=false,swap=true,tone='purple',mark='COURTSIDE',home=null,mods=[],start,startLabel,skipReady=false,onDone,onQuit,doneLabel='Done',note}){
 const game=useRef(null);if(!game.current){const s=game.current=createCourt({you:photo(you.cards),cpu:photo(cpu.cards),bench:{you:photo(you.bench||[]),cpu:photo(cpu.bench||[])},timed,target,sharp,mateSharp:watching?sharp:mateSharp,real,mods,full:true,tip:Boolean(timed&&(timed.q||1)===1&&(timed.left===undefined||timed.left>=(timed.length||120)))});start?.(s);}
 const s=game.current,left=useMemo(()=>benchOf(you.cards,you),[]),right=useMemo(()=>benchOf(cpu.cards,cpu),[]);
 // When you're only watching, each side wears its own color. Dark ones are lifted so they still show on the floor.
 const tints=useMemo(()=>{const lift=hex=>{const n=parseInt(String(hex).slice(1,7),16)||0,c=[n>>16&255,n>>8&255,n&255],l=(c[0]*299+c[1]*587+c[2]*114)/1000,k=l<92?(92-l)/255:0;return 'rgb('+c.map(v=>Math.round(v+(255-v)*k*1.25)).join(',')+')';},a=lift(left.color);let b=lift(right.color);const far=(x,y)=>x.match(/\d+/g).reduce((sum,v,i)=>sum+Math.abs(v-y.match(/\d+/g)[i]),0);if(far(a,b)<110)b='#f2efe8';return {you:a,cpu:b};},[]);
 const [stage,setStage]=useState(skipReady?'live':'ready'),[watch,setWatch]=useState(watching),[paused,setPaused]=useState(false),[speed,setSpeed]=useState(1),[tv,setTv]=useState(()=>window.innerWidth>window.innerHeight),[brk,setBrk]=useState(null),over=useRef(false);
 const finish=()=>{if(over.current)return;over.current=true;setBrk(null);setStage('over');sfx(watch||s.score.you>s.score.cpu?'win':'lose');};
 const hear=event=>{if(event.kind==='quarter'&&!event.last){setBrk(event.q);window.setTimeout(()=>setBrk(old=>old===event.q?null:old),2500);}};
 const jump=()=>{setPaused(false);setBrk(null);if(s.time)simQuarter(s);else simCourt(s);if(s.phase==='over')finish();else{const q=s.time.q-1;setBrk(q);window.setTimeout(()=>setBrk(old=>old===q?null:old),2500);}};
 useEffect(()=>{s.human={you:!watch};s.brains.you.sharp=watch?sharp:mateSharp;},[watch]);
 const quit=()=>stage==='live'?setPaused(on=>!on):stage==='over'?onDone(s):onQuit();
 return <Overlay className={'cg ui-'+tone+(watch&&stage==='live'?' watching':'')} onClose={quit} label={title}>
  {stage==='ready'&&<div className="cg-ready"><button type="button" className="ui-close" onClick={onQuit} aria-label="Close"><X size={18}/></button><h2>{title}</h2>{text&&<p>{text}</p>}<Five cards={s.P.filter(p=>p.side==='you').map(p=>p.card)} name={you.name} side="you"/><em>VS</em><Five cards={s.P.filter(p=>p.side==='cpu').map(p=>p.card)} name={cpu.name} side="cpu"/><button type="button" className="ui-btn" data-sfx="whistle" onClick={()=>setStage('live')}>{startLabel||(watch?'Tip off':'Play')}</button>{!watch&&<details><summary>How to play</summary><HowTo/></details>}</div>}
  {stage==='live'&&<><ScoreBug game={s} you={left} cpu={right} note={note} onMenu={()=>setPaused(true)}/>
   <CourtStage game={s} tone={tone} home={home} mark={mark} paused={paused||brk!==null&&!s.time} watch={watch} tv={watch&&tv} speed={watch?speed:1} colors={watch?tints:null} teams={{you:{code:you.code,colors:you.colors,word:you.word},cpu:{code:cpu.code,colors:cpu.colors,word:cpu.word}}} onEvent={hear} onOver={finish}/>
   {watch&&<div className="cw-bar"><button type="button" onClick={()=>setPaused(on=>!on)} aria-label={paused?'Resume':'Pause'}>{paused?<Play size={19}/>:<Pause size={19}/>}</button><div className="ui-seg" role="group" aria-label="Speed">{[1,2,4].map(n=><button type="button" key={n} className={speed===n?'active':''} aria-pressed={speed===n} onClick={()=>setSpeed(n)}>{n}x</button>)}</div><button type="button" onClick={()=>setTv(on=>!on)} aria-label={tv?'Court camera':'TV camera'}>{tv?<Camera size={19}/>:<Tv size={19}/>}</button><button type="button" onClick={jump}><FastForward size={19}/><span>{s.time?'Next quarter':'Skip'}</span></button>{swap&&<button type="button" onClick={()=>{setWatch(false);setSpeed(1);}}><Gamepad2 size={19}/><span>Take control</span></button>}</div>}
   {brk!==null&&s.time&&<div className="cw-break" role="status"><h2>{brk===s.time.of/2?'Halftime':'End of '+(brk>s.time.of?'overtime':'Q'+brk)}</h2><QuarterLine game={s} you={left} cpu={right}/></div>}
   {paused&&!watch&&<PauseMenu onResume={()=>setPaused(false)}>{s.time&&<button type="button" className="ui-btn ghost" disabled={!canTimeout(s,'you')} onClick={()=>{callTimeout(s,'you');setPaused(false);}}><Timer size={18}/> Timeout, {s.time.outs.you} left</button>}{swap&&<button type="button" className="ui-btn ghost" onClick={()=>{setWatch(true);setPaused(false);}}><Tv size={18}/> Let the CPU play and watch</button>}<button type="button" className="ui-btn ghost" onClick={()=>{setPaused(false);simCourt(s);finish();}}><FastForward size={18}/> Sim to the end</button>{onQuit&&<button type="button" className="ui-btn ghost" onClick={onQuit}><Flag size={17}/> Leave</button>}</PauseMenu>}
   {paused&&watch&&<div className="cg-pause cw-pause" role="dialog" aria-label="Paused"><h2>Paused</h2><QuarterLine game={s} you={left} cpu={right}/><FullBox game={s} you={left} cpu={right}/><button type="button" className="ui-btn" onClick={()=>setPaused(false)}><Play size={18}/> Keep watching</button><button type="button" className="ui-btn ghost" onClick={()=>{setPaused(false);simCourt(s);finish();}}><FastForward size={18}/> Sim to the end</button>{onQuit&&<button type="button" className="ui-btn ghost" onClick={onQuit}>Leave</button>}</div>}</>}
  {stage==='over'&&<div className="mg-final"><div className={watch||s.score.you>s.score.cpu?'won':'lost'}><Trophy size={34}/><h2>{(s.score.you>s.score.cpu?left:right).name} win{(s.score.you>s.score.cpu?left:right).name.endsWith('s')?'':'s'}</h2><strong>{s.score.you} – {s.score.cpu}</strong></div><QuarterLine game={s} you={left} cpu={right}/><FullBox game={s} you={left} cpu={right}/><button type="button" className="ui-btn" onClick={()=>onDone(s)}>{doneLabel}</button></div>}
 </Overlay>;
}
