import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Flag,RotateCcw,Trophy,Wifi,WifiOff} from 'lucide-react';
import CourtStage from '../CourtStage.jsx';
import ScoreBug,{benchOf} from '../ScoreBug.jsx';
import {PauseMenu} from '../VaultGame.jsx';
import {CardPhoto} from '../MyTeamCards.jsx';
import PlayerPlate from './PlayerPlate.jsx';
import {createCourt} from '../../lib/court.js';
import {hostGame,joinGame,soloGame} from '../../lib/netplay.js';
import {openLine} from '../../lib/gameLine.js';
import {BEAT} from '../../lib/worldRoom.js';
import {PLACES,courtOf,rankOf} from '../../lib/places.js';
import {sfx} from '../../lib/sound.js';

// Who's playing goes out with every third beat, and right away when somebody new walks in, so he can watch too.
const LOST=8,EVERY=Math.round(BEAT/.4),names={1:'One on one',2:'Two on two',3:'Three on three',4:'Four on four',5:'Five on five'};
// One game on one court, played right where you're standing. Everybody who was on a spot is in it, each with his own man,
// and the CPU plays whoever is missing.
export default function WorldMatch({match,me,place,stage,supabase,room,cardOf,teamOf,shownOf,tone,mark,onSettle,onClose,onAgain}){
 const c=courtOf(place,match.court),n=match.seats.length/2,mine=match.seats.findIndex(q=>q?.u===me),seat=mine<n?'you':'cpu',host=match.host===me,real=match.seats.filter(q=>q?.u),live=real.length>1;
 const cards=useMemo(()=>match.seats.map((q,i)=>({...cardOf(q),id:'s'+i})),[match.id]),post=useRef(()=>{}),game=useRef(null),link=useRef(null),line=useRef(null),over=useRef(false),[state,setState]=useState({kind:'count',n:3}),[intro,setIntro]=useState(true),[paused,setPaused]=useState(false),[result,setResult]=useState(null),[lost,setLost]=useState(false),[direct,setDirect]=useState(false);
 if(!game.current){
  const make=()=>createCourt({you:cards.slice(0,n),cpu:cards.slice(n),target:match.to,sharp:match.sharp??.62,mateSharp:.62,full:!c.half,crew:true}),send=m=>post.current(m),seats=match.seats.map((q,i)=>q?.u?i:-1).filter(i=>i>=0);game.current=make();
  link.current=!live?soloGame({game:game.current,me:mine,send}):host?hostGame({sim:make(),game:game.current,send,crew:{me:mine,seats}}):joinGame({game:game.current,seat,you:mine,send});
 }
 const row={id:match.id,court:match.court,seats:match.seats,to:match.to},side=(list,flip)=>list.map((q,i)=><PlayerPlate key={i} info={q||{n:'CPU'}} cpu={!q?.u} shown={q?.u?shownOf(q):null} flip={flip} style={{animationDelay:.12+i*.1+'s'}}/>);
 useEffect(()=>{
  let shut=false;const open=()=>{if(line.current||shut)return;line.current=openLine(supabase,'park:'+match.id,{me,host:match.host,guests:real.map(q=>q.u).filter(id=>id!==match.host),onMessage:m=>link.current.receive(m),onState:()=>{}});post.current=m=>line.current?.send(m);};
  // Nobody's here to watch a game you play by yourself, so it only opens a line once somebody is.
  if(supabase&&(live||room?.others.size))open();const start=window.setTimeout(()=>setIntro(false),live?3400:2900);let beats=0,known=room?.others.size||0;
  const timer=window.setInterval(()=>{const l=link.current,s=game.current,status=l.status;setState(old=>old.kind===status.kind&&old.n===status.n&&Math.floor(old.seconds||0)===Math.floor(status.seconds||0)?old:status);setDirect(Boolean(line.current?.direct));if(supabase&&!line.current&&room?.others.size)open();const folks=room?.others.size||0,fresh=folks>known;known=folks;if((host||!live)&&!over.current&&room&&(++beats%EVERY===0||fresh))room.beat(row,[s.score.you,s.score.cpu],fresh||beats%(EVERY*3)===EVERY);if(live&&!host&&status.kind==='wait'&&status.seconds>LOST&&s.phase!=='over')setLost(true);},400);
  return()=>{shut=true;window.clearTimeout(start);window.clearInterval(timer);if(host||!live)room?.finish(row);const old=line.current;line.current=null;window.setTimeout(()=>old?.close(),host?2600:0);};
 },[]);
 const finish=()=>{if(over.current)return;over.current=true;const s=game.current,won=s.over?.winner===seat;sfx(won?'win':'lose');if(host||!live)room?.finish(row);setResult({won,score:{...s.score},rows:s.stats.map(q=>({...q})),...onSettle({court:c,won,people:real.length,row:s.stats[mine],score:s.score})});};
 const quit=()=>{over.current=true;onSettle({court:c,won:false,people:real.length,quit:true,row:game.current.stats[mine],score:game.current.score});onClose();};
 const flip=seat==='cpu',benches=[cards.slice(0,n),cards.slice(n)],label=list=>list.find(q=>q?.u)?.n||match.crew||'CPU',mineSeats=flip?match.seats.slice(n):match.seats.slice(0,n),theirs=flip?match.seats.slice(0,n):match.seats.slice(n),you=benchOf(flip?benches[1]:benches[0],{name:label(mineSeats),color:'#7a2fa8'}),cpu=benchOf(flip?benches[0]:benches[1],{name:label(theirs),color:'#8a2f1c'});
 const missing=state.missing?.map(i=>match.seats[i]?.n).filter(Boolean)||[],banner=lost||result?null:!intro&&state.kind==='count'?[String(Math.max(1,state.n)),'First to '+match.to]:!intro&&state.kind==='wait'?host?['Waiting',missing.length?'for '+missing.join(' and ')+'. The CPU plays for anybody who doesn’t make it.':'']:['Connecting…','Hold on, getting you onto the court.']:!intro&&state.kind==='hold'?['Hold on','Waiting for everybody.']:null;
 return <div className="wm">
  {!result&&!lost&&<><ScoreBug game={game.current} seat={seat} you={you} cpu={cpu} onMenu={()=>setPaused(true)} label="Menu"/>
   <CourtStage game={game.current} link={link.current} seat={seat} stage={stage} venue={PLACES[place].inside?'gym':'park'} tone={tone} mark={mark} paused={!live&&(intro||paused)} names={match.seats.map((q,i)=>q?.u&&i!==mine?q.n:null)} plate={{info:match.seats[mine],shown:shownOf(match.seats[mine])}} teams={{you:teamOf(match.seats.slice(0,n),'you'),cpu:teamOf(match.seats.slice(n),'cpu')}} onOver={finish}/></>}
  {live&&!result&&!lost&&<span className="wm-line" title={direct?'Straight to the other players':'Through the server'}>{direct?<Wifi size={14}/>:<WifiOff size={14}/>}{direct?'Direct':'Server'}</span>}
  {intro&&!lost&&<section className="wm-intro" aria-label={c.name}><header><h2>{c.name}</h2><p>{names[n]} to {match.to}</p></header><div className="left">{side(mineSeats,false)}</div><em>VS</em><div className="right">{side(theirs,true)}</div></section>}
  {banner&&<div className={'vo-reveal'+(state.kind==='count'?' count':'')} role="status"><b>{banner[0]}</b><p>{banner[1]}</p></div>}
  {paused&&!result&&!lost&&<PauseMenu title={live?'The game is still going':'Paused'} onResume={()=>setPaused(false)}>{live&&host&&<p className="wm-warn">This device is running the game, so leaving ends it for everybody.</p>}<button type="button" className="ui-btn ghost" onClick={quit}><Flag size={17}/> Leave, counts as a loss</button></PauseMenu>}
  {lost&&<div className="mg-final"><div className="lost"><WifiOff size={34}/><h2>The game dropped</h2><p>{match.seats.find(q=>q?.u===match.host)?.n||'The other player'} lost connection. This one doesn’t count for anybody.</p></div><button type="button" className="ui-btn" onClick={onClose}>Back</button></div>}
  {result&&<div className="mg-final wm-final"><div className={result.won?'won':'lost'}><Trophy size={34}/><h2>{result.won?'You win':'You lose'}</h2><strong>{result.score[seat]} – {result.score[flip?'you':'cpu']}</strong>{result.text&&<p>{result.text}</p>}</div>
   {result.rep>0&&<div className="wm-rep"><PlayerPlate big info={{...match.seats[mine],r:result.total}} shown={shownOf(match.seats[mine])}/><span><b>+{result.rep} rep</b><i className="ui-bar"><u style={{width:rankOf(result.total).part*100+'%'}}/></i><small>{rankOf(result.total).next?rankOf(result.total).left+' to '+rankOf(result.total).next:'Top of the park'}</small></span></div>}
   {[mineSeats,theirs].map((list,t)=><table className="cg-box" key={t}><thead><tr><th scope="col">{t?label(theirs):'Your side'}</th>{['PTS','FG','REB','AST','STL','BLK'].map(k=><th scope="col" key={k}>{k}</th>)}</tr></thead><tbody>{list.map((q,k)=>{const i=(t===0)===flip?n+k:k,r=result.rows[i];return <tr key={i} className={i===mine?'me':''}><th scope="row"><CardPhoto url={cards[i].photo||cards[i].player.headshotUrl} name={cards[i].player.name}/><b>{q?.u?q.n:cards[i].player.name}</b></th><td>{r.pts}</td><td>{r.made}/{r.shots}</td><td>{r.reb}</td><td>{r.ast}</td><td>{r.stl}</td><td>{r.blk}</td></tr>;})}</tbody></table>)}
   <div className="mg-again"><button type="button" className="ui-btn" onClick={onAgain}><RotateCcw size={17}/> {live?'Back on the spot':'Run it back'}</button><button type="button" className="ui-btn ghost" onClick={onClose}>Walk off</button></div></div>}
 </div>;
}
