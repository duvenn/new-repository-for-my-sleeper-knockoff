import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Eye,Flag,Gamepad2,Trophy,WifiOff} from 'lucide-react';
import Overlay from './Overlay.jsx';
import CourtStage from './CourtStage.jsx';
import {CourtTop,Five,PauseMenu} from './VaultGame.jsx';
import {createCourt,setResult} from '../lib/court.js';
import {legendFace} from '../data/legends.js';
import {ROUND_SECONDS,roundText,sideOf,useVaultMatch} from '../lib/vaultOnline.js';
import {sfx} from '../lib/sound.js';

const toCard=(card,i)=>({id:'o'+i+card.name,ovr:card.ovr,series:card.series||undefined,photo:card.photo||legendFace({name:card.name,injuryStatus:'Retired'}),player:{id:'o'+i,name:card.name,position:card.position,team:card.team,stats:{}}});
// Press once and wait. Your place in line is refreshed every few seconds and dropped when you leave.
export function OnlineSearch({supabase,cards,onFound,onClose,onPlayCpu}){
 const [seconds,setSeconds]=useState(0),[error,setError]=useState(''),mine=useRef(null),found=useRef(false),gone=useRef(false);
 useEffect(()=>{
  gone.current=false;let busy=false;
  const ask=async()=>{if(busy||found.current||gone.current)return;busy=true;try{const {data,error:problem}=await supabase.rpc('vault_queue');if(problem)throw problem;if(!data?.id)throw new Error('The server did not answer.');mine.current=data.id;setError('');if(data.status==='live'&&!gone.current){found.current=true;sfx('match');onFound(data.id);}}catch(problem){if(!gone.current)setError(problem.message||'The queue could not be reached.');}finally{busy=false;}};
  ask();const poll=window.setInterval(ask,4000),clock=window.setInterval(()=>setSeconds(value=>value+1),1000);
  return()=>{gone.current=true;window.clearInterval(poll);window.clearInterval(clock);if(!found.current&&mine.current)supabase.rpc('vault_leave',{p_id:mine.current}).then(()=>{},()=>{});};
 },[]);
 return <Overlay className="cg vq ui-purple" onClose={onClose} label="Finding a game"><div className="vq-body"><span className="vq-radar" aria-hidden="true"><i/><i/><i/><b>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</b></span><h2>Finding a game</h2><p role="status">{error||(seconds>25?'Nobody else is in the queue yet. You keep your place while this is open.':'You’ll be matched with the next player who presses Play online.')}</p><Five cards={cards} name="Your five" side="you"/>{seconds>25&&<button type="button" className="ui-btn" onClick={onPlayCpu}><Gamepad2 size={18}/> Play the CPU instead</button>}<button type="button" className="ui-btn ghost" onClick={onClose}>Leave the queue</button></div></Overlay>;
}
export function LiveGames({supabase,userId,onOpen}){
 const [games,setGames]=useState([]);
 const load=useCallback(async()=>{const {data,error}=await supabase.from('vault_matches').select('id,host,guest,host_name,guest_name,host_score,guest_score,status,updated_at').eq('status','live').order('updated_at',{ascending:false}).limit(12);if(!error)setGames((data||[]).filter(game=>game.guest_name&&Date.now()-new Date(game.updated_at)<18e4));},[supabase]);
 useEffect(()=>{load();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')load();},8000);return()=>window.clearInterval(timer);},[load]);
 if(!games.length)return null;
 return <section className="ui-panel vo-lobby"><header className="ui-head"><h2>Live games</h2></header>{games.map(game=>{const mine=[game.host,game.guest].includes(userId);return <button type="button" className="vo-row" key={game.id} onClick={()=>onOpen(game.id)}><span><b>{game.host_name} vs {game.guest_name}</b><small>{game.host_score} – {game.guest_score}</small></span><em>{!mine&&<Eye size={16}/>}{mine?'Rejoin':'Watch'}</em></button>;})}</section>;
}
// Both players attack at the same time, each against the other's five. First to 15 when a round ends.
export default function OnlineGame({supabase,userId,id,mods=[],onWin,onClose}){
 const {match,lost,reload}=useVaultMatch(supabase,id),[error,setError]=useState(''),[paused,setPaused]=useState(false),[now,setNow]=useState(Date.now()),[ready,setReady]=useState(false),[sent,setSent]=useState(0),[reveal,setReveal]=useState(null);
 const paid=useRef(false),nudged=useRef(0),seen=useRef({turn:-1,at:0}),me=match?sideOf(match,userId):null,view=me||'host',foe=view==='host'?'guest':'host',live=match?.status==='live';
 useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),500);return()=>window.clearInterval(timer);},[]);
 if(match&&seen.current.turn!==match.turn)seen.current={turn:match.turn,at:Date.now()};
 const left=live?Math.min(ROUND_SECONDS,Math.max(0,ROUND_SECONDS+1-Math.floor((now-seen.current.at)/1000))):null;
 useEffect(()=>{if(left!==0||!me||Date.now()-nudged.current<4000)return;nudged.current=Date.now();supabase.rpc('vault_nudge',{p_id:id}).then(reload);},[left,now]);
 useEffect(()=>{if(!match||match.turn<2)return;const row=match.log.at(-1);if(!row)return;setReveal(row);sfx(row[view].points>row[foe].points?'cheer':row[foe].points?'groan':'whistle');const timer=window.setTimeout(()=>setReveal(null),2100);return()=>window.clearTimeout(timer);},[match?.turn]);
 useEffect(()=>{if(match?.status!=='done'||!me||paid.current)return;paid.current=true;const won=match.winner===me;sfx(won?'win':'lose');if(won)onWin(match);},[match,me]);
 const court=useMemo(()=>live&&me?createCourt({you:match[view+'_cards'].map(toCard),cpu:match[foe+'_cards'].map(toCard),target:999,first:'you',moment:true,resolve:true,sharp:.6,mods:mods.filter(id=>id!=='hothand'&&id!=='fourpoint')}):null,[match?.id,match?.turn,live]);
 const call=async(name,args)=>{for(let i=0;i<4;i++){const {data,error:problem}=await supabase.rpc(name,args);if(!problem){setError('');return data??{};}if(problem.code||/round is already|possession is already/.test(problem.message||''))throw problem;setError('Reconnecting…');await new Promise(done=>window.setTimeout(done,700*(i+1)));}throw new Error('The server could not be reached.');};
 const hear=async event=>{if(event.kind!=='shot')return;const turn=match.turn,at=court.ball,far=Math.hypot(at.from.x-25,at.from.y-5.3);
  try{const data=await call('vault_shoot',{p_id:id,p_turn:turn,p_shot:{index:event.p,zone:event.zone,timing:event.timing,contest:Number(event.contest.toFixed(3)),far:Number(far.toFixed(2))}});setResult(court,Boolean(data.made));}
  catch(problem){setError(problem.message||'That shot did not reach the server.');setResult(court,false);}};
 const over=async done=>{const turn=match.turn;setSent(turn);if(done.over.why!=='make'){try{await call('vault_end',{p_id:id,p_turn:turn,p_kind:done.over.why});}catch(problem){setError(problem.message||'');}}reload();};
 const leave=async()=>{if(me&&live){const {error:problem}=await supabase.rpc('vault_leave',{p_id:id});if(problem){setError('Could not leave yet. Try again.');return;}}onClose();};
 if(!match||match.status==='waiting'||match.status==='cancelled')return <Overlay className="cg ui-purple" onClose={onClose} label="Online game"><div className="vq-body"><h2>{match?.status==='cancelled'?'This game was closed':lost?'Can’t reach the game':'Loading the game…'}</h2>{lost&&<button type="button" className="ui-btn" onClick={reload}>Try again</button>}<button type="button" className="ui-btn ghost" onClick={onClose}>Back</button></div></Overlay>;
 const names={host:match.host_name,guest:match.guest_name},score={you:match[view+'_score'],cpu:match[foe+'_score']},done=match.status==='done',history=[...match.log].reverse().slice(0,12);
 const rounds=<ol className="vo-rounds">{history.map(row=><li key={row.turn}><b className={row[view].points?'on':''}>{roundText(row[view])}</b><i>{row.turn}</i><b className={row[foe].points?'on':''}>{roundText(row[foe])}</b></li>)}</ol>;
 return <Overlay className="cg ui-purple" onClose={()=>me&&live?setPaused(on=>!on):onClose()} label="Online game">
  {!done&&<CourtTop you={names[view]} cpu={names[foe]} score={score} middle={me?ready?left+'s':'Online':'Watching'} onMenu={()=>me?setPaused(true):onClose()} label={me?'Menu':'Leave'}/>}
  {error&&!done&&<p className="vo-lost" role="alert"><WifiOff size={16}/> {error}</p>}
  {done?<div className="mg-final"><div className={!me||match.winner===me?'won':'lost'}><Trophy size={34}/><h2>{!me?names[match.winner]+' wins':match.winner===me?'You win':'You lose'}</h2><strong>{score.you} – {score.cpu}</strong>{match.ended_by!=='score'&&<p>{names[match.winner==='host'?'guest':'host']} {match.ended_by==='left'?'left the game':'ran out of time'}.</p>}{me&&match.winner===me&&<p>+500 credits</p>}</div>{rounds}<button type="button" className="ui-btn" onClick={onClose}>Done</button></div>
  :!me?<div className="vo-watch"><div className="vo-faces"><Five cards={match[view+'_cards'].map(toCard)} name={names[view]} side="you"/><Five cards={match[foe+'_cards'].map(toCard)} name={names[foe]} side="cpu"/></div>{history.length?rounds:<p>The first round is being played.</p>}</div>
  :!ready?<div className="cg-ready"><h2>Game on</h2><p>First to {match.target}. You both attack at the same time, each against the other’s five.</p><Five cards={match[view+'_cards'].map(toCard)} name={names[view]} side="you"/><em>VS</em><Five cards={match[foe+'_cards'].map(toCard)} name={names[foe]} side="cpu"/><button type="button" className="ui-btn" data-sfx="whistle" onClick={()=>setReady(true)}>Tip off, {left}s</button></div>
  :<><CourtStage key={match.turn} game={court} mark="ONLINE" paused={paused||!!reveal||sent===match.turn} onEvent={hear} onOver={over}/>
    {reveal?<div className="vo-reveal" role="status"><small>Round {reveal.turn}</small><p><span>{names[view]}</span><b className={reveal[view].points?'on':''}>{roundText(reveal[view])}</b></p><p><span>{names[foe]}</span><b className={reveal[foe].points?'on':''}>{roundText(reveal[foe])}</b></p></div>:sent===match.turn&&<div className="vo-reveal" role="status"><small>Round {match.turn}</small><p><b>Waiting for {names[foe]}</b></p></div>}
    {paused&&<PauseMenu onResume={()=>setPaused(false)}><button type="button" className="ui-btn ghost" onClick={leave}><Flag size={17}/> Leave, {names[foe]} wins</button></PauseMenu>}</>}
 </Overlay>;
}

