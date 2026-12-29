import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Eye,Flag,Gamepad2,Trophy,Wifi,WifiOff} from 'lucide-react';
import Overlay from './Overlay.jsx';
import CourtStage from './CourtStage.jsx';
import DirectAsk from './DirectAsk.jsx';
import ScoreBug,{benchOf} from './ScoreBug.jsx';
import {BoxScore,Five,PauseMenu} from './VaultGame.jsx';
import {createCourt} from '../lib/court.js';
import {cleanKit,gameKit} from '../lib/vaultKit.js';
import {cleanDesign} from '../lib/wear.js';
import {directAsked,hasDirect} from '../lib/rtc.js';
import {hostGame,joinGame} from '../lib/netplay.js';
import {useLibrary} from '../lib/useLibrary.js';
import {FORFEIT_AFTER,sideOf,useGameLine,useVaultMatch} from '../lib/vaultOnline.js';
import {sfx} from '../lib/sound.js';

// The server sends the card's version id. Everything else about that season comes from the library on this device.
const toCard=library=>(card,i)=>{const known=library?.byId.get(card.v);return {id:'o'+i+card.name,ovr:card.ovr,series:card.series||undefined,photo:card.photo||known?.player.headshotUrl||null,player:{...(known?.player||{season:0,stats:{}}),id:'o'+i,name:card.name,position:card.position,team:card.team}};};
// Press once and wait. Your place in line is refreshed every few seconds and dropped when you leave.
export function OnlineSearch({supabase,cards,onFound,onClose,onPlayCpu}){
 const [seconds,setSeconds]=useState(0),[error,setError]=useState(''),[asked,setAsked]=useState(()=>directAsked()||!hasDirect()),mine=useRef(null),found=useRef(false),gone=useRef(false);
 useEffect(()=>{
  gone.current=false;let busy=false;
  const ask=async()=>{if(busy||found.current||gone.current)return;busy=true;try{const {data,error:problem}=await supabase.rpc('vault_play');if(problem)throw problem;if(!data?.id)throw new Error('The server did not answer.');mine.current=data.id;setError('');if(data.status==='live'&&!gone.current){found.current=true;sfx('match');onFound(data.id);}}catch(problem){if(!gone.current)setError(problem.message||'The queue could not be reached.');}finally{busy=false;}};
  ask();const poll=window.setInterval(ask,4000),clock=window.setInterval(()=>setSeconds(value=>value+1),1000);
  return()=>{gone.current=true;window.clearInterval(poll);window.clearInterval(clock);if(!found.current&&mine.current)supabase.rpc('vault_leave',{p_id:mine.current}).then(()=>{},()=>{});};
 },[]);
 return <Overlay className="cg vq ui-purple" onClose={onClose} label="Finding a game"><div className="vq-body"><span className="vq-radar" aria-hidden="true"><i/><i/><i/><b>{Math.floor(seconds/60)}:{String(seconds%60).padStart(2,'0')}</b></span><h2>Finding a game</h2><p role="status">{error||(seconds>25?'Nobody else is in the queue yet. You keep your place while this is open.':'You’ll be matched with the next player who presses Play online.')}</p>{!asked&&<DirectAsk onPick={()=>setAsked(true)}/>}<Five cards={cards} name="Your five" side="you"/>{seconds>25&&<button type="button" className="ui-btn" onClick={onPlayCpu}><Gamepad2 size={18}/> Play the CPU instead</button>}<button type="button" className="ui-btn ghost" onClick={onClose}>Leave the queue</button></div></Overlay>;
}
export function LiveGames({supabase,userId,onOpen}){
 const [games,setGames]=useState([]);
 const load=useCallback(async()=>{const {data,error}=await supabase.from('vault_matches').select('id,host,guest,host_name,guest_name,host_score,guest_score,status,updated_at').eq('status','live').order('updated_at',{ascending:false}).limit(12);if(!error)setGames((data||[]).filter(game=>game.guest_name&&Date.now()-new Date(game.updated_at)<45e3));},[supabase]);
 useEffect(()=>{load();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')load();},8000);return()=>window.clearInterval(timer);},[load]);
 if(!games.length)return null;
 return <section className="ui-panel vo-lobby"><header className="ui-head"><h2>Live games</h2></header>{games.map(game=>{const mine=[game.host,game.guest].includes(userId);return <button type="button" className="vo-row" key={game.id} onClick={()=>onOpen(game.id)}><span><b>{game.host_name} vs {game.guest_name}</b><small>{game.host_score} – {game.guest_score}</small></span><em>{!mine&&<Eye size={16}/>}{mine?'Rejoin':'Watch'}</em></button>;})}</section>;
}
// Both players in one game, on one floor. The first player's device runs it; both see and control it live.
export default function OnlineGame({supabase,userId,id,mods=[],design=null,onWin,onClose}){
 const {match,lost,reload}=useVaultMatch(supabase,id),{library,failed}=useLibrary(),ready=Boolean(library||failed),asCard=toCard(library),[error,setError]=useState(''),[menu,setMenu]=useState(false),[state,setState]=useState({kind:'wait',seconds:0}),[score,setScore]=useState({you:0,cpu:0}),[over,setOver]=useState(false);
 const me=match?sideOf(match,userId):null,watching=Boolean(match&&!me),seat=me==='guest'?'cpu':'you',view=me||'host',foe=view==='host'?'guest':'host',live=match?.status==='live',paid=useRef(false),beat=useRef({at:0,score:''}),claimed=useRef(0),game=useRef(null),link=useRef(null),said=useRef(null),[made,setMade]=useState({});
 // A uniform somebody designed isn't on the server, so the two devices show each other. It's cleaned like anything else that
 // comes from outside.
 const hearKit=message=>{const side=message.side==='guest'?'guest':'host',look=cleanDesign(message.d);if(look)setMade(old=>JSON.stringify(old[side])===JSON.stringify(look)?old:{...old,[side]:look});};
 const line=useGameLine(supabase,id,Boolean(match?.guest_cards)&&live&&ready,message=>message?.k==='kit'?hearKit(message):link.current?.receive(message),{me:me?userId:null,host:match?.host,guest:match?.guest});said.current=line.send;
 if(match?.guest_cards&&ready&&!game.current){
  const make=()=>createCourt({you:match.host_cards.map(asCard),cpu:match.guest_cards.map(asCard),target:match.target,sharp:.62,mateSharp:.62,full:true,pvp:true,mods}),send=message=>said.current(message);game.current=make();
  if(me==='host'){const sim=make();sim.score={you:match.host_score,cpu:match.guest_score};link.current=hostGame({sim,game:game.current,send});}else link.current=joinGame({game:game.current,send,seat,watch:!me});
 }
 const names={host:match?.host_name,guest:match?.guest_name},done=match?.status==='done',mine=side=>seat==='you'?side:side==='you'?'cpu':'you';
 useEffect(()=>{if(!live||!me||line.state!=='open'||match?.[me+'_cards']?.[0]?.kit!=='MINE')return;const look=cleanDesign(design);if(!look)return;setMade(old=>({...old,[me]:look}));let n=0;const tell=()=>said.current?.({k:'kit',side:me,d:look});tell();const timer=window.setInterval(()=>{tell();if(++n>7)window.clearInterval(timer);},1600);return()=>window.clearInterval(timer);},[live,me,line.state]);
 // Twice a second: refresh the words on screen, tell the server you're here, and close out a game nobody is in.
 useEffect(()=>{if(!live)return;const tick=async()=>{const s=game.current,l=link.current;if(!s||!l)return;const status=l.status;setState(status);setScore(old=>old.you===s.score.you&&old.cpu===s.score.cpu?old:{...s.score});if(!me||s.phase==='over')return;
   const now=Date.now(),key=s.score.you+'-'+s.score.cpu;if(now-beat.current.at>6000||(me==='host'&&key!==beat.current.score)){beat.current={at:now,score:key};supabase.rpc('vault_beat',{p_id:id,p_host:s.score.you,p_guest:s.score.cpu}).then(({error:problem})=>setError(problem?'Reconnecting…':''),()=>setError('Reconnecting…'));}
   if(status.kind==='wait'&&status.seconds>FORFEIT_AFTER&&now-claimed.current>4000){claimed.current=now;supabase.rpc('vault_claim',{p_id:id}).then(reload,()=>{});}};
  tick();const timer=window.setInterval(tick,400);return()=>window.clearInterval(timer);},[live,me,id]);
 // Both devices report the final score. The server closes the game when they agree.
 useEffect(()=>{if(!over||!me||!live)return;let gone=false;const report=async()=>{const s=game.current;const {data,error:problem}=await supabase.rpc('vault_finish',{p_id:id,p_host:s.score.you,p_guest:s.score.cpu}).then(result=>result,()=>({error:true}));if(gone)return;setError(problem?'Reconnecting…':'');if(data&&data!=='live')reload();};report();const timer=window.setInterval(report,4000);return()=>{gone=true;window.clearInterval(timer);};},[over,me,live]);
 useEffect(()=>{if(!done||!me||paid.current)return;paid.current=true;const won=match.winner===me;sfx(won?'win':'lose');if(won)onWin(match);},[done,me]);
 const leave=async()=>{if(me&&live){const {error:problem}=await supabase.rpc('vault_leave',{p_id:id});if(problem){setError('Could not leave yet. Try again.');return;}}onClose();};
 if(!match||match.status==='waiting'||match.status==='cancelled'||!game.current)return <Overlay className="cg ui-purple" onClose={onClose} label="Online game"><div className="vq-body"><h2>{match?.status==='cancelled'?over?'This one doesn’t count':'This game was closed':lost?'Can’t reach the game':'Loading the game…'}</h2>{match?.status==='cancelled'&&over&&<p>The two devices ended with different scores, so nobody gets the win or the loss.</p>}{lost&&<button type="button" className="ui-btn" onClick={reload}>Try again</button>}<button type="button" className="ui-btn ghost" onClick={onClose}>Back</button></div></Overlay>;
 const final={you:done?match[view+'_score']:score[mine('you')],cpu:done?match[foe+'_score']:score[mine('cpu')]},rows=match[view+'_cards'].map(asCard).map((card,i)=>({card,row:game.current.stats[i+(seat==='cpu'?5:0)]})),other=names[foe],gone=state.kind==='wait'?Math.max(0,Math.ceil(FORFEIT_AFTER-state.seconds)):0;
 const banner=over?['Final','Checking the score with '+(watching?'both players':other)+'…']:state.kind==='count'?[String(Math.max(1,state.n)),'Get ready. First to '+match.target+' wins.']:state.kind==='wait'?watching?['Waiting for the players','The game shows up here as soon as they’re connected.']:line.state!=='open'?['Connecting…','Hold on, getting you onto the court.']:['Waiting for '+other,gone>0?'You win if they aren’t here in '+gone+'s.':'Ending the game…']:state.kind==='hold'?['Reconnecting…','The game is paused until you’re both back.']:null;
 return <Overlay className="cg ui-purple" onClose={()=>me&&live?setMenu(on=>!on):onClose()} label="Online game">
  {!done&&<ScoreBug game={game.current} seat={seat} you={benchOf(match[view+'_cards'].map(asCard),{name:watching?names.host:'You',color:'#7a2fa8'})} cpu={benchOf(match[foe+'_cards'].map(asCard),{name:other,color:'#8a2f1c'})} note={watching?'Watching live':null} onMenu={()=>me?setMenu(true):onClose()} label={me?'Menu':'Leave'}/>}
  {error&&!done&&<p className="vo-lost" role="alert"><WifiOff size={16}/> {error}</p>}
  {done?<div className="mg-final"><div className={!me||match.winner===me?'won':'lost'}><Trophy size={34}/><h2>{!me?names[match.winner]+' wins':match.winner===me?'You win':'You lose'}</h2><strong>{final.you} – {final.cpu}</strong>{match.ended_by!=='score'&&<p>{names[match.winner==='host'?'guest':'host']} {match.ended_by==='left'?'left the game':'lost connection'}.</p>}{me&&match.winner===me&&<p>+500 credits</p>}</div>{me&&<BoxScore rows={rows}/>}<button type="button" className="ui-btn" onClick={onClose}>Done</button></div>
  :<>{!watching&&<span className="wm-line" title={line.direct?'Straight to the other player':'Through the server'}>{line.direct?<Wifi size={14}/>:<WifiOff size={14}/>}{line.direct?'Direct':'Server'}</span>}<CourtStage key={JSON.stringify(made).length} game={game.current} link={link.current} seat={seat} watch={watching} teams={{you:gameKit(made.host||cleanKit(match.host_cards[0]?.kit)),cpu:gameKit(made.guest||cleanKit(match.guest_cards[0]?.kit))}} mark="ONLINE" onOver={()=>setOver(true)}/>
    {banner&&<div className={'vo-reveal'+(state.kind==='count'&&!over?' count':'')} role="status"><b>{banner[0]}</b><p>{banner[1]}</p></div>}
    {menu&&<PauseMenu title="The game is still going" onResume={()=>setMenu(false)}><button type="button" className="ui-btn ghost" onClick={leave}><Flag size={17}/> Leave, {other} wins</button></PauseMenu>}</>}
 </Overlay>;
}
