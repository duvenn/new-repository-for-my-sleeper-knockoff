import React from 'react';
import {Activity,ArrowRight,ChevronRight,Lock,LogIn,Plus,ShieldCheck,Trophy,Users,Zap} from 'lucide-react';

export default function Landing({onExplore,onSignIn,onSignUp,accountAvailable=true}){
 return <main className="landing-page courtside-main-menu">
  <header className="main-menu-topbar">
   <a className="main-menu-brand" href="#home" aria-label="Courtside home"><span className="brand-mark"><Activity size={20}/></span><span>COURTSIDE</span><small>THE BASKETBALL UNIVERSE</small></a>
   <div className="main-menu-top-meta"><span className="main-menu-live-dot"/> MYLEAGUE <i/> SEASON MODE</div>
   <div className="main-menu-account">
    <button className="main-menu-login" onClick={onSignIn}><LogIn size={15}/> Sign in</button>
    <button className="main-menu-signup" onClick={onSignUp} disabled={!accountAvailable}>Create account <ArrowRight size={14}/></button>
   </div>
  </header>
  <section className="main-menu-stage" id="home">
   <div className="main-menu-copy">
    <div className="main-menu-kicker"><span/> COURTSIDE PRESENTS · MYLEAGUE</div>
    <h1>ONE LEAGUE.<br/><em>YOUR RULES.</em></h1>
    <p>Build your basketball universe. Run an NBA franchise on your own, or bring your friends into a multiplayer fantasy league powered by the same game world.</p>
    <button className="main-menu-enter" onClick={onExplore}><span><Zap size={17} fill="currentColor"/></span> ENTER MYLEAGUE <ArrowRight size={18}/></button>
    <div className="main-menu-proof"><span><b>01</b> BUILD A FRANCHISE</span><i/><span><b>02</b> COMPETE WITH FRIENDS</span><i/><span><b>03</b> MAKE HISTORY</span></div>
   </div>
   <div className="main-menu-visual" aria-label="Courtside basketball court artwork">
    <div className="main-menu-visual-top"><span>COURTSIDE · 2K INSPIRED UNIVERSE</span><b>30 NBA FRANCHISES</b></div>
    <div className="main-menu-court"><i/><i/><i/><span/></div>
    <div className="main-menu-visual-word">CS<span>.</span></div>
    <div className="main-menu-visual-bottom"><span>EVERY GAME</span><i/><span>EVERY DECISION</span><i/><span>EVERY SEASON</span></div>
   </div>
  </section>
  <section className="main-menu-experiences">
   <div className="main-menu-section-title"><div><small>INSIDE MYLEAGUE</small><h2>Two ways to run the game</h2></div><span>SELECT A MODE AFTER ENTERING</span></div>
   <div className="main-menu-preview-grid">
    <button className="main-menu-preview-card" onClick={onExplore}><span className="main-menu-preview-icon"><Trophy size={18}/></span><span className="main-menu-preview-label">SINGLE PLAYER</span><b>MyNBA</b><p>Take control of a franchise and shape the entire NBA universe.</p><span className="main-menu-preview-arrow"><ChevronRight size={18}/></span></button>
    <button className="main-menu-preview-card fantasy" onClick={onExplore}><span className="main-menu-preview-icon"><Users size={18}/></span><span className="main-menu-preview-label">MULTIPLAYER</span><b>Fantasy League</b><p>Draft, trade, set lineups, and compete with friends using Sleeper-style tools.</p><span className="main-menu-preview-arrow"><ChevronRight size={18}/></span></button>
   </div>
  </section>
  <footer className="main-menu-footer"><div><ShieldCheck size={14}/> YOUR UNIVERSE SAVES AS YOU PLAY</div><span>COURTSIDE · THE GAME IS YOURS</span></footer>
 </main>;
}
