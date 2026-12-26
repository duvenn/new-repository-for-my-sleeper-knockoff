import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Activity,ArrowLeft,ArrowLeftRight,Code2,BarChart3,Bell,CalendarDays,Check,ChevronDown,ChevronRight,Clock,Coins,DraftingCompass,Flame,Home,LogOut,Menu,MessageCircle,Plus,Search,Settings,Sparkles,Trophy,Users,Wallet,X,Zap,Play,Copy,Lock,UserPlus,Trash2,HeartPulse,RefreshCw,Target,ExternalLink,ListOrdered,Save,Pause,Undo2,ChevronUp} from 'lucide-react';
import {seedPlayers} from './data/players';
import {calculateLockInScores,scheduleMatchups,simulateWeek as runSimulation,simulateGame,simulateMatchupOdds,getProjectedFantasyPoints,rankDraftCandidates} from './lib/simulation';
import {createPlayoffBracket,recordPlayoffGame} from './lib/playoffs';
import Landing from './components/Landing.jsx';
import {isSupabaseConfigured,supabase} from './lib/supabase';
import * as api from './lib/online';
import {normalize} from './lib/normalize';
import ModeHub from './components/ModeHub.jsx';
import PlayerAvatar from './components/PlayerAvatar.jsx';
import MyNBA from './components/MyNBA.jsx';
import MyNBAErrorBoundary from './components/MyNBAErrorBoundary.jsx';
import DevConsole from './components/DevConsole.jsx';
import EventsHub from './components/EventsHub.jsx';
import WagerMode from './components/WagerMode.jsx';
import ComingSoonScreen from './components/ComingSoonScreen.jsx';
import MyTeam from './components/MyTeam.jsx';
import UpdateNotice from './components/UpdateNotice.jsx';
import MyCareerPreview from './components/MyCareerPreview.jsx';
import AppSettings from './components/AppSettings.jsx';
import {isDeveloperAccount} from './lib/dev.js';
import {migrateExistingLocalMyNBASave} from './lib/mynbaCloud.js';
import {readCachedMyNBAPlayerPool,refreshMyNBAPlayerPool,preloadMyNBAPortraits} from './lib/mynbaPlayerPool.js';


const NAV=[['menu','MyLEAGUE Home',Home],['events','Events',CalendarDays],['home','Overview',Activity],['matchups','Matchups',CalendarDays],['roster','Roster',Users],['players','Players',Search],['league','League',Trophy]];
const STARTERS=['PG','SG','SF','PF','C','G','F','UTIL','UTIL'],SLOTS=[...STARTERS,'BN','BN','BN','BN','BN','IR','IR'];
const SCORE={pts:1,reb:1.2,oreb:0,dreb:0,ast:1.5,stl:3,blk:3,tov:-1,doubleDouble:0,tripleDouble:0,tech:-1,flagrant:0,pf:0,fgm:0,fga:0,fgmiss:0,ftm:0,ftmiss:0,fta:0,three:0,threeAtt:0,threeMiss:0};
const TEAMS=[['The Rim Runners','RR','Kev'],['Buckets Department','BD','Marcus'],['Full Court Press','FC','Jordan'],['No Fly Zone','NF','Dre'],['Board Men','BM','Chris'],['Fastbreak Club','FB','Malik'],['Paint Patrol','PP','Trey'],['Fourth Quarter','FQ','Dev']];
const uid=()=>crypto.randomUUID?crypto.randomUUID():'id-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const fmt=n=>Number(n||0).toFixed(1),initials=s=>String(s||'TM').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();
const stats=p=>p?.stats||{ppg:p?.ppg||10,rpg:p?.rpg||4,apg:p?.apg||2,spg:.8,bpg:.4,topg:1.8,fppg:p?.fppg||25,overall:p?.overall||70,usage:.22,trueShooting:.57,minutes:30,baseInjuryRisk:.02};
const eligible=(p,s)=>s==='BN'||s==='IR'||s==='UTIL'||p.position===s||(s==='G'&&['PG','SG','G'].includes(p.position))||(s==='F'&&['SF','PF','F'].includes(p.position))||(['PG','SG'].includes(s)&&p.position==='G')||(['SF','PF'].includes(s)&&p.position==='F');
function fresh(name='Kev',playerPool=seedPlayers){
 const members=TEAMS.map((t,i)=>({userId:'demo-'+i,teamName:t[0],teamLogo:t[1],displayName:i===0?name:t[2],role:i===0?'commissioner':'manager',isBot:i!==0,botStrategy:'balanced',draftReady:i!==0,faab:100,wins:0,losses:0,pointsFor:0,pointsAgainst:0,auctionBudget:200}));
 const players=(Array.isArray(playerPool)?playerPool:seedPlayers).map((p,index)=>({...p,id:p.id||'seed-'+(index+1),name:p.name||p.full_name||'NBA Player',position:p.position||p.pos||'G',team:p.team||p.nba_team||'NBA',espnId:p.espnId||p.espn_id||null,headshotUrl:p.headshotUrl||p.headshot_url||null,stats:p.stats||{ppg:p.ppg||10,rpg:p.rpg||4,apg:p.apg||2,spg:.8,bpg:.4,topg:1.8,fppg:25,overall:70},source:p.source||'Courtside NBA player database'}));
 const roster=[];let index=0;
 members.forEach((m,i)=>{for(let j=0;j<(i===0?9:5)&&index<players.length;j++,index++){const p=players[index];roster.push({id:uid(),ownerId:m.userId,playerId:p.id,slot:j<5?p.position:'BN'});}});
 return {league:{id:'demo',name:'Courtside Dynasty',mode:'real',format:'Dynasty',scoringMode:'points',season:1,week:1,commissionerId:'demo-0',inviteCode:'COURT26',settings:{playoffTeams:4,draftType:'snake',draftTimer:60,draftRounds:13,faabBudget:100,tradeVeto:true,injuriesEnabled:true,scoring:SCORE}},members,players,roster,futurePicks:members.flatMap((m,i)=>Array.from({length:39},(_,n)=>({id:uid(),season:Math.floor(n/13)+1,round:n%13+1,pickNumber:i+1,originalOwnerId:m.userId,currentOwnerId:m.userId}))),weekResult:null,weekHistory:[],matchups:[],gamePicks:{},lockedGames:{},messages:[{id:uid(),userId:'demo-1',displayName:'Marcus',body:'Welcome to the league chat 🏀',createdAt:new Date().toISOString()}],trades:[],tradeBlock:[],waiverClaims:[],activity:[{id:uid(),text:'Courtside Dynasty is ready for a new season.',createdAt:new Date().toISOString()}],draft:{started:false,status:'not_started',type:'snake',rounds:13,timer:60,currentPick:0,picks:[],deadline:null}};
}
function loadDemo(){try{const x=JSON.parse(localStorage.getItem('courtside-react-v2'));return x?.league&&x?.members&&x?.players?x:fresh();}catch{return fresh();}}
function Badge({children,tone=''}){return <span className={'badge '+tone}>{children}</span>;}
function Field({label,children}){return <label className="field"><span>{label}</span>{children}</label>;}
function Modal({title,subtitle,onClose,children}){return <div className="modal-scrim" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><div className="modal-card"><div className="modal-heading"><div><h2>{title}</h2><p>{subtitle}</p></div><button className="icon-button" onClick={onClose}><X/></button></div>{children}</div></div>;}
function Title({eyebrow,title,subtitle,action}){return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>;}
function Empty({title,body,icon:Icon=Activity}){return <div className="empty-state"><Icon size={25}/><b>{title}</b><p>{body}</p></div>;}
function Mark({team}){return <span className="team-mark">{team?.teamLogo||initials(team?.teamName)}</span>;}
function Stat({label,value,detail,icon:Icon}){return <div className="stat-card"><div><span>{label}</span><Icon size={17}/></div><strong>{value}</strong><small>{detail}</small></div>;}
function Login({onClose,initialMode='signup'}){
 const [mode,setMode]=useState(initialMode),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>setMode(initialMode),[initialMode]);
 async function submit(e){
  e.preventDefault();setBusy(true);setError('');
  try{
   if(!supabase)throw new Error('Online accounts are not configured in this build. You can still explore the local demo.');
   if(mode==='signup'){
    const {data,error}=await supabase.auth.signUp({email,password,options:{data:{display_name:name||email.split('@')[0]}}});
    if(error)throw error;
    if(!data.session)setError('Account created. Check your email to confirm, then sign in.');
   }else{
    const {error}=await supabase.auth.signInWithPassword({email,password});
    if(error)throw error;
   }
  }catch(e){setError(e.message||'Could not authenticate.');}
  finally{setBusy(false);}
 }
 return <div className="auth-overlay" onMouseDown={e=>{if(e.target===e.currentTarget)onClose?.();}}>
  <div className="auth-screen auth-screen-modal" role="dialog" aria-modal="true" aria-label="Courtside account">
   <button className="auth-close-button" onClick={onClose} aria-label="Close sign in"><X size={19}/></button>
   <aside className="auth-art"><div className="brand"><span className="brand-mark"><Activity/></span> COURTSIDE</div><div><div className="eyebrow">YOUR LEAGUE. YOUR CALL.</div><h1>Build a dynasty<br/>on your schedule.</h1><p>Sign in once and keep your leagues, rosters, and draft room with you.</p><div className="auth-benefit"><Zap/> Projection-led fantasy basketball</div><div className="auth-benefit"><Users/> Private leagues with your crew</div><div className="auth-benefit"><Trophy/> Draft, trade, and compete</div></div><small>COURTSIDE · FANTASY BASKETBALL</small></aside>
   <div className="auth-panel"><form onSubmit={submit}><div className="eyebrow">{mode==='signup'?'CREATE ACCOUNT':'WELCOME BACK'}</div><h2>{mode==='signup'?'Join the league.':'Sign in to Courtside.'}</h2><p className="muted">Your session stays saved on this device. You won't need to sign in every time you open Courtside.</p>{mode==='signup'&&<Field label="DISPLAY NAME"><input value={name} onChange={e=>setName(e.target.value)} required/></Field>}<Field label="EMAIL ADDRESS"><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></Field><Field label="PASSWORD"><input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} required/></Field>{error&&<div className="form-error">{error}</div>}<button className="primary-button full" disabled={busy||!supabase}>{busy?'Please wait…':mode==='signup'?'Create account':'Sign in'} <ChevronRight/></button><div className="auth-switch">{mode==='signup'?'Already have an account?':'New to Courtside?'} <button type="button" onClick={()=>setMode(mode==='signup'?'signin':'signup')}>{mode==='signup'?'Sign in':'Create account'}</button></div><button type="button" className="auth-guest-link" onClick={onClose}>Keep exploring as a guest</button></form></div>
  </div>
 </div>;
}
function App(){
 const [session,setSession]=useState(null),[authReady,setAuthReady]=useState(!isSupabaseConfigured),[demo,setDemo]=useState(false),[authMode,setAuthMode]=useState('signup');
 const [state,setState]=useState(loadDemo),[leagues,setLeagues]=useState([]),[activeLeague,setActiveLeague]=useState(null),[page,setPage]=useState('menu'),[modal,setModal]=useState(null),[toast,setToast]=useState(''),[busy,setBusy]=useState(false),[mobile,setMobile]=useState(false);
 const [intro,setIntro]=useState(true),[startupStage,setStartupStage]=useState('RESTORING COURTSIDE'),[startupProgress,setStartupProgress]=useState(0),[testMode,setTestMode]=useState(false),[mynbaTab,setMynbaTab]=useState('overview');
 const startupProgressRef=useRef(0);
 const isDeveloper=isDeveloperAccount(session?.user);
 const isTester=session?.user?.app_metadata?.role==='tester';
 const hasEarlyAccess=isDeveloper||isTester;
 const APP_RELEASE='0.9.3';
 useEffect(()=>{
  if(!authReady)return;
  let active=true,hideTimer=null;
  const startedAt=Date.now();
  setIntro(true);startupProgressRef.current=0;setStartupProgress(3);setStartupStage('RESTORING COURTSIDE');
  (async()=>{
   let pool=readCachedMyNBAPlayerPool();
   setStartupStage('LOADING PLAYER DATABASE');setStartupProgress(pool.length?8:3);
   try{
    const live=await refreshMyNBAPlayerPool(supabase);
    if(live.length)pool=live;
   }catch(error){
    console.warn('Startup player refresh failed; using cached or bundled players.',error.message||error);
   }
   if(!pool.length)pool=seedPlayers;
   if(!active)return;
   setStartupStage('PRELOADING '+pool.length+' PLAYER PORTRAITS');
   setStartupProgress(10);
   await preloadMyNBAPortraits(pool,progress=>{
    if(!active)return;
    const percent=10+Math.round(progress.percent*.88);
    if(percent!==startupProgressRef.current){startupProgressRef.current=percent;setStartupProgress(percent);}
   },{concurrency:14,timeoutMs:6500,totalTimeoutMs:18000});
   if(!active)return;
   setStartupProgress(100);setStartupStage('COURTSIDE READY');
   hideTimer=window.setTimeout(()=>{if(active)setIntro(false);},Math.max(500,1900-(Date.now()-startedAt)));
  })().catch(error=>{
   console.warn('Courtside startup preload failed; continuing with cached assets.',error);
   if(active){setStartupStage('COURTSIDE READY');setStartupProgress(100);hideTimer=window.setTimeout(()=>setIntro(false),700);}
  });
  return()=>{active=false;if(hideTimer)window.clearTimeout(hideTimer);};
 },[authReady]);
 const [search,setSearch]=useState(''),[pos,setPos]=useState('All'),[sort,setSort]=useState('overall'),[chatText,setChatText]=useState('');
 const openAuth=(mode='signup')=>{setAuthMode(mode);setModal({type:'auth'});};
 const meId=demo?'demo-0':session?.user?.id,me=state.members?.find(m=>m.userId===meId)||state.members?.[0],league=state.league||{},commissioner=me?.role==='commissioner'||league.commissionerId===meId;

 const byId=useMemo(()=>new Map((state.players||[]).map(p=>[p.id,p])),[state.players]);
 const roster=(state.roster||[]).filter(r=>r.ownerId===meId).map(r=>({...r,player:r.player||byId.get(r.playerId)})).filter(r=>r.player);
 const available=(state.players||[]).filter(p=>!(state.roster||[]).some(r=>r.playerId===p.id));
 const notify=s=>setToast(s);
 // One timer for every toast, including the ones set directly, so none can get stuck on screen.
 useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(''),2800);return()=>window.clearTimeout(timer);},[toast]);
 const persist=s=>{setState(s);if(demo&&!testMode)localStorage.setItem('courtside-react-v2',JSON.stringify(s));};
 const change=fn=>{const s=JSON.parse(JSON.stringify(state));fn(s);persist(s);};
 const activity=(s,text)=>s.activity.unshift({id:uid(),text,createdAt:new Date().toISOString()});
 const activeLeagueRef=useRef(activeLeague),meIdRef=useRef(meId),playerSyncAttempted=useRef(new Set());
 useEffect(()=>{activeLeagueRef.current=activeLeague;},[activeLeague]);
 useEffect(()=>{meIdRef.current=meId;},[meId]);
 const refresh=async()=>{const id=activeLeagueRef.current;if(!supabase||demo||!id)return;try{const b=await api.loadLeagueBundle(id);if(activeLeagueRef.current===id)setState(normalize(b,meIdRef.current));}catch(error){console.warn('Courtside sync:',error.message||error);}};
 useEffect(()=>{if(!supabase){setAuthReady(true);return;}let active=true;supabase.auth.getSession().then(async({data})=>{if(!active)return;let current=data.session;if(current){try{const refreshed=await supabase.auth.refreshSession();if(refreshed.data?.session)current=refreshed.data.session;}catch{}}if(active){setSession(current);setAuthReady(true);setDemo(false);}});const {data:{subscription}}=supabase.auth.onAuthStateChange((event,s)=>{setSession(s);if(event==='SIGNED_IN'&&s){setDemo(false);setModal(null);setPage('menu');}if(event==='SIGNED_OUT'){setPage('menu');setDemo(false);}});return()=>{active=false;subscription.unsubscribe();};},[]);
 useEffect(()=>{if(!session?.user?.id||demo||!supabase)return;let active=true;migrateExistingLocalMyNBASave(supabase,session.user.id).catch(error=>{if(active)console.warn('Could not migrate the existing local MyNBA save to cloud storage:',error.message||error);});return()=>{active=false;};},[session?.user?.id,demo]);

 useEffect(()=>{if(!session?.user?.id||demo)return;api.loadMyLeagues(session.user.id).then(rows=>{setLeagues(rows);const id=activeLeague||rows[0]?.id;if(id&&rows.some(x=>x.id===id))loadLeague(id,true,false);else if(!rows.length){setActiveLeague(null);setState(s=>({...s,league:{},members:[],roster:[],players:[],messages:[],trades:[],matchups:[],draft:{started:false,status:'not_started',picks:[]},activity:[],futurePicks:[]}));setPage('menu');}}).catch(e=>notify(e.message));},[session?.user?.id,demo]);
 useEffect(()=>{if(demo&&!testMode)localStorage.setItem('courtside-react-v2',JSON.stringify(state));},[state,demo,testMode]);
 useEffect(()=>{if(testMode&&page==='menu')setPage('home');},[testMode,page]);
 useEffect(()=>{if(!authReady||!hasEarlyAccess)return;const audience=isDeveloper?'developer':'tester';const key='courtside-release-seen:'+audience;const seen=localStorage.getItem(key);if(seen!==APP_RELEASE){setModal({type:isDeveloper?'updateLog':'testerUpdateLog'});localStorage.setItem(key,APP_RELEASE);}},[authReady,isDeveloper,hasEarlyAccess]);
 useEffect(()=>{if(!authReady)return;if(page==='myteam'&&!hasEarlyAccess)setPage('menu');if(['mycareer','developer'].includes(page)&&!isDeveloper)setPage('menu');},[authReady,isDeveloper,hasEarlyAccess,page]);

 async function loadLeague(id,quiet=false,enter=true){
  setBusy(true);
  try{
   let bundle=await api.loadLeagueBundle(id);
   setState(normalize(bundle,meId));setActiveLeague(id);if(enter)setPage('matchups');
   let syncNotice='';
   const isCommissioner=bundle.league?.commissioner_id===meId;
   if(supabase&&!demo&&isCommissioner&&!playerSyncAttempted.current.has(id)){
    playerSyncAttempted.current.add(id);
    const [{count:poolCount,error:poolError},{count:missingIdentity,error:identityError}]=await Promise.all([
     supabase.from('players').select('id',{count:'exact',head:true}).eq('provider','courtside'),
     supabase.from('players').select('id',{count:'exact',head:true}).eq('provider','courtside').or('espn_id.is.null,headshot_url.is.null')
    ]);
    if(!poolError&&!identityError&&(!poolCount||Number(missingIdentity)>0)){
     try{
      const sync=await api.syncNBAPlayers(id);
      bundle=await api.loadLeagueBundle(id);
      setState(normalize(bundle,meId));
      syncNotice=' Player pool loaded with '+Number(sync.players_upserted||0)+' Courtside NBA players.';
     }catch(syncError){
      syncNotice=' Player pool sync needs a retry from League Settings → Sync NBA players: '+(syncError.message||'feed unavailable');
     }
    }
   }
   if(!quiet||syncNotice)notify('League loaded.'+syncNotice);
  }catch(e){notify(e.message);}finally{setBusy(false);}
 }
 useEffect(()=>{if(!activeLeague||demo||!supabase)return;const channel=supabase.channel('league-'+activeLeague).on('postgres_changes',{event:'*',schema:'public',table:'league_messages',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'league_members',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'players'},refresh).on('postgres_changes',{event:'*',schema:'public',table:'trade_block',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'roster_entries',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'draft_picks',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'drafts',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'draft_queue',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'auction_bids',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'trades',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'matchups',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'lock_ins',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'game_picks',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'waiver_claims',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'injury_events',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'week_simulations',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'player_game_stats',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'future_draft_picks',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'league_activity',filter:'league_id=eq.'+activeLeague},refresh).subscribe((status)=>{if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'||status==='CLOSED')console.warn('Courtside realtime status:',status);});const poll=window.setInterval(()=>refresh(),45000);const onFocus=()=>{if(document.visibilityState==='visible')refresh();};document.addEventListener('visibilitychange',onFocus);return()=>{window.clearInterval(poll);document.removeEventListener('visibilitychange',onFocus);supabase.removeChannel(channel);};},[activeLeague,demo]);
 async function demoMode(){setDemo(true);setSession(null);setActiveLeague(null);setLeagues([]);setModal(null);persist(fresh());setPage('menu');notify('Local demo loaded.');}
 async function launchTestLeague(){
  let playerPool=seedPlayers,loadedCount=0;
  if(supabase){try{
   const {data,error}=await supabase.from('players').select('id,full_name,position,nba_team,espn_id,headshot_url,stats,injury_status,source').eq('provider','courtside').order('full_name');
   if(error)throw error;
   if(Array.isArray(data)&&data.length){playerPool=data.map(row=>({id:row.id,name:row.full_name,position:row.position,team:row.nba_team,espnId:row.espn_id,headshotUrl:row.headshot_url,stats:row.stats||{},injuryStatus:row.injury_status||'Healthy',source:row.source||'Courtside NBA'})).sort((a,b)=>Number(b.stats?.overall||0)-Number(a.stats?.overall||0));loadedCount=playerPool.length;}
  }catch(error){console.warn('Test player pool fallback:',error.message||error);}}
  setState(fresh(session?.user?.user_metadata?.display_name||'Developer',playerPool));
  setDemo(true);setTestMode(true);setActiveLeague('test-sandbox');setPage('home');
  setToast(loadedCount?'Test league launched · '+loadedCount+' NBA players and headshots loaded · changes are not saved':'Test league launched · demo player pool · changes are not saved');
 }
 async function logout(){if(supabase)await supabase.auth.signOut();setSession(null);setDemo(false);setActiveLeague(null);setLeagues([]);setPage('menu');}
 async function createLeague(p){
  if(!demo&&!session?.user?.id){openAuth('signup');notify('Sign in to create a shared league.');return;}
  setBusy(true);
  try{
   if(!demo){
    const id=await api.createOnlineLeague(p);
    const rows=await api.loadMyLeagues(meId);
    setLeagues(rows);
    let createdMessage='League created.';
    const {count:playerCount,error:playerCountError}=await supabase.from('players').select('id',{count:'exact',head:true}).eq('provider','courtside');
    if(!playerCountError&&!playerCount){
     try{const sync=await api.syncNBAPlayers(id);createdMessage='League created. Loaded '+(sync.players_upserted||0)+' NBA players from Courtside.';}
     catch(syncError){createdMessage='League created, but the player feed needs a retry from League Settings: '+(syncError.message||'sync unavailable');}
    }
    await loadLeague(id,true);
    setModal(null);setPage('matchups');notify(createdMessage);
    return;
   }else{
    const s=fresh(p.managerName);
    const wanted=Number(p.settings?.teamCount||8);
    s.members=s.members.slice(0,wanted);
    while(s.members.length<wanted){
     const n=s.members.length+1;
     s.members.push({userId:'demo-'+(n-1),teamName:'Expansion Club '+n,teamLogo:'EC',displayName:'Manager '+n,role:'manager',isBot:true,botStrategy:p.settings?.botStrategy||'balanced',draftReady:true,faab:100,wins:0,losses:0,pointsFor:0,pointsAgainst:0,auctionBudget:200});
    }
    s.roster=[];
    s.league={...s.league,name:p.name,mode:p.mode,format:p.format,scoringMode:p.scoringMode,inviteCode:Math.random().toString(36).slice(2,9).toUpperCase(),settings:{...s.league.settings,...p.settings,teamCount:wanted}};
    s.members[0].teamName=p.teamName;
    s.members[0].teamLogo=initials(p.teamName);
    s.members[0].displayName=p.managerName;
    s.futurePicks=[];
    s.members.forEach((member,index)=>{
     for(let season=1;season<=3;season++)for(let round=1;round<=13;round++)s.futurePicks.push({id:uid(),season,round,pickNumber:index+1,originalOwnerId:member.userId,currentOwnerId:member.userId});
    });
    if(p.mode==='fictional'){
     s.members.forEach(member=>{
      const data=member.userId===meId?p.myPlayer:{...p.myPlayer,name:member.displayName+' MyPlayer'};
      const mp={id:uid(),name:data.name,position:data.position,team:'MY',isMyPlayer:true,archetype:data.archetype,ratings:data.ratings||{physical:75,shooting:75,playmaking:75,defense:75},stats:{ppg:data.ppg,rpg:data.rpg,apg:data.apg,spg:.8,bpg:.6,topg:2,fppg:38,overall:data.overall,usage:.23,trueShooting:.57,minutes:32,baseInjuryRisk:.025}};
      s.players.unshift(mp);
      s.roster.push({id:uid(),ownerId:member.userId,playerId:mp.id,customPlayerId:mp.id,slot:'BN'});
     });
    }
    persist(s);
   }
   setModal(null);setPage('matchups');notify('League created.');
  }catch(e){notify(e.message||'Could not create league.');}
  finally{setBusy(false);}
 }
 async function joinLeague(code,teamName){if(!demo&&!session?.user?.id){openAuth('signin');notify('Sign in to join a league.');return;}try{if(demo){if(code.toUpperCase()!==league.inviteCode)throw new Error('Invite code is not valid for this local demo.');notify('This local demo already has one active manager.');}else{const id=await api.joinOnlineLeague(code,teamName,initials(teamName),null);const rows=await api.loadMyLeagues(meId);setLeagues(rows);await loadLeague(id,true);}setModal(null);}catch(e){notify(e.message);}}
 async function simulate(){
  if(state.weekResult)return notify('Finalize this week before simulating another.');
  const active=state.roster.filter(r=>!['BN','IR'].includes(r.slot));
  setBusy(true);
  try{
   if(!demo){
    await api.simulateOnlineWeek(league.id);
    await refresh();
    notify('Week simulated. Review the player game logs.');
   }else{
    const entries=active.map(r=>({ownerId:r.ownerId,position:r.slot,playerId:r.playerId,customPlayerId:r.customPlayerId||null,player:byId.get(r.playerId)})).filter(r=>r.player);
    const picks={...state.gamePicks};
    const result=runSimulation(entries,league.settings?.scoring||SCORE,league.scoringMode,picks);
    if(league.scoringMode==='game_pick'){
     entries.forEach(entry=>{
      const id=entry.playerId||entry.customPlayerId;
      if(!id)return;
      const candidates=result.logs.filter(log=>log.ownerId===entry.ownerId&&(log.playerId||log.customPlayerId)===id&&log.played);
      if(!candidates.length)return;
      if(picks[id]&&candidates.some(log=>Number(log.gameNumber)===Number(picks[id])))return;
      const chosen=entry.ownerId===meId
       ? candidates.slice().sort((a,b)=>a.gameNumber-b.gameNumber)[0]
       : candidates.slice().sort((a,b)=>b.fantasyPoints-a.fantasyPoints)[0];
      picks[id]=chosen.gameNumber;
     });
    }
    result.week=league.week;
    result.gamePicks={...picks};
    result.status=league.scoringMode==='lock_in'?'awaiting_locks':'ready';
    change(s=>{
     s.weekResult=result;
     s.gamePicks={};
     s.lockedGames={};
     if(league.scoringMode==='lock_in'){
      const best={};
      result.logs.filter(g=>g.ownerId!==meId&&g.played).forEach(g=>{
       const id=g.playerId||g.customPlayerId;
       if(!best[id]||g.fantasyPoints>best[id].fantasyPoints)best[id]=g;
      });
      Object.values(best).forEach(g=>{s.lockedGames[g.playerId||g.customPlayerId]=g.gameNumber;});
     }
     result.injuries.forEach(injury=>{const player=s.players.find(p=>p.id===(injury.playerId||injury.customPlayerId));if(player)player.injuryStatus=injury.status;});
     activity(s,'Week '+s.league.week+' simulation is ready to review.');
     if(result.injuries.length)activity(s,result.injuries.length+' simulated injury event(s) recorded.');
    });
    notify('Week simulated. Review your box scores, then finalize.');
   }
  }catch(e){notify(e.message||'Simulation failed.');}
  finally{setBusy(false);}
 }
async function simulateWholeSeason(){
  if(league.scoringMode!=='points')return notify('Full-season simulation is available in Points mode. Lock-In and Game Pick need weekly decisions.');
  if(state.weekResult)return notify('Finalize the current week first.');
  setBusy(true);
  try{
   if(!demo){await api.simulateOnlineSeason(league.id);await refresh();notify('Regular season simulated.');}
   else{
    const s=JSON.parse(JSON.stringify(state));
    const finalWeek=Number(s.league.settings?.regularSeasonWeeks||14);
    let weeks=0;
    while(s.league.week<=finalWeek){
     const entries=s.roster.filter(r=>!['BN','IR'].includes(r.slot)).map(r=>({ownerId:r.ownerId,position:r.slot,playerId:r.playerId,customPlayerId:r.customPlayerId||null,player:s.players.find(p=>p.id===r.playerId)})).filter(r=>r.player);
     const result=runSimulation(entries,s.league.settings?.scoring||SCORE,'points',{});
     const scores={};result.logs.forEach(g=>{if(g.played)scores[g.ownerId]=(scores[g.ownerId]||0)+g.fantasyPoints;});
     scheduleMatchups(s.members.map(m=>m.userId),s.league.week).forEach(pair=>{
      const home=s.members.find(m=>m.userId===pair.home),away=s.members.find(m=>m.userId===pair.away);if(!home||!away)return;
      const hs=scores[pair.home]||0,as=scores[pair.away]||0;
      home.pointsFor+=hs;home.pointsAgainst+=as;away.pointsFor+=as;away.pointsAgainst+=hs;
      if(hs>as)home.wins++;else if(as>hs)away.wins++;
      s.matchups.push({id:uid(),week:s.league.week,homeUserId:pair.home,awayUserId:pair.away,homeScore:hs,awayScore:as});
     });
     s.weekHistory.unshift({week:s.league.week,logs:result.logs,injuries:result.injuries,scores,mode:'points'});
     
     s.league.week++;weeks++;
    }
    activity(s,'Commissioner simulated '+weeks+' regular-season weeks.');
    persist(s);notify('Full regular season simulated · '+weeks+' weeks.');
   }
  }catch(e){notify(e.message||'Season simulation failed.');}
  finally{setBusy(false);}
 }
 function scoreWeek(r){if(r.scoringMode==='points'){const s={};r.logs.forEach(g=>s[g.ownerId]=(s[g.ownerId]||0)+(g.played?g.fantasyPoints:0));return s;}if(r.scoringMode==='game_pick'){const s={};r.logs.filter(g=>g.gameNumber===Number(r.gamePicks?.[g.playerId||g.customPlayerId]||0)).forEach(g=>s[g.ownerId]=(s[g.ownerId]||0)+(g.played?g.fantasyPoints:0));return s;}return calculateLockInScores(r,state.lockedGames||{});}
 function finalize(r=state.weekResult){if(!r)return;if(demo&&r.scoringMode==='lock_in'){const missing=state.roster.filter(x=>x.ownerId===meId&&!['BN','IR'].includes(x.slot)).filter(x=>{const id=x.playerId||x.customPlayerId;const played=(r.logs||[]).some(g=>g.ownerId===meId&&(g.playerId||g.customPlayerId)===id&&g.played);return played&&!state.lockedGames?.[id];});if(missing.length)return notify('Lock a score for every active player with a played game before finalizing.');}if(demo&&r.scoringMode==='game_pick'){const missing=state.roster.filter(x=>x.ownerId===meId&&!['BN','IR'].includes(x.slot)).filter(x=>{const id=x.playerId||x.customPlayerId;const played=(r.logs||[]).some(g=>g.ownerId===meId&&(g.playerId||g.customPlayerId)===id&&g.played);return played&&!(state.gamePicks?.[id]||r.gamePicks?.[id]);});if(missing.length)return notify('Choose a game for every active player with a played game before finalizing.');}const scores=scoreWeek(r);if(!demo){supabase.rpc('finalize_week',{p_league_id:league.id}).then(({error})=>error?notify(error.message):refresh());return;}const pairs=scheduleMatchups(state.members.map(m=>m.userId),r.week);change(s=>{pairs.forEach(pair=>{const h=s.members.find(m=>m.userId===pair.home),a=s.members.find(m=>m.userId===pair.away);if(!h||!a)return;const hs=scores[pair.home]||0,as=scores[pair.away]||0;h.pointsFor+=hs;h.pointsAgainst+=as;a.pointsFor+=as;a.pointsAgainst+=hs;if(hs>as)h.wins++;else if(as>hs)a.wins++;s.matchups.push({id:uid(),week:r.week,homeUserId:pair.home,awayUserId:pair.away,homeScore:hs,awayScore:as});});s.weekHistory.unshift({week:r.week,logs:r.logs,injuries:r.injuries,scores,mode:r.scoringMode});s.weekResult=null;s.league.week++;activity(s,'Week '+r.week+' finalized. Standings updated.');});notify('Week finalized.');}
 async function lock(id,game){if(!demo){const g=state.weekResult?.logs?.find(x=>(x.playerId||x.customPlayerId)===id&&x.gameNumber===game);if(g){await api.setOnlineLockIn(league.id,id,g.id);await refresh();}return;}if(state.lockedGames?.[id])return notify('One performance is already locked.');change(s=>s.lockedGames[id]=game);notify('Performance locked.');}
 async function setGamePick(id,game){if(!demo){await api.setOnlineGamePick(league.id,id,game);await refresh();}else{change(s=>{s.gamePicks[id]=game;if(s.weekResult)s.weekResult.gamePicks={...(s.weekResult.gamePicks||{}),[id]:game};});notify('Game Pick saved.');}}
 async function addPlayer(p){try{if(!demo){const {error}=await api.addFreeAgent(league.id,p.id);if(error)throw error;await refresh();}else change(s=>{s.roster.push({id:uid(),ownerId:meId,playerId:p.id,slot:'BN'});activity(s,me.teamName+' added '+p.name+'.');});notify(p.name+' added.');}catch(e){notify(e.message);}}
 async function dropPlayer(r){if(!confirm('Drop this player from your roster?'))return;try{if(!demo){const {error}=await supabase.from('roster_entries').delete().eq('id',r.id);if(error)throw error;await refresh();}else change(s=>s.roster=s.roster.filter(x=>x.id!==r.id));notify('Player dropped.');}catch(e){notify(e.message);}}
 async function movePlayer(r,slot){
  if(!eligible(r.player,slot))return notify('Player is not eligible for that roster slot.');
  try{
   if(!demo){await api.moveRosterEntry(r.id,slot);await refresh();}
   else change(s=>{
    if(slot!=='BN'&&slot!=='IR'){
     const max=slot==='UTIL'?2:1;
     const occupied=s.roster.filter(x=>x.ownerId===meId&&x.slot===slot&&x.id!==r.id);
     if(occupied.length>=max)occupied.slice(0,occupied.length-max+1).forEach(x=>x.slot='BN');
    }
    const x=s.roster.find(v=>v.id===r.id);if(x)x.slot=slot;
   });
  }catch(e){notify(e.message||'Could not move player.');}
 }
 async function sendChat(e){e.preventDefault();const body=chatText.trim();if(!body)return;try{if(!demo){await api.postChatMessage(league.id,body);await refresh();}else change(s=>s.messages.push({id:uid(),userId:meId,displayName:me.displayName,body,createdAt:new Date().toISOString()}));setChatText('');}catch(e){notify(e.message);}}
 async function offerTrade(p){try{if(!demo){await api.proposeOnlineTrade(league.id,p.participants,p.assets,p.notes);await refresh();}else change(s=>{s.trades.unshift({id:uid(),proposerId:meId,participants:p.participants.map(id=>({userId:id,status:id===meId?'accepted':'pending'})),assets:p.assets,status:'pending',notes:p.notes,createdAt:new Date().toISOString()});activity(s,'A trade proposal was submitted.');});setModal(null);notify('Trade proposal sent.');}catch(e){notify(e.message);}}
 async function respondTrade(id,accept){try{if(!demo){await api.respondOnlineTrade(id,accept);await refresh();}else change(s=>{const t=s.trades.find(x=>x.id===id);if(!t)return;const p=t.participants.find(x=>x.userId===meId);if(p)p.status=accept?'accepted':'rejected';if(!accept)t.status='rejected';else if(t.participants.every(x=>x.status==='accepted')){t.assets.forEach(a=>{const r=s.roster.find(x=>x.playerId===(a.playerId||a.customPlayerId)&&x.ownerId===a.fromUserId);if(r)r.ownerId=a.toUserId;const p=s.futurePicks?.find(x=>x.id===a.futurePickId);if(p)p.currentOwnerId=a.toUserId;});t.status=s.league.settings.tradeVeto?'review':'completed';}});notify('Trade response saved.');}catch(e){notify(e.message);}}
 async function reviewTrade(id,approve){try{if(!demo){await api.reviewOnlineTrade(id,approve);await refresh();}else change(s=>{const t=s.trades.find(x=>x.id===id);if(!t)return;if(!approve){t.status='vetoed';return;}t.assets.forEach(a=>{const row=s.roster.find(r=>r.playerId===(a.playerId||a.customPlayerId)&&r.ownerId===a.fromUserId);if(row)row.ownerId=a.toUserId;const pick=s.futurePicks?.find(p=>p.id===a.futurePickId);if(pick)pick.currentOwnerId=a.toUserId;});t.status='completed';});notify(approve?'Trade approved.':'Trade vetoed.');}catch(e){notify(e.message);}}
 async function addBlockEntry(playerId,note){
  try{
   if(!demo){
    const entry=state.roster.find(r=>r.ownerId===meId&&r.playerId===playerId);
    await api.addTradeBlockEntry(league.id,playerId,note,Boolean(entry?.customPlayerId));
    await refresh();
   }else{
    change(s=>{
     if(!s.tradeBlock.some(x=>x.playerId===playerId&&x.ownerId===meId)){
      const entry=s.roster.find(r=>r.ownerId===meId&&r.playerId===playerId);
      s.tradeBlock.push({id:uid(),playerId,customPlayerId:entry?.customPlayerId||null,ownerId:meId,note:note||'Open to offers',status:'active'});
     }
    });
   }
   notify('Player added to the trade block.');
  }catch(e){notify(e.message);}
 }
 async function removeBlockEntry(id){try{if(!demo){await api.removeTradeBlockEntry(id);await refresh();}else change(s=>s.tradeBlock=s.tradeBlock.filter(x=>x.id!==id));notify('Trade block entry removed.');}catch(e){notify(e.message);}}
 async function waiverClaim(id,bid,drop){try{if(!demo){await api.postWaiverClaim(league.id,id,bid,drop);await refresh();}else change(s=>s.waiverClaims.push({id:uid(),userId:meId,playerId:id,bid:Number(bid),dropPlayerId:drop||null,status:'pending'}));notify('Waiver claim submitted.');}catch(e){notify(e.message);}}
 async function processWaivers(){try{if(!demo){const {error}=await supabase.rpc('process_waivers',{p_league_id:league.id});if(error)throw error;await refresh();}else change(s=>{s.waiverClaims.filter(c=>c.status==='pending').sort((a,b)=>b.bid-a.bid).forEach(c=>{const m=s.members.find(x=>x.userId===c.userId),p=s.players.find(x=>x.id===c.playerId);if(!m||!p||s.roster.some(r=>r.playerId===p.id)||m.faab<c.bid){c.status='denied';return;}if(c.dropPlayerId)s.roster=s.roster.filter(r=>!(r.ownerId===m.userId&&r.playerId===c.dropPlayerId));s.roster.push({id:uid(),ownerId:m.userId,playerId:p.id,slot:'BN'});m.faab-=c.bid;c.status='awarded';});activity(s,'Commissioner processed the waiver run.');});notify('Waivers processed.');}catch(e){notify(e.message);}}
 async function startDraft(type,rounds,timer){try{if(!demo){const {error}=await supabase.rpc('start_draft',{p_league_id:league.id,p_draft_type:type,p_rounds:Number(rounds),p_pick_timer_seconds:Number(timer)});if(error)throw error;await refresh();}else change(s=>{const order=s.members.map(m=>m.userId);for(let i=order.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}s.draft={started:true,status:'live',type,rounds:Number(rounds),timer:Number(timer),currentPick:0,picks:[],draftOrder:order,nominatedPlayerId:null,nominationBid:null,nominatedBy:null,deadline:new Date(Date.now()+Number(timer)*1000).toISOString()};s.auctionBids=[];s.members.forEach(m=>{m.draftReady=false;});activity(s,'The commissioner opened the '+type+' draft.');});notify('Draft started.');}catch(e){notify(e.message);}}
async function resetDraft(){
  if(!window.confirm('Reset this draft? This removes only players selected in this draft and restores auction budgets.'))return;
  try{
   if(!demo){await api.resetOnlineDraft(league.id);await refresh();}
   else change(s=>{
    const picks=s.draft.picks||[];
    picks.forEach(p=>{if(p.bid){const owner=s.members.find(m=>m.userId===p.ownerId);if(owner)owner.auctionBudget=(owner.auctionBudget||0)+Number(p.bid);}});
    s.roster=s.roster.filter(r=>!picks.some(p=>p.ownerId===r.ownerId&&p.playerId===r.playerId));
    s.draft={...s.draft,started:false,paused:false,status:'not_started',currentPick:0,picks:[],draftOrder:[],deadline:null,nominatedPlayerId:null,nominationBid:null,nominatedBy:null,autoPickEnabled:false};
    s.auctionBids=[];
    s.members.forEach(m=>{m.draftReady=false;});
    s.league.status='setup';
    activity(s,'The commissioner reset the draft.');
   });
   notify('Draft reset. The room is ready for a new draft.');
  }catch(e){notify(e.message||'Could not reset the draft.');}
 }
 async function saveDraftQueue(playerIds){
  try{
   const clean=playerIds.slice(0,100);
   if(!demo){await api.saveOnlineDraftQueue(league.id,clean);await refresh();}
   else change(s=>{s.draft.queue=clean;});
   notify('Draft queue saved.');
  }catch(e){notify(e.message||'Could not save your draft queue.');}
 }
 async function setDraftReady(ready){try{if(!demo){await api.setOnlineDraftReady(league.id,ready);await refresh();}else change(s=>{const member=s.members.find(m=>m.userId===meId);if(member)member.draftReady=Boolean(ready);});}catch(e){notify(e.message||'Could not update your draft readiness.');}}
 async function pauseDraft(){
  try{if(!demo){await api.pauseOnlineDraft(league.id);await refresh();}else change(s=>{s.draft.status='paused';s.draft.paused=true;s.draft.deadline=null;});notify('Draft paused.');}
  catch(e){notify(e.message||'Could not pause draft.');}
 }
 async function resumeDraft(){
  try{if(!demo){await api.resumeOnlineDraft(league.id);await refresh();}else change(s=>{s.draft.status='live';s.draft.paused=false;s.draft.deadline=new Date(Date.now()+Number(s.draft.timer||60)*1000).toISOString();});notify('Draft resumed.');}
  catch(e){notify(e.message||'Could not resume draft.');}
 }
 async function setDraftAutoPick(enabled){
  try{if(!demo){await api.setOnlineDraftAutoPick(league.id,enabled);await refresh();}else change(s=>{s.draft.autoPickEnabled=Boolean(enabled);});notify(enabled?'CPU autopick enabled.':'Soft timer enabled.');}
  catch(e){notify(e.message||'Could not update draft settings.');}
 }
 async function forceDraftPick(){
  try{if(!demo){await api.forceOnlineDraftAutopick(league.id);await refresh();}else await autoDraftPick();notify('CPU pick completed.');}
  catch(e){notify(e.message||'Could not force a CPU pick.');}
 }
 async function undoDraftPick(){
  try{if(!demo){await api.undoOnlineDraftPick(league.id);await refresh();}else change(s=>{
   const last=s.draft.picks.pop();if(!last)return;
   s.roster=s.roster.filter(r=>!(r.ownerId===last.ownerId&&r.playerId===last.playerId));
   if(last.bid)s.members.find(m=>m.userId===last.ownerId).auctionBudget+=last.bid;
   s.draft.currentPick=Math.max(0,s.draft.currentPick-1);s.draft.status='live';s.draft.started=true;s.draft.deadline=new Date(Date.now()+Number(s.draft.timer||60)*1000).toISOString();
  });notify('Last draft pick undone.');}
  catch(e){notify(e.message||'Could not undo that pick.');}
 }

 async function nominateAuction(playerId,openingBid=1){
   try{
    if(!demo){await api.nominateAuctionPlayer(league.id,playerId,openingBid);await refresh();}
    else change(s=>{
     const d=s.draft,m=s.members.find(x=>x.userId===meId);
     if(!d.started||d.type!=='auction')throw new Error('Auction draft is not live.');
     if(d.nominatedPlayerId)throw new Error('An auction is already open.');
     if(!m||openingBid<1||openingBid>m.auctionBudget)throw new Error('Opening bid exceeds your budget.');
     if(s.roster.some(r=>r.playerId===playerId))throw new Error('Player is already drafted.');
     d.nominatedPlayerId=playerId;d.nominationBid=Number(openingBid);d.nominatedBy=meId;
     d.deadline=new Date(Date.now()+d.timer*1000).toISOString();
     s.auctionBids=s.auctionBids||[];
     s.auctionBids.unshift({id:uid(),playerId,userId:meId,amount:Number(openingBid),createdAt:new Date().toISOString()});
    });
    notify('Auction nomination is live.');
   }catch(e){notify(e.message||'Could not nominate player.');}
  }
  async function submitAuctionBid(amount){
   try{
    if(!demo){await api.placeAuctionBid(league.id,amount);await refresh();}
    else change(s=>{
     const d=s.draft,m=s.members.find(x=>x.userId===meId);
     if(!d.started||d.type!=='auction'||!d.nominatedPlayerId)throw new Error('No live auction nomination.');
     if(Number(amount)<=Number(d.nominationBid||0))throw new Error('Your bid must beat the current high bid.');
     if(!m||Number(amount)>m.auctionBudget)throw new Error('Bid exceeds your remaining budget.');
     d.nominationBid=Number(amount);d.nominatedBy=meId;d.deadline=new Date(Date.now()+15*1000).toISOString();
     s.auctionBids=s.auctionBids||[];
     s.auctionBids.unshift({id:uid(),playerId:d.nominatedPlayerId,userId:meId,amount:Number(amount),createdAt:new Date().toISOString()});
    });
    notify('Auction bid submitted.');
   }catch(e){notify(e.message||'Could not place bid.');}
  }
  async function autoDraftPick(){
   try{
    if(!demo){await api.autopickDraftPlayer(league.id);await refresh();return;}
    const snapshot=JSON.parse(JSON.stringify(state)),d=snapshot.draft,n=snapshot.members.length;
    if(!d.started||!n)return;
    if(d.type==='auction'){
     if(!d.nominatedPlayerId){
      const round=Math.floor(d.currentPick/n)+1,index=d.currentPick%n;
      const managerIndex=index,draftOrder=d.draftOrder?.length===n?d.draftOrder:snapshot.members.map(m=>m.userId);
      const nominator=snapshot.members.find(m=>m.userId===draftOrder[managerIndex]);
      const draftPool=snapshot.players.filter(p=>!snapshot.roster.some(r=>r.playerId===p.id));
      const personalQueue=nominator?.userId===meId?(d.queue||[]):[];
      const top=rankDraftCandidates(draftPool,snapshot.league.settings?.scoring||{},personalQueue)[0];
      if(!top)return;
      change(s=>{
       s.draft.nominatedPlayerId=top.id;s.draft.nominationBid=1;s.draft.nominatedBy=nominator.userId;
       s.draft.deadline=new Date(Date.now()+s.draft.timer*1000).toISOString();
       s.auctionBids=s.auctionBids||[];
       s.auctionBids.unshift({id:uid(),playerId:top.id,userId:nominator.userId,amount:1,createdAt:new Date().toISOString()});
      });
      notify(nominator.teamName+' nominated '+top.name+'.');
      return;
     }
     const bids=(snapshot.auctionBids||[]).filter(b=>b.playerId===d.nominatedPlayerId).sort((a,b)=>b.amount-a.amount||new Date(a.createdAt)-new Date(b.createdAt));
     let best=bids[0]||{userId:d.nominatedBy,amount:Number(d.nominationBid||1)};
     const nominee=snapshot.players.find(p=>p.id===d.nominatedPlayerId);
     for(const manager of snapshot.members){
      if(manager.userId===best.userId||manager.auctionBudget<=best.amount)continue;
      const interest=Math.max(.04,Math.min(.72,(stats(nominee).overall-60)/45));
      if(Math.random()<interest){
       const bid=Math.min(manager.auctionBudget,best.amount+1+Math.floor(Math.random()*3));
       if(bid>best.amount)best={userId:manager.userId,amount:bid};
      }
     }
     const winner=snapshot.members.find(m=>m.userId===best.userId);
     if(!winner||!nominee)throw new Error('Auction state could not be resolved.');
     if(winner.auctionBudget<best.amount)throw new Error('Winning manager no longer has enough budget.');
     winner.auctionBudget-=best.amount;
     snapshot.roster.push({id:uid(),ownerId:winner.userId,playerId:nominee.id,slot:'BN'});
     d.picks.push({pickNumber:d.currentPick+1,round:Math.floor(d.currentPick/n)+1,ownerId:winner.userId,playerId:nominee.id,bid:best.amount});
     d.currentPick++;d.nominatedPlayerId=null;d.nominationBid=null;d.nominatedBy=null;
     if(d.currentPick>=d.rounds*n){d.started=false;d.status='complete';d.deadline=null;}
     else d.deadline=new Date(Date.now()+d.timer*1000).toISOString();
     activity(snapshot,'Auction awarded '+nominee.name+' to '+winner.teamName+' for $'+best.amount+'.');
     persist(snapshot);
     notify('Auction closed. '+winner.teamName+' won '+nominee.name+'.');
     return;
    }
    const draftPool=snapshot.players.filter(p=>!snapshot.roster.some(r=>r.playerId===p.id));
    const currentRound=Math.floor(d.currentPick/Math.max(n,1))+1,currentIndex=d.currentPick%Math.max(n,1),draftOrder=d.draftOrder?.length===n?d.draftOrder:snapshot.members.map(m=>m.userId),managerOrder=d.type==='snake'&&currentRound%2===0?n-1-currentIndex:currentIndex,currentManager=snapshot.members.find(m=>m.userId===draftOrder[managerOrder]);
     const personalQueue=currentManager?.userId===meId?(d.queue||[]):[];
     const top=rankDraftCandidates(draftPool,snapshot.league.settings?.scoring||{},personalQueue)[0];
    if(top)await draftPick(top.id,0);
   }catch(e){notify(e.message||'Autopick failed.');}
  }
  async function draftPick(id,bid=0){
   try{
    if(!demo){
     await api.pickDraftPlayer(league.id,id,Number(bid)||0);
     await refresh();
    }else{
     change(s=>{
      const d=s.draft,n=s.members.length,round=Math.floor(d.currentPick/n)+1,index=d.currentPick%n;
      const order=d.type==='snake'&&round%2===0?n-1-index:index,draftOrder=d.draftOrder?.length===n?d.draftOrder:s.members.map(m=>m.userId),manager=s.members.find(m=>m.userId===draftOrder[order]);
      if(d.type==='auction')throw new Error('Use auction nomination and bidding instead.');
      if(s.roster.some(r=>r.playerId===id))throw new Error('Player is already drafted.');
      s.roster.push({id:uid(),ownerId:manager.userId,playerId:id,slot:'BN'});
      d.picks.push({pickNumber:d.currentPick+1,round,ownerId:manager.userId,playerId:id,bid:null});
      d.currentPick++;
      if(d.currentPick>=d.rounds*n){d.started=false;d.status='complete';d.deadline=null;}
      else d.deadline=new Date(Date.now()+d.timer*1000).toISOString();
     });
     notify('Draft pick saved.');
    }
   }catch(e){notify(e.message||'Draft pick failed.');}
  }
  async function saveSettings(p){try{if(!demo){const {error}=await supabase.from('leagues').update({name:p.name,format:p.format,scoring_mode:p.scoringMode,settings:p.settings}).eq('id',league.id);if(error)throw error;await refresh();}else change(s=>{s.league.name=p.name;s.league.format=p.format;s.league.scoringMode=p.scoringMode;s.league.settings=p.settings;});notify('Settings saved.');}catch(e){notify(e.message);}}
 async function savePlayoffBracket(bracket){
  const settings={...(league.settings||{}),playoffBracket:bracket};
  if(!demo){
   const {error}=await supabase.from('leagues').update({settings}).eq('id',league.id);
   if(error)throw error;
   setState(current=>({...current,league:{...current.league,settings}}));
   await refresh();
  }else change(s=>{s.league.settings={...(s.league.settings||{}),playoffBracket:bracket};});
 }
 async function fillBotTeams(p){try{const result=await api.fillOnlineBotTeams(league.id,p.teamCount,p.strategy);await refresh();notify((result.created||0)+' AI manager(s) added to the league.');}catch(e){notify(e.message||'Could not fill open team slots.');}}
 async function syncPlayerPool(){
  setBusy(true);
  try{
   const result=await api.syncNBAPlayers(league.id,progress=>{
    if(progress?.has_more_stats)notify('Saved stats for '+Number(progress.stats_requests_this_batch||0)+' players · '+Number(progress.stats_requests_remaining||0)+' profiles remaining.');
   });
   await refresh();
   const failed=Number(result.stats_requests_failed||0);
   notify('Updated '+(result.players_upserted||0)+' NBA players · '+(result.players_with_season_stats||0)+' with season stats.'+(failed?' '+failed+' player stat requests need another sync.':''));
  }catch(e){notify(e.message||'Could not sync NBA players.');}
  finally{setBusy(false);}
 }
 async function saveTeam(name,logo){try{if(!demo){const {error}=await supabase.from('league_members').update({team_name:name,team_logo:logo}).eq('league_id',league.id).eq('user_id',meId);if(error)throw error;await refresh();}else change(s=>{const m=s.members.find(x=>x.userId===meId);m.teamName=name;m.teamLogo=logo;});notify('Team identity saved.');}catch(e){notify(e.message);}}
 const invite=()=>{const code=league.inviteCode||league.invite_code||'';const url=location.origin+'/?invite='+code;if(!navigator.clipboard?.writeText){notify('Invite code: '+code);return;}navigator.clipboard.writeText(url).then(()=>notify('Invite link copied.')).catch(()=>notify('Invite code: '+code));};
 const exportSave=()=>{const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.href=u;a.download='courtside-league.json';a.click();URL.revokeObjectURL(u);};
 const reset=()=>{if(demo&&confirm('Reset local demo season?')){persist(fresh(me?.displayName));setPage('home');}};
 const sorted=state.members.slice().sort((a,b)=>b.wins-a.wins||((b.pointsFor-b.pointsAgainst)-(a.pointsFor-a.pointsAgainst))),rank=sorted.findIndex(m=>m.userId===meId)+1;
 const showFantasyNav=Boolean(league.id&&!['menu','mynba','developer','events','wager','myteam','mycareer','app-settings'].includes(page));
 const devNavItems=[['myteam','MyTeam',Users],['mycareer','MyCareer',Zap],['developer','Dev Console',Code2]];
 const mynbaNavItems=[['mynba','Overview',Trophy],['mynba-team','My Team',Users],['mynba-scouting','Scouting',Search],['mynba-standings','Team Records',BarChart3],['mynba-leaders','Leaders',Trophy],['mynba-training','Training',Zap]];
 const useDeveloperNav=!showFantasyNav&&isDeveloper&&page!=='mynba';
 const sidebarItems=showFantasyNav?[...NAV,...(isDeveloper?devNavItems:[])]:page==='mynba'?mynbaNavItems:useDeveloperNav?devNavItems:[];
 if(isSupabaseConfigured&&!authReady)return <div className="courtside-intro is-loading" aria-label="Restoring Courtside session"><div className="intro-court-mark"><Activity size={34}/></div><div className="intro-wordmark">COURT<span>SIDE</span></div><div className="intro-tagline">THE GAME IS YOURS</div><div className="intro-loading-meta"><span>RESTORING SECURE SESSION</span><b>…</b></div><div className="intro-progress"><i style={{width:'12%'}}/></div><small className="intro-loading-foot">LOADING YOUR COURTSIDE ACCOUNT</small></div>;
 if(intro)return <div className={'courtside-intro is-loading '+(isDeveloper?'courtside-dev-intro':'')} aria-label="Loading Courtside"><div className="intro-court-mark">{isDeveloper?<Code2 size={36}/>:<Activity size={34}/>}</div><div className="intro-wordmark">COURT<span>SIDE</span></div><div className="intro-tagline">{isDeveloper?'DEVELOPER ACCESS · FOUNDER BUILD':'THE GAME IS YOURS'}</div>{isDeveloper&&<div className="cs-dev-intro-caption">CONTROL ROOM <i/> PRIVATE BUILD <i/> ALL SYSTEMS ACCESS</div>}<div className="intro-loading-meta"><span>{startupStage}</span><b>{startupProgress}%</b></div><div className="intro-progress"><i style={{width:startupProgress+'%'}}/></div><small className="intro-loading-foot">PLAYER DATA · ROSTER PORTRAITS · GAME ASSETS</small></div>;
 if(!session&&!demo)return <><Landing onExplore={demoMode} onSignIn={()=>openAuth('signin')} onSignUp={()=>openAuth('signup')} accountAvailable={isSupabaseConfigured}/>{modal?.type==='auth'&&<Login onClose={()=>setModal(null)} initialMode={authMode}/>}</>;
 if(!hasEarlyAccess)return <ComingSoonScreen onSignOut={logout}/>;
 return <div className={'app-shell '+(showFantasyNav?'has-fantasy-nav':'')}><UpdateNotice currentVersion={APP_RELEASE} isDeveloper={isDeveloper}/><aside className={'sidebar '+(mobile?'mobile-open':'')}><div className="brand"><span className="brand-mark"><Activity size={18}/></span><b>COURTSIDE</b><button className="mobile-close" onClick={()=>setMobile(false)}><X/></button></div>{sidebarItems.map(([id,label,Icon],i)=><React.Fragment key={id}>{showFantasyNav&&i===1&&<div className="nav-caption">FANTASY LEAGUE</div>}{showFantasyNav&&isDeveloper&&i===NAV.length&&<div className="nav-caption">DEVELOPER TOOLS</div>}{page==='mynba'&&i===0&&<div className="nav-caption">MYNBA</div>}{useDeveloperNav&&i===0&&<div className="nav-caption">DEVELOPER TOOLS</div>}<button className={'nav-item '+((page===id)||(page==='mynba'&&id==='mynba')||(page==='mynba'&&id.startsWith('mynba-')&&mynbaTab===id.slice(6))?'active':'')} onClick={()=>{if(id==='mynba'||id.startsWith('mynba-')){setPage('mynba');setMynbaTab(id==='mynba'?'overview':id.slice(6));}else setPage(id);setMobile(false);}}><Icon size={18}/><span>{label}</span></button></React.Fragment>)}<div className="sidebar-bottom">{showFantasyNav&&<button className="league-name" onClick={()=>setModal({type:'switch'})}><i className="online-dot"/><span><b>{league.name||'No league selected'}</b><small>{demo?'LOCAL DEMO':'ONLINE LEAGUE'}</small></span><ChevronDown size={14}/></button>}<div className="profile-row"><span className="profile-avatar">{initials(me?.displayName)}</span><div><b>{me?.displayName||'Manager'}</b><small>{me?.role||'manager'}</small></div><button onClick={logout}><LogOut size={16}/></button></div></div></aside>{mobile&&<button type="button" className="mobile-nav-overlay" aria-label="Close navigation menu" onClick={()=>setMobile(false)}/>}
 <main className="main-area"><header className="topbar"><div className="topbar-left">{page!=='menu'&&!testMode&&<button type="button" className="myleague-back-button" onClick={()=>{setPage('menu');setMobile(false);}}><ArrowLeft size={16}/><span>MyLEAGUE</span></button>}<button className="mobile-menu" onClick={()=>setMobile(!mobile)}><Menu/></button><b>{page==='notifications'?'Notifications':page.startsWith('mynba')?'MyNBA':page==='developer'?'Developer':page==='mycareer'?'MyCareer':page==='myteam'?'MyTeam':page==='app-settings'?'Settings':page==='events'?'Events':NAV.find(x=>x[0]===page)?.[1]||'MyLEAGUE'}</b></div><div className="topbar-right">{showFantasyNav&&league.id&&<><button className="league-switcher" onClick={()=>setModal({type:'switch'})}><i className="online-dot"/>{league.name}<ChevronDown size={14}/></button><span className="mode-pill">FANTASY LEAGUE</span><button className="icon-button" onClick={()=>setPage('notifications')} aria-label="Notifications"><Bell size={17}/></button></>}{testMode&&<button type="button" className="cs-dev-launch" onClick={()=>{setTestMode(false);setDemo(false);setActiveLeague(null);setPage('developer');setState(fresh());notify('Exited unsaved test league');}}><X size={14}/><span>EXIT TEST</span></button>}{isDeveloper&&<button type="button" className="cs-dev-launch" onClick={()=>setPage('developer')}><Code2 size={15}/><span>DEV</span></button>}<button className="account-button" onClick={()=>session?setModal({type:'profile'}):openAuth('signin')} aria-label={session?'Open account':'Sign in'}>{session?<><span className="account-avatar">{initials(session.user.user_metadata?.display_name||session.user.email)}</span><span className="account-label">{session.user.user_metadata?.display_name||'Account'}</span></>:<><Users size={16}/><span>Sign in</span></>}</button>{showFantasyNav&&<button className="primary-button small" onClick={()=>setModal({type:'create'})}><Plus/> New League</button>}</div></header>
 <div className="page-content">{(!testMode&&page==='menu')||(!league.id&&!['injuries','mynba','developer','events','wager','myteam','mycareer','app-settings'].includes(page))?<ModeHub isDeveloper={isDeveloper} isTester={isTester} onMyTeam={()=>setPage('myteam')} onMyCareer={()=>setPage('mycareer')} leagues={leagues} onCreate={()=>setModal({type:'create'})} onJoin={()=>setModal({type:'join'})} onSelect={id=>loadLeague(id)} onMyNBA={()=>setPage('mynba')} onEvents={()=>setPage('events')} onSettings={()=>setPage('app-settings')}/>:<>
 {page==='mynba'&&<MyNBAErrorBoundary onBack={()=>setPage('menu')}><MyNBA userId={session?.user?.id} isDeveloper={isDeveloper} initialTab={mynbaTab} onTabChange={setMynbaTab} onBack={()=>setPage('menu')}/></MyNBAErrorBoundary>}   {page==='wager'&&<WagerMode/>} {page==='myteam'&&(isDeveloper||isTester)&&<MyTeam key={session?.user?.id||'private-beta'} userId={session?.user?.id} isDeveloper={isDeveloper} isTester={isTester} onBack={()=>setPage('menu')}/>}
  {page==='mycareer'&&isDeveloper&&<MyCareerPreview userId={session?.user?.id} onBack={()=>setPage('menu')}/>}
  {page==='app-settings'&&<AppSettings isDeveloper={isDeveloper} onBack={()=>setPage('menu')}/>}
  {page==='developer'&&isDeveloper&&<DevConsole supabase={supabase} onLaunchTestLeague={launchTestLeague}/>}
  {page==='events'&&<EventsHub supabase={supabase} userId={session?.user?.id}/>}
 {page==='home'&&<Dashboard state={state} me={me} rank={rank} commissioner={commissioner} onSimulate={simulate} onSimulateSeason={simulateWholeSeason} onGo={setPage} busy={busy} onInvite={invite}/>}
 {page==='matchups'&&<Matchups state={state} meId={meId} roster={roster} commissioner={commissioner} onSimulate={simulate} onFinalize={()=>finalize()} onLock={lock} onGamePick={setGamePick} busy={busy}/>}
 {page==='roster'&&<Roster roster={roster} onMove={movePlayer} onDrop={dropPlayer} onEdit={()=>setModal({type:'team'})} scoringMode={league.scoringMode} gamePicks={state.gamePicks} onGamePick={setGamePick}/>}
 {page==='players'&&<Players players={available} search={search} setSearch={setSearch} pos={pos} setPos={setPos} sort={sort} setSort={setSort} scoring={league.settings?.scoring||SCORE} onAdd={addPlayer}/>}
 {page==='league'&&<LeagueCenter state={state} me={me} commissioner={commissioner} onGo={setPage} onInvite={invite}/>}
 {page==='injuries'&&<InjuryReport online={!demo}/>}
 {page==='notifications'&&<Notifications state={state}/>}
 {page==='waivers'&&<Waivers state={state} meId={meId} players={available} onClaim={waiverClaim} onProcess={processWaivers} commissioner={commissioner}/>}
 {page==='trades'&&<Trades state={state} meId={meId} commissioner={commissioner} onPropose={()=>setModal({type:'trade'})} onRespond={respondTrade} onReview={reviewTrade} onBlockAdd={addBlockEntry} onBlockRemove={removeBlockEntry}/>}
 {page==='draft'&&<Draft state={state} meId={meId} players={available} commissioner={commissioner} onStart={startDraft} onReady={setDraftReady} onReset={resetDraft} onPick={draftPick} onAutopick={autoDraftPick} onNominate={nominateAuction} onBid={submitAuctionBid} onSaveQueue={saveDraftQueue} onPause={pauseDraft} onResume={resumeDraft} onUndo={undoDraftPick} onForceAutopick={forceDraftPick} onAutoPickChange={setDraftAutoPick}/>}
 {page==='standings'&&<Standings state={state}/>}
 {page==='playoffs'&&<Playoffs state={state} meId={meId} commissioner={commissioner} onPersist={savePlayoffBracket}/>}
 {page==='chat'&&<Chat state={state} meId={meId} text={chatText} setText={setChatText} onSend={sendChat} online={!demo}/>}
 {page==='settings'&&<SettingsPage state={state} me={me} commissioner={commissioner} onSave={saveSettings} onTeam={saveTeam} onInvite={invite} onExport={exportSave} onFillBots={fillBotTeams} onSyncPlayers={syncPlayerPool} busy={busy}/>}
 </>}</div><footer className="app-footer"><span>COURTSIDE SIM ENGINE · {demo?'LOCAL DEMO':'ONLINE LEAGUE'}</span><span>{demo?'Local demo · no live NBA data':'Courtside NBA stats · ESPN injury reports'}</span></footer></main>
 {showFantasyNav&&<nav className="mobile-bottom-nav" aria-label="Fantasy League navigation">{[['matchups','Match',CalendarDays],['roster','Team',Users],['players','Players',Search],['league','League',Trophy]].map(([id,label,Icon])=><button type="button" key={id} className={page===id?'active':''} onClick={()=>{setPage(id);setMobile(false);}}><Icon size={18}/><span>{label}</span></button>)}</nav>}
 {modal?.type==='profile'&&session&&<Modal title="Your account" subtitle="Your Courtside account stays signed in on this device." onClose={()=>setModal(null)}><div className="account-profile-card"><span className="account-avatar account-profile-avatar">{initials(session.user.user_metadata?.display_name||session.user.email)}</span><div><b>{session.user.user_metadata?.display_name||'Courtside Manager'}</b><small>{session.user.email}</small></div></div><p className="footnote">Your session is stored securely by Supabase and restored when you reopen Courtside.</p><button className="danger-button full" onClick={()=>{setModal(null);logout();}}><LogOut size={15}/> Sign out</button></Modal>}
 {modal?.type==='auth'&&<Login onClose={()=>setModal(null)} initialMode={authMode}/>}
   {modal?.type==='updateLog'&&isDeveloper&&<Modal title="COURTSIDE DEVELOPER UPDATE" subtitle={'Version '+APP_RELEASE+' · Developer-only build'} onClose={()=>setModal(null)}><div className="cs-update-log"><div><b>MYNBA: RENDER CRASH FIX</b><p>Fixed a render-time roster reference error that stopped the franchise screen from opening. Roster data now refreshes correctly when the live player pool arrives.</p></div><div><b>MYNBA: SAVE PROTECTION</b><p>Cloud autosave no longer writes over a franchise when its cloud read fails. Pending saves flush on mode exit and page exit, and a manual Save Now action is available.</p></div><div><b>MYNBA: RECOVERY SCREEN</b><p>Added a MyNBA-only recovery screen that offers a retry or safe return to MyLEAGUE without resetting franchise data.</p></div><div><b>COURTSIDE: STARTUP ASSET LOADER</b><p>The full-screen launch intro now restores the session, loads the live player database and preloads the player portrait library before entering the app. Developers see the same startup loader.</p></div><div><b>MYNBA / MYTEAM: FULL-SCREEN INTROS</b><p>Mode intros now use full-viewport launch sequences with proper safe-area sizing, matching the Courtside starting intro.</p></div><div><b>MYCAREER: PLAYER BUILD STUDIO</b><p>Replaced the basic creator with a build studio for identity, position, height, weight, wingspan, archetypes, appearance, shooting hand and 15 editable attributes.</p></div><div><b>MYCAREER: ATTRIBUTE POINTS</b><p>Added a 600-point upgrade budget, position-weighted overall rating and developer-account-specific local build saves. Storyline is intentionally not part of this release.</p></div><div><b>QUALITY OF LIFE: BUILD SAVE FEEDBACK</b><p>Added explicit MyNBA save feedback, MyCareer build save status and screen-specific error recovery.</p></div></div><div><b>DEV CONSOLE: ONE-QUERY DIAGNOSTICS</b><p>Replaced parallel table-count requests with a protected database RPC and added system health and table filtering.</p></div><div><b>MYTEAM: SEASONAL PACK OPENINGS</b><p>Added free private-beta packs, Christmas and New Year collections, and rarity-specific reveal effects.</p></div><div><b>MYNBA: TRAINING ACCESS</b><p>Training actions are now isolated to the Training menu. Roster profiles no longer expose training controls.</p></div><div><b>QUALITY OF LIFE: PLAYER PORTRAITS</b><p>Fixed square headshot crops in MyNBA so training portraits no longer stretch.</p></div><button className="primary-button full" onClick={()=>setModal(null)}>CONTINUE</button></Modal>}
 {modal?.type==='testerUpdateLog'&&isTester&&!isDeveloper&&<Modal title="COURTSIDE TEST BUILD UPDATE" subtitle={'Version '+APP_RELEASE+' · Tester build'} onClose={()=>setModal(null)}><div className="cs-update-log"><div><b>MYNBA: SCREEN CRASH FIX</b><p>Fixed the roster-loading render error that could stop MyNBA from opening.</p></div><div><b>MYNBA: SAVE RELIABILITY</b><p>Added save-on-exit protection, manual Save Now and clearer local/cloud save feedback so leaving the mode does not drop a pending write.</p></div><div><b>COURTSIDE: STARTUP PLAYER LOADER</b><p>The full-screen launch intro now loads the player database and preloads headshots before the app becomes interactive.</p></div><div><b>MYNBA: FULL-SCREEN INTRO</b><p>Updated the franchise intro to match the full-screen Courtside startup presentation.</p></div><div><b>MYNBA: FRANCHISE RECOVERY</b><p>MyNBA now has its own recovery screen that keeps existing saves intact if a screen error occurs.</p></div><div><b>QUALITY OF LIFE: SCREEN RECOVERY</b><p>Added better save feedback and screen-specific error recovery.</p></div></div><div><b>MYTEAM: PRIVATE TESTER PREVIEW</b><p>MyTeam is available to approved testers with free Scouting, Pro, Elite, Christmas and New Year packs, player collections, lineup building and rarity-based reveals. Test progress is saved per account.</p></div><button className="primary-button full" onClick={()=>setModal(null)}>CONTINUE</button></Modal>}
 {modal?.type==='create'&&<CreateModal onClose={()=>setModal(null)} onCreate={createLeague} busy={busy} manager={me?.displayName}/>}
 {modal?.type==='join'&&<JoinModal onClose={()=>setModal(null)} onJoin={joinLeague}/>}
 {modal?.type==='switch'&&<SwitchModal leagues={leagues} onSelect={id=>loadLeague(id)} onCreate={()=>setModal({type:'create'})} onJoin={()=>setModal({type:'join'})} onClose={()=>setModal(null)}/>}
 {modal?.type==='trade'&&<TradeModal state={state} meId={meId} onClose={()=>setModal(null)} onSubmit={offerTrade}/>}
 {modal?.type==='team'&&<TeamModal team={me} onClose={()=>setModal(null)} onSave={saveTeam}/>}
 {toast&&<div className="toast"><Check size={16}/>{toast}</div>}{busy&&<div className="busy-overlay"><span className="spinner"/> Syncing league…</div>}
 </div>;
}

function Dashboard({state,me,rank,commissioner,onSimulate,onSimulateSeason,onGo,busy,onInvite}){
 const last=state.weekHistory?.[0],leaders=(last?.logs||[]).slice().sort((a,b)=>b.fantasyPoints-a.fantasyPoints).slice(0,5),matches=state.matchups.filter(m=>m.homeUserId===me.userId||m.awayUserId===me.userId),match=matches.at(-1),op=state.members.find(m=>m.userId===(match?(match.homeUserId===me.userId?match.awayUserId:match.homeUserId):''))||state.members.find(m=>m.userId!==me.userId),a=match?(match.homeUserId===me.userId?match.homeScore:match.awayScore):null,b=match?(match.homeUserId===me.userId?match.awayScore:match.homeScore):null;
 return <><Title eyebrow={'SEASON '+state.league.season+' · WEEK '+state.league.week} title={'Welcome back, '+me.displayName+'.'} subtitle={state.league.name+' · '+state.league.format+' · '+state.league.scoringMode.replace('_',' ')+' scoring'} action={<div className="header-actions">{commissioner&&<button className="secondary-button" disabled={busy||Boolean(state.weekResult)||state.league.scoringMode!=='points'} onClick={onSimulateSeason}><Zap/> Simulate Season</button>}<button className="primary-button" disabled={busy||Boolean(state.weekResult)} onClick={onSimulate}><Play/>{state.weekResult?'Review Week':'Simulate Week'}</button></div>}/>
 {state.league.mode==='fictional'&&<div className="info-strip purple"><Sparkles/> Fictional / MyCareer · one custom MyPlayer per manager.</div>}
 {state.weekResult&&<div className="info-strip"><Clock/> Week {state.weekResult.week} is waiting for review. <button className="text-button" onClick={()=>onGo('matchups')}>Review game logs →</button></div>}
 <div className="stat-grid"><Stat label="TEAM RECORD" value={me.wins+'–'+me.losses} detail="Regular season" icon={Trophy}/><Stat label="POINTS FOR" value={fmt(me.pointsFor)} detail="Season fantasy points" icon={Flame}/><Stat label="LEAGUE RANK" value={'#'+rank} detail={'Of '+state.members.length+' teams'} icon={BarChart3}/><Stat label="FAAB LEFT" value={'$'+me.faab} detail="Waiver budget" icon={Coins}/></div>
 <div className="dashboard-grid"><section className="panel"><div className="panel-heading"><div><h3>This Week's Matchup</h3><small>Head-to-head fantasy points</small></div><button className="text-button" onClick={()=>onGo('matchups')}>View all <ChevronRight/></button></div><div className="featured-matchup"><div className="featured-team"><Mark team={me}/><div><b>{me.teamName}</b><small>{me.wins}-{me.losses}</small></div></div><div className="featured-score"><strong>{match?fmt(a)+' : '+fmt(b):'— : —'}</strong><small>{match?'FINAL':'UPCOMING'}</small></div><div className="featured-team right"><div><b>{op?.teamName||'Opponent'}</b><small>{op?.wins||0}-{op?.losses||0}</small></div><Mark team={op}/></div></div><div className="panel-bottom"><span><i className="online-dot"/> Simulation season · on demand</span><button className="secondary-button small" onClick={onSimulate} disabled={busy||Boolean(state.weekResult)}>Simulate</button></div></section>
 <section className="panel"><div className="panel-heading"><h3>League Activity</h3><button className="text-button" onClick={()=>onGo('chat')}>Open chat</button></div>{state.activity.slice(0,5).map(x=><div className="activity-row" key={x.id}><Activity/><div><p>{x.text}</p><small>{new Date(x.createdAt).toLocaleString()}</small></div></div>)}</section></div>
 <section className="panel"><div className="panel-heading"><div><h3>Top Performers</h3><small>{last?'Week '+last.week+' simulated results':'Your latest performances'}</small></div><button className="text-button" onClick={()=>onGo('players')}>Player pool</button></div>{leaders.length?<div className="table-scroll"><table className="data-table"><thead><tr><th>PLAYER</th><th>TEAM</th><th>PTS</th><th>REB</th><th>AST</th><th>FANTASY</th></tr></thead><tbody>{leaders.map((g,i)=><tr key={i}><td><div className="player-identity"><PlayerAvatar player={state.players.find(p=>p.id===g.playerId)} name={g.playerName} size={34}/><b>{g.playerName}</b></div></td><td>{state.members.find(x=>x.userId===g.ownerId)?.teamName}</td><td>{g.pts}</td><td>{g.reb}</td><td>{g.ast}</td><td className="green-text">{fmt(g.fantasyPoints)}</td></tr>)}</tbody></table></div>:<Empty title="No box scores yet" body="Simulate your first week to generate performances."/>}</section>
 <div className="quick-grid"><button className="panel quick-card" onClick={()=>onGo('roster')}><Users/><span><b>Manage your roster</b><small>Set starters and injury reserve.</small></span><ChevronRight/></button><button className="panel quick-card" onClick={onInvite}><UserPlus/><span><b>Invite your league</b><small>Share the invite link.</small></span><Copy/></button></div></>;
}
function Notifications({state}){
 const items=(state.activity||[]).slice().sort((a,b)=>new Date(b.createdAt)-new Date(a.createdAt));
 return <><Title eyebrow="LEAGUE UPDATES" title="Notifications" subtitle="Recent activity across your league, including roster moves, drafts, trades, and weekly results."/>
  <section className="panel">
   <div className="panel-heading"><div><h3>Recent activity</h3><small>{items.length} update{items.length===1?'':'s'} available</small></div><Badge>LIVE LEAGUE FEED</Badge></div>
   {items.length?items.map(item=><div className="activity-row" key={item.id}><Bell size={17}/><div><p>{item.text}</p><small>{new Date(item.createdAt).toLocaleString()}</small></div></div>):<Empty title="No league updates yet" body="Drafts, trades, roster moves, and weekly results will appear here." icon={Bell}/>}
  </section>
 </>;
}
function Matchups({state,meId,roster,commissioner,onSimulate,onFinalize,onLock,onGamePick,busy}){
 const result=state.weekResult,mode=state.league.scoringMode;
 const currentPair=scheduleMatchups(state.members.map(member=>member.userId),state.league.week).find(pair=>pair.home===meId||pair.away===meId);
 const myIsHome=currentPair?.home===meId;
 const opponentId=currentPair?(myIsHome?currentPair.away:currentPair.home):null;
 const me=state.members.find(member=>member.userId===meId),opponent=state.members.find(member=>member.userId===opponentId);
 const member=id=>state.members.find(m=>m.userId===id);
 const grouped=new Map();
 (result?.logs||[]).forEach(log=>{const id=log.playerId||log.customPlayerId;if(!grouped.has(id))grouped.set(id,[]);grouped.get(id).push(log);});
 const selectedScore=(ownerId)=>{
  if(!result)return null;
  return (result.logs||[]).filter(log=>{
   if(log.ownerId!==ownerId||!log.played)return false;
   const id=log.playerId||log.customPlayerId;
   if(mode==='lock_in')return Number(state.lockedGames?.[id])===Number(log.gameNumber);
   if(mode==='game_pick')return Number(state.gamePicks?.[id]||result.gamePicks?.[id])===Number(log.gameNumber);
   return true;
  }).reduce((sum,log)=>sum+Number(log.fantasyPoints||0),0);
 };
 const mineScore=selectedScore(meId),opScore=opponentId?selectedScore(opponentId):null;
 const allRoster=(state.roster||[]).filter(entry=>!['BN','IR'].includes(entry.slot));
 const myRows=allRoster.filter(entry=>entry.ownerId===meId);
 const opponentRows=allRoster.filter(entry=>entry.ownerId===opponentId);
 const simulationPlayers=new Map((state.players||[]).map(player=>[player.id,player]));
 const oddsEntries=ownerId=>allRoster.filter(entry=>entry.ownerId===ownerId).map(entry=>({...entry,player:entry.player||simulationPlayers.get(entry.playerId)})).filter(entry=>entry.player).map(entry=>({ownerId,position:entry.slot,playerId:entry.playerId,customPlayerId:entry.customPlayerId||null,player:entry.player}));
 const odds=useMemo(()=>{
  if(!opponentId)return null;
  const a=oddsEntries(meId),b=oddsEntries(opponentId);
  if(!a.length||!b.length)return null;
  return simulateMatchupOdds(a,b,state.league.settings?.scoring||SCORE,1000,mode,state.lockedGames||{},state.lockedGames||{},state.gamePicks||{},state.gamePicks||{},result?.logs||[]);
 },[state.roster,state.players,state.league.settings?.scoring,state.lockedGames,state.gamePicks,state.weekResult?.logs,opponentId,meId,mode]);
 const missingLocks=myRows.filter(entry=>{const id=entry.playerId||entry.customPlayerId;const hasPlayed=(result?.logs||[]).some(log=>log.ownerId===meId&&(log.playerId||log.customPlayerId)===id&&log.played);return hasPlayed&&!state.lockedGames?.[id];});
 const memberName=memberId=>member(memberId)?.teamName||'Team';
 const scoreLabel=mode==='lock_in'?'LOCKED POINTS':mode==='game_pick'?'PICKED GAME POINTS':'FANTASY POINTS';
 const playerLine=(entry)=>{
  const id=entry.playerId||entry.customPlayerId,games=grouped.get(id)||[];
  const chosen=mode==='lock_in'?state.lockedGames?.[id]:mode==='game_pick'?(state.gamePicks?.[id]||result?.gamePicks?.[id]):null;
  const relevant=chosen?games.find(game=>Number(game.gameNumber)===Number(chosen)):null;
  const points=mode==='points'?games.filter(game=>game.played).reduce((sum,g)=>sum+Number(g.fantasyPoints||0),0):relevant?.fantasyPoints;
  return {chosen,relevant,points};
 };
 const lineup=(entries,ownerId)=><div className="matchup-lineup"><div className="matchup-lineup-head"><b>{memberName(ownerId)}</b><span>{entries.length} STARTERS</span></div>{entries.map(entry=>{const line=playerLine(entry);return <div className="matchup-player-row" key={entry.id}><span className="matchup-position">{entry.slot}</span><PlayerAvatar player={entry.player} size={32}/><span className="matchup-player-name"><b>{entry.player?.nickname||entry.nickname||entry.player?.name||'Player'}</b><small>{entry.player?.position} · {entry.player?.team}</small></span><span className="matchup-player-score">{line.points==null?'—':fmt(line.points)}</span></div>;})}</div>;
 return <>
  <Title eyebrow={'WEEK '+state.league.week+' · '+(mode==='lock_in'?'LOCK-IN':mode==='game_pick'?'GAME PICK':'CLASSIC POINTS')} title="Match" subtitle="Head-to-head fantasy matchup, lineup status, and weekly scoring." action={<div className="header-actions"><button className="primary-button" disabled={busy||Boolean(result)} onClick={onSimulate}><Play/> Simulate Week</button></div>}/>
  <section className="panel sleeper-matchup-hero">
   <div className="sleeper-matchup-meta"><span>WEEK {state.league.week}</span><span>{mode==='lock_in'?'ONE GAME PER PLAYER':'HEAD-TO-HEAD'}</span><span>{result?'SIMULATED':'AWAITING SIMULATION'}</span></div>
   <div className="sleeper-matchup-score"><div className="sleeper-score-team"><Mark team={me}/><b>{me?.teamName||'Your team'}</b><small>{me?.wins||0}-{me?.losses||0}</small></div><div className="sleeper-score-center"><strong>{mineScore==null?'—':fmt(mineScore)}</strong><span>VS</span><strong>{opScore==null?'—':fmt(opScore)}</strong><small>{scoreLabel}</small></div><div className="sleeper-score-team"><Mark team={opponent}/><b>{opponent?.teamName||'Bye week'}</b><small>{opponent?(String(opponent.wins||0)+'-'+String(opponent.losses||0)):'No opponent'}</small></div></div>
   {result&&mode==='lock_in'&&<div className="matchup-lock-summary"><span>{myRows.length-missingLocks.length}/{myRows.length} of your starters locked</span><span>{missingLocks.length?missingLocks.length+' decisions left':'All starters locked'}</span></div>}
   <div className="sleeper-matchup-actions">{commissioner&&result&&<button className="primary-button small" disabled={mode==='lock_in'&&missingLocks.length>0} onClick={onFinalize}>Finalize week</button>}</div>
   {odds?<div className="matchup-win-odds"><div className="matchup-odds-heading"><div><span className="eyebrow">COURTSIDE PROJECTION</span><b>Win probability</b></div><small>1,000 simulated weeks</small></div><div className="matchup-odds-values"><div><b>{odds.teamAWinProbability.toFixed(1)}%</b><span>{me?.teamName||'Your team'}</span></div><div className="matchup-odds-draw"><b>{odds.tieProbability.toFixed(1)}%</b><span>TIE</span></div><div><b>{odds.teamBWinProbability.toFixed(1)}%</b><span>{opponent?.teamName||'Opponent'}</span></div></div><div className="matchup-odds-track"><i style={{width:odds.teamAWinProbability+'%'}}/><i style={{width:odds.tieProbability+'%'}}/><i style={{width:odds.teamBWinProbability+'%'}}/></div><div className="matchup-odds-footer"><span>Projected score <b>{fmt(odds.averageTeamA)} – {fmt(odds.averageTeamB)}</b></span><span>Expected margin <b>{odds.averageMargin>0?'+':''}{fmt(odds.averageMargin)}</b></span></div></div>:<div className="matchup-odds-empty">Set active starters for both teams to calculate matchup odds.</div>}
  </section>
  {!result&&<div className="simulation-notice"><Clock size={15}/><span>Odds are simulated behind the scenes from both teams’ active rosters, player stat profiles, and league scoring settings. Weekly scores are simulated, not live NBA fantasy scores.</span></div>}
  {result&&<section className="panel"><div className="panel-heading"><div><h3>Starting lineups</h3><small>{scoreLabel} by player</small></div><Badge>{mode.replace('_',' ').toUpperCase()}</Badge></div><div className="matchup-lineups-grid">{lineup(myRows,meId)}{opponent&&lineup(opponentRows,opponentId)}</div>{mode==='lock_in'&&<p className="footnote">Lock one completed game for each starter before the player's next game begins. Once locked, that score stays for the matchup week.</p>}{mode==='game_pick'&&<p className="footnote">Game Pick is retained for existing leagues. Select the counted game before the weekly simulation begins.</p>}</section>}
  {result&&<section className="panel"><div className="panel-heading"><div><h3>Player game log</h3><small>{mode==='lock_in'?'Choose the result you want to lock in.':mode==='game_pick'?'Review the game selected for each player.':'All simulated games count in Classic Points.'}</small></div><Badge>{result.logs?.length||0} GAME LINES</Badge></div>
   {roster.map(entry=>{const games=grouped.get(entry.playerId||entry.customPlayerId)||[],id=entry.playerId||entry.customPlayerId,locked=state.lockedGames?.[id],selected=state.gamePicks?.[id]||result.gamePicks?.[id];return <div className="game-log-player" key={entry.id}><div className="game-log-head"><PlayerAvatar player={entry.player} size={34}/><b>{entry.player.name}</b><small>{entry.player.position} · {entry.player.team} · {entry.slot}</small>{locked&&<Badge tone="success">LOCKED</Badge>}{selected&&<Badge>GAME {selected} PICKED</Badge>}</div><div className="game-result-grid">{games.map(game=><div className={'game-result '+(locked===game.gameNumber?'selected':'')} key={game.gameNumber}><small>GAME {game.gameNumber}</small><strong>{game.played?fmt(game.fantasyPoints):'DNP'}</strong><span>{game.pts} PTS · {game.reb} REB · {game.ast} AST</span>{mode==='lock_in'&&<button className="outline-button small" disabled={Boolean(locked)||!game.played} onClick={()=>onLock(id,game.gameNumber)}>{locked===game.gameNumber?'Locked':'Lock score'}</button>}{mode==='game_pick'&&<button className="outline-button small" disabled={!game.played} onClick={()=>onGamePick(id,game.gameNumber)}>{selected===game.gameNumber?'Selected':'Pick game'}</button>}</div>)}</div></div>;})}
   <p className="footnote">These are Courtside's simulated game logs, not official NBA box scores.</p>
  </section>}
  <section className="panel"><div className="panel-heading"><div><h3>Previous matchups</h3><small>Finalized head-to-head results</small></div><Badge>{state.matchups.length} PLAYED</Badge></div>{state.matchups.length?state.matchups.slice().reverse().map(m=><div className="matchup-row" key={m.id}><div><Mark team={member(m.homeUserId)}/><b>{memberName(m.homeUserId)}</b></div><strong>{fmt(m.homeScore)} – {fmt(m.awayScore)}</strong><div><b>{memberName(m.awayUserId)}</b><Mark team={member(m.awayUserId)}/></div><small>WEEK {m.week}</small></div>):<Empty title="No completed matchups" body="Your finalized weekly results will appear here." icon={CalendarDays}/>}</section>
 </>;
}
function Roster({roster,onMove,onDrop,onEdit,scoringMode,gamePicks,onGamePick}){
 const usedSlots=new Set();
 const starters=roster.filter(r=>!['BN','IR'].includes(r.slot));
 return <>
  <Title eyebrow="TEAM MANAGEMENT" title="My Team" subtitle="Set your starting lineup, manage bench depth, and handle IR." action={<button className="secondary-button" onClick={onEdit}>Edit Team</button>}/>
  <div className="roster-layout">
   <section className="panel">
    <div className="panel-heading"><h3>Starting Lineup</h3><Badge>{starters.length}/9 FILLED</Badge></div>
    {STARTERS.map((slot,index)=>{
     const entry=roster.find(r=>r.slot===slot&&!usedSlots.has(r.id));
     if(entry)usedSlots.add(entry.id);
     return <div className="lineup-slot" key={slot+index}>
      <b className="slot-label">{slot}</b>
      {entry?<><PlayerAvatar player={entry.player} size={39}/><span className="lineup-name"><b>{entry.player.name}</b><small>{entry.player.position} · {entry.player.team}</small></span><select value={slot} onChange={e=>onMove(entry,e.target.value)}>{SLOTS.filter(s=>s===slot||eligible(entry.player,s)).map((s,i)=><option key={s+i} value={s}>{s}</option>)}</select></>:<span className="empty-slot">Open roster spot</span>}
     </div>;
    })}
   </section>
   <section className="panel">
    <div className="panel-heading"><h3>Bench & IR</h3><Badge>{roster.filter(r=>['BN','IR'].includes(r.slot)).length} PLAYERS</Badge></div>
    {roster.filter(r=>['BN','IR'].includes(r.slot)).map(entry=><div className="bench-player" key={entry.id}><PlayerAvatar player={entry.player} size={39}/><span className="lineup-name"><b>{entry.player.name}</b><small>{entry.player.position} · {entry.player.team}</small></span><select value={entry.slot} onChange={e=>onMove(entry,e.target.value)}>{['BN','IR',...STARTERS.filter(s=>eligible(entry.player,s))].map((s,i)=><option key={s+i} value={s}>{s}</option>)}</select><button className="icon-button" onClick={()=>onDrop(entry)}><Trash2/></button></div>)}
    {!roster.some(r=>['BN','IR'].includes(r.slot))&&<Empty title="Bench is empty" body="Add players from the player pool."/>}
   </section>
  </div>
  {scoringMode==='game_pick'&&<section className="panel">
   <div className="panel-heading"><div><h3>Weekly Game Picks</h3><small>Choose the game that counts for each starter before simulating the week.</small></div><Badge>PRE-SIMULATION</Badge></div>
   {starters.map(entry=><div className="bench-player" key={entry.id}><span className="lineup-name"><b>{entry.player.name}</b><small>{entry.player.position} · {entry.player.team}</small></span><select value={gamePicks?.[entry.playerId]||1} onChange={e=>onGamePick(entry.playerId,Number(e.target.value))}>{[1,2,3,4].map(n=><option key={n} value={n}>Game {n}</option>)}</select></div>)}
  </section>}
 </>;
}

function InjuryReport({online}){
 const [rows,setRows]=useState([]),[loading,setLoading]=useState(false),[error,setError]=useState(''),[filter,setFilter]=useState('ALL'),[query,setQuery]=useState('');
 async function loadStatuses(){
  setRows(await api.loadPlayerInjuryStatuses());
 }
 async function refresh(force=false){
  if(!online)return;
  setLoading(true);setError('');
  try{
   await api.syncInjuryReports(force);
   await loadStatuses();
  }catch(e){
   setError(e.message||'Could not refresh ESPN player availability.');
   try{await loadStatuses();}catch(loadError){setError(loadError.message||e.message||'Could not load player availability.');}
  }finally{setLoading(false);}
 }
 useEffect(()=>{
  if(!online)return;
  refresh(false);
  const timer=window.setInterval(()=>refresh(false),15*60*1000);
  return()=>window.clearInterval(timer);
 },[online]);
 const statusOf=row=>String(row.current_status||'UNKNOWN').toUpperCase();
 const filters=['ALL','OUT','DOUBTFUL','QUESTIONABLE','PROBABLE','DAY-TO-DAY','SUSPENDED','AVAILABLE'];
 const counts=filters.slice(1).reduce((all,status)=>({...all,[status]:rows.filter(row=>statusOf(row)===status).length}),{});
 const visible=rows.filter(row=>{
  const status=statusOf(row),name=String(row.player_name||'').toLowerCase(),team=String(row.team_abbr||'').toLowerCase(),reason=String(row.reason||'').toLowerCase();
  return (filter==='ALL'||status===filter)&&(!query||name.includes(query)||team.includes(query)||reason.includes(query));
 });
 const statusLabel=value=>value==='DAY-TO-DAY'?'Day to day':String(value||'Unknown').toLowerCase().replace(/\b\w/g,letter=>letter.toUpperCase());
 const dateLabel=value=>{
  if(!value)return '—';
  const date=new Date(value);
  return Number.isNaN(date.getTime())?String(value):date.toLocaleString('en-US',{timeZone:'America/New_York',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'});
 };
 return <>
  <Title eyebrow="LEAGUE INTELLIGENCE" title="Injury Report" subtitle="Player availability and injury notes from ESPN's league-wide NBA feed." action={<button className="secondary-button" onClick={()=>refresh(true)} disabled={!online||loading}><RefreshCw size={15} className={loading?'is-spinning':''}/>{loading?'Updating':'Refresh report'}</button>}/>
  <section className="injury-hero">
   <div className="injury-hero-copy"><div className="eyebrow">THE AVAILABILITY BOARD</div><h2>Know who's<br/><em>taking the floor.</em></h2><p>Current player statuses and reported injury details. A status here is not a guarantee that a player will be active for a specific game.</p><div className="injury-source-line"><span className="live-pip"/>{online?'ESPN NBA availability feed · refreshes every 15 minutes':'Local demo · live availability unavailable'}</div></div>
   <div className="injury-counts">
    {['OUT','DOUBTFUL','QUESTIONABLE','PROBABLE','DAY-TO-DAY','SUSPENDED'].map(status=><div className={'injury-count '+status.toLowerCase().replaceAll('-','-')} key={status}><span>{statusLabel(status)}</span><b>{online?counts[status]||0:'—'}</b></div>)}
   </div>
  </section>
  {!online&&<div className="injury-notice"><HeartPulse/><div><b>Connect to an online league to view current availability.</b><p>The local demo keeps its simulated data separate from live NBA feeds.</p></div></div>}
  {online&&error&&<div className="injury-error">{error} {rows.length?'Showing the last successfully synced player statuses.':''}</div>}
  <section className="panel injury-board">
   <div className="panel-heading"><div><div className="eyebrow">PLAYER STATUS</div><h3>Current availability</h3><small>{online?visible.length+' player listings':'Live player listings appear here when online'}</small></div><span className="badge">{online?rows.length+' LISTED PLAYERS':'OFFLINE'}</span></div>
   <div className="injury-tools"><div className="search-box"><Search/><input placeholder="Search player, team, or injury… " value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="injury-filters">{filters.map(status=><button key={status} className={filter===status?'selected':''} onClick={()=>setFilter(status)}>{status==='ALL'?'All':statusLabel(status)}</button>)}</div></div>
   {online&&visible.length>0?<div className="table-scroll"><table className="data-table injury-table"><thead><tr><th>PLAYER</th><th>TEAM</th><th>STATUS</th><th>INJURY / UPDATE</th><th>REPORTED</th></tr></thead><tbody>{visible.map(row=><tr key={row.id}><td><b>{row.player_name}</b></td><td>{row.team_abbr||'—'}</td><td><span className={'injury-status '+statusOf(row).toLowerCase()}>{statusLabel(statusOf(row))}</span></td><td className="injury-reason">{row.reason||'No additional details listed'}</td><td className="injury-time">{dateLabel(row.report_datetime)}</td></tr>)}</tbody></table></div>:online?<div className="injury-empty"><HeartPulse/><b>{loading?'Loading player availability…':error?'Could not load the ESPN availability feed':'No active injury listings are currently published.'}</b><p>{rows.length?'Try another status or clear your search.':'The player list must be synced from League Settings before statuses can be matched.'}</p></div>:<div className="injury-empty"><HeartPulse/><b>Live availability is an online feature.</b><p>Explore the local demo while keeping its data separate.</p></div>}
  </section>
  <div className="injury-attribution">Source: ESPN NBA injury feed. <a href="https://www.espn.com/nba/injuries" target="_blank" rel="noreferrer">Open ESPN NBA injuries <ChevronRight size={13}/></a></div>
 </>;
}

function LeagueCenter({state,me,commissioner,onGo,onInvite}){
 const cards=[['draft','Draft Room','Draft board, player queue, timer, and CPU picks',DraftingCompass],['waivers','Waivers & Free Agency','FAAB claims and free-agent pickups',Wallet],['trades','Trade Center','Offers, multi-team packages, and trade block',ArrowLeftRight],['standings','Standings','Records, points for, and playoff seeding',BarChart3],['playoffs','Playoffs','Projected postseason bracket',Trophy],['chat','League Chat','Talk with league managers',MessageCircle],['injuries','Injury Report','NBA game-day player availability',HeartPulse],['settings','Commissioner Settings','Scoring, schedule, rosters, and league controls',Settings]];
 return <><Title eyebrow="YOUR LEAGUE" title="League" subtitle={state.league.name+' · '+state.league.format+' · '+state.league.scoringMode.replace('_',' ')}/>
  <section className="panel league-summary"><div className="league-summary-main"><div className="eyebrow">LEAGUE OVERVIEW</div><h2>{state.league.name}</h2><p>{state.members.length} managers · Season {state.league.season} · Week {state.league.week}</p></div><div className="league-summary-actions"><button className="secondary-button" onClick={onInvite}><Copy size={15}/> Invite managers</button><span>{commissioner?'Commissioner':'Manager'}</span></div></section>
  <div className="league-center-grid">{cards.map(([id,title,description,Icon])=><button type="button" className="league-center-card" key={id} onClick={()=>onGo(id)}><span className="league-center-icon"><Icon size={20}/></span><span><b>{title}</b><small>{description}</small></span><ChevronRight size={17}/></button>)}</div>
 </>;
}

function Players({players,search,setSearch,pos,setPos,sort,setSort,scoring={},onAdd}){
 const [view,setView]=useState('available'),[selected,setSelected]=useState(null);
 const read=(player,key,fallback=0)=>Number(stats(player)?.[key]??fallback)||0;
 const list=players.filter(p=>(pos==='All'||p.position===pos||(['PG','SG'].includes(pos)&&p.position==='G')||(['SF','PF'].includes(pos)&&p.position==='F'))&&(p.name.toLowerCase().includes(search.toLowerCase())||(p.team||'').toLowerCase().includes(search.toLowerCase())));
 const sorted=list.slice().sort((a,b)=>{
  const keys={available:sort,overall:'overall',points:'ppg',rebounds:'rpg',assists:'apg',defense:'spg'};
  const key=keys[view]||sort;
  return key==='name'?a.name.localeCompare(b.name):key==='fppg'?getProjectedFantasyPoints(b,scoring)-getProjectedFantasyPoints(a,scoring):read(b,key)-read(a,key);
 });
 const detail=selected;
 return <>
  <Title eyebrow="PLAYER RESEARCH" title="Players" subtitle="Search the NBA player pool, compare stat profiles, and add free agents."/>
  <section className="player-research-hero"><div><div className="eyebrow">PLAYER MARKET</div><h2>Find your next edge.</h2><p>{players.length} available players · ESPN player headshots where available.</p></div><div className="player-research-stat"><b>{players.filter(p=>p.headshotUrl||p.espnId).length}</b><span>PLAYER PHOTOS</span></div></section>
  <div className="player-research-tools"><div className="search-box"><Search/><input placeholder="Search players, teams, or positions…" value={search} onChange={e=>setSearch(e.target.value)}/></div><select value={pos} onChange={e=>setPos(e.target.value)}><option>All</option>{['PG','SG','SF','PF','C'].map(p=><option key={p}>{p}</option>)}</select><select value={sort} onChange={e=>setSort(e.target.value)}><option value="overall">Overall</option><option value="ppg">Points</option><option value="fppg">Fantasy points</option><option value="rpg">Rebounds</option><option value="apg">Assists</option><option value="name">Name</option></select></div>
  <div className="player-research-tabs">{[['available','Available'],['overall','Top Rated'],['points','Scoring'],['rebounds','Rebounding'],['assists','Playmaking'],['defense','Defense']].map(([id,label])=><button type="button" key={id} className={view===id?'active':''} onClick={()=>setView(id)}>{label}</button>)}</div>
  <section className="panel player-research-list"><div className="panel-heading"><div><h3>{({available:'Available Players',overall:'Top Rated',points:'Scoring Leaders',rebounds:'Rebounding Leaders',assists:'Playmaking Leaders',defense:'Defensive Leaders'})[view]}</h3><small>Browse the pool and open a profile for more detail.</small></div><Badge>{sorted.length} PLAYERS</Badge></div>
   <div className="player-research-grid">{sorted.slice(0,120).map(p=><article className="player-research-card" key={p.id}>
    <button type="button" className="player-research-main" onClick={()=>setSelected(p)}><PlayerAvatar player={p} size={48}/><span><b>{p.name}</b><small>{p.position} · {p.team||'NBA'}</small><em>{p.stats?.statsAvailable===false?'OVR —':'OVR '+(stats(p).overall||'—')} · {p.stats?.statsAvailable===false?'No current stats':p.source?.includes('Courtside')?'Courtside NBA stats':'Illustrative profile'}</em></span><ChevronRight size={16}/></button>
    <div className="player-research-stats"><span><b>{read(p,'ppg').toFixed(1)}</b><small>PTS</small></span><span><b>{read(p,'rpg').toFixed(1)}</b><small>REB</small></span><span><b>{read(p,'apg').toFixed(1)}</b><small>AST</small></span><span><b>{getProjectedFantasyPoints(p,scoring).toFixed(1)}</b><small>PROJ. FPTS</small></span></div>
    <div className="player-research-actions"><button className="secondary-button small" onClick={()=>setSelected(p)}>View profile</button><button className="primary-button small" onClick={()=>onAdd(p)}><Plus size={14}/> Add player</button></div>
   </article>)}</div>
   {!sorted.length&&<Empty title="No players found" body="Change the search or filters." icon={Search}/>}
   {sorted.length>120&&<p className="footnote">Showing the first 120 results. Refine your search to narrow the player pool.</p>}
  </section>
  {detail&&<Modal title={detail.name} subtitle={(detail.position||'UTIL')+' · '+(detail.team||'NBA')+' · '+(detail.source||'Player profile')} onClose={()=>setSelected(null)}>
   <div className="player-profile-overview"><PlayerAvatar player={detail} size={88}/><div><div className="eyebrow">PLAYER PROFILE</div><h2>{detail.name}</h2><p>{detail.position} · {detail.team||'NBA'} · OVR {stats(detail).overall||'—'}</p><Badge>{detail.injuryStatus||'Status unavailable'}</Badge></div></div>
   <div className="player-profile-grid">{[['PTS',read(detail,'ppg')],['REB',read(detail,'rpg')],['AST',read(detail,'apg')],['STL',read(detail,'spg')],['BLK',read(detail,'bpg')],['3PM',read(detail,'threes')],['TOV',read(detail,'topg')],['MIN',read(detail,'minutes')],['PROJ. FPTS',getProjectedFantasyPoints(detail,scoring)]].map(([label,value])=><div key={label}><b>{Number(value).toFixed(1)}</b><small>{label}</small></div>)}</div>
   <div className="player-profile-provenance"><b>Data source</b><p>{detail.source||'Illustrative seed profile. Not verified live season data.'}</p><p>Projected fantasy points are calculated using this league’s scoring settings. Simulated stat lines are generated around these expected values with game-to-game variance.</p><p>Headshots are loaded from ESPN player profiles when available. Player availability is shown separately in the Injury Report and sourced from ESPN.</p></div>
   <button className="primary-button full" onClick={()=>{onAdd(detail);setSelected(null);}}><Plus size={15}/> Add to my team</button>
  </Modal>}
 </>;
}
function Waivers({state,meId,players,onClaim,onProcess,commissioner}){
 const [player,setPlayer]=useState(''),[bid,setBid]=useState(1),[drop,setDrop]=useState(''),me=state.members.find(m=>m.userId===meId),mine=state.roster.filter(r=>r.ownerId===meId);
 return <><Title eyebrow="ROSTER TRANSACTIONS" title="Waivers & Free Agency" subtitle="Use FAAB to bid on players and process claims." action={<div className="faab-chip"><Coins/> {'$'}{me?.faab??100} FAAB</div>}/><div className="two-column"><section className="panel"><h3>Submit a Claim</h3><Field label="PLAYER"><select value={player} onChange={e=>setPlayer(e.target.value)}><option value="">Choose a free agent</option>{players.map(p=><option key={p.id} value={p.id}>{p.name} · {p.position}</option>)}</select></Field><Field label="FAAB BID"><input type="number" min="0" max={me?.faab??100} value={bid} onChange={e=>setBid(Number(e.target.value))}/></Field><Field label="DROP PLAYER"><select value={drop} onChange={e=>setDrop(e.target.value)}><option value="">No player</option>{mine.map(r=><option key={r.id} value={r.playerId}>{r.player?.name||state.players.find(p=>p.id===r.playerId)?.name}</option>)}</select></Field><button className="primary-button full" disabled={!player||bid<0||bid>(me?.faab??100)} onClick={()=>{onClaim(player,bid,drop);setPlayer('');}}>Submit Claim</button></section><section className="panel"><div className="panel-heading"><h3>Waiver Activity</h3>{commissioner&&<button className="secondary-button small" onClick={onProcess}>Process Waivers</button>}</div>{state.waiverClaims?.length?state.waiverClaims.map(c=><div className="activity-row" key={c.id}><Coins/><div><p>{state.players.find(p=>p.id===c.playerId)?.name||'Player'} · {'$'}{c.bid}</p><small>{state.members.find(m=>m.userId===c.userId)?.teamName}</small></div><Badge>{c.status}</Badge></div>):<Empty title="No waiver activity" body="Your league claims appear here."/>}</section></div></>;
}
function Trades({state,meId,commissioner,onPropose,onRespond,onReview,onBlockAdd,onBlockRemove}){
 const [blockId,setBlockId]=useState(''),[note,setNote]=useState('');
 const team=id=>state.members.find(m=>m.userId===id)?.teamName||'Manager';
 const name=id=>state.players.find(p=>p.id===id)?.name||'Player';
 const open=state.trades.filter(t=>!['completed','rejected','vetoed'].includes(t.status));
 const mine=state.roster.filter(r=>r.ownerId===meId);
 return <><Title eyebrow="FRONT OFFICE" title="Trades & Trade Block" subtitle="Negotiate player packages, shop available players, and review completed offers." action={<button className="primary-button" onClick={onPropose}><Plus/> Propose Trade</button>}/>
 <div className="two-column"><section className="panel"><div className="panel-heading"><h3>Trade Inbox</h3><Badge>{open.length} OPEN</Badge></div>
 {open.length?open.map(t=><div className="trade-card" key={t.id}><div className="trade-card-top"><Badge>{t.status}</Badge><small>{new Date(t.createdAt||t.created_at).toLocaleDateString()}</small></div><b>{t.participants?.map(p=>team(p.userId)).join(' ⇄ ')}</b>
 {t.assets?.map((a,i)=><div className="trade-asset" key={i}><small>{team(a.fromUserId)} sends</small><b>{a.futurePickId?(()=>{const p=state.futurePicks?.find(x=>x.id===a.futurePickId);return p?'Future '+p.season+' Round '+p.round+' Pick '+p.pickNumber:'Future pick';})():name(a.playerId||a.customPlayerId)}</b><small>to {team(a.toUserId)}</small></div>)}
 {t.notes&&<p className="muted">{t.notes}</p>}
 {t.participants?.some(p=>p.userId===meId&&p.status==='pending')&&<div className="trade-buttons"><button className="primary-button small" onClick={()=>onRespond(t.id,true)}><Check/> Accept</button><button className="danger-button small" onClick={()=>onRespond(t.id,false)}>Reject</button></div>}
 {commissioner&&t.status==='review'&&<div className="trade-buttons"><button className="primary-button small" onClick={()=>onReview(t.id,true)}>Approve Trade</button><button className="danger-button small" onClick={()=>onReview(t.id,false)}>Veto Trade</button></div>}
 </div>):<Empty title="No open trade offers" body="Propose a deal to start negotiations." icon={ArrowLeftRight}/>}
 </section>
 <section className="panel"><div className="panel-heading"><h3>Trade Block</h3><Badge>{state.tradeBlock?.length||0} LISTED</Badge></div>
 <Field label="PLAYER"><select value={blockId} onChange={e=>setBlockId(e.target.value)}><option value="">Choose a rostered player</option>{mine.map(r=><option key={r.id} value={r.playerId}>{name(r.playerId)}</option>)}</select></Field>
 <Field label="NOTE"><input value={note} onChange={e=>setNote(e.target.value)} placeholder="Looking for a guard, pick, etc."/></Field>
 <button className="secondary-button full" disabled={!blockId} onClick={()=>{onBlockAdd(blockId,note);setBlockId('');setNote('');}}>Add to Trade Block</button>
 {state.tradeBlock?.filter(b=>b.status!=='removed').map(b=><div className="activity-row" key={b.id}><ArrowLeftRight/><div><p>{name(b.playerId)}</p><small>{team(b.ownerId)} · {b.note}</small></div>{b.ownerId===meId&&<button className="icon-button" onClick={()=>onBlockRemove(b.id)}><Trash2 size={14}/></button>}</div>)}
 </section></div></>;
}
function Draft({state,meId,players,commissioner,onStart,onReady,onReset,onPick,onAutopick,onNominate,onBid,onSaveQueue,onPause,onResume,onUndo,onForceAutopick,onAutoPickChange}){
 const [tick,setTick]=useState(0),[type,setType]=useState(state.draft?.type||'snake'),[rounds,setRounds]=useState(state.draft?.rounds||13),[timer,setTimer]=useState(state.draft?.timer||60),[query,setQuery]=useState(''),[openingBid,setOpeningBid]=useState(1),[queueIds,setQueueIds]=useState(state.draft?.queue||[]);
 const lastAutoDeadline=useRef('');
 const d=state.draft||{},n=state.members.length,round=Math.floor((d.currentPick||0)/Math.max(n,1))+1,index=(d.currentPick||0)%Math.max(n,1);
 const draftOrderIds=Array.isArray(d.draftOrder)&&d.draftOrder.length===n?d.draftOrder:state.members.map(m=>m.userId);
 const order=d.type==='snake'&&round%2===0?n-1-index:index,onClock=state.members.find(m=>m.userId===draftOrderIds[order])||state.members[order],myTurn=onClock?.userId===meId;
 const nextPick=(d.currentPick||0)+1,nextRound=Math.floor(nextPick/Math.max(n,1))+1,nextIndex=nextPick%Math.max(n,1),nextOrder=d.type==='snake'&&nextRound%2===0?n-1-nextIndex:nextIndex,onDeck=state.members.find(m=>m.userId===draftOrderIds[nextOrder]);
 const scoring=state.league.settings?.scoring||{},myManager=state.members.find(m=>m.userId===meId),readyCount=state.members.filter(m=>m.draftReady||m.isBot).length;
 const myDrafted=(state.roster||[]).filter(r=>r.ownerId===meId).map(r=>({...r,player:r.player||players.find(p=>p.id===r.playerId)||state.players.find(p=>p.id===r.playerId)})).filter(r=>r.player);
 const myProjection=myDrafted.reduce((sum,r)=>sum+getProjectedFantasyPoints(r.player,scoring),0);
 const seconds=d.deadline?Math.max(0,Math.ceil((new Date(d.deadline).getTime()-Date.now())/1000)):0;
 const liveAuction=d.started&&d.type==='auction';
 const available=rankDraftCandidates(players.filter(p=>p.name.toLowerCase().includes(query.toLowerCase())||String(p.team||'').toLowerCase().includes(query.toLowerCase())),scoring,queueIds);
 const availableIds=new Set(available.map(p=>p.id));
 const queue=queueIds.filter(id=>availableIds.has(id)).map(id=>players.find(p=>p.id===id)).filter(Boolean);
 const queueDirty=queueIds.join('|')!==(d.queue||[]).join('|');
 const nominee=players.find(p=>p.id===d.nominatedPlayerId);
 const highBidder=state.members.find(m=>m.userId===d.nominatedBy);
 const myBudget=state.members.find(m=>m.userId===meId)?.auctionBudget||0;
 useEffect(()=>{setQueueIds((d.queue||[]).filter(id=>availableIds.has(id)));},[d.id,(d.queue||[]).join('|'),players.length]);
 useEffect(()=>{
  if(!d.started||d.paused||!d.deadline)return;
  const interval=window.setInterval(()=>{
   setTick(x=>x+1);
   const canCpuPick=Boolean((d.type==='auction'&&d.nominatedPlayerId)||d.autoPickEnabled||onClock?.isBot);
   if(canCpuPick&&Date.now()>=new Date(d.deadline).getTime()&&lastAutoDeadline.current!==d.deadline){
    lastAutoDeadline.current=d.deadline;
    onAutopick?.();
   }
  },1000);
  return()=>window.clearInterval(interval);
 },[d.started,d.paused,d.deadline,d.autoPickEnabled,d.type,d.nominatedPlayerId,onClock?.userId,onClock?.isBot,onAutopick]);
 const pushQueue=id=>setQueueIds(list=>list.includes(id)?list.filter(x=>x!==id):list.length>=100?list:[...list,id]);
 const shiftQueue=(index,direction)=>setQueueIds(list=>{const next=[...list],target=index+direction;if(target<0||target>=next.length)return list;[next[index],next[target]]=[next[target],next[index]];return next;});
 const cpuLabel=onClock?.isBot?'AI manager':onClock?.teamName||'Manager';
 const timerLabel=d.paused?'PAUSED':d.deadline?(seconds===0?(liveAuction&&d.nominatedPlayerId?'AUCTION CLOSING':d.autoPickEnabled||onClock?.isBot?'CPU PICK PENDING':'TIME EXPIRED · SOFT TIMER'):Math.floor(seconds/60).toString().padStart(2,'0')+':'+(seconds%60).toString().padStart(2,'0')):'—';
 return <>
  <Title eyebrow="LEAGUE EVENT" title="Draft Room" subtitle="Draft board, player queue, soft timer, and commissioner controls." action={commissioner&&!d.started&&<div className="header-actions">{d.status==='complete'&&<button className="secondary-button" onClick={onReset}><RefreshCw size={15}/> Reset draft</button>}{d.status!=='complete'&&<button className="primary-button" onClick={()=>onStart(type,rounds,timer)}><Play/> Start Draft</button>}</div>}/>
  <section className="panel draft-control-strip">
   <div className="draft-control-main"><div className="eyebrow">DRAFT STATUS</div><div className="draft-control-status"><Badge>{String(d.status||'NOT STARTED').replaceAll('_',' ').toUpperCase()}</Badge>{d.started&&<><b>{liveAuction?(nominee?.name||'Awaiting nomination'):cpuLabel}</b><small>Round {round} · Pick {(d.currentPick||0)+1} · {d.picks?.length||0} completed · On deck: {onDeck?.teamName||'—'}</small></>}</div></div>
   {d.started&&<div className="draft-clock-mini"><strong>{timerLabel}</strong><small>{d.paused?'Commissioner paused the room':d.autoPickEnabled?'CPU auto-pick on':'Soft timer · no forced pick'}</small></div>}
   {commissioner&&d.started&&<div className="draft-admin-actions">
    {d.paused?<button className="secondary-button small" onClick={onResume}><Play size={14}/> Resume</button>:<button className="secondary-button small" onClick={onPause}><Pause size={14}/> Pause</button>}
    <label className="draft-autopick-toggle"><input type="checkbox" checked={Boolean(d.autoPickEnabled)} onChange={e=>onAutoPickChange(e.target.checked)}/><span>CPU autopick</span></label>
    {!d.paused&&seconds===0&&<button className="secondary-button small" onClick={onForceAutopick}><Zap size={14}/> Force CPU pick</button>}
    {(d.picks?.length||0)>0&&<button className="danger-button small" onClick={()=>{if(window.confirm('Undo the most recent draft pick?'))onUndo();}}><Undo2 size={14}/> Undo pick</button>}
    <button className="danger-button small" onClick={onReset}><RefreshCw size={14}/> Reset draft</button>
   </div>}
  </section>
  {!d.started&&d.status!=='complete'&&<section className="panel draft-setup">
   <div className="panel-heading"><div><div className="eyebrow">PRE-DRAFT LOBBY</div><h3>Draft setup</h3><small>Check in, set your queue, and get ready for draft night.</small></div><Badge>{readyCount}/{n} READY</Badge></div>
   <div className="draft-ready-list">{state.members.map(m=><div className="draft-ready-member" key={m.userId}><span className="draft-ready-avatar">{initials(m.teamLogo||m.teamName)}</span><span><b>{m.teamName}</b><small>{m.displayName}{m.isBot?' · AI manager':''}</small></span><Badge tone={m.isBot||m.draftReady?'success':'warning'}>{m.isBot?'CPU READY':m.draftReady?'READY':'NOT READY'}</Badge></div>)}</div>
   <div className="draft-ready-actions"><button className={myManager?.draftReady?'secondary-button':'primary-button'} onClick={()=>onReady?.(!myManager?.draftReady)}>{myManager?.draftReady?'Undo ready check':'I’m ready'}</button><span>{readyCount===n?'Everyone is ready.':'Mark ready when your setup is done.'}</span></div>
   <div className="form-grid"><Field label="DRAFT TYPE"><select value={type} onChange={e=>setType(e.target.value)}><option value="snake">Snake</option><option value="linear">Linear</option><option value="auction">Auction</option></select></Field><Field label="ROUNDS"><input type="number" min="1" max="20" value={rounds} onChange={e=>setRounds(Number(e.target.value))}/></Field><Field label="PICK TIMER"><select value={timer} onChange={e=>setTimer(Number(e.target.value))}><option value="30">30 seconds</option><option value="60">1 minute</option><option value="90">90 seconds</option><option value="120">2 minutes</option><option value="180">3 minutes</option><option value="300">5 minutes</option></select></Field></div>
   {commissioner&&<button className="primary-button" onClick={()=>onStart(type,rounds,timer)}><Play size={15}/> Begin draft</button>}
  </section>}
  {d.started&&<section className="panel draft-order-panel"><div className="panel-heading"><div><div className="eyebrow">RANDOMIZED DRAFT ORDER</div><h3>Draft order</h3></div><Badge>{n} MANAGERS</Badge></div><div className="draft-order-list">{draftOrderIds.map((id,i)=>{const member=state.members.find(m=>m.userId===id);return <div className={'draft-order-item '+(id===onClock?.userId?'on-clock':'')} key={id}><strong>{i+1}</strong><span>{member?.teamLogo||initials(member?.teamName)}</span><b>{member?.teamName||'Manager'}</b>{id===onClock?.userId&&<Badge tone="success">ON CLOCK</Badge>}</div>;})}</div></section>}
  <div className="draft-main-grid">
   <section className="panel">
    <div className="panel-heading"><div><div className="eyebrow">AVAILABLE PLAYER POOL</div><h3>Draft board</h3></div><Badge>{available.length} AVAILABLE</Badge></div>
    <div className="draft-board-tools"><div className="search-box"><Search/><input placeholder="Search players or teams…" value={query} onChange={e=>setQuery(e.target.value)}/></div>{liveAuction&&!d.nominatedPlayerId&&myTurn&&<Field label="OPENING BID"><input type="number" min="1" max={myBudget} value={openingBid} onChange={e=>setOpeningBid(Number(e.target.value))}/></Field>}</div>
    <div className="draft-player-list">{available.slice(0,100).map(p=>{
     const isNominee=d.nominatedPlayerId===p.id;
     const disabled=!d.started||d.paused||(d.type==='auction'?(!d.nominatedPlayerId?!myTurn||openingBid<1||openingBid>myBudget:!isNominee||myBudget<=Number(d.nominationBid||0)):!myTurn);
     const label=d.type==='auction'?(!d.nominatedPlayerId?'Nominate':isNominee?'Bid +$1':'—'):'Draft';
     const click=()=>d.type==='auction'?(d.nominatedPlayerId?onBid(Number(d.nominationBid||0)+1):onNominate(p.id,openingBid)):onPick(p.id,0);
     const queued=queueIds.includes(p.id);
     return <div className="draft-player" key={p.id}><div className="player-identity"><PlayerAvatar player={p} size={37}/><div><b>{p.name}</b><small>{p.position} · {p.team||'NBA'} · OVR {stats(p).overall} · {getProjectedFantasyPoints(p,scoring).toFixed(1)} FPTS / GM</small></div></div><div className="draft-player-actions"><button className={'queue-player-button '+(queued?'queued':'')} title={queued?'Remove from queue':'Add to queue'} onClick={()=>pushQueue(p.id)} disabled={d.type==='auction'&&Boolean(d.nominatedPlayerId)}>{queued?<Check size={14}/>:<Plus size={14}/>}</button><button className="primary-button mini" disabled={disabled} onClick={click}>{label}</button></div></div>;
    })}</div>
   </section>
   <aside className="draft-side-stack">
    <section className="panel draft-my-team"><div className="panel-heading"><div><div className="eyebrow">YOUR DRAFTED ROSTER</div><h3>{myDrafted.length} players selected</h3></div><Badge>{myProjection.toFixed(1)} FPTS / GM</Badge></div>{myDrafted.length?myDrafted.map(r=><div className="draft-my-player" key={r.id}><PlayerAvatar player={r.player} size={30}/><span><b>{r.player.name}</b><small>{r.player.position} · {r.player.team||'NBA'}</small></span><strong>{getProjectedFantasyPoints(r.player,scoring).toFixed(1)}</strong></div>):<div className="draft-queue-empty"><Users size={20}/><b>Your picks will appear here</b><span>Your roster projection updates as selections are made.</span></div>}</section>
    <section className="panel draft-queue-panel">
     <div className="panel-heading"><div><div className="eyebrow">YOUR PERSONAL LIST</div><h3>Draft queue</h3></div><Badge>{queue.length}</Badge></div>
     {queue.length?<div className="draft-queue-list">{queue.map((p,i)=><div className="draft-queue-row" key={p.id}><span>{i+1}</span><PlayerAvatar player={p} size={29}/><b>{p.name}</b><div><button className="icon-button" title="Move up" disabled={i===0} onClick={()=>shiftQueue(i,-1)}><ChevronUp size={14}/></button><button className="icon-button" title="Move down" disabled={i===queue.length-1} onClick={()=>shiftQueue(i,1)}><ChevronDown size={14}/></button><button className="icon-button" title="Remove" onClick={()=>pushQueue(p.id)}><X size={14}/></button></div></div>)}</div>:<div className="draft-queue-empty"><ListOrdered size={22}/><b>Your queue is empty</b><span>Add players from the draft board. CPU picks will use this list first.</span></div>}
     <button className="secondary-button full" disabled={!queueDirty} onClick={()=>onSaveQueue(queueIds)}><Save size={14}/> Save queue</button>
    </section>
    {liveAuction&&<section className="panel auction-current">{nominee?<><div className="eyebrow">LIVE AUCTION</div><h3>{nominee.name}</h3><div className="auction-high-bid"><span>CURRENT BID</span><strong>{'$'}{d.nominationBid||1}</strong><small>{highBidder?.teamName||'Manager'}</small></div><p className="footnote">Your auction budget: {'$'}{myBudget}</p><button className="primary-button full" disabled={d.paused||myBudget<=Number(d.nominationBid||0)} onClick={()=>onBid(Number(d.nominationBid||0)+1)}>Bid +$1</button></>:<p className="notice">The manager on the clock can nominate a player.</p>}</section>}
   </aside>
  </div>
  <section className="panel"><div className="panel-heading"><div><h3>Draft results</h3><small>Every completed pick in order</small></div><Badge>{d.picks?.length||0} PICKS</Badge></div>{d.picks?.length?<div className="table-scroll"><table className="data-table"><thead><tr><th>PICK</th><th>ROUND</th><th>TEAM</th><th>PLAYER</th><th>BID</th></tr></thead><tbody>{d.picks.map((p,i)=><tr key={p.id||i}><td>{p.pickNumber||i+1}</td><td>{p.round||1}</td><td>{state.members.find(m=>m.userId===p.ownerId)?.teamName}</td><td>{state.players.find(x=>x.id===p.playerId)?.name}</td><td>{p.bid?'$'+p.bid:'—'}</td></tr>)}</tbody></table></div>:<Empty title="Draft board is empty" body="Start the draft to make picks." icon={DraftingCompass}/>}</section>
  {d.started&&<section className="panel draft-grid-panel"><div className="panel-heading"><div><div className="eyebrow">SHARED DRAFT BOARD</div><h3>Round-by-round picks</h3></div><Badge>{d.picks?.length||0} / {(d.rounds||rounds)*n} PICKS</Badge></div><div className="draft-grid-scroll"><table className="draft-grid-table"><thead><tr><th>PICK</th><th>ROUND</th><th>TEAM</th><th>PLAYER</th><th>PROJECTED FPTS</th><th>STATUS</th></tr></thead><tbody>{Array.from({length:Math.min(Number(d.rounds||rounds)*n,320)},(_,slot)=>{const pickNumber=slot+1,pick=(d.picks||[]).find(p=>Number(p.pickNumber)===pickNumber),pickRound=Math.floor(slot/Math.max(n,1))+1,pickIndex=slot%Math.max(n,1),orderIndex=d.type==='snake'&&pickRound%2===0?n-1-pickIndex:pickIndex,manager=state.members.find(m=>m.userId===draftOrderIds[orderIndex]),player=pick?state.players.find(p=>p.id===pick.playerId):null,current=d.status!=='complete'&&pickNumber===Number(d.currentPick||0)+1;return <tr key={pickNumber} className={current?'draft-current-pick':pick?'draft-filled-pick':''}><td>#{pickNumber}</td><td>R{pickRound}</td><td>{manager?.teamName||'—'}</td><td>{player?.name||'—'}</td><td>{player?getProjectedFantasyPoints(player,scoring).toFixed(1):'—'}</td><td>{pick?(pick.bid?'$'+pick.bid:'PICKED'):current?'ON CLOCK':'UP NEXT'}</td></tr>;})}</tbody></table></div></section>}
  {d.status==='complete'&&<section className="panel draft-recap-panel"><div className="panel-heading"><div><div className="eyebrow">DRAFT NIGHT RECAP</div><h3>Draft complete</h3><small>Projected roster strength uses the current league scoring settings.</small></div><Badge tone="success">COMPLETE</Badge></div><div className="draft-recap-grid">{state.members.map(m=>{const entries=(state.roster||[]).filter(r=>r.ownerId===m.userId).map(r=>r.player||state.players.find(p=>p.id===r.playerId)).filter(Boolean),projection=entries.reduce((sum,p)=>sum+getProjectedFantasyPoints(p,scoring),0);return <article className="draft-recap-team" key={m.userId}><div><b>{m.teamName}</b><span>{entries.length} players</span></div><strong>{projection.toFixed(1)} <small>FPTS / GM</small></strong><p>{entries.slice(0,5).map(p=>p.name).join(' · ')||'No players drafted'}</p></article>;})}</div></section>}
 </>;
}
function Standings({state}){const rows=state.members.slice().sort((a,b)=>b.wins-a.wins||((b.pointsFor-b.pointsAgainst)-(a.pointsFor-a.pointsAgainst)));return <><Title eyebrow="LEAGUE TABLE" title="Standings" subtitle="Season records, points for, and points differential."/><section className="panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>RANK</th><th>TEAM</th><th>W</th><th>L</th><th>WIN %</th><th>PF</th><th>PA</th><th>DIFF</th></tr></thead><tbody>{rows.map((m,i)=><tr key={m.userId}><td>#{i+1}</td><td><b>{m.teamName} {m.isBot&&<Badge>AI</Badge>}</b><small className="table-sub">{m.displayName}</small></td><td>{m.wins}</td><td>{m.losses}</td><td>{(100*m.wins/Math.max(1,m.wins+m.losses)).toFixed(1)}%</td><td>{fmt(m.pointsFor)}</td><td>{fmt(m.pointsAgainst)}</td><td>{fmt(m.pointsFor-m.pointsAgainst)}</td></tr>)}</tbody></table></div></section></>;}
function Playoffs({state,meId,commissioner,onPersist}){
 const [working,setWorking]=useState(false),[error,setError]=useState('');
 const settings=state.league?.settings||{},bracket=settings.playoffBracket||null;
 const playoffCount=Number(settings.playoffTeams||4),regularWeeks=Number(settings.regularSeasonWeeks||14);
 const completedWeeks=Math.max(Number(state.league?.week||1)-1,Number(state.weekHistory?.length||0));
 const seasonComplete=completedWeeks>=regularWeeks;
 const ranked=state.members.slice().sort((a,b)=>Number(b.wins||0)-Number(a.wins||0)
  ||((Number(b.pointsFor||0)-Number(b.pointsAgainst||0))-(Number(a.pointsFor||0)-Number(a.pointsAgainst||0))));
 const seeds=bracket?.seeds||ranked.slice(0,playoffCount).map((team,index)=>({
  seed:index+1,userId:team.userId,teamName:team.teamName,displayName:team.displayName,wins:team.wins,losses:team.losses,
 }));
 const playersById=new Map((state.players||[]).map(player=>[player.id,player]));
 const activePlayersFor=userId=>(state.roster||[])
  .filter(entry=>entry.ownerId===userId&&!['BN','IR'].includes(String(entry.slot||'').toUpperCase()))
  .map(entry=>({...entry,player:entry.player||playersById.get(entry.playerId||entry.customPlayerId)}))
  .filter(entry=>entry.player&&entry.player.stats?.statsAvailable!==false);
 const readyTeams=ranked.slice(0,playoffCount).filter(team=>activePlayersFor(team.userId).length>0).length;
 const champion=bracket?.seeds?.find(team=>team.userId===bracket.championId);
 const teamById=userId=>bracket?.seeds?.find(team=>team.userId===userId)||ranked.find(team=>team.userId===userId);
 async function startPlayoffs(){
  setWorking(true);setError('');
  try{
   if(!commissioner)throw new Error('Only the commissioner can start the playoffs.');
   if(!seasonComplete)throw new Error('Finish all '+regularWeeks+' regular-season weeks before starting the playoffs.');
   if(ranked.length<playoffCount)throw new Error('There are not enough managers to fill this playoff bracket.');
   if(readyTeams<playoffCount)throw new Error('Every playoff team needs at least one active roster player with usable season stats.');
   const next=createPlayoffBracket(ranked,playoffCount);
   await onPersist(next);
  }catch(e){setError(e.message||'Could not start the playoffs.');}
  finally{setWorking(false);}
 }
 async function simulateSeriesGame(game){
  setWorking(true);setError('');
  try{
   if(!commissioner)throw new Error('Only the commissioner can simulate playoff games.');
   const home=teamById(game.homeUserId),away=teamById(game.awayUserId);
   if(!home||!away)throw new Error('Both teams must be set before this series can be played.');
   const homeEntries=activePlayersFor(home.userId),awayEntries=activePlayersFor(away.userId);
   if(!homeEntries.length||!awayEntries.length)throw new Error('Both teams need active roster players with usable season stats.');
   const scoring=settings.scoring||SCORE,gameNumber=(game.games||[]).length+1;
   const simulateTeam=entries=>{
    const result=simulateGame(entries,scoring,gameNumber);
    return {score:result.logs.reduce((sum,log)=>sum+(log.played?Number(log.fantasyPoints||0):0),0),logs:result.logs};
   };
   let homeResult=simulateTeam(homeEntries),awayResult=simulateTeam(awayEntries),overtime=0;
   while(homeResult.score===awayResult.score&&overtime<8){
    homeResult=simulateTeam(homeEntries);awayResult=simulateTeam(awayEntries);overtime++;
   }
   if(homeResult.score===awayResult.score)throw new Error('The simulation could not break the tie after overtime. Try simulating this game again.');
   const topPlayers=(logs)=>logs.filter(log=>log.played).sort((a,b)=>Number(b.fantasyPoints||0)-Number(a.fantasyPoints||0)).slice(0,3).map(log=>{
    const id=log.playerId||log.customPlayerId,player=playersById.get(id);
    return {name:player?.name||player?.fullName||player?.full_name||'Player',fantasyPoints:Number(Number(log.fantasyPoints||0).toFixed(2))};
   });
   const next=JSON.parse(JSON.stringify(bracket));
   recordPlayoffGame(next,game.id,homeResult.score,awayResult.score,{
    overtimeGames:overtime,
    homeTopPlayers:topPlayers(homeResult.logs),
    awayTopPlayers:topPlayers(awayResult.logs),
   });
   await onPersist(next);
  }catch(e){setError(e.message||'Could not simulate this playoff game.');}
  finally{setWorking(false);}
 }
 const statusText=bracket?.status==='complete'?'CHAMPIONS CROWNED':bracket?'POSTSEASON LIVE':seasonComplete?'READY FOR PLAYOFFS':'REGULAR SEASON';
 return <>
  <Title eyebrow="POSTSEASON" title="Playoff Bracket" subtitle={bracket?'A persistent best-of-three postseason using each team’s fantasy roster.':'The top teams qualify when the regular season is complete.'} action={bracket?null:<button className="primary-button small" onClick={startPlayoffs} disabled={!commissioner||!seasonComplete||ranked.length<playoffCount||readyTeams<playoffCount||working}>{working?'Preparing…':seasonComplete?'Start Playoffs':'Season in Progress'}</button>}/>
  <div className="info-strip"><Trophy/> {statusText} · {completedWeeks}/{regularWeeks} regular-season weeks complete · {playoffCount} playoff teams · best-of-three series.</div>
  {error&&<div className="form-error playoff-error">{error}</div>}
  {bracket?.status==='complete'&&champion&&<section className="panel playoff-champion"><div className="eyebrow">COURTSIDE CHAMPIONS</div><h2>{champion.teamName}</h2><p>{champion.displayName} wins the league championship.</p></section>}
  {bracket?<div className="playoff-rounds">
   {bracket.rounds.map(round=><section className="panel playoff-round" key={round.id}>
    <div className="panel-heading"><div><div className="eyebrow">POSTSEASON ROUND</div><h3>{round.name}</h3></div><span className="badge">{round.games.filter(game=>game.winnerId).length}/{round.games.length} SERIES COMPLETE</span></div>
    <div className="bracket-grid">
     {round.games.map((game,index)=>{
      const home=teamById(game.homeUserId),away=teamById(game.awayUserId),winner=teamById(game.winnerId);
      return <div className="bracket-match playoff-series" key={game.id}>
       <small>{round.name.toUpperCase()} {index+1} · BEST OF THREE</small>
       <div className={'bracket-team '+(game.winnerId===game.homeUserId?'playoff-winner':'')}>
        <span>#{home?.seed??'—'}</span><b>{home?.teamName||'Waiting for opponent'}</b><small>{game.homeWins||0} W</small>
       </div>
       <div className={'bracket-team '+(game.winnerId===game.awayUserId?'playoff-winner':'')}>
        <span>#{away?.seed??'—'}</span><b>{away?.teamName||'Waiting for opponent'}</b><small>{game.awayWins||0} W</small>
       </div>
       {(game.games||[]).length>0&&<div className="playoff-game-history">{game.games.map(result=><div key={result.gameNumber}><b>G{result.gameNumber}</b><span>{Number(result.homeScore).toFixed(1)} - {Number(result.awayScore).toFixed(1)}</span></div>)}</div>}
       {game.status==='ready'&&commissioner&&<button className="secondary-button playoff-sim-button" disabled={working} onClick={()=>simulateSeriesGame(game)}>{working?'Simulating…':'Simulate game '+((game.games||[]).length+1)}</button>}
       {game.status==='waiting'&&<div className="playoff-waiting">Waiting for previous series</div>}
       {game.status==='complete'&&winner&&<div className="playoff-advance">{winner.teamName} advances</div>}
      </div>;
     })}
    </div>
   </section>)}
  </div>:<>
   <section className="panel"><div className="panel-heading"><div><div className="eyebrow">PROJECTED SEEDING</div><h3>Current standings</h3></div><span className="badge">{Math.min(playoffCount,ranked.length)} OF {playoffCount} TEAMS</span></div>
    <div className="bracket-grid">{ranked.slice(0,playoffCount).map((team,index)=><div className="bracket-match" key={team.userId}><small>SEED #{index+1}</small><div className="bracket-team"><span>#{index+1}</span><b>{team.teamName}</b><small>{team.wins||0}-{team.losses||0}</small></div><div className="playoff-qualification">{activePlayersFor(team.userId).length} active roster players</div></div>)}</div>
    {!seasonComplete?<p className="footnote">The playoff bracket locks after the regular season. Finish the remaining {Math.max(0,regularWeeks-completedWeeks)} week(s) to start the postseason.</p>:readyTeams<playoffCount?<p className="footnote">Each qualifying team needs at least one active player with usable season stats before the bracket can start.</p>:<p className="footnote">The commissioner can start the playoffs now. Each series is best-of-three and persists for the whole league.</p>}
   </section>
  </>}
  <div className="injury-attribution">Playoff performances are Courtside simulations using the league scoring settings and rostered player season stats, not live NBA box scores.</div>
 </>;
}
function Chat({state,meId,text,setText,onSend,online}){return <><Title eyebrow="THE GROUP CHAT" title="League Chat" subtitle="Talk trades, matchups, drafts, and league news."/><section className="panel chat-panel"><div className="chat-status"><i className="online-dot"/> {online?'Live league channel':'Local demo chat'} · {state.messages.length} messages</div><div className="chat-messages">{[...state.messages].reverse().map(m=><div className={'chat-message '+(m.userId===meId?'mine':'')} key={m.id}><span className="profile-avatar">{initials(m.displayName)}</span><div><div className="chat-meta"><b>{m.displayName}</b><small>{new Date(m.createdAt||m.created_at).toLocaleString()}</small></div><div className="chat-bubble">{m.body}</div></div></div>)}</div><form className="chat-compose" onSubmit={onSend}><input value={text} onChange={e=>setText(e.target.value)} placeholder="Message your league…" maxLength={2000}/><button className="primary-button" disabled={!text.trim()}><MessageCircle/> Send</button></form></section></>;}
function SettingsPage({state,me,commissioner,onSave,onTeam,onInvite,onExport,onReset,onFillBots,onSyncPlayers,busy=false}){
 const [name,setName]=useState(state.league.name),[team,setTeam]=useState(me?.teamName||''),[format,setFormat]=useState(state.league.format),[mode,setMode]=useState(state.league.scoringMode),[playoffs,setPlayoffs]=useState(state.league.settings?.playoffTeams||4),[faab,setFaab]=useState(state.league.settings?.faabBudget||100),[draft,setDraft]=useState(state.league.settings?.draftType||'snake'),[injuries,setInjuries]=useState(state.league.settings?.injuriesEnabled!==false),[veto,setVeto]=useState(state.league.settings?.tradeVeto!==false),[score,setScore]=useState({...SCORE,...state.league.settings?.scoring}),[teamCount,setTeamCount]=useState(state.league.settings?.teamCount||state.members.length||8),[botStrategy,setBotStrategy]=useState(state.league.settings?.botStrategy||'balanced'),[botFill,setBotFill]=useState(state.league.settings?.botTeamsEnabled!==false),[regularWeeks,setRegularWeeks]=useState(state.league.settings?.regularSeasonWeeks||14),[tradeDeadline,setTradeDeadline]=useState(state.league.settings?.tradeDeadlineWeek||12),[waiverMode,setWaiverMode]=useState(state.league.settings?.waiverMode||'faab');
 useEffect(()=>{setName(state.league.name);setTeam(me?.teamName||'');setFormat(state.league.format);setMode(state.league.scoringMode);setScore({...SCORE,...state.league.settings?.scoring});setTeamCount(state.league.settings?.teamCount||state.members.length||8);},[state.league.id]);
 return <><Title eyebrow="COMMISSIONER OFFICE" title="League Settings" subtitle="Commissioner controls, league rules, and player-data tools."/>
 <div className="settings-grid">
  <section className="panel"><h3>League Identity</h3><Field label="LEAGUE NAME"><input value={name} onChange={e=>setName(e.target.value)} disabled={!commissioner}/></Field><Field label="YOUR TEAM NAME"><input value={team} onChange={e=>setTeam(e.target.value)}/></Field><Field label="FORMAT"><select value={format} onChange={e=>setFormat(e.target.value)} disabled={!commissioner}><option>Redraft</option><option>Keeper</option><option>Dynasty</option></select></Field><button className="secondary-button full" onClick={onInvite}><Copy/> Invite Managers</button></section>
  <section className="panel"><h3>Scoring · 22 categories</h3><p className="footnote">Every stat category below is included in the simulation scoring calculation.</p><Field label="SCORING MODE"><select value={mode} onChange={e=>setMode(e.target.value)} disabled={!commissioner}><option value="points">Points</option><option value="lock_in">Lock-In</option><option value="game_pick">Game Pick</option></select></Field><div className="score-grid">{[['pts','Points'],['reb','Rebounds'],['oreb','Offensive rebounds'],['dreb','Defensive rebounds'],['ast','Assists'],['stl','Steals'],['blk','Blocks'],['tov','Turnovers'],['doubleDouble','Double-double'],['tripleDouble','Triple-double'],['tech','Technical fouls'],['flagrant','Flagrant fouls'],['pf','Personal fouls'],['fgm','Field goals made'],['fga','Field goals attempted'],['fgmiss','Field goals missed'],['ftm','Free throws made'],['ftmiss','Free throws missed'],['fta','Free throws attempted'],['three','3-pointers made'],['threeAtt','3-pointers attempted'],['threeMiss','3-pointers missed']].map(([k,l])=><Field label={l.toUpperCase()} key={k}><input type="number" step=".1" value={score[k]??0} disabled={!commissioner} onChange={e=>setScore({...score,[k]:Number(e.target.value)})}/></Field>)}</div></section>
  <section className="panel"><h3>Season & Transactions</h3><Field label="TEAM COUNT TARGET"><select value={teamCount} onChange={e=>setTeamCount(Number(e.target.value))} disabled={!commissioner}>{[4,6,8,10,12,14,16].map(n=><option key={n} value={n}>{n} teams</option>)}</select></Field><Field label="PLAYOFF TEAMS"><select value={playoffs} onChange={e=>setPlayoffs(Number(e.target.value))} disabled={!commissioner}>{[2,4,6,8].map(n=><option key={n} value={n}>{n} teams</option>)}</select></Field><Field label="REGULAR SEASON WEEKS"><select value={regularWeeks} onChange={e=>setRegularWeeks(Number(e.target.value))} disabled={!commissioner}>{[10,12,14,16,18,20].map(n=><option key={n} value={n}>{n} weeks</option>)}</select></Field><Field label="TRADE DEADLINE WEEK"><select value={tradeDeadline} onChange={e=>setTradeDeadline(Number(e.target.value))} disabled={!commissioner}>{[8,10,12,14,16,18,20].map(n=><option key={n} value={n}>Week {n}</option>)}</select></Field><Field label="WAIVER TYPE"><select value={waiverMode} onChange={e=>setWaiverMode(e.target.value)} disabled={!commissioner}><option value="faab">FAAB bidding</option><option value="rolling">Rolling priority</option><option value="daily">Daily waivers</option></select></Field><Toggle label="Allow commissioner review on trades" value={veto} setValue={setVeto} disabled={!commissioner}/><Toggle label="Simulated injuries" value={injuries} setValue={setInjuries} disabled={!commissioner}/></section>
  <section className="panel"><h3>Draft & Rosters</h3><Field label="DEFAULT DRAFT"><select value={draft} onChange={e=>setDraft(e.target.value)} disabled={!commissioner}><option value="snake">Snake</option><option value="linear">Linear</option><option value="auction">Auction</option></select></Field><Field label="STARTING FAAB"><input type="number" value={faab} onChange={e=>setFaab(e.target.value)} disabled={!commissioner}/></Field><Toggle label="Auto-fill unclaimed slots with AI managers" value={botFill} setValue={setBotFill} disabled={!commissioner}/><Field label="AI DRAFT STRATEGY"><select value={botStrategy} onChange={e=>setBotStrategy(e.target.value)} disabled={!commissioner}><option value="balanced">Balanced roster</option><option value="best_available">Best player available</option><option value="upside">High-upside picks</option></select></Field><button className="secondary-button full" disabled={!commissioner} onClick={()=>onFillBots({teamCount:Number(teamCount),strategy:botStrategy})}><Users/> Fill open team slots with AI</button><small className="muted">{state.members.filter(m=>m.isBot).length} AI managers currently in this league.</small></section>
  <section className="panel"><h3>Commissioner Tools</h3><button className="secondary-button full" onClick={onExport}><Copy/> Export league backup</button><button className="secondary-button full" onClick={onInvite}><UserPlus/> Copy manager invite</button><button className="secondary-button full" disabled={!commissioner||busy} onClick={onSyncPlayers}><RefreshCw/> {busy?'Syncing NBA data…':'Sync NBA players + stats'}</button><p className="footnote">Pulls current NBA rosters, season stats and player photos into Courtside's database. Rosters refresh every 20 minutes; individual stat profiles refresh about once a day. First imports are saved in batches.</p></section>
 </div>
 {commissioner&&<div className="settings-savebar"><div><b>Save league configuration</b><small>Changes apply to this league and its managers.</small></div><button className="primary-button" onClick={()=>{onSave({name,format,scoringMode:mode,settings:{...state.league.settings,teamCount:Number(teamCount),regularSeasonWeeks:Number(regularWeeks),tradeDeadlineWeek:Number(tradeDeadline),waiverMode,playoffTeams:Number(playoffs),faabBudget:Number(faab),draftType:draft,injuriesEnabled:injuries,tradeVeto:veto,botTeamsEnabled:botFill,botStrategy,scoring:score}});onTeam(team,initials(team));}}>Save Settings</button></div>}
 </>;
}
function Toggle({label,value,setValue,disabled}){return <div className="toggle-row"><b>{label}</b><button className={'toggle '+(value?'on':'')} disabled={disabled} onClick={()=>setValue(!value)}><i/></button></div>;}
function CreateModal({onClose,onCreate,busy,manager}){
 const [name,setName]=useState('Courtside Dynasty'),[team,setTeam]=useState('The Rim Runners'),[managerName,setManagerName]=useState(manager||'Manager'),[format,setFormat]=useState('Dynasty'),[scoring,setScoring]=useState('lock_in'),[draft,setDraft]=useState('snake'),[count,setCount]=useState(8);
 const create=()=>onCreate({name,teamName:team,managerName,mode:'real',format,scoringMode:scoring,settings:{teamCount:count,playoffTeams:4,draftType:draft,draftRounds:13,draftTimer:60,rosterSlots:SLOTS,scoring:SCORE,faabBudget:100,tradeVeto:true,injuriesEnabled:true,autoPickEnabled:false,regularSeasonWeeks:14,tradeDeadlineWeek:12,waiverMode:'faab'}});
 return <Modal title="Create a Fantasy League" subtitle="Set up your NBA league, roster size, and scoring format." onClose={onClose}>
  <div className="form-grid"><Field label="LEAGUE NAME"><input value={name} onChange={e=>setName(e.target.value)} maxLength={64}/></Field><Field label="YOUR TEAM NAME"><input value={team} onChange={e=>setTeam(e.target.value)} maxLength={32}/></Field><Field label="MANAGER NAME"><input value={managerName} onChange={e=>setManagerName(e.target.value)} maxLength={32}/></Field><Field label="TEAM COUNT"><select value={count} onChange={e=>setCount(Number(e.target.value))}>{[4,6,8,10,12,14,16].map(n=><option key={n}>{n}</option>)}</select></Field></div>
  <div className="form-section-title">LEAGUE FORMAT</div><div className="mode-choices"><button type="button" className={format==='Redraft'?'chosen':''} onClick={()=>setFormat('Redraft')}><RefreshCw/><b>Redraft</b><small>Fresh rosters every season.</small></button><button type="button" className={format==='Keeper'?'chosen':''} onClick={()=>setFormat('Keeper')}><Users/><b>Keeper</b><small>Keep a configured number of players.</small></button><button type="button" className={format==='Dynasty'?'chosen':''} onClick={()=>setFormat('Dynasty')}><Trophy/><b>Dynasty</b><small>Carry your roster and future picks forward.</small></button></div>
  <div className="form-grid"><Field label="SCORING FORMAT"><select value={scoring} onChange={e=>setScoring(e.target.value)}><option value="lock_in">Lock-In (recommended)</option><option value="points">Classic Points</option></select></Field><Field label="DRAFT TYPE"><select value={draft} onChange={e=>setDraft(e.target.value)}><option value="snake">Snake</option><option value="linear">Linear</option><option value="auction">Auction</option></select></Field></div>
  <p className="footnote">Lock-In counts one selected game per player each matchup week. Game Pick remains available only to existing leagues that already use it.</p>
  <button className="primary-button full" disabled={busy||!name.trim()||!team.trim()||!managerName.trim()} onClick={create}>{busy?'Creating…':'Create Fantasy League'} <ChevronRight/></button>
 </Modal>;
}
function JoinModal({onClose,onJoin}){const [code,setCode]=useState(new URLSearchParams(location.search).get('invite')||''),[team,setTeam]=useState('New Team');return <Modal title="Join a League" subtitle="Enter the invite code from your commissioner." onClose={onClose}><Field label="INVITE CODE"><input value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/></Field><Field label="TEAM NAME"><input value={team} onChange={e=>setTeam(e.target.value)}/></Field><button className="primary-button full" disabled={!code.trim()||!team.trim()} onClick={()=>onJoin(code,team)}>Join Fantasy League</button></Modal>;}
function SwitchModal({leagues,onSelect,onCreate,onJoin,onClose}){return <Modal title="Switch League" subtitle="Choose an online league or create another." onClose={onClose}>{leagues.map(l=><button className="league-option" key={l.id} onClick={()=>{onSelect(l.id);onClose();}}><b>{l.name}</b><small>{l.mode} · {l.format}</small><ChevronRight/></button>)}<button className="secondary-button full" onClick={()=>{onJoin();onClose();}}>Join with Invite Code</button><button className="primary-button full" onClick={()=>{onCreate();onClose();}}>Create a League</button></Modal>;}
function TeamModal({team,onClose,onSave}){const [name,setName]=useState(team?.teamName||''),[logo,setLogo]=useState(team?.teamLogo||'');return <Modal title="Edit Team Identity" onClose={onClose}><Field label="TEAM NAME"><input value={name} onChange={e=>setName(e.target.value)}/></Field><Field label="TEAM LOGO INITIALS"><input maxLength={3} value={logo} onChange={e=>setLogo(e.target.value.toUpperCase())}/></Field><button className="primary-button full" onClick={()=>{onSave(name,logo||initials(name));onClose();}}>Save Team</button></Modal>;}
function TradeModal({state,meId,onClose,onSubmit}){
 const opponents=state.members.filter(m=>m.userId!==meId);
 const [targets,setTargets]=useState(opponents[0]?[opponents[0].userId]:[]);
 const [send,setSend]=useState([]),[sendFuture,setSendFuture]=useState([]),[receive,setReceive]=useState([]),[receiveFuture,setReceiveFuture]=useState([]),[notes,setNotes]=useState('');
 const selected=state.members.filter(m=>targets.includes(m.userId)),primary=targets[0];
 const mine=state.roster.filter(r=>r.ownerId===meId);
 const theirRoster=state.roster.filter(r=>targets.includes(r.ownerId));
 const myFuture=(state.futurePicks||[]).filter(p=>p.currentOwnerId===meId);
 const theirFuture=(state.futurePicks||[]).filter(p=>targets.includes(p.currentOwnerId));
 const name=id=>state.players.find(p=>p.id===id)?.name||'Player';
 const toggle=(arr,set,key)=>set(arr.includes(key)?arr.filter(x=>x!==key):[...arr,key]);
 const incomingPlayers=receive.map(key=>{const [ownerId,playerId]=key.split('::'),r=state.roster.find(x=>x.ownerId===ownerId&&x.playerId===playerId);return {fromUserId:ownerId,toUserId:meId,playerId:r?.customPlayerId?null:playerId,customPlayerId:r?.customPlayerId||null};});
 const incomingPicks=receiveFuture.map(key=>{const [ownerId,futurePickId]=key.split('::');return {fromUserId:ownerId,toUserId:meId,futurePickId};});
 const assets=[
  ...send.map(playerId=>{const r=mine.find(x=>x.playerId===playerId);return {fromUserId:meId,toUserId:primary,playerId:r?.customPlayerId?null:playerId,customPlayerId:r?.customPlayerId||null};}),
  ...sendFuture.map(futurePickId=>({fromUserId:meId,toUserId:primary,futurePickId})),
  ...incomingPlayers,...incomingPicks
 ];
 const rosterKey=(owner,id)=>owner+'::'+id;
 return <Modal title="Propose a Trade" subtitle="Build a player and future-pick package with one or more managers." onClose={onClose}>
  <Field label="TRADE PARTICIPANTS · SELECT MULTIPLE">
   <select multiple size={Math.min(5,Math.max(2,opponents.length))} value={targets} onChange={e=>{const next=[...e.target.selectedOptions].map(x=>x.value);setTargets(next);setReceive(v=>v.filter(k=>next.includes(k.split('::')[0])));setReceiveFuture(v=>v.filter(k=>next.includes(k.split('::')[0])));}}>{opponents.map(m=><option key={m.userId} value={m.userId}>{m.teamName} · {m.displayName}</option>)}</select>
  </Field>
  <div className="trade-builder">
   <div><b>YOU SEND · {selected[0]?.teamName||'SELECT A TEAM'}</b>{mine.map(r=><label key={r.id}><input type="checkbox" checked={send.includes(r.playerId)} onChange={()=>toggle(send,setSend,r.playerId)}/>{name(r.playerId)}</label>)}
    {myFuture.map(p=><label key={p.id}><input type="checkbox" checked={sendFuture.includes(p.id)} onChange={()=>toggle(sendFuture,setSendFuture,p.id)}/>Future S{p.season} · R{p.round} · #{p.pickNumber}</label>)}
   </div>
   <div><b>YOU RECEIVE · SELECTED TEAMS</b>{selected.map(m=><div key={m.userId}><small className="trade-team-label">{m.teamName}</small>{theirRoster.filter(r=>r.ownerId===m.userId).map(r=><label key={r.id}><input type="checkbox" checked={receive.includes(rosterKey(m.userId,r.playerId))} onChange={()=>toggle(receive,setReceive,rosterKey(m.userId,r.playerId))}/>{name(r.playerId)}</label>)}{theirFuture.filter(p=>p.currentOwnerId===m.userId).map(p=><label key={p.id}><input type="checkbox" checked={receiveFuture.includes(rosterKey(m.userId,p.id))} onChange={()=>toggle(receiveFuture,setReceiveFuture,rosterKey(m.userId,p.id))}/>Future S{p.season} · R{p.round} · #{p.pickNumber}</label>)}</div>)}</div>
  </div>
  <Field label="TRADE NOTE"><textarea rows="3" value={notes} onChange={e=>setNotes(e.target.value)} placeholder="Optional message to the managers…"/></Field>
  <p className="footnote">Every selected manager must accept. If trade review is enabled, the commissioner must approve the completed package.</p>
  <button className="primary-button full" disabled={!targets.length||!assets.length||!selected.every(m=>m.userId!==meId)} onClick={()=>onSubmit({participants:[meId,...targets],assets,notes})}>Send Multi-Team Trade</button>
 </Modal>;
}
export default App;