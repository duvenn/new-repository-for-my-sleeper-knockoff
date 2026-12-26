import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Copy,Eye,Flag,Trophy,Wifi,WifiOff,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {Meter} from './MyTeamGame.jsx';
import {DEFENSES,SHOTS} from '../lib/myteamGame.js';
import {TURN_SECONDS,sideOf,useVaultMatch} from '../lib/vaultOnline.js';
import {rarityOf} from '../lib/myteamRules.js';

const SPOTS=[[50,82],[84,64],[16,64],[74,34],[35,30]],RIM=[50,12],SHOT={drive:'at the rim',mid:'from mid-range',three:'from three'};
export function OnlineLobby({supabase,userId,ready,onOpen}){
 const [code,setCode]=useState(''),[busy,setBusy]=useState(''),[error,setError]=useState(''),[games,setGames]=useState([]);
 const load=useCallback(async()=>{const {data,error:problem}=await supabase.from('vault_matches').select('id,code,host,guest,host_name,guest_name,host_score,guest_score,status,updated_at').in('status',['waiting','live']).order('updated_at',{ascending:false}).limit(20);if(!problem)setGames((data||[]).filter(game=>Date.now()-new Date(game.updated_at)<36e5));},[supabase]);
 useEffect(()=>{load();const timer=window.setInterval(()=>{if(document.visibilityState==='visible')load();},8000);return()=>window.clearInterval(timer);},[load]);
 const call=async(name,args)=>{setBusy(name);setError('');try{const {data,error:problem}=await supabase.rpc(name,args);if(problem)throw problem;if(!data)throw new Error('The server did not answer. Try again.');onOpen(data);}catch(problem){setError(problem.message||'That did not work. Try again.');}finally{setBusy('');}};
 const mine=games.filter(game=>game.host===userId||game.guest===userId),live=games.filter(game=>game.status==='live'&&!mine.includes(game));
 return <section className="ui-panel vo-lobby"><header className="ui-head"><h2>Online</h2><Wifi size={20}/></header><p>Your saved five against a friend’s. You both pick in secret, then the server decides the play.</p>
  <button type="button" className="ui-btn" disabled={!ready||!!busy} onClick={()=>call('vault_create')}>{busy==='vault_create'?'Creating…':'Create a game'}</button>
  <form onSubmit={event=>{event.preventDefault();if(code.length===6)call('vault_join',{p_code:code});}}><input value={code} onChange={event=>setCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6))} placeholder="Game code" aria-label="Game code" autoCapitalize="characters" autoComplete="off"/><button type="submit" className="ui-btn ghost" disabled={!ready||code.length!==6||!!busy}>{busy==='vault_join'?'Joining…':'Join'}</button></form>
  {error&&<p className="mu-note bad" role="alert">{error}</p>}
  {[['Your games',mine,'Open'],['Watch live',live,'Watch']].map(([title,rows,label])=>!!rows.length&&<div key={title}><h3>{title}</h3>{rows.map(game=><button type="button" className="vo-row" key={game.id} onClick={()=>onOpen(game.id)}><span><b>{game.host_name} vs {game.guest_name||'waiting'}</b><small>{game.status==='waiting'?'Code '+game.code:game.host_score+' – '+game.guest_score}</small></span><em>{label==='Watch'&&<Eye size={16}/>}{label}</em></button>)}</div>)}
  {!live.length&&!mine.length&&<p className="vo-none">No live games to watch right now.</p>}
 </section>;
}
export default function OnlineGame({supabase,userId,id,onWin,onClose}){
 const {match,lost,reload}=useVaultMatch(supabase,id);
 const [pick,setPick]=useState(0),[shot,setShot]=useState(null),[sent,setSent]=useState(0),[error,setError]=useState(''),[quit,setQuit]=useState(false),[now,setNow]=useState(Date.now()),[copied,setCopied]=useState(false);
 const paid=useRef(false),nudged=useRef(0),me=match?sideOf(match,userId):null,view=me||'host',foe=view==='host'?'guest':'host';
 useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),1000);return()=>window.clearInterval(timer);},[]);
 useEffect(()=>{setShot(null);setPick(0);setError('');},[match?.turn]);
 const started=useRef({turn:-1,at:0});if(match&&started.current.turn!==match.turn)started.current={turn:match.turn,at:Date.now()};
 const left=match?.status==='live'?Math.max(0,TURN_SECONDS+1-Math.floor((now-started.current.at)/1000)):null;
 useEffect(()=>{if(left!==0||!me||Date.now()-nudged.current<4000)return;nudged.current=Date.now();supabase.rpc('vault_nudge',{p_id:id}).then(reload);},[left,now]);
 useEffect(()=>{if(match?.status==='done'&&me&&match.winner===me&&!paid.current){paid.current=true;onWin(match);}},[match,me]);
 const send=async move=>{const turn=match.turn;setSent(turn);const {error:problem}=await supabase.rpc('vault_move',{p_id:id,p_turn:turn,p_move:move});if(problem){setSent(0);setError(problem.message||'That play did not go through. Try again.');}else reload();};
 const leave=async()=>{if(me&&match&&['waiting','live'].includes(match.status)){const {error:problem}=await supabase.rpc('vault_leave',{p_id:id});if(problem){setError('Could not leave yet. Try again.');return;}}onClose();};
 const close=()=>{if(me&&match?.status==='live')setQuit(true);else if(me&&match?.status==='waiting')leave();else onClose();};
 if(!match)return <Overlay className="mg-screen ui-purple" onClose={onClose} label="Online game"><div className="vo-wait"><b>{lost?'Can’t reach the game':'Loading the game…'}</b>{lost&&<button type="button" className="ui-btn" onClick={reload}>Try again</button>}<button type="button" className="ui-btn ghost" onClick={onClose}>Back</button></div></Overlay>;
 if(match.status==='waiting'||match.status==='cancelled')return <Overlay className="mg-screen ui-purple" onClose={close} label="Waiting for a player"><div className="vo-wait"><small>{match.status==='waiting'?'Send this code to a friend':'This game was closed'}</small>{match.status==='waiting'&&<><strong>{match.code}</strong><button type="button" className="ui-btn" onClick={()=>navigator.clipboard?.writeText(match.code).then(()=>setCopied(true)).catch(()=>{})}><Copy size={18}/>{copied?'Copied':'Copy code'}</button><p>The game starts by itself when they join.</p></>}<button type="button" className="ui-btn ghost" onClick={match.status==='waiting'?leave:onClose}>{match.status==='waiting'?'Cancel game':'Back'}</button></div></Overlay>;
 const cards={host:match.host_cards,guest:match.guest_cards},names={host:match.host_name,guest:match.guest_name},score={host:match.host_score,guest:match.guest_score};
 const event=match.log[match.log.length-1],attack=match.ball,offense=cards[attack],defense=cards[attack==='host'?'guest':'host'],mine=me&&attack===me,waiting=sent===match.turn,over=match.status==='done';
 const hero=event&&(event.kind==='block'||event.kind==='steal'?cards[event.side==='host'?'guest':'host'][event.index]:cards[event.side][event.index]);
 const player=(card,index,side,extra)=><><CardPhoto url={card.photo} name={card.name}/><b>{card.ovr}</b><i><u style={{width:match.stamina[side][index]+'%'}}/></i>{extra}</>;
 return <Overlay className={'mg-screen ui-purple'+(event?.points?' scored-'+(event.side===view?'you':'cpu'):'')} onClose={close} label="Online game">
  <header className="mg-top"><span className={attack===view||over?'':'dim'}><small>{names[view]}</small><b key={score[view]}>{score[view]}</b></span><div><small>{me?'Online':'Watching'}</small><strong>{over?'Final':left+'s'}</strong></div><span className={attack===foe||over?'':'dim'}><small>{names[foe]}</small><b key={score[foe]}>{score[foe]}</b></span><button type="button" onClick={close} aria-label="Leave game"><X size={18}/></button></header>
  {!over?<><div className="mg-floor"><div className="mg-court"><svg viewBox="0 0 500 470" preserveAspectRatio="none" aria-hidden="true"><path d="M3 3H497V467H3Z"/><path d="M170 3V190H330V3"/><circle cx="250" cy="190" r="60"/><path d="M30 3V120A238 238 0 0 0 470 120V3"/><path className="rim" d="M215 38H285"/><circle className="rim" cx="250" cy="55" r="11"/></svg>
    {defense.map((card,i)=><span key={'d'+i} className={'mg-def tier-'+rarityOf(card.ovr).toLowerCase()} style={{left:SPOTS[i][0]+(RIM[0]-SPOTS[i][0])*.2+'%',top:SPOTS[i][1]+(RIM[1]-SPOTS[i][1])*.2+'%'}}><CardPhoto url={card.photo} name={card.name}/></span>)}
    {offense.map((card,i)=><button type="button" key={attack+i} disabled={!mine||waiting||!!shot} aria-pressed={mine&&pick===i} aria-label={card.name+', '+card.ovr+' overall'} onClick={()=>setPick(i)} className={'mg-man tier-'+rarityOf(card.ovr).toLowerCase()+(mine&&pick===i?' active':'')} style={{left:SPOTS[i][0]+'%',top:SPOTS[i][1]+'%'}}>{player(card,i,attack)}</button>)}</div></div>
   {event&&hero?<div key={event.turn} className={'vo-last tier-'+rarityOf(hero.ovr).toLowerCase()} role="status"><CardPhoto url={hero.photo} name={hero.name}/><p><b>{event.kind==='make'?hero.name+' scores '+SHOT[event.shot]:event.kind==='block'?hero.name+' blocks it':event.kind==='steal'?hero.name+' steals it':hero.name+' misses '+SHOT[event.shot]}</b><small>{names[event.side]} · {event.defense===event.shot?'read by the defense':'open look'}{event.kind==='second'?' · keeps the ball':''}</small></p>{event.points>0&&<strong>+{event.points}</strong>}</div>:<div className="vo-last"><p><b>Tip-off</b><small>{names[attack]} has the ball first</small></p></div>}
   <footer className="mg-controls">{lost&&<p className="vo-lost"><WifiOff size={16}/> Reconnecting…</p>}{error&&<p className="vo-lost" role="alert">{error}</p>}
    {quit?<><p>Leave now and {names[foe]} wins.</p><div><button type="button" className="ui-btn ghost" onClick={()=>setQuit(false)}>Keep playing</button><button type="button" className="ui-btn" onClick={leave}><Flag size={17}/> Leave</button></div></>
    :!me?<p className="mg-wait">{names[attack]} has the ball.</p>
    :waiting?<p className="mg-wait">Locked in. Waiting for {names[foe]}.</p>
    :shot?<Meter speed={shot==='three'?620:shot==='mid'?760:900} onRelease={timing=>send({index:pick,shot,timing})}/>
    :mine?<><p><b>{offense[pick].name}</b> has the ball. Tap a teammate to pass, or pick a shot.</p><div className="mg-shots">{Object.values(SHOTS).map(item=><button type="button" key={item.id} onClick={()=>setShot(item.id)}><b>{item.name}</b><small>{item.points} pts</small></button>)}</div></>
    :<><p><b>{names[foe]}</b> is picking a shot. Guess it.</p><div className="mg-shots">{Object.entries(DEFENSES).map(([kind,label])=><button type="button" key={kind} onClick={()=>send({defense:kind})}><b>{label}</b></button>)}</div></>}</footer></>
  :<div className="mg-final"><div className={!me||match.winner===me?'won':'lost'}><Trophy size={34}/><h2>{!me?names[match.winner]+' wins':match.winner===me?'You win':'You lose'}</h2><strong>{score[view]} – {score[foe]}</strong>{match.ended_by!=='score'&&<p>{names[match.winner==='host'?'guest':'host']} {match.ended_by==='left'?'left the game':'ran out of time'}.</p>}{me&&match.winner===me&&<p>+500 credits</p>}</div>
    <button type="button" className="ui-btn" onClick={onClose}>Done</button></div>}
 </Overlay>;
}
