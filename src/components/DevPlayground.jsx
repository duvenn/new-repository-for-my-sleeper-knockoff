import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Clapperboard,Dices,Eye,FlaskConical,Gamepad2,PartyPopper,Send,Volume2} from 'lucide-react';
import Intro from './Intro.jsx';
import ScreenFx,{FX} from './ScreenFx.jsx';
import VaultGame from './VaultGame.jsx';
import {CardPhoto,PlayerCard} from './MyTeamCards.jsx';
import {MODS} from '../lib/court.js';
import {LEVELS,buildOpponent,emptyRecord} from '../lib/myteamGame.js';
import {PACK_TYPES,POSITIONS,SERIES,rarityOf} from '../lib/myteamRules.js';
import {LEGENDS} from '../data/legends.js';
import {readCachedMyNBAPlayerPool} from '../lib/mynbaPlayerPool.js';
import {isLive,timeLeft} from '../lib/liveEvents.js';
import {SOUND_NAMES,sfx} from '../lib/sound.js';

export const labelOf=(kind,payload)=>kind==='odds'?payload.multiplier+'x Diamond and Galaxy odds':kind==='double'?payload.multiplier+'x credits':kind==='mod'?MODS[payload.mod]?.name||payload.mod:kind==='fx'?FX[payload.fx]?.name||payload.fx:kind==='pack'?payload.quantity+' '+(PACK_TYPES[payload.pack]?.name||payload.pack):kind==='credits'?Number(payload.amount).toLocaleString()+' credits':'“'+payload.text+'”';
const WHEEL=[['fx',{fx:'confetti'},5],['credits',{amount:1000},60],['mod',{mod:'bighead'},30],['pack',{pack:'pro',quantity:1},60],['double',{multiplier:2},30],['fx',{fx:'disco'},5],['pack',{pack:'galaxy',quantity:1},30],['mod',{mod:'moon'},30],['credits',{amount:5000},60],['odds',{multiplier:3},30]];
const WHEEL_COLORS=['#ff3b50','#7a2fa8','#1d5f8a','#c98a16','#2f7d4f','#a81f33','#5b2a86','#2c7fb8','#c2410c','#8a4a86'];
const pick=list=>list[Math.floor(Math.random()*list.length)];
const THEATER=[['boot','App opening'],['dev','Dev opening'],['mynba','MyFranchise'],['myteam','HardwoodVault'],['mycareer','Road to the Ring'],['fantasy','Fantasy']];
// Anything that reaches other people takes two taps: one to arm it, one to send it.
function Party({supabase,live}){
 const [armed,setArmed]=useState(''),[busy,setBusy]=useState(''),[error,setError]=useState(''),[minutes,setMinutes]=useState(15),[preview,setPreview]=useState(null),timer=useRef(null);
 const running=live.events.filter(event=>isLive(event,live.now)&&event.kind!=='message');
 const send=useCallback(async list=>{setBusy('x');setError('');try{for(const [kind,payload,length] of list){const {error:problem}=await supabase.rpc('start_live_event',{p_kind:kind,p_payload:payload,p_minutes:kind==='fx'?Math.min(10,length):length});if(problem)throw problem;}sfx('match');await live.reload();}catch(problem){sfx('no');setError(problem.message||'That did not go out.');}finally{setBusy('');}},[supabase,live.reload]);
 const tap=(id,list)=>{window.clearTimeout(timer.current);if(armed===id){setArmed('');send(list);return;}setArmed(id);timer.current=window.setTimeout(()=>setArmed(''),4000);};
 const stop=async id=>{setBusy('x');const {error:problem}=id?await supabase.rpc('stop_live_event',{p_id:id}):await supabase.rpc('stop_all_live_events');if(problem)setError(problem.message);await live.reload();setBusy('');};
 const tile=(id,name,text,list,show)=>{const on=running.find(event=>event.kind===list[0][0]&&list.length===1&&JSON.stringify(event.payload)===JSON.stringify(list[0][1]));return <div className={'dp-tile'+(armed===id?' armed':'')+(on?' on':'')} key={id}><button type="button" className="dp-hit" disabled={!!busy} onClick={()=>on?stop(on.id):tap(id,list)}><b>{name}</b><small>{on?timeLeft(on,live.now)+' left. Tap to stop':armed===id?'Tap again to send to everyone':text}</small></button>{show&&<button type="button" className="dp-eye" onClick={()=>setPreview(show)} aria-label={'Preview '+name}><Eye size={18}/></button>}</div>;};
 // The wheel
 const [spin,setSpin]=useState({turn:0,at:null,moving:false}),size=360/WHEEL.length;
 const roll=()=>{if(spin.moving)return;const at=Math.floor(Math.random()*WHEEL.length);setSpin(old=>({turn:old.turn-old.turn%360+360*5+(360-(at+.5)*size),at,moving:true}));for(let i=0;i<14;i++)sfx('tab',i*.09+i*i*.013);window.setTimeout(()=>{setSpin(old=>({...old,moving:false}));sfx('rare');},3300);};
 const won=spin.at===null||spin.moving?null:WHEEL[spin.at];
 const chaos=()=>{const ids=Object.keys(MODS).sort(()=>Math.random()-.5).slice(0,2);return [['fx',{fx:pick(Object.keys(FX))},5],...ids.map(mod=>['mod',{mod},minutes]),['double',{multiplier:pick([2,3])},minutes]];};
 return <>
  <section className="ui-panel dp"><header className="ui-head"><h2><PartyPopper size={20}/> Party board</h2><select value={minutes} onChange={event=>setMinutes(Number(event.target.value))} aria-label="How long">{[5,15,30,60].map(value=><option key={value} value={value}>{value} min</option>)}</select></header>
   {error&&<p className="dv-error" role="alert">{error}</p>}
   <h3>Screen effects, everyone signed in</h3><div className="dp-tiles">{Object.values(FX).map(fx=>tile('fx'+fx.id,fx.name,fx.text,[['fx',{fx:fx.id},Math.min(10,minutes)]],fx.id))}</div>
   <h3>Game twists, live court games</h3><div className="dp-tiles">{Object.values(MODS).map(mod=>tile('mod'+mod.id,mod.name,mod.text,[['mod',{mod:mod.id},minutes]]))}{[2,3,5].map(value=>tile('x'+value,value+'x credits','Every HardwoodVault win pays more',[['double',{multiplier:value},minutes]]))}</div>
   <button type="button" className={'dp-chaos'+(armed==='chaos'?' armed':'')} disabled={!!busy} onClick={()=>tap('chaos',chaos())}><b>{armed==='chaos'?'Tap again. No going back':'Chaos button'}</b><small>A random effect, two twists and extra credits, all at once</small></button>
   {running.length>0&&<button type="button" className="ui-btn ghost" disabled={!!busy} onClick={()=>stop()}>Stop everything ({running.length})</button>}</section>
  <section className="ui-panel dp-wheel"><header className="ui-head"><h2><Dices size={20}/> Drop wheel</h2></header><div className="dp-round"><i aria-hidden="true"/><svg viewBox="-100 -100 200 200" style={{transform:'rotate('+spin.turn+'deg)'}} className={spin.moving?'go':''} aria-hidden="true">{WHEEL.map(([kind,payload],i)=>{const a=(i*size-90)*Math.PI/180,b=((i+1)*size-90)*Math.PI/180,mid=(i+.5)*size;return <g key={i}><path fill={WHEEL_COLORS[i]} d={`M0 0L${Math.cos(a)*98} ${Math.sin(a)*98}A98 98 0 0 1 ${Math.cos(b)*98} ${Math.sin(b)*98}Z`}/><text transform={`rotate(${mid}) translate(0 -58) rotate(90)`} textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">{labelOf(kind,payload).replace(' Diamond and Galaxy',' rare')}</text></g>;})}<circle r="17" fill="#0d0c12"/></svg></div>
   <p role="status">{spin.moving?'Spinning…':won?labelOf(won[0],won[1]):'Spin for something to send everyone.'}</p><div className="rr-row"><button type="button" className="ui-btn ghost" disabled={spin.moving} onClick={roll}>Spin</button><button type="button" className="ui-btn" disabled={!won||!!busy} onClick={()=>tap('wheel',[won])}><Send size={17}/>{armed==='wheel'?'Tap again to send':'Send it'}</button></div></section>
  {preview&&<ScreenFx preview kind={preview} onClose={()=>setPreview(null)}/>}</>;
}
function Sandbox({pool}){
 const [level,setLevel]=useState('allstar'),[mods,setMods]=useState([]),[team,setTeam]=useState('stars'),[size,setSize]=useState(5),[game,setGame]=useState(null);
 const start=()=>{const slots=size===3?['PG','SF','C']:POSITIONS;let lineup;if(team==='legends'){const used=new Set();lineup=slots.map((slot,i)=>{const player=pick(LEGENDS.filter(p=>p.position===slot&&!used.has(p.id)));used.add(player.id);return {id:'you-'+i,player,ovr:player.overall,rarity:rarityOf(player.overall)};});}else lineup=buildOpponent(pool,{rating:team==='stars'?97:72,sharp:0,reward:0,name:''},Math.random,slots).map((card,i)=>({...card,id:'you-'+i}));setGame({id:Date.now(),lineup,slots,level,mods});};
 return <section className="ui-panel dp"><header className="ui-head"><h2><Gamepad2 size={20}/> Sandbox game</h2></header><p>Only on your screen. Nothing is saved and no credits are paid.</p>
  <div className="dp-row"><div className="ui-seg" role="group" aria-label="Your team">{[['stars','Superstars'],['legends','Legends'],['bench','Bench guys']].map(([id,name])=><button type="button" key={id} className={team===id?'active':''} aria-pressed={team===id} onClick={()=>setTeam(id)}>{name}</button>)}</div><div className="ui-seg" role="group" aria-label="Size">{[5,3].map(n=><button type="button" key={n} className={size===n?'active':''} aria-pressed={size===n} onClick={()=>setSize(n)}>{n} on {n}</button>)}</div></div>
  <div className="ui-seg" role="group" aria-label="CPU level">{Object.values(LEVELS).map(item=><button type="button" key={item.id} className={level===item.id?'active':''} aria-pressed={level===item.id} onClick={()=>setLevel(item.id)}>{item.name}</button>)}</div>
  <div className="dp-chips">{Object.values(MODS).map(mod=>{const on=mods.includes(mod.id);return <button type="button" key={mod.id} className={on?'on':''} aria-pressed={on} onClick={()=>setMods(list=>on?list.filter(id=>id!==mod.id):[...list,mod.id])}>{mod.name}</button>;})}</div>
  <button type="button" className="ui-btn" onClick={start}>Play</button>
  {game&&<VaultGame key={game.id} lineup={game.lineup} pool={pool} level={game.level} slots={game.slots} target={game.slots.length===3?11:15} mods={game.mods} record={emptyRecord()} photoFor={card=>card.player.headshotUrl} settle={()=>({record:emptyRecord(),credits:0,pack:null,note:'Sandbox game. Nothing was saved.'})} onFinish={()=>{}} onClose={()=>setGame(null)} onRematch={start}/>}</section>;
}
// Makes any card you like and adds it to your own collection. It only ever adds.
function CardLab({supabase,userId,pool}){
 const people=useMemo(()=>[...pool,...LEGENDS],[pool]),[query,setQuery]=useState(''),[player,setPlayer]=useState(null),[ovr,setOvr]=useState(99),[series,setSeries]=useState(''),[state,setState]=useState({busy:false,note:'',bad:false});
 const who=player||people[0],found=query.trim().length>1?people.filter(p=>p.name.toLowerCase().includes(query.trim().toLowerCase())).slice(0,6):[];
 if(!who)return null;const card={id:'lab',player:who,ovr,rarity:rarityOf(ovr),...(series?{series}:{})};
 const add=async()=>{setState({busy:true,note:'',bad:false});try{
   const {data,error}=await supabase.from('myteam_saves').select('save_state').eq('user_id',userId).eq('save_slot','main').maybeSingle();if(error)throw error;if(!data?.save_state)throw new Error('Open HardwoodVault once first, so you have a collection.');
   const next={...data.save_state,collection:[...(data.save_state.collection||[]),{...card,id:'lab-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),acquiredAt:new Date().toISOString(),isDuplicate:false}]};
   const {error:problem}=await supabase.from('myteam_saves').upsert({user_id:userId,save_slot:'main',save_state:next,updated_at:new Date().toISOString()},{onConflict:'user_id,save_slot'});if(problem)throw problem;
   sfx(ovr>=95?'galaxy':'rare');setState({busy:false,note:who.name+' '+ovr+' is in your collection.',bad:false});}
  catch(problem){sfx('no');setState({busy:false,note:problem.message||'That card could not be saved.',bad:true});}};
 return <section className="ui-panel dp-lab"><header className="ui-head"><h2><FlaskConical size={20}/> Card lab</h2></header><div className="dp-bench"><PlayerCard card={card} photo={who.headshotUrl} as="div"/><div><label>Player<input value={query} onChange={event=>setQuery(event.target.value)} placeholder={who.name}/></label>{found.map(p=><button type="button" className="dp-find" key={p.id} onClick={()=>{setPlayer(p);setQuery('');}}><CardPhoto url={p.headshotUrl} name={p.name}/><b>{p.name}</b><small>{p.team}</small></button>)}
  <label>Rating <b>{ovr}</b><input type="range" min="55" max="99" value={ovr} onChange={event=>setOvr(Number(event.target.value))}/></label><label>Series<select value={series} onChange={event=>setSeries(event.target.value)}><option value="">Standard</option>{Object.values(SERIES).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div></div>
  <button type="button" className="ui-btn" disabled={state.busy} onClick={add}>{state.busy?'Adding…':'Add to my cards'}</button>{state.note&&<p className={state.bad?'dv-error':''} role="status">{state.note}</p>}</section>;
}
export default function DevPlayground({supabase,live,userId}){
 const pool=useMemo(()=>readCachedMyNBAPlayerPool(),[]),[show,setShow]=useState(null),art=useMemo(()=>[...pool].sort((a,b)=>b.overall-a.overall).slice(0,15).map(p=>p.headshotUrl).filter(Boolean),[pool]);
 return <div className="dp-all"><Party supabase={supabase} live={live}/><Sandbox pool={pool}/><CardLab supabase={supabase} userId={userId} pool={pool}/>
  <section className="ui-panel dp"><header className="ui-head"><h2><Clapperboard size={20}/> Intro theater</h2></header><div className="dp-chips">{THEATER.map(([id,name])=><button type="button" key={id} data-sfx="none" onClick={()=>setShow(id)}>{name}</button>)}</div></section>
  <section className="ui-panel dp"><header className="ui-head"><h2><Volume2 size={20}/> Soundboard</h2></header><div className="dp-chips sounds">{SOUND_NAMES.map(name=><button type="button" key={name} data-sfx={name}>{name}</button>)}</div></section>
  {show&&<Intro theme={show} images={art} meta={1} replay onDone={()=>setShow(null)}/>}</div>;
}
export function FeedbackInbox({supabase}){
 const [rows,setRows]=useState(null),[error,setError]=useState(''),[all,setAll]=useState(false);
 const load=useCallback(async()=>{const {data,error:problem}=await supabase.from('tester_feedback').select('*').order('created_at',{ascending:false}).limit(100);if(problem)setError(problem.message);else{setRows(data||[]);setError('');}},[supabase]);
 useEffect(()=>{load();},[load]);
 const mark=async(id,status)=>{const {error:problem}=await supabase.rpc('mark_feedback',{p_id:id,p_status:status});if(problem){setError(problem.message);return;}setRows(list=>list.map(row=>row.id===id?{...row,status}:row));};
 const shown=(rows||[]).filter(row=>all||row.status!=='fixed');
 return <section className="ui-panel dp-inbox"><header className="ui-head"><h2>Tester notes</h2><button type="button" onClick={()=>setAll(!all)}>{all?'Hide finished':'Show finished'}</button></header>{error&&<p className="dv-error" role="alert">{error}</p>}
  {!rows?<p>Loading…</p>:shown.length?<ul className="dv-rows">{shown.map(row=><li key={row.id} className={'k-'+row.kind+' s-'+row.status}><div><b>{row.name}</b><p>{row.body}</p><small>{({bug:'Bug',idea:'Idea',love:'Love it'})[row.kind]} · {new Date(row.created_at).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}{row.app_version?' · '+row.app_version:''}</small></div><span className="dp-marks">{row.status==='new'&&<button type="button" onClick={()=>mark(row.id,'seen')}>Seen</button>}<button type="button" onClick={()=>mark(row.id,row.status==='fixed'?'new':'fixed')}>{row.status==='fixed'?'Reopen':'Done'}</button></span></li>)}</ul>:<p>{rows.length?'All caught up.':'No notes yet. Testers can send them from their main menu.'}</p>}</section>;
}
