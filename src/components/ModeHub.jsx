import React from 'react';
import {Activity,ArrowRight,ChevronRight,Lock,Plus,Shield,Users,Zap,Gamepad2,Trophy,Wallet} from 'lucide-react';

const modes = [
 {id:'fantasy',name:'Fantasy League',tag:'AVAILABLE',description:'Build your league, draft NBA players, make trades, manage lineups, and simulate your season.',icon:Trophy,active:true},
 {id:'mycareer',name:'MyCareer',tag:'COMING SOON',description:'Create a player, develop your game, and build a basketball career.',icon:Activity},
 {id:'myteam',name:'MyTeam',tag:'COMING SOON',description:'Collect players, build lineups, and compete through challenges.',icon:Gamepad2},
 {id:'wager',name:'Wager Mode',tag:'COMING SOON',description:'A separate prediction experience. Not available yet.',icon:Wallet},
];

export default function ModeHub({leagues=[],onCreate,onJoin,onSelect}) {
 return <div className="mode-hub">
  <div className="mode-hub-heading">
   <div><div className="eyebrow">COURTSIDE · GAME SELECT</div><h1>Choose your mode.</h1><p>One home for every way to play basketball.</p></div>
   <div className="mode-hub-mark"><Activity size={22}/><span>COURTSIDE</span></div>
  </div>
  <div className="mode-grid">
   {modes.map(({id,name,tag,description,icon:Icon,active})=><article className={'mode-card '+(active?'mode-card-active':'mode-card-locked')} key={id}>
    <div className="mode-card-top"><span className="mode-icon"><Icon size={22}/></span><span className={'mode-tag '+(active?'available':'locked')}>{active?<Zap size={12}/>:<Lock size={12}/>} {tag}</span></div>
    <div><h2>{name}</h2><p>{description}</p></div>
    {active?<div className="mode-actions"><button className="primary-button" onClick={onCreate}><Plus size={16}/> Create League</button><button className="secondary-button" onClick={onJoin}>Join League <ArrowRight size={15}/></button></div>:<div className="mode-locked-note"><Lock size={14}/> This mode is locked for now</div>}
   </article>)}
  </div>
  <section className="mode-leagues panel">
   <div className="panel-heading"><div><h3>Your leagues</h3><small>Jump back into a league you've already joined.</small></div><button className="secondary-button small" onClick={onJoin}>Join with code</button></div>
   {leagues.length?<div className="mode-league-list">{leagues.map(l=><button className="mode-league-row" key={l.id} onClick={()=>onSelect(l.id)}><span className="mode-league-mark">{String(l.name||'CL').split(/\\s+/).map(x=>x[0]).join('').slice(0,3).toUpperCase()}</span><span><b>{l.name}</b><small>{l.format||'Fantasy'} · {l.role==='commissioner'?'Commissioner':'Manager'}</small></span><ChevronRight size={17}/></button>)}</div>:<div className="mode-empty"><Users size={20}/><b>No leagues yet</b><span>Create a fantasy league or join one with an invite code.</span></div>}
  </section>
  <div className="mode-footnote"><Shield size={14}/> Fantasy League is the active Courtside experience. Other modes will unlock in future updates.</div>
 </div>;
}
