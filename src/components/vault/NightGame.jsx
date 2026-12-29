import React,{useMemo,useRef,useState} from 'react';
import {Check,Flag,RotateCcw,Timer,Trophy,X} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import CourtStage from '../CourtStage.jsx';
import ScoreBug,{benchOf} from '../ScoreBug.jsx';
import {Five,PauseMenu} from '../VaultGame.jsx';
import {FullBox} from '../CourtGame.jsx';
import {HowTo} from '../Controls.jsx';
import {Stars} from './VaultPlay.jsx';
import {callTimeout,canTimeout,createCourt,everyLine} from '../../lib/court.js';
import {judgeNight,needLine,nightCardId} from '../../lib/nightGames.js';
import {seasonTeams} from '../../lib/seasonTeams.js';
import {seasonLabel,teamName} from '../../lib/cardLibrary.js';
import {wordOf} from '../../lib/vaultKit.js';
import {sfx} from '../../lib/sound.js';

const face=cards=>cards.map(card=>({...card,photo:card.player.headshotUrl}));
// One real moment, with the real score and clock. The man of the night plays as his One Night card.
export default function NightGame({game,level,library,onDone,onClose}){
 const teams=useMemo(()=>{const all=seasonTeams(library),card=library.byId.get(nightCardId(game)),take=key=>all.get(key),you=take(game.team),cpu=take(game.foe),list=you.cards.map(c=>c.player.id===card.player.id?{...card,share:1}:c);if(!list.some(c=>c.player.id===card.player.id)){const at=list.reduce((low,c,i)=>c.ovr<list[low].ovr?i:low,0);list[at]={...card,share:1};}return {you:{...you,cards:face(list),bench:face(you.bench)},cpu:{...cpu,cards:face(cpu.cards),bench:face(cpu.bench)},hero:card};},[]);
 const fresh=()=>{const s=createCourt({you:teams.you.cards,cpu:teams.cpu.cards,bench:{you:teams.you.bench,cpu:teams.cpu.bench},sharp:level.sharp,mateSharp:.72,full:true,first:game.ball,timed:{quarters:4,length:180,q:game.q,left:game.left,ot:150,outs:2}});s.score={you:game.you,cpu:game.cpu};s.human={you:true};if(s.fouls)s.fouls={you:4,cpu:4};return s;};
 const court=useRef(null);court.current??=fresh();const [round,setRound]=useState(0),[stage,setStage]=useState('ready'),[paused,setPaused]=useState(false),[result,setResult]=useState(null),[parts,setParts]=useState(()=>judgeNight(game,court.current,everyLine(court.current)).parts),ended=useRef(false);
 const s=court.current,label=key=>{const [code,season]=key.split('-');return {code,name:seasonLabel(Number(season)).slice(2)+' '+teamName(code),word:wordOf(code)};},left=useMemo(()=>benchOf(teams.you.cards,label(game.team)),[]),right=useMemo(()=>benchOf(teams.cpu.cards,label(game.foe)),[]);
 const finish=()=>{if(ended.current)return;ended.current=true;const verdict=judgeNight(game,s,everyLine(s));setParts(verdict.parts);sfx(verdict.done?'win':'lose');setResult({...verdict,...(verdict.done?onDone(game,level):{})});setStage('over');};
 const hear=event=>{if(['make','free','block','quarter'].includes(event.kind)){const now=judgeNight(game,s,everyLine(s));setParts(now.parts);if(game.until==='quarter'&&(now.done||event.kind==='quarter'))window.setTimeout(finish,now.done?1200:200);}};
 const again=()=>{ended.current=false;court.current=fresh();setResult(null);setParts(judgeNight(game,court.current,everyLine(court.current)).parts);setPaused(false);setRound(n=>n+1);setStage('live');};
 const goal=parts.filter(part=>part.need).map(part=>teams.hero.player.name.split(' ').slice(1).join(' ')+': '+part.have+' of '+part.need+' '+part.text).join(', ');
 return <Overlay className="cg ui-purple" onClose={()=>stage==='live'?setPaused(on=>!on):onClose()} label={game.name}>
  {stage==='ready'&&<div className="cg-ready"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>{game.name}</h2><Stars have={level.stars} size={18}/><p>{game.text}</p><Five cards={teams.you.cards} name={left.name} side="you"/><em>{game.you}–{game.cpu}</em><Five cards={teams.cpu.cards} name={right.name} side="cpu"/><p className="vn-need"><b>{needLine(game)}</b></p><button type="button" className="ui-btn" data-sfx="whistle" onClick={()=>setStage('live')}>Go</button><details><summary>How to play</summary><HowTo/></details></div>}
  {stage==='live'&&<React.Fragment key={round}><ScoreBug game={s} you={left} cpu={right} note={goal||null} onMenu={()=>setPaused(true)}/><CourtStage game={s} paused={paused} home={(game.away?right:left).code} mark={(game.away?right:left).word||wordOf((game.away?right:left).code)} teams={{you:{code:left.code},cpu:{code:right.code}}} onEvent={hear} onOver={finish}/>
   {paused&&<PauseMenu onResume={()=>setPaused(false)}><button type="button" className="ui-btn ghost" disabled={!canTimeout(s,'you')} onClick={()=>{callTimeout(s,'you');setPaused(false);}}><Timer size={18}/> Timeout, {s.time.outs.you} left</button><button type="button" className="ui-btn ghost" onClick={again}><RotateCcw size={17}/> Start over</button><button type="button" className="ui-btn ghost" onClick={onClose}><Flag size={17}/> Leave</button></PauseMenu>}</React.Fragment>}
  {stage==='over'&&result&&<div className="mg-final"><div className={result.done?'won':'lost'}>{result.done?<Trophy size={34}/>:<RotateCcw size={34}/>}<h2>{result.done?'You did it':'Not that time'}</h2><strong>{s.score.you} – {s.score.cpu}</strong>{result.done&&<Stars have={level.stars} size={26}/>}{result.credits>0&&<p>+{result.credits.toLocaleString()} credits</p>}{result.card&&<p>The {teams.hero.ovr} {teams.hero.player.name} is yours.</p>}</div>
   <ul className="vn-parts">{parts.map(part=><li key={part.text} className={part.done?'ok':''}>{part.done?<Check size={18}/>:<X size={18}/>}<b>{part.need?part.have+' of '+part.need+' '+part.text:part.text}</b></li>)}</ul>
   <div className="mg-again"><button type="button" className="ui-btn" onClick={result.done?onClose:again}>{result.done?'Done':<><RotateCcw size={18}/> Run it back</>}</button><button type="button" className="ui-btn ghost" onClick={result.done?again:onClose}>{result.done?'Play it again':'Leave'}</button></div>
   <FullBox game={s} you={left} cpu={right}/></div>}
 </Overlay>;
}
