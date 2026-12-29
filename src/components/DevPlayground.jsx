import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Clapperboard,Dices,Eye,FlaskConical,Gamepad2,Gauge,PackageOpen,PartyPopper,Send,Volume2} from 'lucide-react';
import Intro from './Intro.jsx';
import {NY_SHOW,forceNy,nyForced} from '../lib/newYear.js';
import MusicLab from './MusicLab.jsx';
import ScreenFx,{FX} from './ScreenFx.jsx';
import VaultGame from './VaultGame.jsx';
import CourtGame from './CourtGame.jsx';
import PackOpening from './PackOpening.jsx';
import {CardPhoto,PlayerCard} from './MyTeamCards.jsx';
import {VAULT_SLOT as SLOT} from '../lib/slots.js';
import {resetGuides} from './Guide.jsx';
import {DIALS,MODS,createCourt,everyLine,simCourt} from '../lib/court.js';
import {fpsOn,toggleFps} from '../lib/fps.js';
import {seasonTeams,teamTitle} from '../lib/seasonTeams.js';
import {LEVELS,buildOpponent,emptyRecord} from '../lib/myteamGame.js';
import {PACK_TYPES,POSITIONS,RARITIES,RARITY_ORDER,SERIES,openVaultPack,rarityOf,realOdds,sellCardValue} from '../lib/myteamRules.js';
import {cleanName,seasonLabel,teamName} from '../lib/cardLibrary.js';
import {useLibrary} from '../lib/useLibrary.js';
import {isLive,timeLeft} from '../lib/liveEvents.js';
import {SOUND_NAMES,sfx} from '../lib/sound.js';
import {labelOf as nameEvent} from '../lib/eventNames.js';

const names={pack:id=>PACK_TYPES[id]?.name,fx:id=>FX[id]?.name};
export const labelOf=(kind,payload)=>nameEvent(kind,payload,names);
const WHEEL=[['fx',{fx:'confetti'},5],['credits',{amount:1000},60],['mod',{mod:'bighead'},30],['pack',{pack:'tipoff',quantity:1},60],['double',{multiplier:2},30],['fx',{fx:'disco'},5],['pack',{pack:'primes',quantity:1},30],['mod',{mod:'moon'},30],['credits',{amount:5000},60],['odds',{multiplier:3},30]];
const WHEEL_COLORS=['#ff3b50','#7a2fa8','#1d5f8a','#c98a16','#2f7d4f','#a81f33','#5b2a86','#2c7fb8','#c2410c','#8a4a86'];
const pick=list=>list[Math.floor(Math.random()*list.length)];
const THEATER=[['boot','App opening'],['dev','Dev opening'],['mynba','MyFranchise'],['myteam','HardwoodVault'],['mycareer','Road to the Ring'],['fantasy','Fantasy']];
// Anything that reaches other people takes two taps: one to arm it, one to send it.
export function Party({supabase,live,only='board'}){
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
 // The five that get used the most, on the front page.
 if(only==='quick')return <><div className="dp-tiles dc-quick">{[tile('q1','Double credits','For everyone, 30 minutes',[['double',{multiplier:2},30]]),tile('q2','Free Tip-Off pack','One for everyone, for an hour',[['pack',{pack:'tipoff',quantity:1},60]]),tile('q3','Big heads','In every game, 15 minutes',[['mod',{mod:'bighead'},15]]),tile('q4','Confetti','On every screen, 5 minutes',[['fx',{fx:'confetti'},5]],'confetti')]}</div>{error&&<p className="dv-error" role="alert">{error}</p>}{running.length>0&&<button type="button" className="ui-btn ghost" disabled={!!busy} onClick={()=>stop()}>Stop everything ({running.length})</button>}{preview&&<ScreenFx preview kind={preview} onClose={()=>setPreview(null)}/>}</>;
 return <>
  {only==='board'&&<section className="ui-panel dp"><header className="ui-head"><h2><PartyPopper size={20}/> Party board</h2><select value={minutes} onChange={event=>setMinutes(Number(event.target.value))} aria-label="How long">{[5,15,30,60].map(value=><option key={value} value={value}>{value} min</option>)}</select></header>
   {error&&<p className="dv-error" role="alert">{error}</p>}
   <h3>Screen effects, everyone signed in</h3><div className="dp-tiles">{Object.values(FX).map(fx=>tile('fx'+fx.id,fx.name,fx.text,[['fx',{fx:fx.id},Math.min(10,minutes)]],fx.id))}</div>
   <h3>Game twists, live court games</h3><div className="dp-tiles">{Object.values(MODS).map(mod=>tile('mod'+mod.id,mod.name,mod.text,[['mod',{mod:mod.id},minutes]]))}{[2,3,5].map(value=>tile('x'+value,value+'x credits','Every HardwoodVault win pays more',[['double',{multiplier:value},minutes]]))}</div>
   <button type="button" className={'dp-chaos'+(armed==='chaos'?' armed':'')} disabled={!!busy} onClick={()=>tap('chaos',chaos())}><b>{armed==='chaos'?'Tap again. No going back':'Chaos button'}</b><small>A random effect, two twists and extra credits, all at once</small></button>
   {running.length>0&&<button type="button" className="ui-btn ghost" disabled={!!busy} onClick={()=>stop()}>Stop everything ({running.length})</button>}</section>}
  {only==='wheel'&&<section className="ui-panel dp-wheel"><header className="ui-head"><h2><Dices size={20}/> Drop wheel</h2></header><div className="dp-round"><i aria-hidden="true"/><svg viewBox="-100 -100 200 200" style={{transform:'rotate('+spin.turn+'deg)'}} className={spin.moving?'go':''} aria-hidden="true">{WHEEL.map(([kind,payload],i)=>{const a=(i*size-90)*Math.PI/180,b=((i+1)*size-90)*Math.PI/180,mid=(i+.5)*size;return <g key={i}><path fill={WHEEL_COLORS[i]} d={`M0 0L${Math.cos(a)*98} ${Math.sin(a)*98}A98 98 0 0 1 ${Math.cos(b)*98} ${Math.sin(b)*98}Z`}/><text transform={`rotate(${mid}) translate(0 -58) rotate(90)`} textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">{labelOf(kind,payload).replace(' Diamond and better',' rare')}</text></g>;})}<circle r="17" fill="#0d0c12"/></svg></div>
   <p role="status">{spin.moving?'Spinning…':won?labelOf(won[0],won[1]):'Spin for something to send everyone.'}</p><div className="rr-row"><button type="button" className="ui-btn ghost" disabled={spin.moving} onClick={roll}>Spin</button><button type="button" className="ui-btn" disabled={!won||!!busy} onClick={()=>tap('wheel',[won])}><Send size={17}/>{armed==='wheel'?'Tap again to send':'Send it'}</button></div>{error&&<p className="dv-error" role="alert">{error}</p>}</section>}
  {preview&&<ScreenFx preview kind={preview} onClose={()=>setPreview(null)}/>}</>;
}
const teamsFor=(library,kind,slots)=>buildOpponent(library,{rating:kind==='stars'?97:kind==='good'?86:70,sharp:0,reward:0,name:''},Math.random,slots).map((card,i)=>({...card,id:'you-'+i}));
const KNOBS=[['speed','Player speed',.6,1.8,.05],['green','Green window',.4,3,.1],['make','Shots fall',-.3,.4,.02],['block','Blocks',0,3,.1],['steal','Steals',0,3,.1],['foul','Fouls',0,4,.1]],dial=(key,v)=>key==='make'?(v>0?'+':'')+Math.round(v*100)+'%':v.toFixed(2).replace(/0$/,'')+'x';
export function Sandbox({library}){
 const [tune,setTune]=useState(()=>({...DIALS})),turned=KNOBS.some(([key])=>tune[key]!==DIALS[key]);
 const [level,setLevel]=useState('allstar'),[mods,setMods]=useState([]),[team,setTeam]=useState('stars'),[size,setSize]=useState(5),[game,setGame]=useState(null);
 const start=()=>{const slots=size===3?['PG','SF','C']:POSITIONS;setGame({id:Date.now(),lineup:teamsFor(library,team,slots),slots,level,mods,tune:{...tune},timed:size===5?{quarters:4,length:60}:null});};
 return <section className="ui-panel dp"><header className="ui-head"><h2><Gamepad2 size={20}/> Sandbox game</h2></header><p>Only on your screen. Nothing is saved and no credits are paid.</p>
  <div className="dp-row"><div className="ui-seg" role="group" aria-label="Your team">{[['stars','Superstars'],['good','Starters'],['bench','Bench guys']].map(([id,name])=><button type="button" key={id} className={team===id?'active':''} aria-pressed={team===id} onClick={()=>setTeam(id)}>{name}</button>)}</div><div className="ui-seg" role="group" aria-label="Size">{[5,3].map(n=><button type="button" key={n} className={size===n?'active':''} aria-pressed={size===n} onClick={()=>setSize(n)}>{n} on {n}</button>)}</div></div>
  <div className="ui-seg" role="group" aria-label="CPU level">{Object.values(LEVELS).map(item=><button type="button" key={item.id} className={level===item.id?'active':''} aria-pressed={level===item.id} onClick={()=>setLevel(item.id)}>{item.name}</button>)}</div>
  <div className="dp-chips">{Object.values(MODS).map(mod=>{const on=mods.includes(mod.id);return <button type="button" key={mod.id} className={on?'on':''} aria-pressed={on} onClick={()=>setMods(list=>on?list.filter(id=>id!==mod.id):[...list,mod.id])}>{mod.name}</button>;})}</div>
  <h3>Dials</h3><div className="dc-dials">{KNOBS.map(([key,name,min,max,step])=><label key={key}><span>{name}<b>{dial(key,tune[key])}</b></span><input type="range" min={min} max={max} step={step} value={tune[key]} onChange={event=>setTune(old=>({...old,[key]:Number(event.target.value)}))}/></label>)}</div>{turned&&<button type="button" className="ui-btn ghost" onClick={()=>setTune({...DIALS})}>Put the dials back</button>}
  <button type="button" className="ui-btn" disabled={!library} onClick={start}>Play</button>
  {game&&<VaultGame key={game.id} lineup={game.lineup} library={library} level={game.level} slots={game.slots} target={game.slots.length===3?11:15} timed={game.timed} mods={game.mods} tune={game.tune} record={emptyRecord()} photoFor={card=>card.player.headshotUrl} settle={()=>({record:emptyRecord(),credits:0,pack:null,note:'Sandbox game. Nothing was saved.'})} onFinish={()=>{}} onClose={()=>setGame(null)} onRematch={start}/>}</section>;
}
// Plays the same matchup over and over with the real engine and adds it all up.
export function SimLab({library}){
 const teams=useMemo(()=>[...seasonTeams(library).values()].sort((a,b)=>b.season-a.season||b.rating-a.rating),[library]),[pick,setPick]=useState(['CHI-1996','GSW-2017']),[games,setGames]=useState(20),[out,setOut]=useState(null),[busy,setBusy]=useState(0),[watch,setWatch]=useState(false),stop=useRef(false);
 useEffect(()=>()=>{stop.current=true;},[]);
 const run=async()=>{const [a,b]=pick.map(key=>teams.find(team=>team.key===key));if(!a||!b)return;stop.current=false;const sum={n:0,wins:0,you:0,cpu:0,ot:0,best:0,players:new Map(),fg:0,fga:0};setOut(null);
  for(let i=0;i<games&&!stop.current;i++){const s=createCourt({you:a.cards,cpu:b.cards,bench:{you:a.bench,cpu:b.bench},timed:{quarters:4,length:720,rate:1.75},real:true,full:true,sharp:.75,mateSharp:.75,first:i%2?'you':'cpu'});simCourt(s);sum.n++;if(s.over.winner==='you')sum.wins++;sum.you+=s.score.you;sum.cpu+=s.score.cpu;if(s.time.q>4)sum.ot++;sum.best=Math.max(sum.best,Math.abs(s.score.you-s.score.cpu));
   for(const l of everyLine(s)){const key=l.side+l.card.player.name,row=sum.players.get(key)||{name:l.card.player.name,team:l.side,pts:0,reb:0,ast:0};row.pts+=l.row.pts;row.reb+=l.row.reb;row.ast+=l.row.ast;sum.players.set(key,row);sum.fg+=l.row.made;sum.fga+=l.row.shots;}
   setBusy(i+1);setOut({...sum,a,b,top:[...sum.players.values()].sort((x,y)=>y.pts-x.pts).slice(0,6)});await new Promise(done=>setTimeout(done,0));}
  setBusy(0);sfx('buzzer');};
 return <section className="ui-panel dp dp-sim"><header className="ui-head"><h2><FlaskConical size={20}/> Game lab</h2></header><p>Runs full 48-minute games between any two teams with the real court engine.</p>
  <div className="dp-pair">{pick.map((key,i)=><select key={i} value={key} aria-label={'Team '+(i+1)} onChange={event=>setPick(list=>list.map((old,k)=>k===i?event.target.value:old))}>{teams.map(team=><option key={team.key} value={team.key}>{teamTitle(team)} ({team.rating})</option>)}</select>)}</div>
  <div className="ui-seg" role="group" aria-label="How many games">{[1,20,82].map(n=><button type="button" key={n} className={games===n?'active':''} aria-pressed={games===n} onClick={()=>setGames(n)}>{n} {n===1?'game':'games'}</button>)}</div>
  <div className="rr-row"><button type="button" className="ui-btn" onClick={busy?()=>{stop.current=true;}:run}>{busy?'Stop at '+busy:'Run it'}</button><button type="button" className="ui-btn ghost" onClick={()=>setWatch(true)}>Watch one</button></div>
  {out&&<><p className="dp-big" role="status"><b>{out.wins}</b> – <b>{out.n-out.wins}</b></p><p>{teamTitle(out.a)} average {(out.you/out.n).toFixed(1)}, {teamTitle(out.b)} {(out.cpu/out.n).toFixed(1)}. {(out.fg/Math.max(1,out.fga)*100).toFixed(1)}% shooting, {out.ot} overtime, biggest win by {out.best}.</p><ul className="dp-top">{out.top.map(p=><li key={p.team+p.name}><b>{p.name}</b><span>{(p.pts/out.n).toFixed(1)} pts, {(p.reb/out.n).toFixed(1)} reb, {(p.ast/out.n).toFixed(1)} ast</span></li>)}</ul></>}
  {watch&&(()=>{const [a,b]=pick.map(key=>teams.find(team=>team.key===key));return a&&b?<CourtGame title={teamTitle(a)+' vs '+teamTitle(b)} you={a} cpu={b} timed={{quarters:4,length:720,rate:1.75}} real sharp={.75} watching mark="LAB" skipReady onDone={()=>setWatch(false)} onQuit={()=>setWatch(false)}/>:null;})()}</section>;
}
// Opens a pack thousands of times and checks what comes out against the odds on the screen.
export function OddsLab({library}){
 const [id,setId]=useState('tipoff'),[boost,setBoost]=useState(1),[out,setOut]=useState(null),[show,setShow]=useState(null),pack=PACK_TYPES[id];
 const run=()=>{const seen=Object.fromEntries(RARITY_ORDER.map(name=>[name,0]));let value=0,cards=0,foils=0,best=null;for(let i=0;i<1000;i++)for(const card of openVaultPack(library,id,{boost})){seen[card.rarity]++;cards++;value+=sellCardValue(card.ovr);if(card.series)foils++;if(!best||card.ovr>best.ovr)best=card;}setOut({id,boost,seen,cards,foils,best,value:Math.round(value/1000)});sfx('rip');};
 const usual=realOdds(library,id,'odds',boost),sure=realOdds(library,id,'guarantee',boost),expect=name=>((pack.count-1)*usual[name]+sure[name])/pack.count;
 const session=(name,list)=>setShow({id:'lab'+Date.now(),name,packType:id,cards:list.map((card,i)=>({...card,id:'lab-'+i+'-'+card.v,isDuplicate:false}))});
 const everyRarity=()=>session('EVERY RARITY',RARITY_ORDER.map(name=>pick(library.list.filter(card=>card.rarity===name))));
 return <section className="ui-panel dp dp-odds"><header className="ui-head"><h2><PackageOpen size={20}/> Pack lab</h2></header><p>Nothing opened here is saved.</p>
  <div className="dp-pair"><select value={id} onChange={event=>{setId(event.target.value);setOut(null);}} aria-label="Pack">{Object.values(PACK_TYPES).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><select value={boost} onChange={event=>{setBoost(Number(event.target.value));setOut(null);}} aria-label="Odds boost">{[1,2,3,5].map(n=><option key={n} value={n}>{n===1?'Normal odds':n+'x boost'}</option>)}</select></div>
  <div className="rr-row"><button type="button" className="ui-btn" onClick={run}>Open 1,000</button><button type="button" className="ui-btn ghost" onClick={()=>session(pack.name,openVaultPack(library,id,{boost}))}>Open one</button><button type="button" className="ui-btn ghost" onClick={everyRarity}>See every rarity’s reveal</button></div>
  {out&&<><table><thead><tr><th scope="col">Rarity</th><th scope="col">Should be</th><th scope="col">Came out</th></tr></thead><tbody>{[...RARITY_ORDER].reverse().filter(name=>out.seen[name]||expect(name)).map(name=><tr key={name} className={'tier-'+name.toLowerCase()}><th scope="row">{RARITIES[name].name}</th><td>{expect(name).toFixed(2)}%</td><td>{(out.seen[name]/out.cards*100).toFixed(2)}%</td></tr>)}</tbody></table><p>Sells back for {out.value.toLocaleString()} on average, against a price of {pack.cost.toLocaleString()}. {(out.foils/out.cards*100).toFixed(1)}% foils. Best pull: {out.best.player.name} {seasonLabel(out.best.player.season)}, {out.best.ovr}.</p></>}
  {show&&<PackOpening session={show} photoFor={card=>card.player.headshotUrl} sellable={new Set()} onSellDuplicates={()=>{}} onOpenAnother={()=>show.name==='EVERY RARITY'?everyRarity():session(pack.name,openVaultPack(library,id,{boost}))} onClose={()=>setShow(null)}/>}</section>;
}
async function changeSave(supabase,userId,change){
 const {data,error}=await supabase.from('myteam_saves').select('save_state').eq('user_id',userId).eq('save_slot',SLOT).maybeSingle();if(error)throw error;if(!data?.save_state)throw new Error('Open HardwoodVault once first, so you have a save.');
 const {error:problem}=await supabase.from('myteam_saves').upsert({user_id:userId,save_slot:SLOT,save_state:change(data.save_state),updated_at:new Date().toISOString()},{onConflict:'user_id,save_slot'});if(problem)throw problem;
}
// Any card in the library, or a made-up rating for one, added to your own collection. It only ever adds.
export function CardLab({supabase,userId,library}){
 const [query,setQuery]=useState(''),[who,setWho]=useState('lebronjames'),[v,setV]=useState(null),[ovr,setOvr]=useState(null),[series,setSeries]=useState(''),[state,setState]=useState({busy:false,note:'',bad:false}),[gift,setGift]=useState('tipoff');
 const mine=library.people.get(who)||[],base=mine.find(card=>card.v===v)||[...mine].sort((a,b)=>b.ovr-a.ovr)[0],wanted=cleanName(query),found=wanted.length>2?[...library.people.entries()].filter(([key])=>key.includes(wanted)).slice(0,6).map(([key,list])=>[key,[...list].sort((a,b)=>b.ovr-a.ovr)[0]]):[];
 if(!base)return null;const rating=ovr??base.ovr,made=rating!==base.ovr,card={...base,ovr:rating,rarity:rarityOf(rating),...(series?{series}:{}),id:'lab'};
 const go=async(change,done)=>{setState({busy:true,note:'',bad:false});try{await changeSave(supabase,userId,change);sfx('coin');setState({busy:false,note:done,bad:false});}catch(problem){sfx('no');setState({busy:false,note:problem.message||'That could not be saved.',bad:true});}};
 const add=()=>go(save=>{const id='lab-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),{stats,...player}=base.player;return {...save,collection:[...(save.collection||[]),{...card,id,v:made?id:base.v,player:made?base.player:player,acquiredAt:new Date().toISOString(),isDuplicate:false}]};},base.player.name+' '+rating+' is in your collection.');
 return <section className="ui-panel dp-lab"><header className="ui-head"><h2><FlaskConical size={20}/> Card lab</h2></header><div className="dp-bench"><PlayerCard card={card} photo={base.player.headshotUrl} as="div"/><div><label>Player<input value={query} onChange={event=>setQuery(event.target.value)} placeholder={base.player.name}/></label>{found.map(([key,best])=><button type="button" className="dp-find" key={key} onClick={()=>{setWho(key);setV(null);setOvr(null);setQuery('');}}><CardPhoto url={best.player.headshotUrl} name={best.player.name}/><b>{best.player.name}</b><small>best {best.ovr}</small></button>)}
  <label>Season<select value={base.v} onChange={event=>{setV(event.target.value);setOvr(null);}}>{[...mine].reverse().map(item=><option key={item.v} value={item.v}>{seasonLabel(item.player.season)} {teamName(item.player.team)}, {item.ovr}</option>)}</select></label>
  <label>Rating <b>{rating}</b>{made&&' (made up)'}<input type="range" min="55" max="102" value={rating} onChange={event=>setOvr(Number(event.target.value))}/></label><label>Foil<select value={series} onChange={event=>setSeries(event.target.value)}><option value="">None</option>{Object.values(SERIES).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select></label></div></div>
  <button type="button" className="ui-btn" disabled={state.busy} onClick={add}>{state.busy?'Saving…':'Add to my cards'}</button>
  <div className="dp-wallet"><button type="button" className="ui-btn ghost" disabled={state.busy} onClick={()=>go(save=>({...save,credits:(Number(save.credits)||0)+50000}),'50,000 credits added.')}>Give me 50,000 credits</button><select value={gift} onChange={event=>setGift(event.target.value)} aria-label="Pack to give yourself">{Object.values(PACK_TYPES).map(item=><option key={item.id} value={item.id}>{item.name}</option>)}</select><button type="button" className="ui-btn ghost" disabled={state.busy} onClick={()=>go(save=>({...save,freePacks:{...(save.freePacks||{}),[gift]:Math.min(999,(Number(save.freePacks?.[gift])||0)+5)}}),'Five '+PACK_TYPES[gift].name+' packs added.')}>Give me 5</button></div>
  {state.note&&<p className={state.bad?'dv-error':''} role="status">{state.note}</p>}</section>;
}
export function Theater(){const [show,setShow]=useState(null);return <section className="ui-panel dp"><header className="ui-head"><h2><Clapperboard size={20}/> Openings</h2></header><p>Every opening in full, as many times as you like.</p><div className="dp-chips">{THEATER.map(([id,name])=><button type="button" key={id} data-sfx="none" onClick={()=>setShow(id)}>{name}</button>)}</div>{show&&<Intro theme={show} replay onDone={()=>setShow(null)}/>}<NyTools/></section>;}
// New Year's runs by itself. These only change your own screen.
function NyTools(){const [on,setOn]=useState(nyForced);return <><h3>New Year’s</h3><p>It starts at noon on December 31 and ends after January 2, by each person’s own clock. These two only change your screen.</p><div className="dp-chips"><button type="button" data-sfx="none" onClick={()=>window.dispatchEvent(new Event(NY_SHOW))}>Play the countdown</button><button type="button" className={on?'on':''} aria-pressed={on} onClick={()=>{forceNy(!on);setOn(!on);}}>{on?'Event is on for me':'Turn it on for me'}</button></div></>;}
export function Soundboard(){return <section className="ui-panel dp"><header className="ui-head"><h2><Volume2 size={20}/> Soundboard</h2></header><p>Every sound in the app, at the volume you have set.</p><div className="dp-chips sounds">{SOUND_NAMES.map(name=><button type="button" key={name} data-sfx={name}>{name}</button>)}</div></section>;}
export function Switches({onTester,onTestLeague,launching}){const [fps,setFps]=useState(fpsOn()),[note,setNote]=useState('');const clear=()=>{try{Object.keys(localStorage).filter(key=>key.startsWith('courtside-mynba-player-pool')).forEach(key=>localStorage.removeItem(key));setNote('Stored player list cleared on this device. Saves were not touched.');}catch{setNote('Device storage is blocked.');}};
 return <section className="ui-panel dv-tools">
  <button type="button" onClick={onTester}><Eye size={20}/><span><b>See it as a tester</b><small>Hides everything testers can’t see, on this device only, until you tap to come back.</small></span></button>
  <button type="button" onClick={onTestLeague} disabled={launching}><FlaskConical size={20}/><span><b>{launching?'Loading players…':'Open a test league'}</b><small>Eight sample teams. Nothing is saved, and it disappears when you leave.</small></span></button>
  <button type="button" aria-pressed={fps} onClick={()=>setFps(toggleFps())}><Gauge size={20}/><span><b>{fps?'Turn the frame counter off':'Turn the frame counter on'}</b><small>Real frames per second on top of every screen.</small></span></button>
  <button type="button" onClick={()=>{resetGuides();setNote('Every tour will start again the next time you open a mode.');}}><Clapperboard size={20}/><span><b>Start the tours over</b><small>On this device.</small></span></button>
  <button type="button" onClick={clear}><Dices size={20}/><span><b>Clear the stored player list</b><small>On this device. It downloads again next time.</small></span></button>{note&&<p role="status">{note}</p>}</section>;}
export function FeedbackInbox({supabase}){
 const [rows,setRows]=useState(null),[error,setError]=useState(''),[all,setAll]=useState(false);
 const load=useCallback(async()=>{const {data,error:problem}=await supabase.from('tester_feedback').select('*').order('created_at',{ascending:false}).limit(100);if(problem)setError(problem.message);else{setRows(data||[]);setError('');}},[supabase]);
 useEffect(()=>{load();},[load]);
 const mark=async(id,status)=>{const {error:problem}=await supabase.rpc('mark_feedback',{p_id:id,p_status:status});if(problem){setError(problem.message);return;}setRows(list=>list.map(row=>row.id===id?{...row,status}:row));};
 const shown=(rows||[]).filter(row=>all||row.status!=='fixed');
 return <section className="ui-panel dp-inbox"><header className="ui-head"><h2>Tester notes</h2><button type="button" onClick={()=>setAll(!all)}>{all?'Hide finished':'Show finished'}</button></header>{error&&<p className="dv-error" role="alert">{error}</p>}
  {!rows?<p>Loading…</p>:shown.length?<ul className="dv-rows">{shown.map(row=><li key={row.id} className={'k-'+row.kind+' s-'+row.status}><div><b>{row.name}</b><p>{row.body}</p><small>{({bug:'Bug',idea:'Idea',love:'Love it'})[row.kind]} · {new Date(row.created_at).toLocaleString([],{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})}{row.app_version?' · '+row.app_version:''}</small></div><span className="dp-marks">{row.status==='new'&&<button type="button" onClick={()=>mark(row.id,'seen')}>Seen</button>}<button type="button" onClick={()=>mark(row.id,row.status==='fixed'?'new':'fixed')}>{row.status==='fixed'?'Reopen':'Done'}</button></span></li>)}</ul>:<p>{rows.length?'All caught up.':'No notes yet. Testers can send them from their main menu.'}</p>}</section>;
}
