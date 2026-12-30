import React,{Suspense,useEffect,useMemo,useRef,useState} from 'react';
import {skipIntro} from '../lib/resume.js';
import {lazyMode} from '../lib/lazyMode.jsx';
import {createPortal} from 'react-dom';
import {BatteryCharging,Check,ChevronRight,Crosshair,Dumbbell,FastForward,Film,Flame,Gauge,Hand,Heart,Home,Play,Plus,Send,Shield,Shirt,Snowflake,Star,Target,Trophy,Users,Zap} from 'lucide-react';
import Intro from './Intro.jsx';
import Guide from './Guide.jsx';
import Overlay from './Overlay.jsx';
import Arriving from './Arriving.jsx';
import RoadGame from './RoadGame.jsx';
import {supabase} from '../lib/supabase.js';
import Jersey from './Jersey.jsx';
import ModeSlot from './ModeSlot.jsx';
import {LookPicker,MyGuy} from './road/Locker.jsx';
import RoadLife,{Goals,MailCard} from './road/RoadLife.jsx';
import RoadDrill from './road/RoadDrill.jsx';
import {rankOf} from '../lib/places.js';
import Cutscene from './road/Cutscene.jsx';
import {SCENE_NAMES,sceneNow} from '../lib/scenes.js';
import {readPrefs,writePrefs} from '../lib/season.js';
import {facePicture} from '../lib/ownFace.js';
import {readFace,writeFace} from '../lib/ownFace.js';
import {cashLabel} from '../lib/roadLife.js';
import {TEAM_COLORS} from '../lib/teamColors.js';
import {MODS} from '../lib/court.js';
import {readCachedMyNBAPlayerPool,refreshMyNBAPlayerPool} from '../lib/mynbaPlayerPool.js';
import {sfx} from '../lib/sound.js';
import {teamInfo,teamLogo} from '../lib/mynba.js';
import {MYCAREER_SKILL_GROUPS,getMyCareerBuildStorageKey} from '../lib/mycareerBuild.js';
import {useRoadSave} from '../lib/roadSave.js';
import {inTeam} from '../lib/cast.js';
import {ACTIVITIES,OPEN_BUILDS,attributesOf,overallNow,DRILL_ENERGY,BADGES,ROUND_NAMES,SEASON_GAMES,SHOWCASE_GAMES,applyGame,autoSpend,BADGE_LEVELS,STAR_GAME,badgeLevel,badgeNext,capsFor,roadSkills,lookOf,starDone,starWeekend,createGame,defaultBuild,doActivity,heightsFor,legacy,nextGame,nextSeason,normalizeBuild,overallOf,retire,runDraft,simGame,startCareer,startingAttributes,stylesFor,upgrade,upgradeCost,xpForLevel,finishDrill,fivesFor,replyTo,sceneDone} from '../lib/road.js';

const RoadCity=lazyMode(()=>import('./road/RoadCity.jsx')),RoadStars=lazyMode(()=>import('./road/RoadStars.jsx')),KitMaker=lazyMode(()=>import('./maker/KitMaker.jsx'));
const BADGE_ICONS={range:Crosshair,rim:Flame,mid:Target,dimer:Send,pick:Hand,wall:Shield,clutch:Snowflake,motor:Gauge};
const cutscenesOn=()=>readPrefs().cutscenes!==false;
const POSITIONS=['PG','SG','SF','PF','C'],REACH=['-3"','-2"','-1"','Average','+1"','+2"','+3"','+4"'];
const ICONS={train:Dumbbell,rest:BatteryCharging,film:Film,fans:Users};
const hide=event=>{event.currentTarget.style.display='none';};
const fansLabel=value=>value>=1e6?(value/1e6).toFixed(1)+'M':value>=1000?Math.round(value/1000)+'K':String(value);
const per=(total,games)=>games?(total/games).toFixed(1):'0.0';
// Name, number and position carry over from a player built before this mode opened.
function firstBuild(userId){try{const old=JSON.parse(localStorage.getItem(getMyCareerBuildStorageKey(userId))||'null');if(old)return {...defaultBuild(POSITIONS.includes(old.position)?old.position:'PG'),name:String(old.name||'').slice(0,24),number:Number(old.number)||1};}catch{}return defaultBuild('PG');}

function Creator({userId,onStart,onCancel}){
 const [build,setBuild]=useState(()=>firstBuild(userId)),[step,setStep]=useState(0),[tab,setTab]=useState('face'),[move,setMove]=useState(null),[error,setError]=useState(''),[face,setFace]=useState(()=>readFace(userId));
 const clean=normalizeBuild(build),caps=useMemo(()=>capsFor(clean),[build]),set=(key,value)=>setBuild(current=>({...current,[key]:value}));
 const pickPosition=position=>setBuild(current=>({...defaultBuild(position),name:current.name,number:current.number,hand:current.hand,skin:current.skin,hair:current.hair,sleeve:current.sleeve,style2:current.style2}));
 const start=()=>{if(!clean.name.trim()){setStep(0);setError('Give your player a name first.');return;}onStart(clean);};
 const next=()=>{if(step===0&&!clean.name.trim()){setError('Give your player a name first.');return;}setError('');setMove(null);setStep(step+1);window.scrollTo({top:0});};
 return <div className="mc-edit rr-create"><MyGuy build={clean} team={null} face={face} pose={['hips','crossed','hip','spin'][step]} move={step===1?move:null} close={step===1&&['face','hair'].includes(tab)}><div className="rl-tag"><span><b>{clean.name||'Your player'}</b><small>{clean.position}, {clean.height}, {clean.weight} lbs</small></span><strong>{overallOf(caps,clean.position)}<small>max OVR</small></strong></div></MyGuy>
  <section className="ui-panel"><ol className="rr-steps">{['Player','Look','Style','Ceiling'].map((name,i)=><li key={name} className={i===step?'on':i<step?'done':''}><button type="button" onClick={()=>i<step&&setStep(i)} disabled={i>step}>{i<step?<Check size={15}/>:i+1} {name}</button></li>)}</ol>
   {step===0&&<div className="mc-form"><label className="wide">Name<input value={build.name} maxLength={24} onChange={event=>{set('name',event.target.value);setError('');}} placeholder="Player name"/></label>
    <fieldset className="wide"><legend>Position</legend><div className="ui-seg">{POSITIONS.map(p=><button type="button" key={p} className={clean.position===p?'active':''} aria-pressed={clean.position===p} onClick={()=>pickPosition(p)}>{p}</button>)}</div></fieldset>
    <label>Height<select value={clean.height} onChange={event=>set('height',event.target.value)}>{heightsFor(clean.position).map(h=><option key={h}>{h}</option>)}</select></label>
    <label>Weight<select value={clean.weight} onChange={event=>set('weight',Number(event.target.value))}>{Array.from({length:29},(_,i)=>160+i*5).map(w=><option key={w} value={w}>{w} lbs</option>)}</select></label>
    <label>Wingspan<select value={clean.reach} onChange={event=>set('reach',Number(event.target.value))}>{REACH.map((text,i)=><option key={text} value={i}>{text}</option>)}</select></label>
    <label>Jersey number<input type="number" inputMode="numeric" min="0" max="99" value={build.number} onChange={event=>set('number',event.target.value===''?'':Math.max(0,Math.min(99,Math.round(Number(event.target.value))||0)))}/></label>
    <fieldset className="wide"><legend>Shooting hand</legend><div className="ui-seg">{['Right','Left'].map(hand=><button type="button" key={hand} className={clean.hand===hand?'active':''} aria-pressed={clean.hand===hand} onClick={()=>set('hand',hand)}>{hand}</button>)}</div></fieldset></div>}
   {step===1&&<LookPicker build={clean} onChange={change=>setBuild(old=>({...old,...change}))} face={face} onFace={data=>{writeFace(userId,data);setFace(data);}} onMove={setMove} tab={tab} setTab={setTab}/>}
   {step===2&&<div className="mc-styles rr-styles">{stylesFor(clean.position).map(item=><button type="button" key={item.name} className={clean.style===item.name?'active':''} aria-pressed={clean.style===item.name} onClick={()=>set('style',item.name)}><span><b>{item.name}</b><small>{item.text}</small></span>{clean.style===item.name&&<Check size={18}/>}</button>)}</div>}
   {step===3&&<><p className="rr-text">{OPEN_BUILDS?<>You start fully built, as a {overallOf(caps,clean.position)} OVR. No upgrading for now. These are your skills with this body and play style.</>:<>You start as a {overallOf(startingAttributes(clean),clean.position)} OVR prospect. These are the highest your skills can ever go with this body and play style.</>}</p><div className="rr-caps">{MYCAREER_SKILL_GROUPS.map(group=><div key={group.id}><h3>{group.label.toLowerCase()}</h3>{group.skills.map(skill=><p key={skill.id}><span>{skill.label}</span><span className="ui-bar"><i style={{width:caps[skill.id]+'%'}}/></span><b>{caps[skill.id]}</b></p>)}</div>)}</div></>}
   {error&&<p className="rr-error" role="alert">{error}</p>}
   <div className="rr-row">{(step>0||onCancel)&&<button type="button" className="ui-btn ghost" onClick={()=>step?setStep(step-1):onCancel()}>Back</button>}<button type="button" className="ui-btn" onClick={step<3?next:start}>{step<3?'Next':'Start the road'}</button></div></section></div>;
}

function DraftNight({save,pool,face,onDone}){
 const [stage,setStage]=useState(0),drafted=useMemo(()=>runDraft(save),[]),does=useRef(null),film=cutscenesOn();
 useEffect(()=>{if(stage===2)sfx('galaxy');if(stage!==1||film)return;sfx('whoosh');const timer=window.setTimeout(()=>setStage(2),2200);return()=>window.clearTimeout(timer);},[stage]);
 const [,name]=teamInfo(drafted.team),[primary]=TEAM_COLORS[drafted.team]||['#5f8a1c'];
 if(stage===1&&film)return <Cutscene id="draft" ctx={{save,pool,face,team:drafted.team,pick:drafted.pick}} onDone={out=>{does.current=out;setStage(2);}}/>;
 return <Overlay className={'rr-draft ui-lime stage-'+stage} label="Draft night"><div style={{'--team':primary}}>
  {stage===0&&<><h2>Draft night</h2><p>{save.log.length} showcase games are done. Scouts have made up their minds.</p><button type="button" className="ui-btn" onClick={()=>setStage(1)}>Hear your name</button></>}
  {stage===1&&<p className="rr-wait" role="status">With the number {drafted.pick} pick…</p>}
  {stage===2&&<><span className="rr-rays" aria-hidden="true"/><img className="rr-draft-logo" src={teamLogo(drafted.team)} alt="" onError={hide}/><Jersey className="rr-draft-you" team={drafted.team} number={save.build.number} name={save.build.name}/><small>Round {drafted.pick<=30?1:2}, pick {drafted.pick}</small><h2>{name}</h2><p>{drafted.contract.years} years, ${drafted.contract.salary}M a season</p><button type="button" className="ui-btn" onClick={()=>onDone(sceneDone(drafted,'draft',does.current))}>Start your career</button></>}
 </div></Overlay>;
}

export default function RoadToRing({userId,name='',live}){
 const [pool,setPool]=useState(readCachedMyNBAPlayerPool);
 useEffect(()=>{let gone=false;refreshMyNBAPlayerPool(supabase,{force:false}).then(rows=>{if(!gone&&rows?.length)setPool(rows);}).catch(()=>{});return()=>{gone=true;};},[]);
 const mods=(live?.live||[]).filter(event=>event.kind==='mod').map(event=>event.payload.mod).filter(id=>MODS[id]);
 const [save,setSave,status]=useRoadSave(supabase,userId);
 const [intro,setIntro]=useState(()=>!skipIntro('mycareer')),[tab,setTab]=useState('home'),[creating,setCreating]=useState(false),[draft,setDraft]=useState(false),[playing,setPlaying]=useState(false),[drill,setDrill]=useState(null),[face,setFace]=useState(()=>readFace(userId)),[toast,setToast]=useState(''),[confirm,setConfirm]=useState(false),[part,setPart]=useState('gear'),[move,setMove]=useState(null),[films,setFilms]=useState(cutscenesOn),[city,setCity]=useState(false),[stars,setStars]=useState(false),[kits,setKits]=useState(false);
 useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(''),3200);return()=>window.clearTimeout(timer);},[toast]);
 const say=(before,after)=>{const parts=[];if(after.level>before.level)parts.push('Level '+after.level+(OPEN_BUILDS?'':', +'+(after.points-before.points)+' skill points'));for(const id of after.newBadges||[]){const badge=BADGES.find(b=>b.id===id),level=badgeLevel(after,badge);parts.push(level>1?badge.name+' is '+BADGE_LEVELS[level-1]+' now':'New badge: '+badge.name);}const won=after.awards.slice(before.awards.length).map(a=>a.name);if(won.length)parts.push(won.join(', '));if(after.lifeNotes?.length)parts.push(...after.lifeNotes);if(parts.length)setToast(parts.join('. '));};
 // Cutscenes play one at a time over everything else. What you answer goes into the save, then whatever was next happens.
 const [scene,setScene]=useState(null),latest=useRef(null);latest.current=save;
 const film=(item,ctx={},then=null)=>{if(!item||!cutscenesOn()){then?.();return;}setScene({...item,ctx,then,n:Date.now()});};
 const closeScene=does=>{const {key,then,again}=scene;setScene(null);if(!again){const before=latest.current,next=sceneDone(before,key,does);if(next.level>before.level)setToast('Level '+next.level+(OPEN_BUILDS?'':', +'+(next.points-before.points)+' skill points'));setSave(next);}then?.();};
 // What just happened that deserves a scene: a ring, a trophy, or a room full of reporters.
 const big=(before,after,game=null)=>{const won=after.awards.slice(before.awards.length).map(a=>a.name),award=['MVP','Finals MVP','Defensive Player of the Year','Rookie of the Year'].find(name=>won.includes(name));if(won.includes('NBA Champion'))return film({id:'ring',key:'ring-'+after.year});if(award)return film({id:'award',key:'award-'+after.year},{award});if(game)film(sceneNow(after,'after',{game}),{game});};
 const finish=game=>{const next={...applyGame(save,game),live:null};say(save,next);setSave(next);setPlaying(false);big(save,next,game);};
 const open=()=>{const live=save.live||createGame(save,Math.random,pool),fresh=!save.live;if(fresh)setSave({...save,live});const go=()=>setPlaying(true);if(fresh)film(sceneNow(save,'game',{game:live}),{game:live},go);else go();};
 const signWith=offer=>{const next=nextSeason(save,offer);setSave(next);if(offer.team!==save.team)film({id:'sign',key:'sign-'+next.year});},quit=()=>{setSave(retire(save));film({id:'goodbye',key:'goodbye'});};
 const sim=count=>{let next={...save,live:null};const phase=save.phase;for(let i=0;i<count&&next.phase===phase&&['showcase','season','playoffs'].includes(phase);i++){const weekend=i&&starWeekend(next);if(weekend&&weekend.called&&!weekend.done)break;next=applyGame(next,simGame(next,Math.random,pool));}say(save,next);setSave(next);big(save,next);const last=next.log[0];if(count===1&&last)setToast((last.won?'Won ':'Lost ')+last.you+'–'+last.them+'. Grade '+last.grade);};
 const begin=build=>{setSave(startCareer(build));setCreating(false);setFace(readFace(userId));setTab('home');window.scrollTo({top:0});};
 const bar=save?.team?<ModeSlot><div className="ui-wallet"><span title="Energy"><Zap size={15}/><b>{Math.round(save.energy)}</b></span><span title="In the bank"><b>{cashLabel(save.cash||0)}</b></span></div></ModeSlot>:null;
 const setLook=change=>setSave(old=>({...old,build:normalizeBuild({...old.build,...change})})),setMyFace=data=>{writeFace(userId,data);setFace(data);};
 const startDrill=()=>{const probe=createGame(save,()=>.5,pool),me=fivesFor(save,probe,pool).you.find(card=>card.id==='me');setDrill({...me,photo:facePicture(face),look:{...me.look,face}});};
 const myCard=()=>({id:'me',v:'me',ovr:overallNow(save),skills:roadSkills(save),photo:facePicture(face),look:{...lookOf(save),face},player:{id:'me',name:save.build.name,position:save.build.position,team:save.team,number:save.build.number,season:0,stats:{},headshotUrl:facePicture(face)}}),finishStars=result=>{const next=starDone(save,{score:result.score,place:result.place});say(save,next);setSave(next);};
 const saved=<p className="ui-savestate">{({loading:'Loading your career…',cloud:'Saved to the cloud',device:'Cloud is unavailable. Saved on this device.',local:'Saved on this device',unsaved:'This device is out of space, so changes are not being saved.'})[status]}</p>;
 const introLayer=intro&&<Intro theme="mycareer" cast={inTeam([{name:save?.build.name||'You',position:save?.build.position||'SF',number:save?.build.number??1,skin:save?.build.skin}],save?.team)} onDone={()=>setIntro(false)}/>;
 if(!save&&status==='loading')return <main className="mc-screen ui-mode ui-lime">{introLayer}{bar}<div className="ui-loading" role="status">Loading your career…</div></main>;
 if(!save||creating)return <main className="mc-screen ui-mode ui-lime">{introLayer}{bar}<Creator userId={userId} onStart={begin} onCancel={save?()=>setCreating(false):null}/>{saved}</main>;

 const {build,season,totals}=save,overall=overallNow(save),caps=capsFor(build),game=['showcase','season','playoffs'].includes(save.phase)?nextGame(save):null,weekend=starWeekend(save),[,teamName]=save.team?teamInfo(save.team):[],end=legacy(save);
 // Scenes you've already seen and can watch again. Your answers don't count twice.
 const draftedBy=save.history[0]?.team||save.team,lastAward=save.awards.filter(a=>!['NBA Champion','All-Star'].includes(a.name)).at(-1)?.name,had=new Set((save.scenes||[]).map(key=>key.split('-')[0])),relive=['dawn','draft','debut','press','faceoff','huddle','ring','award','sign','goodbye'].filter(id=>had.has(id==='faceoff'?'face':id)&&(!['draft','debut','press'].includes(id)||save.team)&&(id!=='press'||save.log.length)&&(id!=='faceoff'||save.rival)&&(id!=='award'||lastAward)&&(id!=='huddle'||save.team));
 const TABS=[['home','Home',Home],['skills','Skills',Dumbbell],['badges','Badges',Shield],['life','Life',Heart],['locker','Locker',Shirt],['career','Career',Trophy]];
 return <main className="mc-screen ui-mode ui-lime">{introLayer}{bar}
  <nav className="ui-tabs" aria-label="Road to the Ring">{TABS.map(([id,label,Icon])=><button key={id} type="button" className={tab===id?'active':''} aria-current={tab===id?'page':undefined} onClick={()=>setTab(id)}><i><Icon size={17}/></i>{label}{id==='skills'&&!OPEN_BUILDS&&save.points>0&&<em className="rr-dot">{save.points}</em>}</button>)}</nav>

  {tab==='home'&&<div className="rr-home">
   <section className="rr-hero"><MyGuy build={build} team={save.team} shoe={save.shoe} face={face} pose="crossed" far={13.4} aim={3.95} cover={.24}/><div className="rr-id"><span><small>{save.phase==='retired'?end.title:save.team?teamName+', season '+save.year:'Draft prospect'}</small><b>{build.name}</b><em>{build.position}, {build.style}</em></span><strong>{overall}<small>OVR</small></strong></div></section>
   <button type="button" className="rr-walk" data-guide="boardwalk" onClick={()=>setCity(true)}><span><small>{save.street.streak>1?save.street.streak+' in a row on Sunset Court':rankOf(save.street.rep).name}</small><b>The Boardwalk</b><em>Courts on the beach, the rec, and your own gym. Everybody there is real.</em></span><ChevronRight size={24}/></button>
   <MailCard save={save} onReply={index=>{const out=replyTo(save,index);if(!out.broke){say(save,out.save);setSave(out.save);}return out.after;}}/>

   {weekend&&<section className="rr-stars"><Star size={30}/><div><small>All-Star weekend</small><h2>{weekend.done?weekend.done.place===1?'You won the three-point contest':weekend.done.place<=3?'You made the final':'You shot in the contest':weekend.called?'You got the call':'The shooters are picked'}</h2><p>{weekend.done?'Your best round was '+weekend.done.score+'. The season goes on.':weekend.called?'Eight shooters, one trophy, and everybody watching. It’s tonight, before game '+(STAR_GAME+1)+'.':'Hit two threes a game and they’ll have to pick you next year. You’re at '+weekend.threes.toFixed(1)+'.'}</p></div>{weekend.called&&!weekend.done&&<button type="button" className="ui-btn" onClick={()=>setStars(true)}>Shoot</button>}</section>}
   {game&&<section className="ui-panel rr-next"><header className="ui-head"><h2>{save.phase==='playoffs'?ROUND_NAMES[save.playoffs.round]:save.phase==='showcase'?'Pre-draft showcase':'Next game'}</h2><b>{save.phase==='showcase'?save.log.length+'/'+SHOWCASE_GAMES:save.phase==='playoffs'?save.playoffs.wins+'–'+save.playoffs.losses:save.record.wins+'–'+save.record.losses}</b></header>
    <div className="rr-match">{game.opponent&&<img src={teamLogo(game.opponent)} alt="" onError={hide}/>}<div><b>{game.opponent?(game.home?'vs ':'at ')+teamInfo(game.opponent)[1]:'Top prospects'}</b><small>{game.label}{save.phase==='playoffs'?' · best of 3':''}</small></div></div>
    {save.live?.goals&&<Goals goals={save.live.goals} line={save.live.line}/>}<div className="rr-row"><button type="button" className="ui-btn" onClick={open}><Play size={18}/>{save.live?'Resume':'Play'}</button><button type="button" className="ui-btn ghost" onClick={()=>sim(1)}><FastForward size={18}/>Sim</button>{save.phase==='season'&&<button type="button" className="ui-btn ghost" onClick={()=>sim(5)}>Sim 5</button>}</div>
    {save.phase==='season'&&<><span className="ui-bar"><i style={{width:(save.record.wins+save.record.losses)/SEASON_GAMES*100+'%'}}/></span><p className="rr-text">Win 10 of {SEASON_GAMES} to make the playoffs.</p></>}</section>}
   {save.phase==='draft'&&<section className="ui-panel rr-next"><header className="ui-head"><h2>Draft night</h2><b>{save.stock}</b></header><p className="rr-text">Your draft stock is {save.stock} out of 99. The better you played, the earlier you go.</p><button type="button" className="ui-btn" onClick={()=>setDraft(true)}>Go to the draft</button></section>}
   {save.phase==='offseason'&&<section className="ui-panel rr-next"><header className="ui-head"><h2>Season {save.year} is over</h2></header><p className="rr-text">{save.history.at(-1)?.result}. {save.history.at(-1)?.wins}–{save.history.at(-1)?.losses}, {save.history.at(-1)?.ppg} points a game.</p>
    {save.offers.length?<><h3>Contract offers</h3><div className="rr-offers">{save.offers.map(offer=><button type="button" key={offer.team+offer.years} onClick={()=>signWith(offer)}><img src={teamLogo(offer.team)} alt="" onError={hide}/><span><b>{teamInfo(offer.team)[1]}</b><small>{offer.note} · {offer.years} years, ${offer.salary}M a season</small></span><ChevronRight size={18}/></button>)}</div></>
     :<button type="button" className="ui-btn" onClick={()=>setSave(nextSeason(save))}>Start season {save.year+1}</button>}
    {save.age>=34&&<button type="button" className="ui-btn ghost" onClick={quit}>Retire at {save.age}</button>}</section>}
   {save.phase==='retired'&&<section className="ui-panel rr-next"><header className="ui-head"><h2>{end.title}</h2></header><p className="rr-text">{save.history.length} seasons, {save.rings} {save.rings===1?'ring':'rings'} and {totals.pts.toLocaleString()} points.</p><button type="button" className="ui-btn" onClick={()=>setCreating(true)}>Build a new player</button></section>}

   {['season','playoffs'].includes(save.phase)&&<section className="ui-panel rr-week"><header className="ui-head"><h2>Before the game</h2><small>{save.didActivity?'Done':'Pick one'}</small></header><button type="button" className="rr-gym" disabled={save.didActivity||save.energy<15} onClick={startDrill}><Target size={26}/><span><b>Shootaround</b><small>45 seconds on the court. The more you make, the more XP. {DRILL_ENERGY} energy</small></span><ChevronRight size={20}/></button><div className="rr-acts">{ACTIVITIES.map(item=>{const Icon=ICONS[item.id];return <button type="button" key={item.id} disabled={save.didActivity} onClick={()=>{const next=doActivity(save,item.id);say(save,next);setSave(next);}}><Icon size={22}/><b>{item.name}</b><small>{item.text}</small></button>;})}</div></section>}

   <section className="ui-panel rr-meters"><header className="ui-head"><h2>Status</h2><b>LVL {save.level}</b></header>{[['XP',save.xp/xpForLevel(save.level)*100,Math.round(save.xp)+'/'+xpForLevel(save.level),Zap],['Energy',save.energy,save.energy+'%',BatteryCharging],['Coach trust',save.trust,save.trust+'%',Shield]].map(([name,width,text,Icon])=><div key={name}><Icon size={17}/><span>{name}</span><span className="ui-bar"><i style={{width:Math.min(100,width)+'%'}}/></span><b>{text}</b></div>)}<p className="rr-text"><Star size={15}/> {fansLabel(save.fans)} fans{save.contract?' · $'+save.contract.salary+'M a season'+(save.contract.years>0?', '+save.contract.years+(save.contract.years===1?' year left':' years left'):', contract is up'):''}</p></section>
   {!!season.games&&<section className="ui-panel"><header className="ui-head"><h2>{save.phase==='showcase'||save.phase==='draft'?'Showcase averages':'Season averages'}</h2></header><dl className="rr-box">{[['PTS',season.pts],['REB',season.reb],['AST',season.ast],['STL',season.stl],['BLK',season.blk],['3PM',season.threes]].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{per(value,season.games)}</dd></div>)}</dl></section>}
   {!!save.log.length&&<section className="ui-panel"><header className="ui-head"><h2>Recent games</h2></header><ul className="rr-log">{save.log.slice(0,6).map((row,i)=><li key={save.totals.games-i} className={row.won?'won':''}><i>{row.won?'W':'L'}</i><span><b>{row.opponent?(row.home?'vs ':'at ')+row.opponent:'Showcase'} {row.you}–{row.them}</b><small>{row.line.pts} pts, {row.line.reb} reb, {row.line.ast} ast</small></span><strong>{row.grade}</strong></li>)}</ul></section>}
  </div>}

  {tab==='skills'&&<div className="mc-attributes"><section className="mc-attr-bar"><strong>{overall}<small>OVR</small></strong><div className="mc-points"><span>{OPEN_BUILDS?<b>Fully built</b>:<><b>{save.points}</b> skill points</>}</span><span className="ui-bar"><i style={{width:save.xp/xpForLevel(save.level)*100+'%'}}/></span></div></section>{!OPEN_BUILDS&&save.points>0&&<button type="button" className="ui-btn rr-auto" onClick={()=>setSave(autoSpend(save))}>Spend points for me</button>}<p className="rr-text">{OPEN_BUILDS?'You don’t have to upgrade anything for now. Every skill is as high as your body and play style allow, and the points you earn are kept for later.':'Play games and train to level up. Each level gives 6 points. Skills cost 2 points from 80 and 3 from 90.'}</p>
   <div className="mc-groups">{MYCAREER_SKILL_GROUPS.map(group=><section className="ui-panel" key={group.id}><header className="ui-head"><h2>{group.label.toLowerCase()}</h2></header>{group.skills.map(skill=>{const value=attributesOf(save)[skill.id],cap=caps[skill.id],cost=upgradeCost(value),full=value>=cap;return <div className="rr-skill" key={skill.id}><span>{skill.label}{!OPEN_BUILDS&&<small>{full?'At its ceiling':'Ceiling '+cap}</small>}</span><b>{value}</b>{!OPEN_BUILDS&&<button type="button" disabled={full||save.points<cost} aria-label={'Upgrade '+skill.label+' for '+cost+(cost===1?' point':' points')} onClick={()=>setSave(current=>upgrade(current,skill.id))}><Plus size={16}/>{full?'':cost}</button>}<span className="ui-bar"><i style={{width:value+'%'}}/><u style={{left:cap+'%'}}/></span></div>;})}</section>)}</div></div>}

  {tab==='badges'&&<><p className="rr-text rr-badge-how">Every badge has three levels, and they add up in real games. You earn them by doing the thing.</p><div className="rr-badges">{BADGES.map(badge=>{const {level,have,at,part}=badgeNext(save,badge),Icon=BADGE_ICONS[badge.id]||Shield;return <section className={'ui-panel l'+level} key={badge.id}><i aria-hidden="true"><Icon size={25}/></i><div><b>{badge.name}</b><small>{level?BADGE_LEVELS[level-1]+': '+badge.text(level):'Bronze gives you: '+badge.text(1)}</small><span className="ui-bar"><i style={{width:part*100+'%'}}/></span><em>{part>=1?have.toLocaleString()+' '+badge.unit+'. That’s all of it.':have.toLocaleString()+' of '+at+' '+badge.unit+(level?', then '+badge.text(level+1).toLowerCase():'')}</em></div><span className="rr-pips" aria-label={level?BADGE_LEVELS[level-1]:'Not earned yet'}>{[1,2,3].map(n=><u key={n} className={n<=level?'on':''}/>)}</span></section>;})}</div></>}

  {tab==='life'&&<RoadLife save={save} setSave={setSave}/>}
  {tab==='locker'&&!city&&!playing&&!drill&&!stars&&<div className="rr-locker"><MyGuy build={build} team={save.team} shoe={save.shoe} face={face} pose="hips" move={move} close={['face','hair'].includes(part)}/><section className="ui-panel"><header className="ui-head"><h2>Your look</h2></header><LookPicker build={build} onChange={setLook} face={face} onFace={setMyFace} brands={save.brands||[]} shoe={save.shoe} onShoe={shoe=>setSave(old=>({...old,shoe}))} onMove={setMove} tab={part} setTab={setPart}/>{part==='gear'&&<div className="rr-kit"><h3>Your own uniform {save.design&&<span aria-hidden="true">{[save.design.main,save.design.trim].map((c,i)=><i key={i} style={{background:c}}/>)}</span>}</h3><p className="rr-text">{save.design?'You wear '+(save.design.word||'your design')+' on the boardwalk, at the rec and on your court.':'Design one for the boardwalk, the rec and your court. Your team still decides what you wear on game night.'}</p><div className="rr-row"><button type="button" className="ui-btn" onClick={()=>setKits(true)}><Shirt size={18}/>{save.design?'Change it':'Design it'}</button>{save.design&&<button type="button" className="ui-btn ghost" onClick={()=>setSave(old=>({...old,design:null}))}>Take it off</button>}</div></div>}</section></div>}

  {tab==='career'&&<div className="rr-home"><section className="ui-panel"><header className="ui-head"><h2>Career</h2><b>{end.title}</b></header><dl className="rr-box">{[['Rings',save.rings],['Games',totals.games],['Wins',totals.wins],['Points',totals.pts.toLocaleString()],['Rebounds',totals.reb.toLocaleString()],['Assists',totals.ast.toLocaleString()]].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>{save.pick&&<p className="rr-text">Drafted number {save.pick} overall. Age {save.age}.</p>}</section>
   <section className="ui-panel"><header className="ui-head"><h2>Trophy case</h2></header>{save.awards.length?<ul className="rr-awards">{save.awards.map((award,i)=><li key={i}><Trophy size={18}/><b>{award.name}</b><small>Season {award.year}</small></li>)}</ul>:<p className="rr-text">Awards and rings show up here.</p>}</section>
   <section className="ui-panel rr-wide"><header className="ui-head"><h2>Cutscenes</h2><button type="button" className={'as-switch'+(films?' on':'')} role="switch" aria-checked={films} aria-label="Play cutscenes" onClick={()=>{writePrefs({...readPrefs(),cutscenes:!films});setFilms(!films);}}/></header>{!relive.length&&<p className="rr-text">The ones you’ve seen show up here to watch again.</p>}<ul className="rr-scenes">{relive.map(id=><li key={id}><button type="button" onClick={()=>setScene({id,key:id,again:true,ctx:{team:id==='draft'?draftedBy:undefined,pick:save.pick,award:lastAward},n:Date.now()})}><Film size={18}/>{SCENE_NAMES[id]}<Play size={16}/></button></li>)}</ul></section>
   <section className="ui-panel rr-wide"><header className="ui-head"><h2>Seasons</h2></header>{save.history.length?<div className="rr-table"><table><thead><tr><th>Yr</th><th>Team</th><th>W–L</th><th>PTS</th><th>REB</th><th>AST</th><th>Result</th></tr></thead><tbody>{[...save.history].reverse().map(row=><tr key={row.year}><td>{row.year}</td><td>{row.team}</td><td>{row.wins}–{row.losses}</td><td>{row.ppg}</td><td>{row.rpg}</td><td>{row.apg}</td><td>{row.result}</td></tr>)}</tbody></table></div>:<p className="rr-text">Finish a season to start your record.</p>}</section>
   <section className="ui-panel rr-wide"><header className="ui-head"><h2>New career</h2></header>{confirm?<><p className="rr-text">This replaces {build.name}’s career when you finish building the new player. It can’t be undone.</p><div className="rr-row"><button type="button" className="ui-btn ghost" onClick={()=>setConfirm(false)}>Keep {build.name}</button><button type="button" className="ui-btn" onClick={()=>{setConfirm(false);setCreating(true);window.scrollTo({top:0});}}>Build a new player</button></div></>:<button type="button" className="ui-btn ghost" onClick={()=>setConfirm(true)}>Start over</button>}</section></div>}

  {draft&&save.phase==='draft'&&<DraftNight save={save} pool={pool} face={face} onDone={next=>{setSave(next);setDraft(false);window.scrollTo({top:0});}}/>}
  {playing&&save.live&&<RoadGame pool={pool} face={face} mods={mods} save={save} game={save.live} onChange={live=>setSave(current=>({...current,live}))} onDone={()=>finish(save.live)} onLeave={()=>setPlaying(false)}/>}
  {scene&&<Cutscene key={scene.n} id={scene.id} ctx={{save,pool,face,...scene.ctx}} onDone={closeScene}/>}
  {stars&&<Suspense fallback={null}><RoadStars save={save} card={myCard()} pool={pool} onDone={finishStars} onClose={()=>setStars(false)}/></Suspense>}
  {kits&&<Suspense fallback={null}><KitMaker design={save.design} card={myCard()} theme="mycareer" word={(save.build.name.split(' ').at(-1)||'MINE').toUpperCase().slice(0,12)} onSave={design=>{setSave(old=>({...old,design}));setKits(false);sfx('match');}} onClose={()=>setKits(false)}/></Suspense>}
  {city&&<Suspense fallback={<Overlay className="prk cg ui-lime" label="The city" onClose={()=>setCity(false)}><Arriving title="The boardwalk" kind="pier" onClose={()=>setCity(false)}/></Overlay>}><RoadCity save={save} setSave={setSave} say={say} face={face} onFace={setMyFace} userId={userId} name={name} supabase={supabase} onClose={()=>setCity(false)}/></Suspense>}
  {drill&&<RoadDrill me={drill} team={save.team} onDone={points=>{const next=finishDrill(save,points);say(save,next);setSave(next);}} onClose={()=>setDrill(null)}/>}
  <Guide id="mycareer" ready={!intro&&!creating&&!scene} go={setTab}/>
  {toast&&createPortal(<div className="ui-toast lime" role="status">{toast}</div>,document.body)}
  {saved}
 </main>;
}
