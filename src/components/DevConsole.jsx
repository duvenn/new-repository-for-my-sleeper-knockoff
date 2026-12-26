import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {Activity,AlertTriangle,CheckCircle2,Code2,Database,HardDrive,Lock,RefreshCw,ShieldCheck,Smartphone,Users,Play,FlaskConical,Search,Server,Clock} from 'lucide-react';

const LABELS={
 profiles:'Profiles',leagues:'Fantasy leagues',league_members:'League memberships',players:'NBA player pool',
 myplayers:'Custom players',roster_entries:'Roster entries',drafts:'Draft rooms',draft_picks:'Draft picks',
 week_simulations:'Week simulations',player_game_stats:'Player game logs',injury_events:'Injury events',
 lock_ins:'Lock-ins',game_picks:'Game picks',matchups:'Matchups',trades:'Trades',
 trade_participants:'Trade participants',trade_assets:'Trade assets',trade_block:'Trade block',
 waiver_claims:'Waiver claims',league_messages:'League messages',league_activity:'League activity',
 future_draft_picks:'Future draft picks',auction_bids:'Auction bids',nba_injury_reports:'NBA injury feed',mynba_saves:'MyNBA cloud saves',myteam_saves:'MyTeam cloud saves',
 draft_queue:'Draft queues',courtside_events:'Courtside events'
};
export default function DevConsole({supabase,onLaunchTestLeague}){
 const [data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const [lastRefresh,setLastRefresh]=useState(null),[launching,setLaunching]=useState(false),[tableSearch,setTableSearch]=useState('');
 const load=useCallback(async()=>{
  if(!supabase){setError('Supabase is not configured.');setLoading(false);return;}
  setLoading(true);setError('');
  try{
   const {data:result,error:invokeError}=await supabase.functions.invoke('dev-console',{body:{action:'overview'}});
   if(invokeError){
    const status=invokeError.context?.status;
    let detail='';
    try{const payload=await invokeError.context?.clone?.().json();detail=payload?.detail||payload?.error||'';}catch{}
    setError(status?('Developer diagnostics returned HTTP '+status+'. '+(detail||'Check Edge Function health and the database RPC.')):(invokeError.message||'Could not load developer diagnostics.'));
    setData(null);
   }else{setData(result);setLastRefresh(new Date());}
  }catch(error){
   setError(error instanceof Error?error.message:'Could not reach developer diagnostics.');
   setData(null);
  }finally{setLoading(false);}
 },[supabase]);
 useEffect(()=>{load();},[load]);
 async function launchTest(){setLaunching(true);try{await onLaunchTestLeague();}finally{setLaunching(false);}}
 const counts=data?.counts||{};
 const total=Object.entries(counts).reduce((sum,[key,value])=>sum+(key==='players'||key==='nba_injury_reports'?0:Number(value||0)),0);
 const rows=useMemo(()=>Object.entries(counts).filter(([key])=>key!=='players'&&key!=='nba_injury_reports').sort((a,b)=>Number(b[1])-Number(a[1])),[counts]);
 const filteredRows=useMemo(()=>rows.filter(([key])=>(LABELS[key]||key).toLowerCase().includes(tableSearch.trim().toLowerCase())),[rows,tableSearch]);
 return <div className="cs-dev-page">
  <header className="cs-dev-header"><div><div className="cs-eyebrow"><i/> RESTRICTED ACCESS · OWNER ONLY</div><h1>DEVELOPER<br/><em>CONTROL ROOM.</em></h1><p>System diagnostics, database overview, and guarded maintenance controls.</p></div><div className="cs-dev-stamp"><Code2 size={22}/><b>DEV MODE</b><small>OWNER ACCESS</small><span><ShieldCheck size={12}/> VERIFIED SESSION</span></div></header>
  <div className="cs-dev-toolbar"><div><span className="cs-dev-pulse"/><b>{loading?'Checking systems':'Developer session active'}</b><small>{lastRefresh?'Last check '+lastRefresh.toLocaleTimeString():'Diagnostics not loaded'}</small></div><button onClick={load} disabled={loading}><RefreshCw size={15} className={loading?'cs-spin':''}/> REFRESH SYSTEMS</button></div>
  {error&&<div className="cs-dev-error"><AlertTriangle size={17}/><span>{error}</span></div>}
  {!!data?.tableErrors?.length&&<div className="cs-dev-error"><AlertTriangle size={17}/><span>Some database tables could not be read: {data.tableErrors.map(item=>item.table).join(', ')}. Other counts are still available.</span></div>}
  <div className="cs-dev-stat-grid">
   <article><span><Database size={16}/> DATABASE ROWS</span><b>{loading?'—':total.toLocaleString()}</b><small>Application data excluding reference player pool</small></article>
   <article><span><Users size={16}/> FANTASY LEAGUES</span><b>{loading?'—':Number(counts.leagues||0).toLocaleString()}</b><small>All leagues in the connected project</small></article>
   <article><span><Activity size={16}/> NBA PLAYER POOL</span><b>{loading?'—':Number(counts.players||0).toLocaleString()}</b><small>Reference data preserved during user resets</small></article>
   <article><span><HardDrive size={16}/> MYNBA SAVES</span><b>{loading?'—':Number(counts.mynba_saves||0).toLocaleString()}</b><small>Cloud-backed franchise universes</small></article>
  </div>
  <section className="cs-dev-panel cs-dev-test-panel"><div className="cs-dev-panel-head"><div><small>SAFE SANDBOX · NO DATABASE WRITES</small><h2>Test league</h2></div><span><FlaskConical size={14}/> EPHEMERAL</span></div><p>Launch a fully playable sample fantasy league with demo managers and rosters. Changes stay in memory only and disappear when you exit the test session or reload.</p><div className="cs-dev-test-details"><span>8 sample managers</span><span>Pre-filled NBA rosters</span><span>Draft + matchups sandbox</span><span>Never saved to Supabase or local storage</span></div><button className="cs-dev-test-launch" onClick={launchTest} disabled={launching}><Play size={15}/> {launching?'LOADING NBA PLAYER POOL…':'LAUNCH UNSAVED TEST LEAGUE'}</button></section>
  <section className="cs-dev-panel cs-dev-diagnostics"><div className="cs-dev-panel-head"><div><small>LIVE SYSTEM CHECK</small><h2>Service health</h2></div><span>{data?.systemStatus?.database==='online'?'ALL SYSTEMS RESPONDING':'WAITING FOR DATA'}</span></div>
   <div className="cs-dev-health-grid">
    <article><span><Database size={15}/> DATABASE</span><b className={data?.systemStatus?.database==='online'?'is-online':'is-waiting'}>{loading?'CHECKING':data?.systemStatus?.database==='online'?'CONNECTED':'NO DATA'}</b><small>Single-call inventory RPC</small></article>
    <article><span><Server size={15}/> NBA PLAYER CATALOG</span><b className={data?.systemStatus?.playerCatalog==='ready'?'is-online':'is-waiting'}>{loading?'CHECKING':data?.systemStatus?.playerCatalog==='ready'?'READY':'EMPTY'}</b><small>{Number(counts.players||0).toLocaleString()} player records</small></article>
    <article><span><ShieldCheck size={15}/> MYNBA CLOUD</span><b className={data?.systemStatus?.mynbaCloud==='online'?'is-online':'is-waiting'}>{loading?'CHECKING':data?.systemStatus?.mynbaCloud==='online'?'CONNECTED':'UNKNOWN'}</b><small>{Number(counts.mynba_saves||0).toLocaleString()} saved franchises</small></article>
    <article><span><Users size={15}/> MYTEAM CLOUD</span><b className={data?.systemStatus?.myteamCloud==='online'?'is-online':'is-waiting'}>{loading?'CHECKING':data?.systemStatus?.myteamCloud==='online'?'CONNECTED':'UNKNOWN'}</b><small>{Number(counts.myteam_saves||0).toLocaleString()} developer collections</small></article>
   </div>
   <div className="cs-dev-diagnostics-foot"><span><Clock size={13}/> {data?.generatedAt?'DB snapshot '+new Date(data.generatedAt).toLocaleTimeString():'No snapshot yet'}</span><b>{loading?'—':Number(data?.elapsedMs||0).toLocaleString()+' ms · one RPC'}</b></div>
  </section>
  <section className="cs-dev-panel"><div className="cs-dev-panel-head"><div><small>DATABASE INSPECTOR</small><h2>Data inventory</h2></div><span>{loading?'SYNCING':filteredRows.length+'/'+Object.keys(counts).length+' TABLES'}</span></div>
   <label className="cs-dev-table-search"><Search size={14}/><input value={tableSearch} onChange={e=>setTableSearch(e.target.value)} placeholder="Filter database tables"/></label>
   <div className="cs-dev-data-grid">{filteredRows.map(([key,value])=><div className="cs-dev-data-row" key={key}><span>{LABELS[key]||key.replaceAll('_',' ')}</span><b>{loading?'—':Number(value||0).toLocaleString()}</b></div>)}</div>
   {!filteredRows.length&&<p>No database tables match that filter.</p>}
  </section>
  <section className="cs-dev-panel"><div className="cs-dev-panel-head"><div><small>MYNBA CLOUD DATA</small><h2>Saved franchises</h2></div><span>{(data?.mynbaSaves||[]).length} RECENT</span></div>{data?.mynbaSaves?.length?<div className="cs-dev-data-grid">{data.mynbaSaves.map((save,index)=><div className="cs-dev-data-row" key={save.id||index}><span><b>{save.franchise}</b> · Season {save.season}-{String(Number(save.season)+1).slice(-2)} · Day {save.day}<small>Owner {String(save.user_id||'').slice(0,8)} · {Number(save.games_simulated||0).toLocaleString()} games simulated</small></span><b>{save.updated_at?new Date(save.updated_at).toLocaleString():'—'}</b></div>)}</div>:<p>No cloud franchise saves yet. Open MyNBA while signed in once to migrate this device's existing franchise save.</p>}</section>
  <section className="cs-dev-panel cs-dev-myteam-saves"><div className="cs-dev-panel-head"><div><small>MYTEAM CLOUD DATA</small><h2>Developer collections</h2></div><span>{(data?.myteamSaves||[]).length} RECENT</span></div>{data?.myteamSaves?.length?<div className="cs-dev-data-grid">{data.myteamSaves.map((save,index)=><div className="cs-dev-data-row" key={save.id||index}><span>Owner {String(save.user_id||'').slice(0,8)}<small>Persistent MyTeam collection · Main save</small></span><b>{save.updated_at?new Date(save.updated_at).toLocaleString():'—'}</b></div>)}</div>:<p>No MyTeam cloud collections have been created yet.</p>}</section>
  <section className="cs-dev-panel cs-dev-reset-panel"><div className="cs-dev-panel-head"><div><small>MAINTENANCE · DESTRUCTIVE</small><h2>Global user-data reset</h2></div><span className="cs-dev-lock"><Lock size={12}/> LOCKED</span></div>
   <div className="cs-dev-reset-warning"><AlertTriangle size={18}/><p>This reset is designed to clear every Fantasy League, membership, roster, draft, trade, matchup, message, custom player, and associated history across the project.</p></div>
   <div className="cs-dev-preserve"><b><CheckCircle2 size={15}/> Preserved by design</b><span>Sign-in accounts and sessions</span><span>The 1,073-player NBA reference pool and NBA data feeds</span></div>
   <div className="cs-dev-reset-foot"><span>The destructive action remains locked until the owner explicitly confirms the global reset scope in ChatGPT.</span><button disabled><Lock size={14}/> RESET DATABASE</button></div>
  </section>
  <footer className="cs-dev-footer"><ShieldCheck size={14}/> Developer access is checked against trusted account metadata. Test league data is isolated and never persisted.</footer>
 </div>;
}
