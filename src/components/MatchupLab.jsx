import React,{useMemo,useState} from 'react';
import {Activity,BarChart3,Play,RefreshCw,Shield,Target,Trophy} from 'lucide-react';
import {simulateMatchup1000} from '../lib/simulation';

const DEFAULT_SCORING={pts:1,reb:1.2,oreb:0,dreb:0,ast:1.5,stl:3,blk:3,tov:-1,doubleDouble:0,tripleDouble:0,tech:-1,flagrant:0,pf:0,fgm:0,fga:0,fgmiss:0,ftm:0,ftmiss:0,fta:0,three:0,threeAtt:0,threeMiss:0};
const fmt=value=>Number(value||0).toFixed(1);

export default function MatchupLab({state,meId}) {
 const [opponentId,setOpponentId]=useState('');
 const [result,setResult]=useState(null);
 const [running,setRunning]=useState(false);
 const [error,setError]=useState('');
 const opponents=(state.members||[]).filter(member=>member.userId!==meId);
 const opponent=opponents.find(member=>member.userId===opponentId)||opponents[0];
 const me=(state.members||[]).find(member=>member.userId===meId);
 const players=new Map((state.players||[]).map(player=>[player.id,player]));
 const rosterFor=ownerId=>(state.roster||[]).filter(row=>row.ownerId===ownerId&&!['BN','IR'].includes(row.slot)).map(row=>({...row,player:row.player||players.get(row.playerId)})).filter(row=>row.player).map(row=>({ownerId,position:row.slot,playerId:row.playerId,customPlayerId:row.customPlayerId||null,player:row.player}));
 const myEntries=rosterFor(meId),opEntries=rosterFor(opponent?.userId);
 const canRun=Boolean(opponent&&myEntries.length&&opEntries.length&&!running);

 function run() {
  if(!opponent)return;
  if(!myEntries.length||!opEntries.length){setError('Both teams need active lineup players before the simulation can run. Set your starters in My Team.');return;}
  setRunning(true);setError('');
  window.setTimeout(()=>{
   try {
    const next=simulateMatchup1000(myEntries,opEntries,state.league?.settings?.scoring||DEFAULT_SCORING,1000);
    setResult({...next,teamA:me?.teamName||'Your team',teamB:opponent.teamName});
   } catch(e) {setError(e.message||'The matchup simulation failed.');}
   finally {setRunning(false);}
  },20);
 }

 const favored=result?(result.teamAWinProbability>=result.teamBWinProbability?result.teamA:result.teamB):'';
 const margin=result?result.averageMargin:0;
 return <div className="matchup-lab">
  <div className="matchup-lab-hero"><div><div className="eyebrow">COURTSIDE SIM ENGINE</div><h1>Matchup Lab</h1><p>Run 1,000 simulated weeks to estimate how often your lineup wins.</p></div><div className="lab-mark"><Target size={26}/><span>1,000 RUNS</span></div></div>
  <section className="panel lab-setup">
   <div className="lab-team-pick"><span className="eyebrow">YOUR TEAM</span><strong>{me?.teamName||'Your team'}</strong><small>{myEntries.length} active lineup players</small></div>
   <div className="lab-vs">VS</div>
   <label className="lab-team-pick"><span className="eyebrow">OPPONENT</span><select value={opponent?.userId||''} onChange={e=>{setOpponentId(e.target.value);setResult(null);}}>{opponents.map(item=><option key={item.userId} value={item.userId}>{item.teamName}</option>)}</select><small>{opEntries.length} active lineup players</small></label>
   <button className="primary-button lab-run" onClick={run} disabled={!canRun}><Play size={16}/>{running?'Simulating 1,000 weeks…':'Run 1,000 simulations'}</button>
   {error&&<div className="form-error lab-error">{error}</div>}
  </section>
  {result?<>
   <section className="lab-result-hero panel">
    <div className="lab-result-title"><div><div className="eyebrow">PROJECTED WIN PROBABILITY</div><h2>{favored} is favored</h2><p>Based on 1,000 independent lineup simulations.</p></div><div className="lab-runs"><b>{result.runs.toLocaleString()}</b><span>SIMULATIONS</span></div></div>
    <div className="probability-bar"><div className="probability-a" style={{width:result.teamAWinProbability+'%'}}/><div className="probability-tie" style={{width:result.tieProbability+'%'}}/><div className="probability-b" style={{width:result.teamBWinProbability+'%'}}/></div>
    <div className="probability-labels"><div><b>{result.teamAWinProbability.toFixed(1)}%</b><span>{result.teamA}</span></div><div><b>{result.tieProbability.toFixed(1)}%</b><span>DRAW</span></div><div><b>{result.teamBWinProbability.toFixed(1)}%</b><span>{result.teamB}</span></div></div>
   </section>
   <div className="lab-stat-grid">
    <div className="stat-card"><div><span>AVG YOUR SCORE</span><Activity size={16}/></div><strong>{fmt(result.averageTeamA)}</strong><small>Fantasy points per week</small></div>
    <div className="stat-card"><div><span>AVG OPPONENT</span><BarChart3 size={16}/></div><strong>{fmt(result.averageTeamB)}</strong><small>Fantasy points per week</small></div>
    <div className="stat-card"><div><span>AVERAGE MARGIN</span><Target size={16}/></div><strong>{margin>0?'+':''}{fmt(margin)}</strong><small>{margin>=0?'Your projected edge':'Opponent projected edge'}</small></div>
    <div className="stat-card"><div><span>MEDIAN MARGIN</span><Trophy size={16}/></div><strong>{result.medianMargin>0?'+':''}{fmt(result.medianMargin)}</strong><small>50th percentile result</small></div>
   </div>
   <section className="panel lab-interpretation"><Shield size={18}/><div><b>What this means</b><p>{result.teamAWinProbability>result.teamBWinProbability?result.teamA+' wins in more simulated outcomes.':result.teamBWinProbability>result.teamAWinProbability?result.teamB+' wins in more simulated outcomes.':'The teams are evenly matched in this sample.'} This is a projection from player stat profiles and your league scoring settings, not a guarantee or live sportsbook line.</p></div><button className="secondary-button small" onClick={run} disabled={running}><RefreshCw size={14}/> Run again</button></section>
  </>:<div className="lab-empty"><Target size={25}/><b>Ready to simulate</b><span>Choose an opponent and run the matchup 1,000 times. The result estimates win probability, average score, and expected margin.</span></div>}
  <p className="lab-disclaimer">Monte Carlo estimate · Uses the active lineup and current scoring configuration. Results change when player inputs or lineups change.</p>
 </div>;
}
