import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {skipIntro} from '../lib/resume.js';
import {ArrowLeftRight,CalendarDays,FastForward,FileCog,Flame,Home,Phone,Play,Settings2,Trophy,Users,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import Intro from './Intro.jsx';
import Guide from './Guide.jsx';
import LiveGame from './LiveGame.jsx';
import ScreenFx from './ScreenFx.jsx';
import TakeOver from './gm/TakeOver.jsx';
import RosterMods from './gm/RosterMods.jsx';
import Bracket from './gm/Bracket.jsx';
import Offseason from './gm/Offseason.jsx';
import GmLeague from './gm/GmLeague.jsx';
import GmTeam,{PlayerSheet} from './gm/GmTeam.jsx';
import Desk from './gm/Desk.jsx';
import ModeSlot from './ModeSlot.jsx';
import GmMoves,{OfferSheet} from './gm/GmMoves.jsx';
import {Bar,Face,Logo,Panel,Seg} from './gm/bits.jsx';
import {seedPlayers} from '../data/players.js';
import {supabase} from '../lib/supabase.js';
import {onBeforeRefresh} from '../lib/release.js';
import {refreshNBAFeeds} from '../lib/nbaFeed.js';
import {readCachedMyNBAPlayerPool,refreshMyNBAPlayerPool} from '../lib/mynbaPlayerPool.js';
import {normalizeNBAPlayerRecord} from '../lib/playerRatings.js';
import {readCreated} from '../lib/createdPlayers.js';
import {inTeam} from '../lib/cast.js';
import {NBA_TEAMS,setTeamMods,teamInfo} from '../lib/mynba.js';
import {modColors} from '../lib/teamColors.js';
import {peopleFrom} from '../lib/gm/rosterFile.js';
import {ALL_STAR_DAY,DEADLINE_DAY,LAST_DAY,confOf,dayLabel,nick,seasonLabel,standings} from '../lib/gm/league.js';
import {DIFFICULTY,release,rosterOf} from '../lib/gm/market.js';
import {teamRating,winChance} from '../lib/gm/game.js';
import {advance,anyTrainedThisWeek,createLeague,nextGame,prepareWatch,train} from '../lib/gm/season.js';
import {RIVALRY_AT,alive,answerCall,goalStatus,heatLabel,heatWith,openCall,trustLabel} from '../lib/gm/story.js';
import {loadFranchise,persist,readLocal,writeLocal} from '../lib/gm/save.js';
import {fromPool} from '../lib/gm/people.js';
import {cupLabel} from '../lib/gm/cup.js';
import {deskCount,fundOf,fundText} from '../lib/gm/desk.js';
import {sfx} from '../lib/sound.js';

const bundled=seedPlayers.map(player=>normalizeNBAPlayerRecord(player));
const TABS=[['home','Home',Home],['team','Team',Users],['moves','Moves',ArrowLeftRight],['league','League',CalendarDays],['playoffs','Playoffs',Trophy]];
const pause=ms=>new Promise(done=>window.setTimeout(done,ms));

function PickTeam({pool,mod,onMods,onReal,onPick,onClose}){
 const [level,setLevel]=useState('pro'),rates=useMemo(()=>{const map={};for(const p of Object.values(mod?peopleFrom(mod,pool):fromPool(pool)))if(p.team)(map[p.team]??=[]).push(p);return Object.fromEntries(Object.entries(map).map(([code,list])=>[code,{rate:teamRating(list.sort((a,b)=>b.overall-a.overall).slice(0,15)).overall,star:list[0]}]));},[pool,mod]);
 return <main className="fr fr-pick"><header className="ui-modebar"><h1 className="ui-wordmark">Pick your <em>team</em></h1>{onClose&&<button type="button" className="ui-btn ghost" onClick={onClose}>Keep my franchise</button>}</header><Seg label="Difficulty" value={level} onChange={setLevel} items={Object.entries(DIFFICULTY)}/><p className="fr-soft">Harder levels make games tougher and other front offices smarter. You can change this later.</p>
  <div className="fr-mod"><FileCog size={24}/><span><b>{mod?mod.name:'Real NBA rosters'}</b><small>{mod?mod.players.length+' players from a roster file':'Or bring your own: change any player, team or contract'}</small></span>{mod&&<button type="button" className="ui-btn ghost" onClick={onReal}>Real rosters</button>}<button type="button" className="ui-btn ghost" onClick={onMods}>{mod?'Change':'Edit or load'}</button></div>
  <div className="fr-teams">{[...NBA_TEAMS].sort((a,b)=>(rates[b[0]]?.rate||0)-(rates[a[0]]?.rate||0)).map(([code,name])=><button type="button" key={code} data-sfx="go" onClick={()=>onPick(code,level)}><Logo team={code} size={46}/><span><b>{teamInfo(code)[1]||name}</b><small>{rates[code]?.star?.name||''}</small></span><strong>{rates[code]?.rate||'–'}</strong></button>)}</div></main>;
}
function NextUp({state,roster,busy,onWatch,onSim,onPlayers}){
 const g=nextGame(state),me=state.franchise;
 if(!g){const out=state.phase!=='regular',through=out&&alive(state,me);return <Panel title={!out?'No games left':through?state.phase==='playin'?'You’re in the playoffs':'You’re through':'Your season is over'}><p className="fr-soft">{!out?'':through?state.phase==='playin'?'The play-in settles the last two spots in each conference. Then your first round starts.':'You won your series. The next round starts when the others finish.':'You can still follow the bracket and simulate to the Finals.'}</p><div className="fr-go"><button type="button" className="ui-btn" disabled={busy} onClick={()=>onSim(state.phase==='playin'?1:'round')}>{state.phase==='playin'?'Next day':through?'To the next round':'Sim this round'}</button>{!through&&<button type="button" className="ui-btn ghost" disabled={busy} onClick={()=>onSim('title')}>Sim to the title</button>}</div></Panel>;}
 const home=g.home===me,foe=g.foe,mine=teamRating(roster,state.rotation).overall,list=rosterOf(state,foe),theirs=teamRating(list).overall,chance=winChance(mine,theirs,home),heat=heatWith(state,foe),rival=heat>=RIVALRY_AT,row=standings(state).find(r=>r.team===foe),s=g.series,won=s&&(s.homeTeam===me?s.homeWins:s.awayWins),lost=s&&(s.homeTeam===me?s.awayWins:s.homeWins);
 return <section className={'fr-next-game'+(rival?' rival':'')+(g.slot?' cup':'')}><header><small>{s?'Game '+g.number+(won===lost?', series tied '+won+'–'+lost:won>lost?', you lead '+won+'–'+lost:', you trail '+won+'–'+lost):state.phase==='playin'?'Play-in':g.slot?cupLabel(g)+', '+dayLabel(state.season,g.day):dayLabel(state.season,g.day,{weekday:'long',month:'long',day:'numeric'})}</small>{rival&&<b className="fr-heat"><Flame size={15}/> {heatLabel(heat)}</b>}</header>
  <div className="fr-versus"><button type="button" onClick={()=>onPlayers(roster[0].id)}><Face p={roster[0]} width={220}/></button><div><span><Logo team={me} size={54}/><b>{mine}</b></span><i>{home?'vs.':'at'}</i><span><Logo team={foe} size={54}/><b>{theirs}</b></span></div><button type="button" onClick={()=>onPlayers(list[0].id)}><Face p={list[0]} width={220}/></button></div>
  <p>{nick(foe)}{row?.games?' ('+row.wins+'–'+row.losses+')':''}. You win this {Math.round(chance*100)}% of the time.</p>
  <div className="fr-go"><button type="button" className="ui-btn" data-sfx="whistle" disabled={busy} onClick={onWatch}><Play size={19}/> Play game</button><button type="button" className="ui-btn ghost" disabled={busy} onClick={()=>onSim('game')}><FastForward size={18}/> Sim it</button></div></section>;
}
function SimBar({state,busy,onSim}){
 const locked=anyTrainedThisWeek(state),items=state.phase==='regular'?[[1,'1 day'],[7,'1 week'],...(state.day<DEADLINE_DAY?[['deadline','Deadline']]:[]),...(state.day<=ALL_STAR_DAY?[['allstar','All-Star']]:[]),['season','Season end']]:state.phase==='playoffs'?[[1,'1 day'],['round','This round'],['title','The title']]:[[1,'1 day']];
 return <Panel title="Sim ahead" className="fr-sim" side={busy&&<b className="fr-count" role="status">{busy}</b>}><div className="fr-sims">{items.map(([id,name])=><button type="button" key={id} disabled={Boolean(busy)||(locked&&id!==1)} onClick={()=>onSim(id)}>{name}</button>)}</div>{locked&&<p className="fr-soft">Someone trained this week, so you go one day at a time until {dayLabel(state.season,Math.ceil(state.day/7)*7+1,{weekday:'long',month:'short',day:'numeric'})}.</p>}</Panel>;
}
const Call=({state,set})=>{const call=openCall(state);if(!call)return null;return <section className="fr-call" role="region" aria-label="Phone call"><header><i><Phone size={20}/></i><span><small>Incoming</small><b>{call.who}</b></span></header><p>{call.text}</p><div>{call.choices.map((c,i)=><button type="button" key={c.label} onClick={()=>set(answerCall(state,call.id,i))}><b>{c.label}</b><small>{c.hint}</small></button>)}</div></section>;};
const Owner=({state})=><Panel title="The owner" side={<span className="fr-trust"><b>{Math.round(state.trust)}</b> {trustLabel(state.trust)}</span>}><Bar part={state.trust/100} tone={state.trust<35?'lo':state.trust>=75?'hi':''}/><ul className="fr-goals">{state.goals.map(goal=>{const g=goalStatus(state,goal);return <li key={goal.id} className={g.met?'met':''}><span><b>{goal.text}</b><small>{g.now}</small><Bar part={g.part}/></span></li>;})}</ul></Panel>;
function Rules({state,set,onNew,onMods,onClose}){const [sure,setSure]=useState(false),rules=state.rules,flip=key=>set({...state,rules:{...rules,[key]:rules[key]===false}});return <Overlay className="ui-sheet-layer ui-lime" onClose={onClose} closeOnBackdrop label="Franchise settings"><section className="ui-sheet fr-rules"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>Franchise settings</h2><h3>Difficulty</h3><Seg label="Difficulty" value={rules.difficulty} onChange={v=>set({...state,rules:{...rules,difficulty:v}})} items={Object.entries(DIFFICULTY)}/>{[['calls','Phone calls','Players, coaches and the owner call you with choices'],['injuries','Injuries','Players can get hurt'],['cpuTrades','Trades between other teams','Other front offices make deals']].map(([key,name,text])=><button type="button" className="fr-switch" key={key} role="switch" aria-checked={rules[key]!==false} onClick={()=>flip(key)}><span><b>{name}</b><small>{text}</small></span><i className={rules[key]!==false?'on':''}/></button>)}<button type="button" className="ui-btn" onClick={onMods}><FileCog size={18}/> Rosters and mods</button><button type="button" className="ui-btn ghost" onClick={()=>sure?onNew():setSure(true)}>{sure?'Tap again: this replaces your franchise':'Start a new franchise'}</button></section></Overlay>;}

export default function MyNBA({initialTab='home',onTabChange,userId}){
 const [pool,setPool]=useState(()=>readCachedMyNBAPlayerPool()),[state,setState]=useState(null),[ready,setReady]=useState(false),[picking,setPicking]=useState(false),[tab,setTabRaw]=useState(TABS.some(([id])=>id===initialTab)?initialTab:'home'),[intro,setIntro]=useState(()=>!skipIntro('mynba')),[busy,setBusy]=useState(''),[note,setNote]=useState(''),[cloud,setCloud]=useState(userId?'loading':'local'),[player,setPlayer]=useState(null),[offer,setOffer]=useState(null),[target,setTarget]=useState(null),[moves,setMoves]=useState('trade'),[league,setLeague]=useState('table'),[prefill,setPrefill]=useState(null),[rules,setRules]=useState(false),[watch,setWatch]=useState(null),[party,setParty]=useState(false),[deal,setDeal]=useState(null),[mods,setMods]=useState(false),[mod,setMod]=useState(null);
 const latest=useRef(null),localTimer=useRef(null),cloudTimer=useRef(null),synced=useRef(false),simming=useRef(false);latest.current=state;
 const setTab=useCallback(id=>{setTabRaw(id);onTabChange?.(id);window.scrollTo?.(0,0);},[onTabChange]);
 useEffect(()=>{if(TABS.some(([id])=>id===initialTab))setTabRaw(initialTab);},[initialTab]);
 useEffect(()=>{
  let gone=false;(async()=>{
   let rows=readCachedMyNBAPlayerPool();
   try{rows=await Promise.race([refreshMyNBAPlayerPool(supabase),pause(9000).then(()=>null)])||rows;}catch(error){console.warn('Live player pool did not load; using the last one on this device.',error.message||error);}
   if(!rows?.length)rows=bundled;if(gone)return;setPool(rows);
   try{const found=await loadFranchise(supabase,userId,rows);if(gone)return;synced.current=true;setCloud(userId?'saved':'local');if(found.state)setState(found.state);else setPicking(true);}
   catch(error){if(gone)return;const local=readLocal(userId);setCloud('error');if(local)setState(local);console.warn('Cloud franchise did not load. Cloud saving is paused so nothing is overwritten.',error.message||error);}
   setReady(true);if(supabase)refreshNBAFeeds(supabase).catch(()=>{});
  })();return()=>{gone=true;};
 },[userId]);
 const saveLocal=useCallback(()=>{window.clearTimeout(localTimer.current);localTimer.current=null;if(latest.current&&!writeLocal(latest.current,userId,synced.current&&Boolean(userId)))setNote('This device is out of storage. Your franchise is only saving to the cloud.');},[userId]);
 const saveCloud=useCallback(async()=>{window.clearTimeout(cloudTimer.current);cloudTimer.current=null;if(!supabase||!userId||!latest.current)return;if(!synced.current)throw new Error('The cloud save never loaded.');await persist(supabase,userId,latest.current);setCloud('saved');},[userId]);
 const set=useCallback(next=>{setState(old=>{const value=typeof next==='function'?next(old):next;return value===old||!value?old:{...value,updatedAt:new Date().toISOString()};});},[]);
 useEffect(()=>{if(!state||!ready)return;window.clearTimeout(localTimer.current);localTimer.current=window.setTimeout(saveLocal,500);if(userId&&synced.current){window.clearTimeout(cloudTimer.current);cloudTimer.current=window.setTimeout(()=>saveCloud().catch(error=>{setCloud('error');console.warn('Franchise cloud save failed; it is safe on this device.',error.message||error);}),1500);}},[state,ready]);
 useEffect(()=>{const flush=()=>{if(localTimer.current)saveLocal();if(cloudTimer.current)saveCloud().catch(()=>{});},hidden=()=>{if(document.visibilityState==='hidden')flush();};window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',hidden);return()=>{flush();window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hidden);};},[saveLocal,saveCloud]);
 useEffect(()=>onBeforeRefresh(async()=>{if(latest.current)saveLocal();if(userId&&latest.current)await saveCloud();}),[saveLocal,saveCloud,userId]);
 useEffect(()=>{if(!note)return;const timer=window.setTimeout(()=>setNote(''),4200);return()=>window.clearTimeout(timer);},[note]);
 const roster=useMemo(()=>state?rosterOf(state,state.franchise):[],[state]),created=useMemo(()=>readCreated(),[tab]);
 // Long sims run in small bites so the screen keeps up and shows the date moving.
 const sim=async until=>{
  if(simming.current||!state)return;simming.current=true;const from=state;let next=state;setBusy('Simming…');await pause(16);
  try{
   if(typeof until==='number'||until==='game')next=advance(next,until);
   else{const phase=next.phase,round=next.playoffs?.roundIndex;for(let guard=0;guard<120;guard++){const stop=until==='deadline'?next.day>=DEADLINE_DAY:until==='allstar'?next.day>ALL_STAR_DAY:until==='round'?next.playoffs?.roundIndex!==round:false;if(stop||next.phase==='offseason'||(until!=='title'&&next.phase!==phase))break;const room=until==='deadline'?DEADLINE_DAY-next.day:until==='allstar'?ALL_STAR_DAY+1-next.day:until==='round'||next.phase!=='regular'?1:5;next=advance(next,Math.max(1,Math.min(next.phase==='regular'?LAST_DAY+1-next.day:5,Math.min(5,room))));setBusy(dayLabel(next.season,next.day,{month:'short',day:'numeric'}));await pause(0);}}
   set(next);const last=next.games[0];if(last&&last!==from.games[0]&&(until==='game'||until===1)){const mine=last.home===next.franchise?last.homeScore:last.awayScore,theirs=last.home===next.franchise?last.awayScore:last.homeScore;sfx(mine>theirs?'cheer':'groan');}
   if(next.phase!==from.phase){setTab(next.phase==='offseason'?'playoffs':'home');if(next.phase==='offseason'&&next.playoffs.champion===next.franchise){setParty(true);sfx('win');}}cheer(from,next);
  }catch(error){console.error('Sim stopped',error);setNote('Something stopped the sim. Your franchise is unchanged.');}finally{simming.current=false;setBusy('');}
 };
 useEffect(()=>{if(!party)return;const timer=window.setTimeout(()=>setParty(false),11000);return()=>window.clearTimeout(timer);},[party]);
 const cheer=(from,next)=>{if(next.cup?.champion===next.franchise&&from.cup?.champion!==next.franchise){setParty(true);sfx('win');setNote('You won the Courtside Cup.');}};
 const startWatch=()=>{const got=prepareWatch(state);if(!got)return;setWatch({...got,index:0,playing:true,speed:2,over:false});};
 const settle=(game=watch.game)=>{const next=advance(watch.state,'game',{result:{...game}});set(next);setWatch(null);cheer(state,next);if(next.phase!==state.phase){setTab(next.phase==='offseason'?'playoffs':'home');if(next.playoffs?.champion===next.franchise)setParty(true);}};
 const plays=watch?.game.playByPlay?.length||0;
 useEffect(()=>{if(!watch?.playing||watch.over||watch.index>=plays)return;const timer=window.setTimeout(()=>setWatch(w=>w&&({...w,index:Math.min(plays,w.index+1)})),Math.max(60,({reb:360,oreb:460,out:300,tov:520}[watch.game.playByPlay[watch.index-1]?.k]||640)/watch.speed));return()=>window.clearTimeout(timer);},[watch]);
 // A modded league brings its own team names, logos and colors. They go away when you leave MyFranchise.
 const teamMods=picking||!state?mod?.teams:state.mod?.teams;useMemo(()=>{setTeamMods(teamMods);modColors(teamMods);},[teamMods]);useEffect(()=>{setTeamMods(teamMods);modColors(teamMods);return()=>{setTeamMods(null);modColors(null);};},[teamMods]);
 const photo=useCallback(id=>latest.current?.people[id]?.headshotUrl||null,[]);
 const opening=useMemo(()=>{const saved=readLocal(userId);return saved?.franchise?inTeam(rosterOf(saved,saved.franchise).slice(0,5),saved.franchise):null;},[]);
 const front=intro&&<Intro theme="mynba" cast={opening} onDone={()=>setIntro(false)}/>;
 if(!state||picking)return <>{front}{!ready?<main className="fr"><p className="fr-load" role="status">Loading your franchise…</p></main>:cloud==='error'&&!state?<main className="fr"><Panel title="Your franchise didn’t load"><p>The cloud didn’t answer, so nothing was changed. Try again in a moment.</p><button type="button" className="ui-btn" onClick={()=>window.location.reload()}>Try again</button></Panel></main>:<PickTeam pool={pool.length?pool:bundled} mod={mod} onMods={()=>setMods(true)} onReal={()=>setMod(null)} onClose={state?()=>{setMod(null);setPicking(false);}:null} onPick={(code,difficulty)=>{const rows=pool.length?pool:bundled,next=createLeague(rows,code,{difficulty,...(mod?{people:peopleFrom(mod,rows),mod:{name:mod.name,teams:mod.teams}}:{})});setMod(null);next.introSeen=true;set(next);setPicking(false);setRules(false);setTab('home');}}/>}{mods&&<RosterMods key={mod?.name||'real'} people={mod?peopleFrom(mod,pool.length?pool:bundled):fromPool(pool.length?pool:bundled)} mod={mod} onClose={()=>setMods(false)} onNew={next=>{setMod(next);setMods(false);}}/>}</>;
 const me=state.franchise,row=standings(state,confOf(me)).find(r=>r.team===me),off=state.phase==='offseason',signTrade=id=>{setOffer(null);setPlayer(null);setTarget(null);setDeal(id);setMoves('trade');setTab('moves');},go=(id,view)=>{if(id==='moves')setMoves(view||'trade');if(id==='league')setLeague(view||'table');setTarget(null);setPrefill(null);setTab(id);},waiting=deskCount(state),openTrade=id=>{setPlayer(null);setDeal(null);setPrefill(null);setTarget(id);setMoves('trade');setTab('moves');};
 return <main className="fr">{front}{party&&<ScreenFx kind="confetti" onClose={()=>setParty(false)}/>}
  <header className="fr-top"><Logo team={me} size={58}/><div><h1>{teamInfo(me)[1]}</h1><p>{row.wins}–{row.losses}{row.games?', '+row.seed+(row.seed%10===1&&row.seed!==11?'st':row.seed%10===2&&row.seed!==12?'nd':row.seed%10===3&&row.seed!==13?'rd':'th')+' in the '+confOf(me):''}. {off?seasonLabel(state.season)+' offseason':dayLabel(state.season,state.day,{month:'long',day:'numeric',year:'numeric'})}</p></div><button type="button" onClick={()=>setRules(true)} aria-label="Franchise settings"><Settings2 size={21}/></button></header>
  <ModeSlot><div className="ui-wallet"><span title="Team fund"><b>{fundText(fundOf(state))}</b></span></div></ModeSlot>
  <nav className="ui-tabs fr-tabs" aria-label="Franchise">{TABS.map(([id,name,Icon])=><button type="button" key={id} className={tab===id?'active':''} aria-current={tab===id?'page':undefined} data-sfx="tab" onClick={()=>{setTarget(null);setPrefill(null);setTab(id);}}><i><Icon size={19}/></i>{off&&id==='home'?'Summer':name}{id==='home'&&waiting>0&&<em className="dk-dot" aria-label={waiting+' things to do'}>{waiting}</em>}</button>)}</nav>
  {tab==='home'&&(off?<Offseason state={state} set={set} roster={roster} onOpen={setPlayer} onBracket={()=>setTab('playoffs')} onSignTrade={signTrade}/>:<div className="fr-home"><div><NextUp state={state} roster={roster} busy={busy} onWatch={startWatch} onSim={sim} onPlayers={setPlayer}/><SimBar state={state} busy={busy} onSim={sim}/></div><div><Call state={state} set={set}/>{state.phase==='regular'&&<Desk state={state} set={set} go={go} say={setNote} onLook={offer=>{setDeal(null);setTarget(null);setPrefill(offer);setMoves('trade');setTab('moves');}}/>}<Owner state={state}/>
    <Panel title="Latest"><ul className="fr-news short">{state.news.slice(0,7).map(n=><li key={n.id} className={n.mine?'mine':''}><small>{n.day?dayLabel(n.season??state.season,n.day):''}</small><p>{n.text}</p></li>)}</ul></Panel></div></div>)}
  {tab==='team'&&<GmTeam state={state} roster={roster} set={set} onOpen={setPlayer} created={created}/>}
  {tab==='moves'&&<GmMoves state={state} roster={roster} set={set} onOpen={setPlayer} onSign={setOffer} start={target} prefill={prefill} view={moves} setView={v=>{setDeal(null);setMoves(v);}} deal={deal} onDealDone={text=>{setDeal(null);if(typeof text==='string')setNote(text);}}/>}
  {tab==='league'&&<GmLeague state={state} set={set} view={league} setView={setLeague} onOpen={setPlayer} onGame={game=>setWatch({game,state,index:0,playing:false,speed:1,over:true})}/>}
  {tab==='playoffs'&&<>{off&&<button type="button" className="ui-btn fr-next-stage" onClick={()=>setTab('home')}>On to the summer</button>}<Bracket state={state}/></>}
  <p className={'fr-saved '+cloud}>{cloud==='saved'?'Saved to the cloud':cloud==='loading'?'Loading…':cloud==='error'?'Saved on this device. The cloud isn’t answering.':'Saved on this device'}</p>
  {player&&<PlayerSheet state={state} id={player} onClose={()=>setPlayer(null)} onTrade={off&&state.stage==='draft'?null:openTrade} onRelease={id=>{set(release(state,id));setPlayer(null);}} onTrain={(id,focus)=>set(train(state,id,focus))} onSign={id=>{setPlayer(null);setOffer(id);}}/>}
  {offer&&<OfferSheet key={offer} state={state} id={offer} set={set} onClose={()=>setOffer(null)} onSignTrade={signTrade}/>}
  {mods&&<RosterMods people={state.people} season={state.season} mod={state.mod} state={state} onClose={()=>setMods(false)} onUse={got=>{set(got.state);setMods(false);setRules(false);setNote((got.changed||got.added)?[got.changed&&got.changed+(got.changed===1?' player':' players')+' changed',got.added&&got.added+' added',got.cut&&got.cut+' cut to make room'].filter(Boolean).join(', ')+'.':'Saved.');sfx('coin');}} onNew={next=>{setMod(next);setMods(false);setRules(false);setPicking(true);}}/>}
  {rules&&<Rules state={state} set={set} onMods={()=>setMods(true)} onClose={()=>setRules(false)} onNew={()=>{setRules(false);setPicking(true);}}/>}
  {watch&&!watch.take&&<LiveGame game={watch.game} index={watch.over?plays:watch.index} playing={watch.playing} speed={watch.speed} photoFor={photo} when={dayLabel(state.season,watch.game.day||state.day)} records={Object.fromEntries(standings(state).map(r=>[r.team,r.wins+'-'+r.losses]))} onTogglePlay={()=>setWatch(w=>({...w,playing:!w.playing}))} onSpeed={speed=>setWatch(w=>({...w,speed}))} onSkip={()=>setWatch(w=>({...w,index:plays,playing:false}))} onTakeOver={watch.over?null:()=>setWatch(w=>({...w,playing:false,take:'play'}))} onCourt={watch.over?null:()=>setWatch(w=>({...w,playing:false,take:'watch'}))} onClose={()=>watch.over?setWatch(null):settle()}/>}
  {watch?.take&&<TakeOver state={watch.state} game={watch.game} index={watch.index} watching={watch.take==='watch'} onDone={game=>{if(!game)setWatch(w=>({...w,take:false,playing:true}));else settle(game);}}/>}
  <Guide id="mynba" ready={!intro&&ready} go={setTab}/>
  {note&&<div className="ui-toast lime" role="status">{note}</div>}</main>;
}
