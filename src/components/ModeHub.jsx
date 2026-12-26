import React from 'react';
import {Activity,ArrowRight,CalendarDays,ChevronRight,Coins,Lock,Plus,Shield,Trophy,Users,Zap} from 'lucide-react';

const futureModes=[
 {title:'MyGM',eyebrow:'FRONT OFFICE',text:'Owner goals, staff decisions, budgets, trades, and roster construction.',icon:Shield},
 {title:'Tournaments',eyebrow:'BRACKET PLAY',text:'Build custom cups, playoffs, and elimination events.',icon:Trophy},
];
export default function ModeHub({leagues=[],isDeveloper=false,onCreate,onJoin,onSelect,onMyNBA,onMyTeam,onMyCareer}){
 return <main className="cs-myleague-hub">
  <header className="cs-hub-heading">
   <div><div className="cs-eyebrow"><i/> MYLEAGUE · MAIN MENU</div><h1>CHOOSE YOUR<br/><em>DESTINATION.</em></h1><p>One basketball universe. Build it alone, or bring your league online.</p></div>
   <div className="cs-hub-mark"><span>CS<span>/</span></span><b>MYLEAGUE</b><small>30 TEAMS · ONE UNIVERSE</small></div>
  </header>
  <section className="cs-playable-modes">
   <button className="cs-mode-tile cs-mynba-tile" onClick={onMyNBA}>
    <div className="cs-tile-backdrop"><span className="cs-tile-court"/><span className="cs-tile-giant">NBA</span></div>
    <div className="cs-tile-top"><span>01 / FRANCHISE SIMULATION</span><b><i/> AVAILABLE</b></div>
    <div className="cs-tile-copy"><small>THE LEAGUE IS IN YOUR HANDS</small><h2>MyNBA</h2><p>Pick a team. Run the season. Make the moves. Build your legacy across years of NBA basketball.</p><strong>ENTER MYNBA <ArrowRight size={17}/></strong></div>
   </button>
   <button className="cs-mode-tile cs-wager-tile cs-mode-locked" type="button" disabled aria-disabled="true">
    <div className="cs-tile-backdrop"><span className="cs-tile-court"/><span className="cs-tile-giant">ODDS</span><div className="cs-wager-symbol"><Coins size={30}/></div></div>
    <div className="cs-tile-top"><span>02 / PREDICTION SIMULATION</span><b><Lock size={11}/> LOCKED</b></div>
    <div className="cs-tile-copy"><small>COMING SOON</small><h2>Wager Mode</h2><p>Prediction simulation and virtual-credit wagers will return in a future update.</p><strong>MODE LOCKED <Lock size={14}/></strong></div>
   </button>
   {isDeveloper&&<button className="cs-mode-tile cs-mycareer-tile" type="button" onClick={onMyCareer}><div className="cs-tile-backdrop"><span className="cs-tile-court"/><span className="cs-tile-giant">MC</span><div className="cs-myteam-symbol"><Zap size={30}/></div></div><div className="cs-tile-top"><span>04 / PLAYER JOURNEY</span><b><i/> DEV ACCESS</b></div><div className="cs-tile-copy"><small>DEVELOPER EARLY ACCESS</small><h2>MyCareer</h2><p>Create your player, build your game and begin a career in the COURTSIDE universe.</p><strong>ENTER MYCAREER <ArrowRight size={17}/></strong></div></button>}
{isDeveloper&&(
   <button className={'cs-mode-tile cs-myteam-tile '+(isDeveloper?'':'cs-mode-locked')} type="button" onClick={isDeveloper?onMyTeam:undefined} disabled={!isDeveloper}>
    <div className="cs-tile-backdrop"><span className="cs-tile-court"/><span className="cs-tile-giant">MT</span><div className="cs-myteam-symbol"><Users size={30}/></div></div>
    <div className="cs-tile-top"><span>03 / CARD COLLECTION</span><b>{isDeveloper?<><i/> DEV ACCESS</>:<><Lock size={11}/> LOCKED</>}</b></div>
    <div className="cs-tile-copy"><small>{isDeveloper?'DEVELOPER PREVIEW':'DEVELOPER ACCESS ONLY'}</small><h2>MyTeam</h2><p>Build a collection, create lineups, and take your squad into challenges. Early access is restricted to developers.</p><strong>{isDeveloper?'OPEN MYTEAM':'COMING SOON'} <ArrowRight size={17}/></strong></div>
   </button>
   )}
   <section className="cs-mode-tile cs-fantasy-tile">
    <div className="cs-tile-backdrop"><span className="cs-tile-court"/><span className="cs-tile-giant">FANTASY</span><div className="cs-fantasy-symbol"><Users size={30}/></div></div>
    <div className="cs-tile-top"><span>04 / MULTIPLAYER LEAGUE</span><b><i/> AVAILABLE</b></div>
    <div className="cs-tile-copy"><small>YOUR CREW · YOUR RULES</small><h2>Fantasy League</h2><p>Compete with friends. Draft NBA players, set lineups, make trades, work waivers, and track matchup odds.</p>
     <div className="cs-fantasy-actions"><button onClick={onCreate}><Plus size={15}/> CREATE LEAGUE</button><button onClick={onJoin}>JOIN WITH CODE <ChevronRight size={15}/></button></div>
    </div>
   </section>
  </section>
  <section className="cs-continue-section">
   <div className="cs-section-head"><div><small>FANTASY LEAGUE · ONLINE</small><h2>Continue your league</h2></div><button onClick={onJoin}>JOIN A LEAGUE <ArrowRight size={14}/></button></div>
   {leagues.length?<div className="cs-league-grid">{leagues.map(l=><button className="cs-league-card" key={l.id} onClick={()=>onSelect(l.id)}><span className="cs-league-logo">{String(l.name||'CL').split(/\s+/).map(x=>x[0]).join('').slice(0,3).toUpperCase()}</span><span><b>{l.name}</b><small>{l.format||'Fantasy'} · {l.role==='commissioner'?'Commissioner':'Manager'}</small></span><ChevronRight size={18}/></button>)}</div>:<div className="cs-no-leagues"><CalendarDays size={21}/><b>No fantasy leagues yet</b><span>Create a multiplayer league or join one with an invite code.</span></div>}
  </section>
  <section className="cs-future-section">
   <div className="cs-section-head"><div><small>MORE MODES · ON THE WAY</small><h2>Expand your universe</h2></div><span>{isDeveloper?'DEVELOPER PREVIEW':'PLANNED MODES'}</span></div>
   <div className="cs-future-grid">{futureModes.map(({title,eyebrow,text,icon:Icon},index)=><article className="cs-future-card" key={title}><div className="cs-future-icon"><Icon size={18}/></div><div><small>0{index+4} / {eyebrow}</small><b>{title}</b><p>{text}</p></div><span><Lock size={12}/> PLANNED</span></article>)}</div>
  </section>
  <footer className="cs-hub-footer"><Activity size={14}/> MyNBA is your local franchise universe. Wager Mode uses virtual credits only. Fantasy League is the connected multiplayer experience.</footer>
 </main>;
}
