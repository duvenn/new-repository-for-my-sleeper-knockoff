import React,{useEffect,useMemo,useState} from 'react';
import {teamLogo} from '../lib/mynba.js';
import {ago,gameDay,isOut} from '../lib/nbaFeed.js';

const hide=event=>{event.currentTarget.style.display='none';};
const LEAD=[['ppg','Points'],['rpg','Rebounds'],['apg','Assists'],['spg','Steals'],['bpg','Blocks']];
const clockOf=iso=>new Date(iso).toLocaleTimeString([],{hour:'numeric',minute:'2-digit'});
export const headline=game=>game.state==='pre'?game.away+' at '+game.home+', '+clockOf(game.starts_at):game.away+' '+game.away_score+', '+game.home+' '+game.home_score+' ('+(game.state==='in'?'live, ':'')+game.detail+')';
export default function NbaToday({nba,players=[]}){
 const [tab,setTab]=useState('scores'),[day,setDay]=useState(null),[stat,setStat]=useState('ppg'),[all,setAll]=useState(false);
 const today=gameDay(new Date().toISOString()),days=useMemo(()=>[...new Set(nba.games.map(game=>gameDay(game.starts_at)))],[nba.games]);
 useEffect(()=>{if(day&&!days.includes(day))setDay(null);},[days,day]);
 const shownDay=day||(days.includes(today)?today:days.filter(d=>d<today).at(-1)||days[0]);
 const games=nba.games.filter(game=>gameDay(game.starts_at)===shownDay);
 const label=value=>value===today?'Today':new Date(value+'T12:00:00').toLocaleDateString([],{weekday:'short',month:'short',day:'numeric'});
 const hurt=useMemo(()=>players.filter(p=>p.injuryStatus&&p.injuryStatus!=='Healthy'&&p.team!=='FA').sort((a,b)=>Number(isOut(b.injuryStatus))-Number(isOut(a.injuryStatus))||b.overall-a.overall),[players]);
 const real=useMemo(()=>players.filter(p=>p.stats?.statsAvailable&&p.stats.statsSeason&&!p.stats.fromLastSeason&&p.stats.gamesPlayed>=5&&p.stats.gamesPlayed<=82),[players]);
 const lead=[...real].sort((a,b)=>(b.stats[stat]||0)-(a.stats[stat]||0)).slice(0,5);
 const feed=nba.feeds[{scores:'scores',injuries:'injuries',leaders:'stats'}[tab]];
 return <section className="hub-today"><header className="ui-head"><h2>Around the NBA</h2><small>{feed?.ok_at?'Updated '+ago(feed.ok_at):''}</small></header>
  <div className="ui-seg">{[['scores','Scores'],['injuries','Injuries'],['leaders','Leaders']].map(([id,name])=><button type="button" key={id} className={tab===id?'active':''} aria-pressed={tab===id} onClick={()=>setTab(id)}>{name}</button>)}</div>
  {tab==='scores'&&<>{days.length>1&&<nav className="nba-days" aria-label="Day">{days.slice(-4).map(d=><button type="button" key={d} className={d===shownDay?'on':''} onClick={()=>setDay(d)}>{label(d)}</button>)}</nav>}
   {games.length?<div className="nba-games">{games.map(game=><article key={game.id} className={'is-'+game.state}>{['away','home'].map(side=>{const mine=game[side+'_score'],other=game[side==='home'?'away_score':'home_score'];return <div key={side} className={game.state==='post'&&mine<other?'lost':''}><img src={teamLogo(game[side])} alt="" onError={hide}/><b>{game[side]}</b><small>{game[side+'_record']}</small><strong>{mine??''}</strong></div>;})}<p>{game.state==='pre'?clockOf(game.starts_at):game.state==='in'?<><i/>{game.detail}</>:game.detail}</p></article>)}</div>
   :<p className="nba-none">{nba.error||(nba.loaded?'No games loaded yet.':'Loading scores…')}</p>}</>}
  {tab==='injuries'&&(hurt.length?<><ul className="nba-list">{hurt.slice(0,all?200:6).map(p=><li key={p.id}><img src={p.headshotUrl||teamLogo(p.team)} alt="" loading="lazy" onError={hide}/><span><b>{p.name}</b><small>{p.team} · {p.position}</small></span><em className={isOut(p.injuryStatus)?'out':''}>{p.injuryStatus.toLowerCase().replace(/^./,c=>c.toUpperCase())}</em></li>)}</ul>{hurt.length>6&&<button type="button" className="nba-more" onClick={()=>setAll(!all)}>{all?'Show fewer':'Show all '+hurt.length}</button>}</>:<p className="nba-none">{feed?.ok_at?'Nobody is listed right now.':'The injury report has not loaded yet.'}</p>)}
  {tab==='leaders'&&<><nav className="nba-days" aria-label="Stat">{LEAD.map(([id,name])=><button type="button" key={id} className={id===stat?'on':''} onClick={()=>setStat(id)}>{name}</button>)}</nav>
   {lead.length?<ul className="nba-list">{lead.map((p,i)=><li key={p.id}><i>{i+1}</i><img src={p.headshotUrl||teamLogo(p.team)} alt="" loading="lazy" onError={hide}/><span><b>{p.name}</b><small>{p.team} · {p.stats.gamesPlayed} games</small></span><strong>{Number(p.stats[stat]).toFixed(1)}</strong></li>)}</ul>:<p className="nba-none">This season’s stats have not loaded yet.</p>}</>}
 </section>;
}
