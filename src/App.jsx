import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Activity,ArrowLeftRight,BarChart3,Bell,CalendarDays,Check,ChevronDown,ChevronRight,Clock,Coins,DraftingCompass,Flame,Home,LogOut,Menu,MessageCircle,Plus,Search,Settings,Sparkles,Trophy,Users,Wallet,X,Zap,Play,Copy,Lock,UserPlus,Trash2,HeartPulse,RefreshCw,Target,Music2,ExternalLink,Headphones,Radio} from 'lucide-react';
import {seedPlayers} from './data/players';
import {calculateLockInScores,scheduleMatchups,simulateWeek as runSimulation} from './lib/simulation';
import {isSupabaseConfigured,supabase} from './lib/supabase';
import * as api from './lib/online';
import {normalize} from './lib/normalize';
import ModeHub from './components/ModeHub.jsx';
import PlayerAvatar from './components/PlayerAvatar.jsx';
import MatchupLab from './components/MatchupLab.jsx';

const NAV=[['menu','Main Menu',Home],['home','Overview',Home],['matchups','Matchups',CalendarDays],['probability','Matchup Lab',Target],['roster','My Team',Users],['players','Players',Search],['injuries','Injury Report',HeartPulse],['music','Soundtrack',Music2],['waivers','Waivers',Wallet],['trades','Trades',ArrowLeftRight],['draft','Draft Room',DraftingCompass],['standings','Standings',BarChart3],['playoffs','Playoffs',Trophy],['chat','League Chat',MessageCircle],['settings','League Settings',Settings]];
const STARTERS=['PG','SG','SF','PF','C','G','F','UTIL','UTIL'],SLOTS=[...STARTERS,'BN','BN','BN','BN','BN','IR','IR'];
const SCORE={pts:1,reb:1.2,ast:1.5,stl:3,blk:3,tov:-1,three:0,doubleDouble:0,tripleDouble:0};
const TEAMS=[['The Rim Runners','RR','Kev'],['Buckets Department','BD','Marcus'],['Full Court Press','FC','Jordan'],['No Fly Zone','NF','Dre'],['Board Men','BM','Chris'],['Fastbreak Club','FB','Malik'],['Paint Patrol','PP','Trey'],['Fourth Quarter','FQ','Dev']];
const uid=()=>crypto.randomUUID?crypto.randomUUID():'id-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const fmt=n=>Number(n||0).toFixed(1),initials=s=>String(s||'TM').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();
const stats=p=>p?.stats||{ppg:p?.ppg||10,rpg:p?.rpg||4,apg:p?.apg||2,spg:.8,bpg:.4,topg:1.8,fppg:p?.fppg||25,overall:p?.overall||70,usage:.22,trueShooting:.57,minutes:30,baseInjuryRisk:.02};
const eligible=(p,s)=>s==='BN'||s==='IR'||s==='UTIL'||p.position===s||(s==='G'&&['PG','SG','G'].includes(p.position))||(s==='F'&&['SF','PF','F'].includes(p.position))||(['PG','SG'].includes(s)&&p.position==='G')||(['SF','PF'].includes(s)&&p.position==='F');
function fresh(name='Kev'){
 const members=TEAMS.map((t,i)=>({userId:'demo-'+i,teamName:t[0],teamLogo:t[1],displayName:i===0?name:t[2],role:i===0?'commissioner':'manager',faab:100,wins:0,losses:0,pointsFor:0,pointsAgainst:0,auctionBudget:200}));
 const players=seedPlayers.map(p=>({...p,position:p.position||p.pos}));
 const roster=[];let index=0;
 members.forEach((m,i)=>{for(let j=0;j<(i===0?9:5)&&index<players.length;j++,index++){const p=players[index];roster.push({id:uid(),ownerId:m.userId,playerId:p.id,slot:j<5?p.position:'BN'});}});
 return {league:{id:'demo',name:'Courtside Dynasty',mode:'real',format:'Dynasty',scoringMode:'points',season:1,week:1,commissionerId:'demo-0',inviteCode:'COURT26',settings:{playoffTeams:4,draftType:'snake',draftTimer:60,draftRounds:13,faabBudget:100,tradeVeto:true,injuriesEnabled:true,scoring:SCORE}},members,players,roster,futurePicks:members.flatMap((m,i)=>Array.from({length:39},(_,n)=>({id:uid(),season:Math.floor(n/13)+1,round:n%13+1,pickNumber:i+1,originalOwnerId:m.userId,currentOwnerId:m.userId}))),weekResult:null,weekHistory:[],matchups:[],gamePicks:{},lockedGames:{},messages:[{id:uid(),userId:'demo-1',displayName:'Marcus',body:'Welcome to the league chat 🏀',createdAt:new Date().toISOString()}],trades:[],tradeBlock:[],waiverClaims:[],activity:[{id:uid(),text:'Courtside Dynasty is ready for a new season.',createdAt:new Date().toISOString()}],draft:{started:false,status:'not_started',type:'snake',rounds:13,timer:60,currentPick:0,picks:[],deadline:null}};
}
function loadDemo(){try{const x=JSON.parse(localStorage.getItem('courtside-react-v1'));return x?.league&&x?.members&&x?.players?x:fresh();}catch{return fresh();}}
function Badge({children,tone=''}){return <span className={'badge '+tone}>{children}</span>;}
function Field({label,children}){return <label className="field"><span>{label}</span>{children}</label>;}
function Modal({title,subtitle,onClose,children}){return <div className="modal-scrim" onMouseDown={e=>{if(e.target===e.currentTarget)onClose();}}><div className="modal-card"><div className="modal-heading"><div><h2>{title}</h2><p>{subtitle}</p></div><button className="icon-button" onClick={onClose}><X/></button></div>{children}</div></div>;}
function Title({eyebrow,title,subtitle,action}){return <div className="page-heading"><div><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{subtitle}</p></div>{action}</div>;}
function Empty({title,body,icon:Icon=Activity}){return <div className="empty-state"><Icon size={25}/><b>{title}</b><p>{body}</p></div>;}
function Mark({team}){return <span className="team-mark">{team?.teamLogo||initials(team?.teamName)}</span>;}
function Stat({label,value,detail,icon:Icon}){return <div className="stat-card"><div><span>{label}</span><Icon size={17}/></div><strong>{value}</strong><small>{detail}</small></div>;}
function Login(){
 const [mode,setMode]=useState('signup'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[name,setName]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 async function submit(e){e.preventDefault();setBusy(true);setError('');try{if(mode==='signup'){const {data,error}=await supabase.auth.signUp({email,password,options:{data:{display_name:name||email.split('@')[0]}}});if(error)throw error;if(!data.session)setError('Account created. Check your email to confirm, then sign in.');}else{const {error}=await supabase.auth.signInWithPassword({email,password});if(error)throw error;}}catch(e){setError(e.message);}finally{setBusy(false);}}
 return <div className="auth-screen"><aside className="auth-art"><div className="brand"><span className="brand-mark"><Activity/></span> COURTSIDE</div><div><div className="eyebrow">YOUR LEAGUE. YOUR CALL.</div><h1>Build a dynasty<br/>on your schedule.</h1><p>Simulate seasons, manage your roster, and compete with your crew.</p><div className="auth-benefit"><Zap/> Simulation-first fantasy basketball</div><div className="auth-benefit"><Users/> Private leagues with your crew</div><div className="auth-benefit"><Trophy/> Draft, trade, and compete</div></div><small>COURTSIDE · FANTASY BASKETBALL</small></aside><div className="auth-panel"><form onSubmit={submit}><div className="eyebrow">{mode==='signup'?'CREATE ACCOUNT':'WELCOME BACK'}</div><h2>{mode==='signup'?'Join the league.':'Sign in to Courtside.'}</h2><p className="muted">Use your email to continue to your leagues.</p>{mode==='signup'&&<Field label="DISPLAY NAME"><input value={name} onChange={e=>setName(e.target.value)} required/></Field>}<Field label="EMAIL ADDRESS"><input type="email" value={email} onChange={e=>setEmail(e.target.value)} required/></Field><Field label="PASSWORD"><input type="password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} required/></Field>{error&&<div className="form-error">{error}</div>}<button className="primary-button full" disabled={busy}>{busy?'Please wait…':mode==='signup'?'Create account':'Sign in'} <ChevronRight/></button><div className="auth-switch">{mode==='signup'?'Already have an account?':'New to Courtside?'} <button type="button" onClick={()=>setMode(mode==='signup'?'signin':'signup')}>{mode==='signup'?'Sign in':'Create account'}</button></div></form></div></div>;
}
function App(){
 const [session,setSession]=useState(null),[authReady,setAuthReady]=useState(!isSupabaseConfigured),[demo,setDemo]=useState(false);
 const [state,setState]=useState(loadDemo),[leagues,setLeagues]=useState([]),[activeLeague,setActiveLeague]=useState(null),[page,setPage]=useState('menu'),[modal,setModal]=useState(null),[toast,setToast]=useState(''),[busy,setBusy]=useState(false),[mobile,setMobile]=useState(false);
 const [search,setSearch]=useState(''),[pos,setPos]=useState('All'),[sort,setSort]=useState('overall'),[chatText,setChatText]=useState('');
 const meId=demo?'demo-0':session?.user?.id,me=state.members?.find(m=>m.userId===meId)||state.members?.[0],league=state.league||{},commissioner=me?.role==='commissioner'||league.commissionerId===meId;
 const byId=useMemo(()=>new Map((state.players||[]).map(p=>[p.id,p])),[state.players]);
 const roster=(state.roster||[]).filter(r=>r.ownerId===meId).map(r=>({...r,player:r.player||byId.get(r.playerId)})).filter(r=>r.player);
 const available=(state.players||[]).filter(p=>!(state.roster||[]).some(r=>r.playerId===p.id));
 const notify=s=>{setToast(s);window.setTimeout(()=>setToast(''),2600);};
 const persist=s=>{setState(s);if(demo)localStorage.setItem('courtside-react-v1',JSON.stringify(s));};
 const change=fn=>{const s=JSON.parse(JSON.stringify(state));fn(s);persist(s);};
 const activity=(s,text)=>s.activity.unshift({id:uid(),text,createdAt:new Date().toISOString()});
 const refresh=async()=>{if(!supabase||demo||!activeLeague)return;const b=await api.loadLeagueBundle(activeLeague);setState(normalize(b,meId));};
 useEffect(()=>{if(!supabase){setAuthReady(true);return;}let active=true;supabase.auth.getSession().then(({data})=>{if(active){setSession(data.session);setAuthReady(true);setDemo(false);}});const {data:{subscription}}=supabase.auth.onAuthStateChange((_e,s)=>{setSession(s);setDemo(false);});return()=>{active=false;subscription.unsubscribe();};},[]);
 useEffect(()=>{if(!session?.user?.id||demo)return;api.loadMyLeagues(session.user.id).then(rows=>{setLeagues(rows);const id=activeLeague||rows[0]?.id;if(id&&rows.some(x=>x.id===id))loadLeague(id,true);else if(!rows.length){setActiveLeague(null);setState(s=>({...s,league:{},members:[],roster:[],players:[],messages:[],trades:[],matchups:[],draft:{started:false,status:'not_started',picks:[]},activity:[],futurePicks:[]}));setPage('menu');}}).catch(e=>notify(e.message));},[session?.user?.id,demo]);
 useEffect(()=>{if(demo)localStorage.setItem('courtside-react-v1',JSON.stringify(state));},[state,demo]);
 useEffect(()=>{
  if(!session?.user?.id||demo||!supabase)return;
  const sync=()=>api.syncInjuryReports(false).catch(error=>console.warn('Courtside injury feed:',error.message));
  sync();
  const timer=window.setInterval(sync,15*60*1000);
  return()=>window.clearInterval(timer);
 },[session?.user?.id,demo]);

 async function loadLeague(id,quiet=false){setBusy(true);try{const b=await api.loadLeagueBundle(id);setState(normalize(b,meId));setActiveLeague(id);setPage('home');if(!quiet)notify('League loaded.');}catch(e){notify(e.message);}finally{setBusy(false);}}
 useEffect(()=>{if(!activeLeague||demo||!supabase)return;const channel=supabase.channel('league-'+activeLeague).on('postgres_changes',{event:'*',schema:'public',table:'league_messages',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'roster_entries',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'draft_picks',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'drafts',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'auction_bids',filter:'league_id=eq.'+activeLeague},refresh).on('postgres_changes',{event:'*',schema:'public',table:'trades',filter:'league_id=eq.'+activeLeague},refresh).subscribe();return()=>supabase.removeChannel(channel);},[activeLeague,demo]);
 async function demoMode(){setDemo(true);setActiveLeague(null);persist(fresh());setPage('home');notify('Local demo loaded.');}
 async function logout(){if(supabase)await supabase.auth.signOut();setSession(null);setActiveLeague(null);setLeagues([]);setPage('menu');}
 async function createLeague(p){
  setBusy(true);
  try{
   if(!demo){
    const id=await api.createOnlineLeague(p);
    const rows=await api.loadMyLeagues(meId);
    setLeagues(rows);
    let createdMessage='League created.';
    const {count:playerCount,error:playerCountError}=await supabase.from('players').select('id',{count:'exact',head:true});
    if(!playerCountError&&!playerCount){
     try{const sync=await api.syncNBAPlayers(id);createdMessage='League created. Loaded '+(sync.players_upserted||0)+' NBA players with ESPN headshots.';}
     catch(syncError){createdMessage='League created, but the player feed needs a retry from League Settings: '+(syncError.message||'sync unavailable');}
    }
    await loadLeague(id,true);
    setModal(null);setPage('home');notify(createdMessage);
    return;
   }else{
    const s=fresh(p.managerName);
    const wanted=Number(p.settings?.teamCount||8);
    s.members=s.members.slice(0,wanted);
    while(s.members.length<wanted){
     const n=s.members.length+1;
     s.members.push({userId:'demo-'+(n-1),teamName:'Expansion Club '+n,teamLogo:'EC',displayName:'Manager '+n,role:'manager',faab:100,wins:0,losses:0,pointsFor:0,pointsAgainst:0,auctionBudget:200});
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
   setModal(null);setPage('home');notify('League created.');
  }catch(e){notify(e.message||'Could not create league.');}
  finally{setBusy(false);}
 }
 async function joinLeague(code,teamName,myPlayer){try{if(demo){if(code.toUpperCase()!==league.inviteCode)throw new Error('Invite code is not valid for this local demo.');notify('This local demo already has one active manager.');}else{const id=await api.joinOnlineLeague(code,teamName,initials(teamName),myPlayer);const rows=await api.loadMyLeagues(meId);setLeagues(rows);await loadLeague(id,true);}setModal(null);}catch(e){notify(e.message);}}
 async function simulate(){
  if(state.weekResult)return notify('Finalize this week before simulating another.');
  const active=state.roster.filter(r=>!['BN','IR'].includes(r.slot));
  if(league.scoringMode==='game_pick'){
   const missing=active.filter(r=>r.ownerId===meId&&!state.gamePicks?.[r.playerId]);
   if(missing.length)return notify('Choose a Game Pick for every active player first.');
  }
  setBusy(true);
  try{
   if(!demo){
    await api.simulateOnlineWeek(league.id);
    await refresh();
    notify('Week simulated. Review the player game logs.');
   }else{
    const entries=active.map(r=>({ownerId:r.ownerId,position:r.slot,playerId:r.playerId,customPlayerId:r.customPlayerId||null,player:byId.get(r.playerId)})).filter(r=>r.player);
    const picks={...state.gamePicks};
    if(league.scoringMode==='game_pick'){
     entries.filter(e=>e.ownerId!==meId).forEach(e=>{picks[e.playerId||e.customPlayerId]=1;});
    }
    const result=runSimulation(entries,league.settings?.scoring||SCORE,league.scoringMode,picks);
    result.week=league.week;
    result.gamePicks=picks;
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
 function finalize(r=state.weekResult){if(!r)return;if(demo&&r.scoringMode==='lock_in'){const missing=state.roster.filter(x=>x.ownerId===meId&&!['BN','IR'].includes(x.slot)&&!state.lockedGames?.[x.playerId]);if(missing.length)return notify('Lock a score for every active player before finalizing.');}if(demo&&r.scoringMode==='game_pick'){const missing=state.roster.filter(x=>x.ownerId===meId&&!['BN','IR'].includes(x.slot)&&!r.gamePicks?.[x.playerId]);if(missing.length)return notify('Choose a game for every active player before finalizing.');}const scores=scoreWeek(r);if(!demo){supabase.rpc('finalize_week',{p_league_id:league.id}).then(({error})=>error?notify(error.message):refresh());return;}const pairs=scheduleMatchups(state.members.map(m=>m.userId),r.week);change(s=>{pairs.forEach(pair=>{const h=s.members.find(m=>m.userId===pair.home),a=s.members.find(m=>m.userId===pair.away);if(!h||!a)return;const hs=scores[pair.home]||0,as=scores[pair.away]||0;h.pointsFor+=hs;h.pointsAgainst+=as;a.pointsFor+=as;a.pointsAgainst+=hs;if(hs>as)h.wins++;else if(as>hs)a.wins++;s.matchups.push({id:uid(),week:r.week,homeUserId:pair.home,awayUserId:pair.away,homeScore:hs,awayScore:as});});s.weekHistory.unshift({week:r.week,logs:r.logs,injuries:r.injuries,scores,mode:r.scoringMode});s.weekResult=null;s.league.week++;activity(s,'Week '+r.week+' finalized. Standings updated.');});notify('Week finalized.');}
 async function lock(id,game){if(!demo){const g=state.weekResult?.logs?.find(x=>(x.playerId||x.customPlayerId)===id&&x.gameNumber===game);if(g){await api.setOnlineLockIn(league.id,id,g.id);await refresh();}return;}if(state.lockedGames?.[id])return notify('One performance is already locked.');change(s=>s.lockedGames[id]=game);notify('Performance locked.');}
 async function setGamePick(id,game){if(!demo){await api.setOnlineGamePick(league.id,id,game);await refresh();}else{change(s=>s.gamePicks[id]=game);notify('Game Pick saved.');}}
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
 async function startDraft(type,rounds,timer){try{if(!demo){const {error}=await supabase.rpc('start_draft',{p_league_id:league.id,p_draft_type:type,p_rounds:Number(rounds),p_pick_timer_seconds:Number(timer)});if(error)throw error;await refresh();}else change(s=>{s.draft={started:true,status:'live',type,rounds:Number(rounds),timer:Number(timer),currentPick:0,picks:[],nominatedPlayerId:null,nominationBid:null,nominatedBy:null,deadline:new Date(Date.now()+Number(timer)*1000).toISOString()};s.auctionBids=[];activity(s,'The commissioner opened the '+type+' draft.');});notify('Draft started.');}catch(e){notify(e.message);}}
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
      const managerIndex=round%2===0?n-1-index:index;
      const nominator=snapshot.members[managerIndex];
      const top=available.slice().sort((a,b)=>stats(b).overall-stats(a).overall)[0];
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
    const top=available.slice().sort((a,b)=>stats(b).overall-stats(a).overall)[0];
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
      const order=d.type==='snake'&&round%2===0?n-1-index:index,manager=s.members[order];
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
 async function fillBotTeams(p){try{const result=await api.fillOnlineBotTeams(league.id,p.teamCount,p.strategy);await refresh();notify((result.created||0)+' AI manager(s) added to the league.');}catch(e){notify(e.message||'Could not fill open team slots.');}}
 async function syncPlayerPool(){try{const result=await api.syncNBAPlayers(league.id);await refresh();notify('Updated '+(result.players_upserted||0)+' NBA players and ESPN photo IDs.');}catch(e){notify(e.message||'Could not sync NBA players.');}}
 async function saveTeam(name,logo){try{if(!demo){const {error}=await supabase.from('league_members').update({team_name:name,team_logo:logo}).eq('league_id',league.id).eq('user_id',meId);if(error)throw error;await refresh();}else change(s=>{const m=s.members.find(x=>x.userId===meId);m.teamName=name;m.teamLogo=logo;});notify('Team identity saved.');}catch(e){notify(e.message);}}
 const invite=()=>{const code=league.inviteCode||league.invite_code||'';const url=location.origin+'/?invite='+code;if(!navigator.clipboard?.writeText){notify('Invite code: '+code);return;}navigator.clipboard.writeText(url).then(()=>notify('Invite link copied.')).catch(()=>notify('Invite code: '+code));};
 const exportSave=()=>{const a=document.createElement('a'),u=URL.createObjectURL(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}));a.href=u;a.download='courtside-league.json';a.click();URL.revokeObjectURL(u);};
 const reset=()=>{if(demo&&confirm('Reset local demo season?')){persist(fresh(me?.displayName));setPage('home');}};
 const sorted=state.members.slice().sort((a,b)=>b.wins-a.wins||((b.pointsFor-b.pointsAgainst)-(a.pointsFor-a.pointsAgainst))),rank=sorted.findIndex(m=>m.userId===meId)+1;
 if(isSupabaseConfigured&&!authReady)return <div className="splash"><Activity/><b>COURTSIDE</b><span>Loading…</span></div>;
 if(!isSupabaseConfigured)return <div className="config-screen"><div className="brand"><span className="brand-mark"><Activity/></span> COURTSIDE</div><div><div className="eyebrow">ACCOUNT SERVICES OFFLINE</div><h1>Connect Courtside to its league server.</h1><p>Add the Supabase project URL and publishable key to the deployment environment before creating accounts. Local demo access is disabled.</p></div></div>;
 if(isSupabaseConfigured&&!session)return <Login/>;
 return <div className="app-shell"><aside className={'sidebar '+(mobile?'mobile-open':'')}><div className="brand"><span className="brand-mark"><Activity size={18}/></span><b>COURTSIDE</b><button className="mobile-close" onClick={()=>setMobile(false)}><X/></button></div>{NAV.map(([id,label,Icon],i)=><React.Fragment key={id}>{i===0&&<div className="nav-caption">LEAGUE</div>}{i===14&&<div className="nav-caption">MANAGE</div>}<button disabled={!league.id&&!['menu','injuries','music'].includes(id)} className={'nav-item '+(page===id?'active':'')} onClick={()=>{setPage(id);setMobile(false);}}><Icon size={18}/><span>{label}</span></button></React.Fragment>)}<div className="sidebar-bottom"><button className="league-name" onClick={()=>setModal({type:'switch'})}><i className="online-dot"/><span><b>{league.name||'No league selected'}</b><small>{demo?'LOCAL DEMO':'ONLINE LEAGUE'}</small></span><ChevronDown size={14}/></button><div className="profile-row"><span className="profile-avatar">{initials(me?.displayName)}</span><div><b>{me?.displayName||'Manager'}</b><small>{me?.role||'manager'}</small></div><button onClick={logout}><LogOut size={16}/></button></div></div></aside>{mobile&&<button type="button" className="mobile-nav-overlay" aria-label="Close navigation menu" onClick={()=>setMobile(false)}/>}
 <main className="main-area"><header className="topbar"><div className="topbar-left"><button className="mobile-menu" onClick={()=>setMobile(!mobile)}><Menu/></button><b>{NAV.find(x=>x[0]===page)?.[1]||'Main Menu'}</b></div><div className="topbar-right">{league.id&&<><button className="league-switcher" onClick={()=>setModal({type:'switch'})}><i className="online-dot"/>{league.name}<ChevronDown size={14}/></button><span className="mode-pill">FANTASY LEAGUE</span><button className="icon-button" onClick={()=>setPage('chat')}><Bell size={17}/></button></>}<button className="primary-button small" onClick={()=>setModal({type:'create'})}><Plus/> New League</button></div></header>
 <div className="page-content">{page==='menu'||(!league.id&&!['injuries','music'].includes(page))?<ModeHub leagues={leagues} onCreate={()=>setModal({type:'create'})} onJoin={()=>setModal({type:'join'})} onSelect={id=>loadLeague(id)}/>:<>
 {page==='home'&&<Dashboard state={state} me={me} rank={rank} commissioner={commissioner} onSimulate={simulate} onSimulateSeason={simulateWholeSeason} onGo={setPage} busy={busy} onInvite={invite}/>}
 {page==='probability'&&<MatchupLab state={state} meId={meId}/>}
 {page==='matchups'&&<Matchups state={state} meId={meId} roster={roster} commissioner={commissioner} onSimulate={simulate} onFinalize={()=>finalize()} onLock={lock} onGamePick={setGamePick} busy={busy}/>}
 {page==='roster'&&<Roster roster={roster} onMove={movePlayer} onDrop={dropPlayer} onEdit={()=>setModal({type:'team'})} scoringMode={league.scoringMode} gamePicks={state.gamePicks} onGamePick={setGamePick}/>}
 {page==='players'&&<Players players={available} search={search} setSearch={setSearch} pos={pos} setPos={setPos} sort={sort} setSort={setSort} onAdd={addPlayer}/>}
 {page==='injuries'&&<InjuryReport online={!demo}/>}
 {page==='music'&&<Soundtrack/>}
 {page==='waivers'&&<Waivers state={state} meId={meId} players={available} onClaim={waiverClaim} onProcess={processWaivers} commissioner={commissioner}/>}
 {page==='trades'&&<Trades state={state} meId={meId} commissioner={commissioner} onPropose={()=>setModal({type:'trade'})} onRespond={respondTrade} onReview={reviewTrade} onBlockAdd={addBlockEntry} onBlockRemove={removeBlockEntry}/>}
 {page==='draft'&&<Draft state={state} meId={meId} players={available} commissioner={commissioner} onStart={startDraft} onPick={draftPick} onAutopick={autoDraftPick} onNominate={nominateAuction} onBid={submitAuctionBid}/>}
 {page==='standings'&&<Standings state={state}/>}
 {page==='playoffs'&&<Playoffs state={state}/>}
 {page==='chat'&&<Chat state={state} meId={meId} text={chatText} setText={setChatText} onSend={sendChat} online={!demo}/>}
 {page==='settings'&&<SettingsPage state={state} me={me} commissioner={commissioner} onSave={saveSettings} onTeam={saveTeam} onInvite={invite} onExport={exportSave} onFillBots={fillBotTeams} onSyncPlayers={syncPlayerPool}/>}
 </>}</div><footer className="app-footer"><span>COURTSIDE SIM ENGINE · {demo?'LOCAL DEMO':'ONLINE LEAGUE'}</span><span>{demo?'Local demo · no live NBA data':'NBA.com player stats · NBA official availability reports'}</span></footer></main>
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
function Matchups({state,meId,roster,commissioner,onSimulate,onFinalize,onLock,onGamePick,busy}){
 const result=state.weekResult;
 const mode=state.league.scoringMode;
 const grouped=new Map();
 (result?.logs||[]).forEach(g=>{
  const key=g.playerId||g.customPlayerId;
  if(!grouped.has(key))grouped.set(key,[]);
  grouped.get(key).push(g);
 });
 const member=id=>state.members.find(m=>m.userId===id);
 const missingLocks=roster.filter(e=>!['BN','IR'].includes(e.slot)&&!state.lockedGames?.[e.playerId]);
 return <>
  <Title eyebrow={'WEEK '+state.league.week} title="Matchups" subtitle="Simulate, review box scores, and finalize weekly head-to-head results." action={<button className="primary-button" disabled={busy||Boolean(result)} onClick={onSimulate}><Play/> Simulate Week</button>}/>
  {result&&<div className="info-strip"><Clock/> Week {result.week} simulated. {mode==='lock_in'?'Lock one performance per player before finalizing.':'Review the weekly results before posting them.'}{commissioner?<button className="primary-button small" disabled={mode==='lock_in'&&missingLocks.length>0} onClick={onFinalize}>Finalize Week</button>:<small className="muted">Waiting for the commissioner to finalize.</small>}</div>}
  <section className="panel">
   <div className="panel-heading"><h3>Completed Matchups</h3><Badge>{state.matchups.length?'FINAL':'WEEK '+state.league.week}</Badge></div>
   {state.matchups.length?state.matchups.slice().reverse().map(m=><div className="matchup-row" key={m.id}><div><Mark team={member(m.homeUserId)}/><b>{member(m.homeUserId)?.teamName}</b></div><strong>{fmt(m.homeScore)} – {fmt(m.awayScore)}</strong><div><b>{member(m.awayUserId)?.teamName}</b><Mark team={member(m.awayUserId)}/></div><small>WEEK {m.week}</small></div>):<Empty title="No completed matchups" body="Simulate Week 1 to create the first matchups." icon={CalendarDays}/>}
  </section>
  {result&&<section className="panel">
   <div className="panel-heading"><div><h3>Player Game Logs</h3><small>{mode==='lock_in'?'Lock one score per player.':mode==='game_pick'?'Selections were made before the week started.':'All games count.'}</small></div><Badge>{mode.replace('_',' ').toUpperCase()}</Badge></div>
   {roster.map(entry=>{
    const games=grouped.get(entry.playerId)||[];
    const locked=state.lockedGames?.[entry.playerId];
    const selected=state.gamePicks?.[entry.playerId]||result.gamePicks?.[entry.playerId];
    return <div className="game-log-player" key={entry.playerId}>
     <div className="game-log-head"><b>{entry.player.name}</b><small>{entry.player.position} · {entry.player.team} · {entry.slot}</small>{locked&&<Badge tone="success">LOCKED</Badge>}{selected&&<Badge>GAME {selected} PICKED</Badge>}</div>
     <div className="game-result-grid">{games.map(game=><div className={'game-result '+(locked===game.gameNumber?'selected':'')} key={game.gameNumber}>
      <small>GAME {game.gameNumber}</small><strong>{game.played?fmt(game.fantasyPoints):'DNP'}</strong><span>{game.pts} PTS · {game.reb} REB · {game.ast} AST</span>
      {mode==='lock_in'&&<button className="outline-button small" disabled={Boolean(locked)||!game.played} onClick={()=>onLock(entry.playerId,game.gameNumber)}>{locked===game.gameNumber?'Locked':'Lock score'}</button>}
     </div>)}</div>
    </div>;
   })}
   <p className="footnote">Lock-In selections are permanent for the week. Review the simulated performances before the commissioner finalizes results.</p>
  </section>}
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
 async function refresh(force=false){
  if(!online)return;
  setLoading(true);setError('');
  try{
   await api.syncInjuryReports(force);
   setRows(await api.loadInjuryReports());
  }catch(e){
   setError(e.message||'Could not refresh the official injury report.');
   try{setRows(await api.loadInjuryReports());}catch{}
  }finally{setLoading(false);}
 }
 useEffect(()=>{
  if(!online)return;
  refresh(false);
  const timer=window.setInterval(()=>refresh(false),15*60*1000);
  return()=>window.clearInterval(timer);
 },[online]);
 const playerRows=rows.filter(row=>row.player_name);
 const pending=rows.filter(row=>!row.player_name);
 const statusOf=row=>String(row.current_status||'PENDING').toUpperCase();
 const counts=['OUT','DOUBTFUL','QUESTIONABLE','PROBABLE','AVAILABLE'].reduce((all,status)=>({...all,[status]:playerRows.filter(row=>statusOf(row)===status).length}),{});
 const visible=playerRows.filter(row=>{
  const status=statusOf(row),name=String(row.player_name||'').toLowerCase(),team=String(row.team_abbr||'').toLowerCase(),matchup=String(row.matchup||'').toLowerCase();
  return (filter==='ALL'||status===filter)&&(!query||name.includes(query)||team.includes(query)||matchup.includes(query));
 });
 const playerName=value=>String(value||'').includes(',')?String(value).split(',').reverse().map(x=>x.trim()).join(' '):value;
 const dateLabel=value=>value?new Date(String(value).slice(0,10)+'T12:00:00').toLocaleDateString(undefined,{weekday:'short',month:'short',day:'numeric'}):'—';
 const timeLabel=value=>value?String(value).replace('T',' ').slice(0,16)+' ET':'—';
 const titleStatus=value=>String(value||'').toLowerCase().replace(/\\b\\w/g,letter=>letter.toUpperCase());
 return <>
  <Title eyebrow="LEAGUE INTELLIGENCE" title="Injury Report" subtitle="Official player availability, tied to each game and report version." action={<button className="secondary-button" onClick={()=>refresh(true)} disabled={!online||loading}><RefreshCw size={15} className={loading?'is-spinning':''}/>{loading?'Updating':'Refresh report'}</button>}/>
  <section className="injury-hero">
   <div className="injury-hero-copy"><div className="eyebrow">THE AVAILABILITY BOARD</div><h2>Know who's<br/><em>taking the floor.</em></h2><p>Game-specific statuses from the NBA's official injury reports. A player missing from a report is not automatically healthy.</p><div className="injury-source-line"><span className="live-pip"/>{online?'NBA report feed · refreshes every 15 minutes':'Local demo · official feed unavailable'}</div></div>
   <div className="injury-counts">
    {['OUT','DOUBTFUL','QUESTIONABLE','PROBABLE','AVAILABLE'].map(status=><div className={'injury-count '+status.toLowerCase()} key={status}><span>{status}</span><b>{online?counts[status]||0:'—'}</b></div>)}
   </div>
  </section>
  {!online&&<div className="injury-notice"><HeartPulse/><div><b>Connect to an online league to view live reports.</b><p>The local demo uses simulated league data and does not download official availability reports.</p></div></div>}
  {online&&error&&<div className="injury-error">{error} {rows.length?'Showing the last successfully synced report.':''}</div>}
  <section className="panel injury-board">
   <div className="panel-heading"><div><div className="eyebrow">GAME STATUS</div><h3>Player availability</h3><small>{online?visible.length+' player listings across '+new Set(rows.map(r=>r.game_date)).size+' game dates':'Official listings appear here when online'}</small></div><span className="badge">{online?pending.length+' TEAM REPORTS PENDING':'OFFLINE'}</span></div>
   <div className="injury-tools"><div className="search-box"><Search/><input placeholder="Search player, team, matchup…" value={query} onChange={e=>setQuery(e.target.value)}/></div><div className="injury-filters">{['ALL','OUT','DOUBTFUL','QUESTIONABLE','PROBABLE','AVAILABLE'].map(status=><button key={status} className={filter===status?'selected':''} onClick={()=>setFilter(status)}>{status==='ALL'?'All':titleStatus(status)}</button>)}</div></div>
   {online&&visible.length>0?<div className="table-scroll"><table className="data-table injury-table"><thead><tr><th>PLAYER</th><th>GAME</th><th>TEAM</th><th>STATUS</th><th>REASON</th><th>REPORTED (ET)</th></tr></thead><tbody>{visible.map(row=><tr key={row.id}><td><b>{playerName(row.player_name)}</b><small className="table-sub">{dateLabel(row.game_date)}{row.game_time?' · '+row.game_time:''}</small></td><td><span className="matchup-tag">{row.matchup||'—'}</span></td><td>{row.team_abbr||'—'}</td><td><span className={'injury-status '+statusOf(row).toLowerCase()}>{titleStatus(statusOf(row))}</span></td><td className="injury-reason">{row.reason||'No reason listed'}</td><td className="injury-time">{timeLabel(row.report_datetime)}</td></tr>)}</tbody></table></div>:online?<div className="injury-empty"><HeartPulse/><b>{loading?'Loading official availability…':'No player listings for the selected filters.'}</b><p>{rows.length?'Try another status or clear your search.':'The official report may not have been published for the upcoming games yet.'}</p></div>:<div className="injury-empty"><HeartPulse/><b>Official availability is an online feature.</b><p>Explore the rest of the local demo while keeping the league data separate.</p></div>}
  </section>
  {online&&pending.length>0&&<section className="injury-pending"><div><b>{pending.length} team submission{pending.length===1?'':'s'} not filed yet</b><p>NBA report rows marked NOT YET SUBMITTED. These are team-level filing states, not player injury statuses.</p></div><div className="pending-teams">{pending.map(row=><span key={row.id}>{row.team_abbr} · {dateLabel(row.game_date)}</span>)}</div></section>}
  <div className="injury-attribution">Source: NBA official game-day injury reports, structured by SportsDataverse under CC BY 4.0. <a href="https://www.nba.com/players/injury-report" target="_blank" rel="noreferrer">Open NBA injury report <ChevronRight size={13}/></a></div>
 </>;
}


const SOUNDTRACK_ARTISTS=[
 {name:'Denzel Curry',lane:'Mainstream',tag:'High energy'},{name:'Osamason',lane:'Mainstream',tag:'Rage'},{name:'Ken Carson',lane:'Mainstream',tag:'Rage'},{name:'Drake',lane:'Mainstream',tag:'Main rotation'},{name:'Don Toliver',lane:'Mainstream',tag:'Melodic'},{name:'Future',lane:'Mainstream',tag:'Prime Future'},{name:'Travis Scott',lane:'Mainstream',tag:'Arena energy'},{name:'Tana',lane:'Underground',tag:'Underground'},{name:'Che',lane:'Underground',tag:'Underground'},{name:'Yeat',lane:'Underground',tag:'Rage'},{name:'Slayr',lane:'Underground',tag:'Underground'},{name:'PradaBagShawty',lane:'Underground',tag:'Underground'}
];
const CLEAN_TRACKS=[
 {title:'Hot One',artist:'Denzel Curry',album:'King Of The Mischievous South Vol. 2',search:'Denzel Curry Hot One clean'},
 {title:'overseas',artist:'Ken Carson',album:'A Great Chaos',search:'Ken Carson overseas clean'},
 {title:'Fighting My Demons',artist:'Ken Carson',album:'A Great Chaos',search:'Ken Carson Fighting My Demons clean'},
 {title:'Jennifer’s Body',artist:'Ken Carson',album:'A Great Chaos',search:'Ken Carson Jennifers Body clean'},
 {title:'God’s Plan',artist:'Drake',album:'Scorpion',search:'Drake Gods Plan clean'},
 {title:'Money in the Grave',artist:'Drake',album:'The Best in the World Pack',search:'Drake Money in the Grave clean'},
 {title:'TORE UP',artist:'Don Toliver',album:'HARDSTONE PSYCHO',search:'Don Toliver Tore Up clean'},
 {title:'KRYPTONITE',artist:'Don Toliver',album:'HARDSTONE PSYCHO',search:'Don Toliver Kryptonite clean'},
 {title:'NEW DROP',artist:'Don Toliver',album:'HARDSTONE PSYCHO',search:'Don Toliver New Drop clean'},
 {title:'Like That',artist:'Future',album:'WE DON’T TRUST YOU',search:'Future Like That clean'},
 {title:'Type Shit',artist:'Future',album:'WE DON’T TRUST YOU',search:'Future Type Shit clean'},
 {title:'SICKO MODE',artist:'Travis Scott',album:'ASTROWORLD',search:'Travis Scott Sicko Mode clean'},
 {title:'FE!N',artist:'Travis Scott',album:'UTOPIA',search:'Travis Scott FEIN clean'}
];
function Soundtrack(){
 const [lane,setLane]=useState('All'),[query,setQuery]=useState('');
 const artists=SOUNDTRACK_ARTISTS.filter(a=>(lane==='All'||a.lane===lane)&&a.name.toLowerCase().includes(query.toLowerCase()));
 const tracks=CLEAN_TRACKS.filter(t=>(lane==='All'||SOUNDTRACK_ARTISTS.find(a=>a.name===t.artist)?.lane===lane)&&(!query||(t.title+' '+t.artist).toLowerCase().includes(query.toLowerCase())));
 const searchUrl=q=>'https://music.youtube.com/search?q='+encodeURIComponent(q);
 return <>
  <Title eyebrow="COURTSIDE AUDIO" title="Soundtrack" subtitle="A clean-only rotation built around your mainstream and underground picks."/>
  <section className="soundtrack-hero"><div className="soundtrack-hero-copy"><div className="soundtrack-kicker"><Radio size={14}/> COURTSIDE RADIO · CLEAN EDITS ONLY</div><h2>Game day sounds<br/><em>different here.</em></h2><p>Browse the rotation by lane. Every track links to a clean or radio-edit search, never an explicit upload.</p><div className="soundtrack-controls"><a className="soundtrack-primary" href="https://music.amazon.com/user-playlists/9746178e6d494f3bba7fa37b6309e848c2a0" target="_blank" rel="noreferrer"><Headphones size={16}/> Open clean rap mix <ExternalLink size={13}/></a><span><i/> CLEAN FILTER ON</span></div></div><div className="soundtrack-disc"><div className="soundtrack-disc-inner"><Music2 size={30}/><b>CS</b><small>RADIO</small></div></div></section>
  <div className="soundtrack-toolbar"><div className="soundtrack-tabs">{['All','Mainstream','Underground'].map(x=><button key={x} className={lane===x?'active':''} onClick={()=>setLane(x)}>{x}</button>)}</div><div className="search-box"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Find an artist or track…"/></div></div>
  <section className="soundtrack-section"><div className="soundtrack-section-heading"><div><div className="eyebrow">THE ROTATION</div><h3>Artists in the mix</h3></div><Badge>{artists.length} ARTISTS</Badge></div><div className="soundtrack-artists">{artists.map((a,i)=><a className="soundtrack-artist" key={a.name} href={searchUrl(a.name+' clean songs')} target="_blank" rel="noreferrer"><span className="soundtrack-artist-index">{String(i+1).padStart(2,'0')}</span><span><b>{a.name}</b><small>{a.tag} · {a.lane}</small></span><ExternalLink size={15}/></a>)}</div></section>
  <section className="soundtrack-section"><div className="soundtrack-section-heading"><div><div className="eyebrow">CLEAN EDIT SEARCHES</div><h3>Track rotation</h3><p>Choose the result marked Clean or Radio Edit.</p></div><Badge>{tracks.length} TRACKS</Badge></div><div className="soundtrack-tracks">{tracks.map((t,i)=><div className="soundtrack-track" key={t.title+t.artist}><span className="soundtrack-track-number">{String(i+1).padStart(2,'0')}</span><span className="soundtrack-track-info"><b>{t.title}</b><small>{t.artist} · {t.album}</small></span><span className="clean-pill"><Check size={12}/> CLEAN SEARCH</span><a href={searchUrl(t.search)} target="_blank" rel="noreferrer" aria-label={'Find clean version of '+t.title}><Play size={16}/></a></div>)}</div></section>
  <section className="soundtrack-note"><Check size={17}/><div><b>Clean-only rule</b><p>Courtside links to clean/radio-edit searches and does not host copyrighted audio. Confirm the selected result is marked Clean or Radio Edit before playing. Underground artists are included in the artist rotation, but their tracks won’t be marked verified until a clean version is confirmed.</p></div></section>
 </>;
}

function Players({players,search,setSearch,pos,setPos,sort,setSort,onAdd}){
 const list=players.filter(p=>(pos==='All'||p.position===pos||(['PG','SG'].includes(pos)&&p.position==='G')||(['SF','PF'].includes(pos)&&p.position==='F'))&&(p.name.toLowerCase().includes(search.toLowerCase())||(p.team||'').toLowerCase().includes(search.toLowerCase()))).sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):Number(stats(b)[sort]||0)-Number(stats(a)[sort]||0));
 return <><Title eyebrow="PLAYER MARKET" title="Player Pool" subtitle="Search, compare statistical profiles, and add free agents."/><div className="filter-bar"><div className="search-box"><Search/><input placeholder="Search players or NBA teams…" value={search} onChange={e=>setSearch(e.target.value)}/></div><select value={pos} onChange={e=>setPos(e.target.value)}><option>All</option>{['PG','SG','SF','PF','C'].map(p=><option key={p}>{p}</option>)}</select><select value={sort} onChange={e=>setSort(e.target.value)}><option value="overall">Overall</option><option value="ppg">Points</option><option value="fppg">Fantasy points</option><option value="rpg">Rebounds</option><option value="apg">Assists</option><option value="name">Name</option></select><span>{list.length} available</span></div><section className="panel"><div className="panel-heading"><div><h3>Free Agents</h3><small>Seeded projections are illustrative until a live provider is connected.</small></div><Badge>{list.length} AVAILABLE</Badge></div><div className="table-scroll"><table className="data-table"><thead><tr><th>PLAYER</th><th>POS</th><th>TEAM</th><th>PPG</th><th>REB</th><th>AST</th><th>FPTS</th><th>OVR</th><th/></tr></thead><tbody>{list.map(p=><tr key={p.id}><td><div className="player-identity"><PlayerAvatar player={p} size={38}/><div><b>{p.name}</b><small>{p.position}</small></div></div></td><td>{p.position}</td><td>{p.team}</td><td>{fmt(stats(p).ppg)}</td><td>{fmt(stats(p).rpg)}</td><td>{fmt(stats(p).apg)}</td><td className="green-text">{fmt(stats(p).fppg)}</td><td>{stats(p).overall}</td><td><button className="primary-button mini" onClick={()=>onAdd(p)}><Plus/> Add</button></td></tr>)}</tbody></table></div>{!list.length&&<Empty title="No players found" body="Change your search or position filter." icon={Search}/>}</section></>;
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
function Draft({state,meId,players,commissioner,onStart,onPick,onAutopick,onNominate,onBid}){
 const [tick,setTick]=useState(0);
 const [type,setType]=useState(state.draft?.type||'snake');
 const [rounds,setRounds]=useState(state.draft?.rounds||13);
 const [timer,setTimer]=useState(state.draft?.timer||60);
 const [query,setQuery]=useState('');
 const [openingBid,setOpeningBid]=useState(1);
 const lastAutoDeadline=useRef('');
 const d=state.draft||{};
 const n=state.members.length;
 const round=Math.floor((d.currentPick||0)/Math.max(n,1))+1;
 const index=(d.currentPick||0)%Math.max(n,1);
 const order=d.type==='snake'&&round%2===0?n-1-index:index;
 const onClock=state.members[order];
 const myTurn=onClock?.userId===meId;
 const seconds=d.deadline?Math.max(0,Math.ceil((new Date(d.deadline).getTime()-Date.now())/1000)):0;
 const available=players.filter(p=>p.name.toLowerCase().includes(query.toLowerCase())).sort((a,b)=>stats(b).overall-stats(a).overall);
 const nominee=players.find(p=>p.id===d.nominatedPlayerId);
 const highBidder=state.members.find(m=>m.userId===d.nominatedBy);
 const myBudget=state.members.find(m=>m.userId===meId)?.auctionBudget||0;
 useEffect(()=>{
  if(!d.started||!d.deadline)return;
  const interval=window.setInterval(()=>{
   setTick(x=>x+1);
   if(Date.now()>=new Date(d.deadline).getTime()&&lastAutoDeadline.current!==d.deadline){
    lastAutoDeadline.current=d.deadline;
    onAutopick?.();
   }
  },1000);
  return()=>window.clearInterval(interval);
 },[d.started,d.deadline,onAutopick]);
 const liveAuction=d.started&&d.type==='auction';
 return <>
  <Title eyebrow="LEAGUE EVENT" title="Draft Room" subtitle="Snake, linear, and auction drafts with a timed clock and autopick." action={commissioner&&!d.started&&<button className="primary-button" onClick={()=>onStart(type,rounds,timer)}><Play/> Start Draft</button>}/>
  <div className="two-column">
   <section className="panel">
    <div className="panel-heading"><h3>Draft Clock</h3><Badge>{d.started?'LIVE':d.status||'NOT STARTED'}</Badge></div>
    {d.started?<div className="draft-clock">
      <strong>{Math.floor(seconds/60).toString().padStart(2,'0')}:{(seconds%60).toString().padStart(2,'0')}</strong>
      <div><b>{liveAuction?(nominee?.name||'Auction nomination'):(onClock?.teamName||'—')}</b><small>Round {round} · Pick {(d.currentPick||0)+1}</small><small>{liveAuction?(nominee?'Open bidding · '+(highBidder?.teamName||'No bidder yet'):(myTurn?'Your nomination':'Waiting for '+(onClock?.displayName||'manager'))):(myTurn?'You are on the clock':(onClock?.displayName||'Manager')+' is on the clock')}</small></div>
     </div>:<>
      <Field label="DRAFT TYPE"><select value={type} onChange={e=>setType(e.target.value)}><option value="snake">Snake</option><option value="linear">Linear</option><option value="auction">Auction</option></select></Field>
      <div className="form-grid"><Field label="ROUNDS"><input type="number" min="1" max="20" value={rounds} onChange={e=>setRounds(Number(e.target.value))}/></Field><Field label="PICK TIMER"><select value={timer} onChange={e=>setTimer(Number(e.target.value))}><option value="30">30 sec</option><option value="60">60 sec</option><option value="90">90 sec</option><option value="120">2 min</option></select></Field></div>
      {commissioner&&<button className="primary-button full" onClick={()=>onStart(type,rounds,timer)}>Start Draft</button>}
     </>}
    {liveAuction&&<div className="auction-current">
      {nominee?<><div className="eyebrow">NOMINATED PLAYER</div><h3>{nominee.name}</h3><div className="auction-high-bid"><span>CURRENT BID</span><strong>{'$'}{d.nominationBid||1}</strong><small>{highBidder?.teamName||'Manager'}</small></div><p className="footnote">Your auction budget: {'$'}{myBudget}</p><button className="primary-button full" disabled={myBudget<=Number(d.nominationBid||0)} onClick={()=>onBid(Number(d.nominationBid||0)+1)}>Bid +$1</button></>:<p className="notice">The manager on the clock can nominate. When the timer expires, the highest-rated available player is nominated automatically.</p>}
     </div>}
   </section>
   <section className="panel">
    <div className="panel-heading"><h3>Available Players</h3><Badge>{available.length} FREE</Badge></div>
    <div className="search-box"><Search/><input placeholder="Search draft pool…" value={query} onChange={e=>setQuery(e.target.value)}/></div>
    {liveAuction&&!d.nominatedPlayerId&&myTurn&&<Field label="OPENING BID"><input type="number" min="1" max={myBudget} value={openingBid} onChange={e=>setOpeningBid(Number(e.target.value))}/></Field>}
    <div className="draft-player-list">{available.slice(0,40).map(p=>{
      const isNominee=d.nominatedPlayerId===p.id;
      const disabled=!d.started||(d.type==='auction'?(!d.nominatedPlayerId?!myTurn||openingBid<1||openingBid>myBudget:!isNominee||myBudget<=Number(d.nominationBid||0)):!myTurn);
      const label=d.type==='auction'?(!d.nominatedPlayerId?'Nominate':isNominee?'Bid +$1':'—'):'Draft';
      const click=()=>d.type==='auction'?(d.nominatedPlayerId?onBid(Number(d.nominationBid||0)+1):onNominate(p.id,openingBid)):onPick(p.id,0);
      return <div className="draft-player" key={p.id}><div><div className="player-identity"><PlayerAvatar player={p} size={36}/><div><b>{p.name}</b><small>{p.position} · {p.team} · OVR {stats(p).overall}</small></div></div></div><button className="primary-button mini" disabled={disabled} onClick={click}>{label}</button></div>;
     })}</div>
   </section>
  </div>
  <section className="panel"><div className="panel-heading"><h3>Draft Board</h3><small>{d.picks?.length||0} picks</small></div>{d.picks?.length?<div className="table-scroll"><table className="data-table"><thead><tr><th>PICK</th><th>ROUND</th><th>TEAM</th><th>PLAYER</th><th>BID</th></tr></thead><tbody>{d.picks.map((p,i)=><tr key={p.id||i}><td>{p.pickNumber||i+1}</td><td>{p.round||1}</td><td>{state.members.find(m=>m.userId===p.ownerId)?.teamName}</td><td>{state.players.find(x=>x.id===p.playerId)?.name}</td><td>{p.bid?'$'+p.bid:'—'}</td></tr>)}</tbody></table></div>:<Empty title="Draft board is empty" body="Start the draft to make picks." icon={DraftingCompass}/>}</section>
 </>;
}
function Standings({state}){const rows=state.members.slice().sort((a,b)=>b.wins-a.wins||((b.pointsFor-b.pointsAgainst)-(a.pointsFor-a.pointsAgainst)));return <><Title eyebrow="LEAGUE TABLE" title="Standings" subtitle="Season records, points for, and points differential."/><section className="panel"><div className="table-scroll"><table className="data-table"><thead><tr><th>RANK</th><th>TEAM</th><th>W</th><th>L</th><th>WIN %</th><th>PF</th><th>PA</th><th>DIFF</th></tr></thead><tbody>{rows.map((m,i)=><tr key={m.userId}><td>#{i+1}</td><td><b>{m.teamName} {m.isBot&&<Badge>AI</Badge>}</b><small className="table-sub">{m.displayName}</small></td><td>{m.wins}</td><td>{m.losses}</td><td>{(100*m.wins/Math.max(1,m.wins+m.losses)).toFixed(1)}%</td><td>{fmt(m.pointsFor)}</td><td>{fmt(m.pointsAgainst)}</td><td>{fmt(m.pointsFor-m.pointsAgainst)}</td></tr>)}</tbody></table></div></section></>;}
function Playoffs({state}){const ranked=state.members.slice().sort((a,b)=>b.wins-a.wins||((b.pointsFor-b.pointsAgainst)-(a.pointsFor-a.pointsAgainst))),teams=ranked.slice(0,Number(state.league.settings?.playoffTeams||4)),pairs=[];for(let i=0;i<Math.floor(teams.length/2);i++)pairs.push([teams[i],teams[teams.length-1-i]]);return <><Title eyebrow="POSTSEASON" title="Playoff Bracket" subtitle="Projected bracket based on regular-season standings."/><div className="info-strip"><Trophy/> Bracket preview only. Playoffs start after the regular season.</div><section className="panel"><h3>First Round</h3><div className="bracket-grid">{pairs.map((p,i)=><div className="bracket-match" key={i}><small>QUARTERFINAL {i+1}</small>{p.map(t=><div className="bracket-team" key={t.userId}><span>#{ranked.indexOf(t)+1}</span><b>{t.teamName}</b><small>{t.wins}-{t.losses}</small></div>)}</div>)}</div></section></>;}
function Chat({state,meId,text,setText,onSend,online}){return <><Title eyebrow="THE GROUP CHAT" title="League Chat" subtitle="Talk trades, matchups, drafts, and league news."/><section className="panel chat-panel"><div className="chat-status"><i className="online-dot"/> {online?'Live league channel':'Local demo chat'} · {state.messages.length} messages</div><div className="chat-messages">{[...state.messages].reverse().map(m=><div className={'chat-message '+(m.userId===meId?'mine':'')} key={m.id}><span className="profile-avatar">{initials(m.displayName)}</span><div><div className="chat-meta"><b>{m.displayName}</b><small>{new Date(m.createdAt||m.created_at).toLocaleString()}</small></div><div className="chat-bubble">{m.body}</div></div></div>)}</div><form className="chat-compose" onSubmit={onSend}><input value={text} onChange={e=>setText(e.target.value)} placeholder="Message your league…" maxLength={2000}/><button className="primary-button" disabled={!text.trim()}><MessageCircle/> Send</button></form></section></>;}
function SettingsPage({state,me,commissioner,onSave,onTeam,onInvite,onExport,onReset,onFillBots,onSyncPlayers}){
 const [name,setName]=useState(state.league.name),[team,setTeam]=useState(me?.teamName||''),[format,setFormat]=useState(state.league.format),[mode,setMode]=useState(state.league.scoringMode),[playoffs,setPlayoffs]=useState(state.league.settings?.playoffTeams||4),[faab,setFaab]=useState(state.league.settings?.faabBudget||100),[draft,setDraft]=useState(state.league.settings?.draftType||'snake'),[injuries,setInjuries]=useState(state.league.settings?.injuriesEnabled!==false),[veto,setVeto]=useState(state.league.settings?.tradeVeto!==false),[score,setScore]=useState(state.league.settings?.scoring||SCORE),[teamCount,setTeamCount]=useState(state.league.settings?.teamCount||state.members.length||8),[botStrategy,setBotStrategy]=useState(state.league.settings?.botStrategy||'balanced'),[botFill,setBotFill]=useState(state.league.settings?.botTeamsEnabled!==false),[regularWeeks,setRegularWeeks]=useState(state.league.settings?.regularSeasonWeeks||14),[tradeDeadline,setTradeDeadline]=useState(state.league.settings?.tradeDeadlineWeek||12),[waiverMode,setWaiverMode]=useState(state.league.settings?.waiverMode||'faab');
 useEffect(()=>{setName(state.league.name);setTeam(me?.teamName||'');setFormat(state.league.format);setMode(state.league.scoringMode);setTeamCount(state.league.settings?.teamCount||state.members.length||8);},[state.league.id]);
 return <><Title eyebrow="COMMISSIONER OFFICE" title="League Settings" subtitle="Commissioner controls, league rules, and player-data tools."/>
 <div className="settings-grid">
  <section className="panel"><h3>League Identity</h3><Field label="LEAGUE NAME"><input value={name} onChange={e=>setName(e.target.value)} disabled={!commissioner}/></Field><Field label="YOUR TEAM NAME"><input value={team} onChange={e=>setTeam(e.target.value)}/></Field><Field label="FORMAT"><select value={format} onChange={e=>setFormat(e.target.value)} disabled={!commissioner}><option>Redraft</option><option>Keeper</option><option>Dynasty</option></select></Field><button className="secondary-button full" onClick={onInvite}><Copy/> Invite Managers</button></section>
  <section className="panel"><h3>Scoring</h3><Field label="SCORING MODE"><select value={mode} onChange={e=>setMode(e.target.value)} disabled={!commissioner}><option value="points">Points</option><option value="lock_in">Lock-In</option><option value="game_pick">Game Pick</option></select></Field><div className="score-grid">{[['pts','Points'],['reb','Rebounds'],['ast','Assists'],['stl','Steals'],['blk','Blocks'],['tov','Turnovers'],['three','3-pointers'],['doubleDouble','Double-double'],['tripleDouble','Triple-double']].map(([k,l])=><Field label={l.toUpperCase()} key={k}><input type="number" step=".1" value={score[k]??0} disabled={!commissioner} onChange={e=>setScore({...score,[k]:Number(e.target.value)})}/></Field>)}</div></section>
  <section className="panel"><h3>Season & Transactions</h3><Field label="TEAM COUNT TARGET"><select value={teamCount} onChange={e=>setTeamCount(Number(e.target.value))} disabled={!commissioner}>{[4,6,8,10,12,14,16].map(n=><option key={n} value={n}>{n} teams</option>)}</select></Field><Field label="PLAYOFF TEAMS"><select value={playoffs} onChange={e=>setPlayoffs(Number(e.target.value))} disabled={!commissioner}>{[2,4,6,8].map(n=><option key={n} value={n}>{n} teams</option>)}</select></Field><Field label="REGULAR SEASON WEEKS"><select value={regularWeeks} onChange={e=>setRegularWeeks(Number(e.target.value))} disabled={!commissioner}>{[10,12,14,16,18,20].map(n=><option key={n} value={n}>{n} weeks</option>)}</select></Field><Field label="TRADE DEADLINE WEEK"><select value={tradeDeadline} onChange={e=>setTradeDeadline(Number(e.target.value))} disabled={!commissioner}>{[8,10,12,14,16,18,20].map(n=><option key={n} value={n}>Week {n}</option>)}</select></Field><Field label="WAIVER TYPE"><select value={waiverMode} onChange={e=>setWaiverMode(e.target.value)} disabled={!commissioner}><option value="faab">FAAB bidding</option><option value="rolling">Rolling priority</option><option value="daily">Daily waivers</option></select></Field><Toggle label="Allow commissioner review on trades" value={veto} setValue={setVeto} disabled={!commissioner}/><Toggle label="Simulated injuries" value={injuries} setValue={setInjuries} disabled={!commissioner}/></section>
  <section className="panel"><h3>Draft & Rosters</h3><Field label="DEFAULT DRAFT"><select value={draft} onChange={e=>setDraft(e.target.value)} disabled={!commissioner}><option value="snake">Snake</option><option value="linear">Linear</option><option value="auction">Auction</option></select></Field><Field label="STARTING FAAB"><input type="number" value={faab} onChange={e=>setFaab(e.target.value)} disabled={!commissioner}/></Field><Toggle label="Auto-fill unclaimed slots with AI managers" value={botFill} setValue={setBotFill} disabled={!commissioner}/><Field label="AI DRAFT STRATEGY"><select value={botStrategy} onChange={e=>setBotStrategy(e.target.value)} disabled={!commissioner}><option value="balanced">Balanced roster</option><option value="best_available">Best player available</option><option value="upside">High-upside picks</option></select></Field><button className="secondary-button full" disabled={!commissioner} onClick={()=>onFillBots({teamCount:Number(teamCount),strategy:botStrategy})}><Users/> Fill open team slots with AI</button><small className="muted">{state.members.filter(m=>m.isBot).length} AI managers currently in this league.</small></section>
  <section className="panel"><h3>Commissioner Tools</h3><button className="secondary-button full" onClick={onExport}><Copy/> Export league backup</button><button className="secondary-button full" onClick={onInvite}><UserPlus/> Copy manager invite</button><button className="secondary-button full" onClick={onSyncPlayers}><RefreshCw/> Sync NBA players + ESPN headshots</button><p className="footnote">Player sync pulls NBA player stats and attaches ESPN athlete IDs for player photography.</p></section>
 </div>
 {commissioner&&<div className="settings-savebar"><div><b>Save league configuration</b><small>Changes apply to this league and its managers.</small></div><button className="primary-button" onClick={()=>{onSave({name,format,scoringMode:mode,settings:{...state.league.settings,teamCount:Number(teamCount),regularSeasonWeeks:Number(regularWeeks),tradeDeadlineWeek:Number(tradeDeadline),waiverMode,playoffTeams:Number(playoffs),faabBudget:Number(faab),draftType:draft,injuriesEnabled:injuries,tradeVeto:veto,botTeamsEnabled:botFill,botStrategy,scoring:score}});onTeam(team,initials(team));}}>Save Settings</button></div>}
 </>;
}
function Toggle({label,value,setValue,disabled}){return <div className="toggle-row"><b>{label}</b><button className={'toggle '+(value?'on':'')} disabled={disabled} onClick={()=>setValue(!value)}><i/></button></div>;}
function CreateModal({onClose,onCreate,busy,manager}){
 const [name,setName]=useState('Courtside Dynasty'),[team,setTeam]=useState('The Rim Runners'),[managerName,setManagerName]=useState(manager||'Manager'),[mode,setMode]=useState('real'),[format,setFormat]=useState('Dynasty'),[scoring,setScoring]=useState('points'),[draft,setDraft]=useState('snake'),[count,setCount]=useState(8),[mp,setMp]=useState('MyPlayer'),[position,setPosition]=useState('SG'),[height,setHeight]=useState('6 ft 5 in'),[archetype,setArchetype]=useState('Two-Way Shot Creator'),[physical,setPhysical]=useState(75),[shooting,setShooting]=useState(75),[play,setPlay]=useState(75),[defense,setDefense]=useState(75);
 const create=()=>onCreate({name,teamName:team,managerName,mode,format,scoringMode:scoring,myPlayer:{name:mp,position,height,archetype,ratings:{physical:Math.max(60,Math.min(85,physical)),shooting:Math.max(60,Math.min(85,shooting)),playmaking:Math.max(60,Math.min(85,play)),defense:Math.max(60,Math.min(85,defense))},overall:Math.min(79,Math.round((physical+shooting+play+defense)/4)),ppg:16+(shooting-70)*.15,rpg:4+(physical-70)*.08,apg:3+(play-70)*.1},settings:{teamCount:count,playoffTeams:4,draftType:draft,draftRounds:13,draftTimer:60,rosterSlots:SLOTS,scoring:SCORE,faabBudget:100,tradeVeto:true,injuriesEnabled:true}});
 return <Modal title="Create a League" subtitle="Choose the world, format, and scoring style." onClose={onClose}><div className="form-grid"><Field label="LEAGUE NAME"><input value={name} onChange={e=>setName(e.target.value)}/></Field><Field label="YOUR TEAM NAME"><input value={team} onChange={e=>setTeam(e.target.value)}/></Field><Field label="MANAGER NAME"><input value={managerName} onChange={e=>setManagerName(e.target.value)}/></Field><Field label="TEAM COUNT"><select value={count} onChange={e=>setCount(Number(e.target.value))}>{[4,6,8,10,12,14,16].map(n=><option key={n}>{n}</option>)}</select></Field></div><div className="form-section-title">LEAGUE MODE</div><div className="mode-choices"><button type="button" className={mode==='real'?'chosen':''} onClick={()=>setMode('real')}><Activity/><b>Real-Life Basketball</b><small>NBA profiles and simulated injuries.</small></button><button type="button" className={mode==='fictional'?'chosen':''} onClick={()=>setMode('fictional')}><Sparkles/><b>Fictional / MyCareer</b><small>Exactly one custom MyPlayer per manager.</small></button></div>{mode==='fictional'&&<div className="myplayer-box"><div className="form-section-title">YOUR MYPLAYER</div><div className="form-grid"><Field label="PLAYER NAME"><input value={mp} onChange={e=>setMp(e.target.value)}/></Field><Field label="POSITION"><select value={position} onChange={e=>setPosition(e.target.value)}>{['PG','SG','SF','PF','C'].map(p=><option key={p}>{p}</option>)}</select></Field><Field label="HEIGHT"><input value={height} onChange={e=>setHeight(e.target.value)}/></Field><Field label="ARCHETYPE"><select value={archetype} onChange={e=>setArchetype(e.target.value)}>{['Two-Way Shot Creator','3-Level Scorer','Floor General','Defensive Anchor','Slashing Playmaker','Stretch Big'].map(x=><option key={x}>{x}</option>)}</select></Field></div><div className="rating-grid">{[['Physicals',physical,setPhysical],['Shooting',shooting,setShooting],['Playmaking',play,setPlay],['Defense',defense,setDefense]].map(([l,v,set])=><label key={l}>{l}<b>{v}</b><input type="range" min="60" max="85" value={v} onChange={e=>set(Number(e.target.value))}/></label>)}</div></div>}<div className="form-grid"><Field label="LEAGUE FORMAT"><select value={format} onChange={e=>setFormat(e.target.value)}><option>Redraft</option><option>Keeper</option><option>Dynasty</option></select></Field><Field label="SCORING MODE"><select value={scoring} onChange={e=>setScoring(e.target.value)}><option value="points">Points</option><option value="lock_in">Lock-In</option><option value="game_pick">Game Pick</option></select></Field></div><Field label="DEFAULT DRAFT"><select value={draft} onChange={e=>setDraft(e.target.value)}><option value="snake">Snake</option><option value="linear">Linear</option><option value="auction">Auction</option></select></Field><button className="primary-button full" disabled={busy||!name.trim()||!team.trim()} onClick={create}>{busy?'Creating…':'Create League'} <ChevronRight/></button></Modal>;
}
function JoinModal({onClose,onJoin}){const [code,setCode]=useState(new URLSearchParams(location.search).get('invite')||''),[team,setTeam]=useState('New Team'),[name,setName]=useState('MyPlayer'),[position,setPosition]=useState('SG');return <Modal title="Join a League" subtitle="Enter the invite code from your commissioner." onClose={onClose}><Field label="INVITE CODE"><input value={code} onChange={e=>setCode(e.target.value.toUpperCase())}/></Field><Field label="TEAM NAME"><input value={team} onChange={e=>setTeam(e.target.value)}/></Field><Field label="MYPLAYER NAME (FICTIONAL)"><input value={name} onChange={e=>setName(e.target.value)}/></Field><Field label="MYPLAYER POSITION"><select value={position} onChange={e=>setPosition(e.target.value)}>{['PG','SG','SF','PF','C'].map(x=><option key={x}>{x}</option>)}</select></Field><button className="primary-button full" disabled={!code.trim()} onClick={()=>onJoin(code,team,{name,position,height:'6 ft 5 in',archetype:'Two-Way Shot Creator',ratings:{physical:75,shooting:75,playmaking:75,defense:75},overall:75})}>Join League</button></Modal>;}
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