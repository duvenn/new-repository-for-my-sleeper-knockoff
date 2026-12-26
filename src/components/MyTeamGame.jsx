import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {FastForward,Flag,Trophy,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {PACK_TYPES,cardRating} from '../lib/myteamRules.js';
import {playSound} from '../lib/audio.js';
import {DEFENSES,LEVELS,SHOTS,TARGET,levelOf,buildOpponent,createMatch,finishMatch,planCpu,playPossession,settleMatch,shotChance,timingGrade} from '../lib/myteamGame.js';

const SLOTS=['PG','SG','SF','PF','C'];
const FIVE=[[50,82],[84,64],[16,64],[74,34],[35,30]],THREE=[[50,80],[80,46],[20,46]];
const RIM=[50,12];
const surname=name=>String(name).split(' ').slice(1).join(' ')||name;
const WORDS={perfect:'Perfect release',good:'Good release',ok:'Slightly off',bad:'Bad release'};
const describe=(event,card,helper)=>{
 const who=card.player.name,shot=event.shot==='three'?'from three':event.shot==='mid'?'from mid-range':'at the rim';
 if(event.kind==='make')return who+' scores '+shot;
 if(event.kind==='block')return helper.player.name+' blocks '+who;
 if(event.kind==='steal')return helper.player.name+' picks '+surname(who)+'’s pocket';
 if(event.kind==='second')return who+' misses, '+helper.player.name+' keeps it alive';
 return who+' misses '+shot;
};

// Sweeps back and forth; stop it in the middle.
export function Meter({speed,onRelease}){
 const bar=useRef(null),value=useRef(0),done=useRef(false),release=useRef(null);
 release.current=()=>{if(done.current)return;done.current=true;onRelease(timingGrade(Math.abs(value.current-.5)*2));};
 useEffect(()=>{
  let frame;const start=performance.now();
  const move=now=>{const t=((now-start)/speed)%2;value.current=t<1?t:2-t;if(bar.current)bar.current.style.left=value.current*100+'%';if(!done.current)frame=requestAnimationFrame(move);};
  frame=requestAnimationFrame(move);
  const key=event=>{if(event.code==='Space'||event.key==='Enter'){event.preventDefault();event.stopPropagation();release.current();}};
  window.addEventListener('keydown',key,true);
  return()=>{cancelAnimationFrame(frame);window.removeEventListener('keydown',key,true);};
 },[speed]);
 return <button type="button" className="mg-meter" onPointerDown={event=>{event.preventDefault();release.current();}}><span className="mg-bar"><i className="good"/><i className="perfect"/><u ref={bar}/></span><b>Tap to release</b></button>;
}

export function LevelPicker({record,onPick,lineupReady}){
 return <div className="mg-levels">{Object.values(LEVELS).map(level=><button type="button" key={level.id} disabled={!lineupReady} onClick={()=>onPick(level.id)}><b>{level.name}</b><small>{level.rating} OVR opponents</small><strong>{Math.round(level.reward*(1+Math.min(5,record.streak)*.1)).toLocaleString()} credits</strong></button>)}</div>;
}

export default function MyTeamGame({lineup,pool,level,record,photoFor,onFinish,onClose,onRematch,target=TARGET,slots=SLOTS,settle,again='Play again'}){
 const info=levelOf(level),SPOTS=slots.length===3?THREE:FIVE,judge=won=>settle?{record,...settle(won)}:settleMatch(record,level,won);
 const [match,setMatch]=useState(()=>createMatch(lineup,buildOpponent(pool,level,Math.random,slots),level,Math.random,target));
 const [pickIndex,setPickIndex]=useState(0),[shot,setShot]=useState(null),[plan,setPlan]=useState(null),[play,setPlay]=useState(null),[quit,setQuit]=useState(false),[result,setResult]=useState(null);
 const timers=useRef([]),settled=useRef(false);
 const later=(work,ms)=>{timers.current.push(window.setTimeout(work,ms));};
 useEffect(()=>()=>timers.current.forEach(window.clearTimeout),[]);
 const cards=useMemo(()=>new Map([...match.you,...match.cpu].map(card=>[card.id,card])),[match.you,match.cpu]);
 const mine=match.ball==='you',busy=!!play;
 useEffect(()=>{if(!match.over&&!busy&&match.ball==='cpu')setPlan(planCpu(match));},[match,busy]);
 useEffect(()=>{
  if(!match.over||busy||settled.current)return;
  settled.current=true;
  const outcome=judge(match.over==='you');setResult(outcome);onFinish(outcome,match);
 },[match,busy]);
 const run=useCallback((action)=>{
  const next=playPossession(match,action);if(next===match)return;
  setMatch(next);setPlay({event:next.log[next.log.length-1],before:match.score});
  setShot(null);setPlan(null);
  later(()=>setPlay(null),1900);
 },[match]);
 const event=play?.event,score=event&&event.kind==='make'?match.score:play?play.before:match.score;
 useEffect(()=>{if(!event)return;if(event.kind==='make')playSound(event.shot==='drive'?'dunk':'swish');else if(event.kind==='block')playSound('block');else if(event.kind==='steal')playSound('steal');else playSound('miss');},[event?.id]);
 const [shownScore,setShownScore]=useState(match.score);
 useEffect(()=>{if(!play){setShownScore(match.score);return;}setShownScore(play.before);const timer=window.setTimeout(()=>setShownScore(match.score),620);return()=>window.clearTimeout(timer);},[play,match.score]);
 const handler=mine?pickIndex:plan?.index??0,from=SPOTS[event?event.index:handler];
 const skip=()=>{timers.current.forEach(window.clearTimeout);setPlay(null);setShot(null);setPlan(null);setMatch(current=>finishMatch(current));};
 const forfeit=()=>{if(!settled.current){settled.current=true;onFinish(judge(false),match);}onClose();};
 const attack=event?event.side:match.ball,offense=match[attack],defense=match[attack==='you'?'cpu':'you'];
 const chance=(index,kind)=>Math.round(shotChance(match,'you',index,kind)*100);
 const over=match.over&&!busy;
 return <Overlay className={'mg-screen ui-purple'+(event?.kind==='make'?' scored-'+event.side:'')} onClose={()=>over?onClose():setQuit(true)} label={'HardwoodVault game, '+info.name}>
  <header className="mg-top"><span className={mine||over?'':'dim'}><small>You</small><b key={'y'+shownScore.you}>{shownScore.you}</b></span><div><small>{info.name}</small><strong>First to {target}</strong></div><span className={!mine||over?'':'dim'}><small>CPU</small><b key={'c'+shownScore.cpu}>{shownScore.cpu}</b></span><button type="button" onClick={()=>over?onClose():setQuit(true)} aria-label="Leave game"><X size={18}/></button></header>
  {!over&&<div className="mg-floor">
   <div className="mg-court"><svg viewBox="0 0 500 470" preserveAspectRatio="none" aria-hidden="true"><path d="M3 3H497V467H3Z"/><path d="M170 3V190H330V3"/><circle cx="250" cy="190" r="60"/><path d="M30 3V120A238 238 0 0 0 470 120V3"/><path d="M190 467A60 60 0 0 1 310 467"/><path className="rim" d="M215 38H285"/><circle className="rim" cx="250" cy="55" r="11"/></svg>
    {defense.map((card,index)=><span key={card.id} className={'mg-def tier-'+card.rarity.toLowerCase()+(event?.helper===card.id&&event.kind!=='miss'&&event.kind!=='second'?' big':'')} style={{left:SPOTS[index][0]+(RIM[0]-SPOTS[index][0])*.2+'%',top:SPOTS[index][1]+(RIM[1]-SPOTS[index][1])*.2+'%'}}><CardPhoto url={photoFor(card)} name={card.player.name}/></span>)}
    {offense.map((card,index)=>{const active=index===(event?event.index:handler);return <button type="button" key={card.id} disabled={!mine||busy||!!shot} aria-pressed={active} aria-label={card.player.name+', '+cardRating(card)+' overall, '+Math.round(match.stamina[card.id])+'% energy'} onClick={()=>setPickIndex(index)} className={'mg-man tier-'+card.rarity.toLowerCase()+(active?' active':'')+(event?.kind==='make'&&active?' scorer':'')+((match.hot[card.id]||0)>=2?' hot':'')} style={{left:SPOTS[index][0]+'%',top:SPOTS[index][1]+'%'}}><CardPhoto url={photoFor(card)} name={card.player.name}/><b>{cardRating(card)}</b><i><u style={{width:match.stamina[card.id]+'%'}}/></i></button>;})}
    <span key={event?'b'+event.id:'hold'+handler+attack} className={'mg-ball'+(event?' fly '+event.kind:'')} style={{'--x':from[0]+'%','--y':from[1]+'%','--rx':RIM[0]+'%','--ry':RIM[1]+'%'}}/>
   </div>
   {event&&(()=>{const card=cards.get(event.cardId),helper=cards.get(event.helper),hero=['block','steal'].includes(event.kind)?helper:card,row=match.stats[hero.id];return <div key={event.id} className={'mg-call tier-'+hero.rarity.toLowerCase()+' '+event.kind} role="status"><CardPhoto url={photoFor(hero)} name={hero.player.name}/><div><b>{event.kind==='make'?surname(card.player.name):event.kind==='block'?'Blocked':event.kind==='steal'?'Stolen':event.kind==='second'?'Second chance':'No good'}</b><p>{describe(event,card,helper)}</p><small>{event.side==='you'?WORDS[event.timing]+' · ':''}{row.pts} pts, {row.made}/{row.shots}</small></div>{event.points>0&&<strong>+{event.points}</strong>}</div>;})()}
  </div>}
  {!over&&<ol className="mg-log" aria-label="Who scored">{match.log.filter(item=>item.points&&item!==event).slice(-7).reverse().map(item=>{const card=cards.get(item.cardId);return <li key={item.id} className={item.side}><CardPhoto url={photoFor(card)} name={card.player.name}/><b>+{item.points}</b></li>;})}{!match.log.some(item=>item.points)&&<li className="none">Scorers show up here</li>}</ol>}
  {!over&&<footer className="mg-controls">
   {quit?<><p>Leave now and it counts as a loss.</p><div><button type="button" className="ui-btn ghost" onClick={()=>setQuit(false)}>Keep playing</button><button type="button" className="ui-btn" onClick={forfeit}><Flag size={17}/> Leave</button></div></>
   :busy?<p className="mg-wait">{'\u00a0'}</p>
   :shot?<Meter speed={shot==='three'?620:shot==='mid'?760:900} onRelease={timing=>run({index:pickIndex,shot,timing})}/>
   :mine?<><p><b>{match.you[pickIndex].player.name}</b> has the ball. Tap a teammate to pass, or pick a shot.</p><div className="mg-shots">{Object.values(SHOTS).map(item=><button type="button" key={item.id} onClick={()=>setShot(item.id)}><b>{item.name}</b><small>{chance(pickIndex,item.id)}% · {item.points} pts</small></button>)}</div></>
   :plan?<><p><b>{match.cpu[plan.index].player.name}</b> is coming at you. Guess the shot to shut it down.</p><div className="mg-shots">{Object.entries(DEFENSES).map(([id,label])=><button type="button" key={id} onClick={()=>run({index:plan.index,shot:plan.shot,timing:plan.timing,defense:id})}><b>{label}</b><small>{plan.tell[id]}% likely</small></button>)}</div></>:null}
   {!quit&&!shot&&!busy&&<button type="button" className="mg-skip" onClick={skip}><FastForward size={16}/> Sim to the end</button>}
  </footer>}
  {over&&result&&<div className="mg-final"><div className={match.over==='you'?'won':'lost'}><Trophy size={34}/><h2>{match.over==='you'?'You win':'You lose'}</h2><strong>{match.score.you} – {match.score.cpu}</strong><p>+{result.credits.toLocaleString()} credits{result.record.streak>1?', '+result.record.streak+' wins in a row':''}{result.pack?', plus a free '+(PACK_TYPES[result.pack]?.name||'pack'):''}</p>{result.note&&<p>{result.note}</p>}</div>
   <table><thead><tr><th scope="col">Your team</th><th scope="col">PTS</th><th scope="col">FG</th><th scope="col">REB</th><th scope="col">STL</th><th scope="col">BLK</th></tr></thead><tbody>{match.you.map((card,index)=>{const row=match.stats[card.id];return <tr key={card.id}><th scope="row"><CardPhoto url={photoFor(card)} name={card.player.name}/><span><b>{card.player.name}</b><small>{slots[index]}</small></span></th><td>{row.pts}</td><td>{row.made}/{row.shots}</td><td>{row.reb}</td><td>{row.stl}</td><td>{row.blk}</td></tr>;})}</tbody></table>
   <div className="mg-again"><button type="button" className="ui-btn" onClick={onRematch}>{result.again||again}</button><button type="button" className="ui-btn ghost" onClick={onClose}>Done</button></div></div>}
 </Overlay>;
}
