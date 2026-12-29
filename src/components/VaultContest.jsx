import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Trophy,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {sfx} from '../lib/sound.js';
import {BALLS,RACKS,ballValue,contestChance,contestCredits,contestRivals,timingGrade} from '../lib/myteamGame.js';
import {cardRating} from '../lib/myteamRules.js';
import {holdMusic} from '../lib/introSong.js';

const SPOTS=[[9,20],[21,57],[50,60],[79,57],[91,20]];
// Twenty-five shots. The marker never stops, so rhythm matters more than waiting.
export default function VaultContest({card,library,photoFor,onFinish,onClose,credit=1}){
 const [shots,setShots]=useState([]),[last,setLast]=useState(null),[result,setResult]=useState(null);
 const bar=useRef(null),value=useRef(0),lock=useRef(0),list=useRef([]),paid=useRef(false),rivals=useMemo(()=>contestRivals(library),[library]);
 const total=RACKS*BALLS,ball=shots.length,rack=Math.min(RACKS-1,Math.floor(ball/BALLS)),score=shots.reduce((sum,hit,i)=>sum+(hit?ballValue(i):0),0),over=ball>=total,speed=Math.max(420,680-rack*50);
 useEffect(()=>holdMusic(),[]);
 const speedRef=useRef(speed);speedRef.current=speed;
 useEffect(()=>{if(over)return;let frame,at=performance.now(),t=0;const move=now=>{t=(t+(now-at)/speedRef.current)%2;at=now;value.current=t<1?t:2-t;if(bar.current)bar.current.style.transform='translateX('+value.current*100+'%)';frame=requestAnimationFrame(move);};frame=requestAnimationFrame(move);return()=>cancelAnimationFrame(frame);},[over]);
 const shoot=()=>{
  if(over||performance.now()<lock.current)return;lock.current=performance.now()+360;
  const timing=timingGrade(Math.abs(value.current-.5)*2),hit=Math.random()<contestChance(card,timing);
  sfx(timing==='perfect'&&hit?'perfect':'tap');sfx(hit?'swish':'rim',.42);list.current=[...list.current,hit];setShots(list.current);setLast({id:ball,hit,timing,points:hit?ballValue(ball):0});
 };
 useEffect(()=>{const key=event=>{if((event.code==='Space'||event.key==='Enter')&&!over){event.preventDefault();shoot();}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key);});
 useEffect(()=>{if(!over||paid.current)return;paid.current=true;const place=1+rivals.filter(rival=>rival.score>score).length,credits=contestCredits(score,place)*credit;sfx(place===1?'win':'lose');setResult({place,credits});onFinish({score,place,credits});},[over]);
 const board=[{name:card.player.name,photo:photoFor(card),score,you:true},...rivals.map(rival=>({name:rival.player.name,photo:rival.player.headshotUrl,score:rival.score}))].sort((a,b)=>b.score-a.score||(a.you?-1:1));
 return <Overlay className="vc-screen ui-purple" onClose={onClose} label="Three-point contest">
  <header className="mg-top vc-top"><span><small>Score</small><b key={score}>{score}</b></span><div><small>Three-point contest</small><strong>{over?'Final':'Rack '+(rack+1)+' of '+RACKS}</strong></div><button type="button" onClick={onClose} aria-label="Leave contest"><X size={18}/></button></header>
  {!over?<><div className="vc-floor"><svg viewBox="0 0 500 380" preserveAspectRatio="none" aria-hidden="true"><path d="M3 3H497V377H3Z"/><path d="M170 3V150H330V3"/><path d="M30 3V80A238 215 0 0 0 470 80V3"/><path className="rim" d="M215 26H285"/><circle className="rim" cx="250" cy="42" r="11"/></svg>
    {SPOTS.map(([x,y],i)=><span key={i} className={'vc-rack'+(i===rack?' on':i<rack?' done':'')} style={{left:x+'%',top:y+'%'}}>{Array.from({length:BALLS},(_,b)=>{const at=i*BALLS+b;return <i key={b} className={(b===BALLS-1?'money ':'')+(at<ball?shots[at]?'hit':'miss':'')}/>;})}</span>)}
    <span className="vc-man" style={{left:SPOTS[rack][0]+(rack===2?0:rack<2?9:-9)+'%',top:SPOTS[rack][1]+16+'%'}}><CardPhoto url={photoFor(card)} name={card.player.name}/></span>
    {last&&<span key={last.id} className={'vc-ball '+(last.hit?'in':'out')} style={{'--x':SPOTS[Math.floor(last.id/BALLS)][0]+'%','--y':SPOTS[Math.floor(last.id/BALLS)][1]+'%'}}/>}
    {last&&<b key={'t'+last.id} className={'vc-word '+(last.hit?'in':'')}>{last.hit?'+'+last.points:last.timing==='bad'?'Way off':'Rimmed out'}</b>}</div>
   <button type="button" className="mg-meter vc-meter" data-sfx="none" data-pad="main" onPointerDown={event=>{event.preventDefault();shoot();}} onClick={event=>{if(event.detail===0)shoot();}}><span className="mg-bar"><i className="good"/><i className="perfect"/><span ref={bar}><u/></span></span><b>{ballValue(ball)===2?'Money ball':'Tap to shoot'}</b></button></>
  :result&&<div className="mg-final"><div className={result.place===1?'won':'lost'}><Trophy size={34}/><h2>{result.place===1?'You win':['','','2nd','3rd','4th'][result.place]+' place'}</h2><strong>{score} of 30</strong><p>+{result.credits.toLocaleString()} credits</p></div>
   <ol className="vc-board">{board.map(row=><li key={row.name+row.you} className={row.you?'you':''}><CardPhoto url={row.photo} name={row.name}/><b>{row.name}</b><strong>{row.score}</strong></li>)}</ol>
   <button type="button" className="ui-btn" onClick={onClose}>Done</button></div>}
 </Overlay>;
}
export function ContestPicker({cards,photoFor,onPick,onClose}){
 return <Overlay className="ui-sheet-layer ui-purple" onClose={onClose} closeOnBackdrop label="Choose a shooter"><section className="ui-sheet"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>Choose your shooter</h2><div className="mt-picker">{cards.map(card=><button type="button" key={card.id} className={'tier-'+card.rarity.toLowerCase()} onClick={()=>onPick(card)}><CardPhoto url={photoFor(card)} name={card.player.name}/><span><b>{card.player.name}</b><small>{Math.round(contestChance(card,'good')*100)}% on a good release</small></span><strong>{cardRating(card)}</strong></button>)}</div></section></Overlay>;
}
