import React from 'react';
import {Activity,ArrowRight,ChevronRight,Gamepad2,LogIn,Lock,Plus,ShieldCheck,Trophy,Users,Zap} from 'lucide-react';

const featured=[
 {id:'mynba',title:'MyNBA',tag:'SINGLE PLAYER',description:'Take control of a franchise. Build a roster, run a season, and shape the league.',icon:Trophy},
 {id:'fantasy',title:'Fantasy League',tag:'MULTIPLAYER',description:'Create a league with friends. Draft, trade, manage lineups, and compete weekly.',icon:Users}
];
const future=[
 {title:'MyGM',label:'FRONT OFFICE',icon:Activity},
 {title:'MyWNBA',label:'WOMEN’S BASKETBALL',icon:Gamepad2},
 {title:'MyCareer',label:'PLAYER JOURNEY',icon:Zap},
 {title:'Tournaments',label:'CUSTOM COMPETITION',icon:Trophy}
];
export default function Landing({onExplore,onSignIn,onSignUp,accountAvailable=true}){
 return <main className="cs-main-menu">
  <header className="cs-menu-bar">
   <a className="cs-brand" href="#top" aria-label="Courtside home"><span className="cs-brand-mark"><Activity size={19}/></span><b>COURTSIDE</b><small>MYLEAGUE</small></a>
   <div className="cs-menu-status"><i/> THE BASKETBALL UNIVERSE <span>·</span> SEASON MODE</div>
   <div className="cs-menu-account">
    <button className="cs-login" onClick={onSignIn}><LogIn size={15}/> SIGN IN</button>
    <button className="cs-create-account" onClick={onSignUp} disabled={!accountAvailable}>CREATE ACCOUNT <ArrowRight size={14}/></button>
   </div>
  </header>
  <section className="cs-menu-hero" id="top">
   <div className="cs-hero-copy">
    <div className="cs-eyebrow"><i/> COURTSIDE PRESENTS</div>
    <h1>THE GAME<br/><em>IS YOURS.</em></h1>
    <p>Build your basketball world from the ground up. Control a franchise by yourself or compete against your friends in a connected fantasy league.</p>
    <button className="cs-enter-button" onClick={onExplore}><span><Zap size={17} fill="currentColor"/></span><b>ENTER MYLEAGUE</b><ArrowRight size={18}/></button>
    <div className="cs-hero-meta"><span><b>30</b> NBA FRANCHISES</span><i/><span><b>82</b> GAME SEASONS</span><i/><span><b>∞</b> POSSIBILITIES</span></div>
   </div>
   <div className="cs-hero-art" aria-label="Stylized basketball court graphic">
    <div className="cs-art-top"><span>COURTSIDE · EST. 2026</span><b>FRANCHISE MODE</b></div>
    <div className="cs-art-arena"><span className="cs-arena-ring ring-a"/><span className="cs-arena-ring ring-b"/><span className="cs-arena-ring ring-c"/><span className="cs-arena-half"/><span className="cs-arena-center"/></div>
    <div className="cs-art-monogram">CS<span>/</span></div>
    <div className="cs-art-bottom"><span>EVERY POSSESSION</span><i/><span>EVERY DECISION</span><i/><span>EVERY SEASON</span></div>
    <div className="cs-art-glow"/>
   </div>
  </section>
  <section className="cs-mode-select">
   <div className="cs-section-head"><div><small>CHOOSE YOUR EXPERIENCE</small><h2>Enter the league</h2></div><span>ONE WORLD · TWO WAYS TO PLAY</span></div>
   <div className="cs-feature-grid">
    {featured.map(({id,title,tag,description,icon:Icon})=><button key={id} className={'cs-feature-card '+(id==='fantasy'?'cs-feature-fantasy':'')} onClick={onExplore}>
     <div className="cs-feature-visual"><div className="cs-feature-orbit"/><span><Icon size={26}/></span><small>{tag}</small><b>{id==='mynba'?'01':'02'}</b></div>
     <div className="cs-feature-copy"><small>{tag}</small><h3>{title}</h3><p>{description}</p><strong>EXPLORE MODE <ChevronRight size={16}/></strong></div>
    </button>)}
   </div>
  </section>
  <section className="cs-coming-section"><div className="cs-section-head"><div><small>THE UNIVERSE EXPANDS</small><h2>More ways to play</h2></div><span>IN DEVELOPMENT</span></div>
   <div className="cs-coming-grid">{future.map(({title,label,icon:Icon})=><div className="cs-coming-card" key={title}><span><Icon size={18}/></span><div><b>{title}</b><small>{label}</small></div><Lock size={13}/></div>)}</div>
  </section>
  <footer className="cs-menu-footer"><span><ShieldCheck size={14}/> YOUR WORLD SAVES AS YOU PLAY</span><span>COURTSIDE · THE GAME IS YOURS</span></footer>
 </main>;
}
