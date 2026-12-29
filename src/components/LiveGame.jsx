import React,{useEffect,useMemo,useState} from 'react';
import {ArrowRight,FastForward,Gamepad2,Tv,ListOrdered,Pause,Play,BarChart3,Trophy,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {teamInfo,teamLogo} from '../lib/mynba.js';
import {holdMusic} from '../lib/introSong.js';

const periodLabel=n=>n>4?'OT'+(n>5?n-4:''):'Q'+n;
const nickname=abbr=>{const name=teamInfo(abbr)[1];return name.endsWith('Trail Blazers')?'Trail Blazers':name.split(' ').pop();};
const hash=text=>[...String(text)].reduce((sum,char)=>Math.imul(sum^char.charCodeAt(0),2654435761)>>>0,7);

// Where the play happened, in the court's 940 x 500 space: ten units to the foot. Home attacks right.
function spotFor(play){
 if(!play)return {x:470,y:250};
 const seed=hash(play.id),a=(seed%997)/997,b=((seed>>>10)%991)/991,home=(play.hoop||play.team)==='home';let [x,y]=play.at||[0,0];
 if(!play.at){if(['reb','oreb','out'].includes(play.k)){x=25+(a-.5)*17;y=3.5+b*8;}else if(play.k==='steal'||play.k==='tov'){x=6+a*38;y=16+b*22;}else if(play.points===3){const t=(.1+a*.8)*Math.PI;x=25+Math.cos(t)*25;y=5+Math.sin(t)*25;}else{x=10+a*30;y=4+b*15;}}
 return {x:home?940-y*10:y*10,y:home?x*10:500-x*10};
}
const MARK={reb:'Rebound',oreb:'Second chance',steal:'Steal',block:'Block',tov:'Turnover'};
function Court({play,trail,photo}){
 const spot=spotFor(play),shot=play&&(play.k==='shot'||!play.k),rim=play&&(play.hoop||play.team)==='home'?887:53;
 return <svg className="lg-court" viewBox="0 0 940 500" role="img" aria-label="Basketball court showing the last play">
  <g className="lg-court-lines">
   <rect x="4" y="4" width="932" height="492" rx="6"/><path d="M470 4V496"/><circle cx="470" cy="250" r="60"/>
   <path d="M4 30H140A238 238 0 0 1 140 470H4"/><path d="M936 30H800A238 238 0 0 0 800 470H936"/>
   <rect x="4" y="170" width="190" height="160"/><rect x="746" y="170" width="190" height="160"/>
   <circle cx="194" cy="250" r="60"/><circle cx="746" cy="250" r="60"/>
   <path className="lg-rim" d="M40 220V280M900 220V280"/><circle className="lg-rim" cx="53" cy="250" r="9"/><circle className="lg-rim" cx="887" cy="250" r="9"/>
  </g>
  {trail.map((item,i)=>{const at=spotFor(item),dim={opacity:.25+.75*(i+1)/trail.length};return item.points||item.made?<circle key={item.id} className="lg-make" style={dim} cx={at.x} cy={at.y} r="9"/>:<path key={item.id} className="lg-miss" style={dim} d={`M${at.x-7} ${at.y-7}l14 14m0-14l-14 14`}/>;})}
  {shot&&<path key={'arc'+play.id} className={'lg-arc '+(play.points?'made':'')} d={`M${spot.x} ${spot.y}Q${(spot.x+rim)/2} ${Math.min(spot.y,250)-Math.abs(spot.x-rim)*.28-30} ${rim} 250`}/>}
  {play&&<g key={play.id} className={'lg-ball '+(play.points?'made':'')} style={{transform:`translate(${spot.x}px,${spot.y}px)`}}><circle className="lg-ball-ring" r="26"/>{photo?<g className="lg-face"><circle r="34"/><svg x="-34" y="-34" width="68" height="68" viewBox="0 0 76 76"><defs><clipPath id="lgFace"><circle cx="38" cy="38" r="35"/></clipPath></defs><image href={photo} x="-14" y="3" width="104" height="76" preserveAspectRatio="xMidYMin meet" clipPath="url(#lgFace)"/></svg></g>:<circle className="lg-ball-core" r="13"/>}{MARK[play.k]&&<text className="lg-tag" y={spot.y>430?-46:62} textAnchor="middle">{MARK[play.k]}</text>}</g>}
 </svg>;
}
function TeamScore({abbr,score,leading,record}){
 return <div className={'lg-team'+(leading?' leading':'')}>
  <img src={teamLogo(abbr)} alt="" onError={event=>{event.currentTarget.style.visibility='hidden';}}/>
  <span><b>{nickname(abbr)}</b>{record&&<small>{record}</small>}</span>
  <strong>{score}</strong>
 </div>;
}
function BoxScore({abbr,players,photoFor}){
 return <div className="lg-box"><table>
  <thead><tr><th scope="col">{nickname(abbr)}</th><th scope="col">MIN</th><th scope="col">PTS</th><th scope="col">REB</th><th scope="col">AST</th><th scope="col">STL</th><th scope="col">BLK</th><th scope="col">FG</th></tr></thead>
  <tbody>{(players||[]).map(player=><tr key={player.id}><th scope="row"><CardPhoto url={photoFor(player.id)} name={player.name}/><b>{player.name}</b><small>{player.position}</small></th><td>{Math.round(player.minutes||0)}</td><td className="lg-points">{player.pts}</td><td>{player.reb}</td><td>{player.ast}</td><td>{player.stl??0}</td><td>{player.blk??0}</td><td>{player.fga===undefined?'–':player.fgm+'/'+player.fga}</td></tr>)}</tbody>
 </table></div>;
}

export default function LiveGame({game,index,playing,speed,records={},photoFor=()=>null,onTogglePlay,onSpeed,onSkip,onClose,onTakeOver,onCourt,when}){
 const plays=game.playByPlay||[],total=plays.length,final=index>=total;
 useEffect(()=>holdMusic(),[]);
 const [view,setView]=useState('box'),[boxTeam,setBoxTeam]=useState('home');
 const shown=useMemo(()=>plays.slice(0,index),[plays,index]);
 const last=shown[shown.length-1]||null;
 const home=final?game.homeScore:last?.homeScore||0,away=final?game.awayScore:last?.awayScore||0;
 const period=last?.quarter||1;
 const periods=useMemo(()=>{
  const count=Math.max(4,final?(game.quarterScores?.home?.length||4):period);
  if(final&&game.quarterScores)return Array.from({length:count},(_,i)=>({away:game.quarterScores.away?.[i]??0,home:game.quarterScores.home?.[i]??0}));
  const rows=Array.from({length:count},()=>({away:0,home:0}));
  shown.forEach(play=>{rows[play.quarter-1][play.team]+=play.points||0;});
  return rows;
 },[shown,final,game,period]);
 const scorers=useMemo(()=>{
  if(final)return ['away','home'].map(side=>[...(game[side+'Players']||[])].sort((a,b)=>b.pts-a.pts)[0]).map(player=>player&&{id:player.id,name:player.name,pts:player.pts});
  return ['away','home'].map(side=>{
   const tally=new Map();
   shown.forEach(play=>{if(play.team===side&&play.points)tally.set(play.playerId,{id:play.playerId,name:play.player,pts:(tally.get(play.playerId)?.pts||0)+play.points});});
   return [...tally.values()].sort((a,b)=>b.pts-a.pts)[0]||null;
  });
 },[shown,final,game]);
 const winner=game.homeScore>game.awayScore?game.home:game.away;
 const showBox=final&&(view==='box'||!total);
 return <Overlay className={'lg-screen'+(final?' is-final':'')} onClose={onClose} label={'Game: '+teamInfo(game.away)[1]+' at '+teamInfo(game.home)[1]}>
  <header className="lg-bar">
   <span className={'lg-status'+(final?' final':'')}><i/>{final?'FINAL':playing?'LIVE SIM':'PAUSED'}</span>
   <span className="lg-context">{when||(game.phase==='playoffs'?'Playoffs':'Day '+game.day)+' · '+game.season+'-'+String(game.season+1).slice(-2)}</span>
   <button type="button" onClick={onClose}><X size={17}/>{final?'Close':'Exit and keep result'}</button>
  </header>
  <section className="lg-scoreboard">
   <TeamScore abbr={game.away} score={away} leading={away>home} record={records[game.away]}/>
   <div className="lg-clock"><b>{final?'Final':last?last.clock:'12:00'}</b>{(!final||periods.length>4)&&<span>{periodLabel(final?periods.length:period)}</span>}</div>
   <TeamScore abbr={game.home} score={home} leading={home>away} record={records[game.home]}/>
  </section>
  <main className="lg-main">
   <div className="lg-stage">
    {final&&<div className="lg-winner"><Trophy size={22}/><span><b>{teamInfo(winner)[1]} win</b><small>By {Math.abs(game.homeScore-game.awayScore)} · result saved to your league</small></span></div>}
    {!final&&<><div className="lg-floor"><Court play={last} photo={last?photoFor(last.playerId):null} trail={shown.slice(0,-1).filter(p=>(p.k==='shot'||!p.k||p.k==='block')&&p.quarter===period).slice(-28)}/></div>
    <div className="lg-call" aria-live="off">{last&&<CardPhoto key={'face-'+last.id} url={photoFor(last.playerId)} name={last.player}/>}<div>
     <small>{last?teamInfo(last.team==='home'?game.home:game.away)[1]:'Opening tip'}</small>
     <p key={last?.id||'tip'}>{last?.text||'The teams are lining up for the tip.'}</p>
    </div>{last?.points?<strong key={'points-'+last.id}>+{last.points}</strong>:null}</div></>}
    <table className="lg-line"><thead><tr><th scope="col">Team</th>{periods.map((_,i)=><th scope="col" key={i}>{periodLabel(i+1)}</th>)}<th scope="col">T</th></tr></thead>
     <tbody>{[['away',game.away,away],['home',game.home,home]].map(([side,abbr,score])=><tr key={side}><th scope="row">{abbr}</th>{periods.map((row,i)=><td key={i}>{!final&&i+1>period?'–':row[side]}</td>)}<td className="lg-total">{score}</td></tr>)}</tbody></table>
   </div>
   <aside className="lg-side">
    <div className="lg-leaders">{scorers.map((player,i)=><div key={i}>{player&&<CardPhoto url={photoFor(player.id)} name={player.name}/>}<small>{i?game.home:game.away} top scorer</small><b>{player?.name||'No points yet'}</b><strong>{player?.pts??0}</strong></div>)}</div>
    {final&&!!total&&<div className="ui-seg lg-views"><button type="button" className={!showBox?'active':''} onClick={()=>setView('plays')}><ListOrdered size={15}/> Plays</button><button type="button" className={showBox?'active':''} onClick={()=>setView('box')}><BarChart3 size={15}/> Box score</button></div>}
    {showBox?<><div className="ui-seg lg-views">{['away','home'].map(side=><button type="button" key={side} className={boxTeam===side?'active':''} onClick={()=>setBoxTeam(side)}>{nickname(game[side])}</button>)}</div><BoxScore photoFor={photoFor} abbr={game[boxTeam]} players={game[boxTeam+'Players']}/></>
     :<ol className="lg-feed">{shown.slice(-40).reverse().map(play=><li key={play.id} className={(play.points?'scored':'')+(play.k?' k-'+play.k:'')}>
      <CardPhoto url={photoFor(play.playerId)} name={play.player}/>
      <p>{play.text}<small>{play.team==='home'?game.home:game.away} · {periodLabel(play.quarter)} · {play.clock}</small></p>
      {play.points?<strong>{play.awayScore}-{play.homeScore}</strong>:<i/>}
     </li>)}{!shown.length&&<li className="lg-feed-empty">Plays show up here as they happen.</li>}</ol>}
   </aside>
  </main>
  {!final&&(onCourt||onTakeOver)&&<div className="lg-jump">{onCourt&&<button type="button" className="lg-watch" onClick={onCourt}><Tv size={22}/><span><b>Watch in 3D</b><small>The players play the rest for real, and it counts</small></span></button>}{onTakeOver&&<button type="button" className="lg-take" data-sfx="whistle" onClick={onTakeOver}><Gamepad2 size={24}/><span><b>{index?'Take over':'Play it'}</b><small>{period>=4?'Finish this game yourself':'Play from here. You can always sim the rest'}</small></span></button>}</div>}
  <footer className="lg-controls">
   {total>0&&<div className="lg-progress" aria-hidden="true"><i style={{width:Math.min(100,index/total*100)+'%'}}/></div>}
   {final?<button type="button" className="ui-btn lg-continue" onClick={onClose}>Continue <ArrowRight size={18}/></button>
    :<><button type="button" className="ui-btn lg-play" onClick={onTogglePlay}>{playing?<Pause size={18}/>:<Play size={18}/>}{playing?'Pause':'Resume'}</button>
     <div className="ui-seg lg-speed" role="group" aria-label="Simulation speed">{[1,2,4].map(value=><button type="button" key={value} className={speed===value?'active':''} aria-pressed={speed===value} onClick={()=>onSpeed(value)}>{value}x</button>)}</div>
     <button type="button" className="ui-btn ghost lg-skip" onClick={onSkip}><FastForward size={18}/> Skip to final</button></>}
  </footer>
 </Overlay>;
}
