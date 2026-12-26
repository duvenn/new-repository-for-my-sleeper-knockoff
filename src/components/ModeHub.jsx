import React from 'react';
import {Activity,ArrowRight,CalendarDays,ChevronRight,Gamepad2,Lock,Plus,Shield,Target,Trophy,Users,Zap} from 'lucide-react';

const upcoming = [
 {name:'MyWNBA',description:'Build a women’s basketball franchise and guide a full league season.',icon:Target},
 {name:'MyGM',description:'Take over the front office with goals, owner expectations, and roster decisions.',icon:Shield},
 {name:'Tournaments',description:'Create custom brackets, playoff runs, and elimination events.',icon:Trophy},
 {name:'Play Now',description:'Jump into a single matchup with quick simulation options.',icon:Gamepad2}
];

export default function ModeHub({leagues=[],onCreate,onJoin,onSelect,onMyNBA}) {
 return <div className="mode-hub myleague-hub">
  <header className="myleague-hub-heading">
   <div><div className="eyebrow">COURTSIDE · MYLEAGUE</div><h1>ONE UNIVERSE.<br/><em>TWO WAYS TO PLAY.</em></h1><p>Choose how you want to control the basketball world. Your NBA universe starts here.</p></div>
   <div className="myleague-hub-stamp"><Activity size={21}/><b>MYLEAGUE</b><small>THE GAME IS YOURS</small><span>30 NBA TEAMS</span></div>
  </header>
  <section className="myleague-play-grid" aria-label="MyLEAGUE modes">
   <button className="myleague-mode-card myleague-mynba-card" onClick={onMyNBA}>
    <span className="myleague-card-top"><span>01 / SINGLE PLAYER</span><span className="myleague-available"><i/> AVAILABLE</span></span>
    <div className="myleague-card-art myleague-art-nba"><span className="myleague-court-circle"/><span className="myleague-art-word">NBA</span></div>
    <div className="myleague-card-copy"><small>FRANCHISE SIMULATION</small><h2>MyNBA</h2><p>Take control of a franchise. Simulate the league, manage your roster, make moves, draft the next stars, and build a dynasty.</p><span className="myleague-card-cta">START A FRANCHISE <ArrowRight size={16}/></span></div>
   </button>
   <section className="myleague-mode-card myleague-fantasy-card">
    <div className="myleague-card-top"><span>02 / MULTIPLAYER</span><span className="myleague-available"><i/> AVAILABLE</span></div>
    <div className="myleague-card-art myleague-art-fantasy"><span className="myleague-court-circle"/><span className="myleague-art-word">FANTASY</span><div className="myleague-player-mark"><Users size={27}/></div></div>
    <div className="myleague-card-copy"><small>ONLINE LEAGUE EXPERIENCE</small><h2>Fantasy League</h2><p>Play with your friends. Draft NBA players, manage rosters, set lineups, make trades, use waivers, and follow matchup odds.</p>
     <div className="myleague-fantasy-actions"><button className="myleague-card-cta" onClick={onCreate}><Plus size={15}/> CREATE LEAGUE</button><button className="myleague-join" onClick={onJoin}>JOIN WITH CODE <ChevronRight size={15}/></button></div>
    </div>
   </section>
  </section>
  <section className="myleague-upcoming">
   <div className="myleague-section-heading"><div><small>EXPANDING THE UNIVERSE</small><h2>More modes are on the way</h2></div><span>IN DEVELOPMENT</span></div>
   <div className="myleague-upcoming-grid">{upcoming.map(({name,description,icon:Icon})=><article className="myleague-upcoming-card" key={name}><span><Icon size={17}/></span><div><b>{name}</b><p>{description}</p></div><small><Lock size={11}/> PLANNED</small></article>)}</div>
  </section>
  <section className="myleague-continue">
   <div className="myleague-section-heading"><div><small>FANTASY LEAGUE · MULTIPLAYER</small><h2>Continue your league</h2></div><button className="myleague-text-action" onClick={onJoin}>JOIN WITH CODE <ArrowRight size={14}/></button></div>
   {leagues.length?<div className="myleague-league-list">{leagues.map(l=><button className="myleague-league-row" key={l.id} onClick={()=>onSelect(l.id)}><span className="myleague-league-mark">{String(l.name||'CL').split(/\s+/).map(x=>x[0]).join('').slice(0,3).toUpperCase()}</span><span><b>{l.name}</b><small>{l.format||'Fantasy'} · {l.role==='commissioner'?'Commissioner':'Manager'}</small></span><ChevronRight size={18}/></button>)}</div>:<div className="myleague-no-leagues"><CalendarDays size={20}/><b>No active fantasy leagues</b><span>Create a new league or join one with an invite code. Your multiplayer leagues will show up here.</span></div>}
  </section>
  <div className="myleague-footnote"><Shield size={14}/> MyNBA saves as a local NBA universe on this device. Fantasy League is the online multiplayer mode.</div>
 </div>;
}
