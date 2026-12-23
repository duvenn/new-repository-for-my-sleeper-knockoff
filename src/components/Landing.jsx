import React from 'react';
import {Activity,ArrowRight,BarChart3,CalendarDays,DraftingCompass,ShieldCheck,Trophy,UserRound,Users,Zap} from 'lucide-react';

const highlights=[
 {icon:DraftingCompass,title:'Draft your way',body:'Snake, linear, and auction drafts with a live board, queue, timer, and commissioner controls.'},
 {icon:BarChart3,title:'Projection-led simulation',body:'Turn player projections into realistic box scores and matchup probabilities.'},
 {icon:Users,title:'Your league, your people',body:'Build a private league, invite your crew, trade players, and manage every roster.'}
];

export default function Landing({onExplore,onSignIn,onSignUp,accountAvailable=true}){
 return <main className="landing-page">
  <header className="landing-nav">
   <a className="landing-brand" href="#top" aria-label="Courtside home"><span className="brand-mark"><Activity size={19}/></span><span>COURTSIDE</span><small>FANTASY BASKETBALL</small></a>
   <nav className="landing-links" aria-label="Main navigation"><a href="#experience">Experience</a><a href="#how-it-works">How it works</a></nav>
   <div className="landing-account">
    <button className="landing-signin" onClick={onSignIn}><UserRound size={17}/><span>Sign in</span></button>
    <button className="landing-signup" onClick={onSignUp} disabled={!accountAvailable}>Create account <ArrowRight size={15}/></button>
   </div>
  </header>
  <section className="landing-hero" id="top">
   <div className="landing-copy">
    <div className="landing-kicker"><span className="landing-kicker-dot"/> THE NEXT POSSESSION IS YOURS</div>
    <h1>Run your league.<br/><em>Own the season.</em></h1>
    <p>Build a fantasy basketball league with a live draft room, projection-driven simulations, deep roster management, and your whole crew in one place.</p>
    <div className="landing-actions">
     <button className="landing-primary" onClick={onExplore}><Zap size={17}/> Explore Courtside <ArrowRight size={17}/></button>
     <button className="landing-secondary" onClick={onSignUp} disabled={!accountAvailable}>Create your league</button>
    </div>
    <div className="landing-reassurance"><ShieldCheck size={15}/><span>Explore first. Sign in only when you're ready to save an online league.</span></div>
    <div className="landing-proof"><div><b>01</b><span>Draft</span></div><i/><div><b>02</b><span>Build</span></div><i/><div><b>03</b><span>Compete</span></div></div>
   </div>
   <div className="landing-art" aria-label="Courtside matchup preview">
    <div className="landing-glow"/>
    <div className="landing-court"><div className="court-midline"/><div className="court-circle"/><div className="court-key court-key-left"/><div className="court-key court-key-right"/><div className="court-arc court-arc-left"/><div className="court-arc court-arc-right"/></div>
    <div className="landing-float-label"><span className="live-indicator"/> SIMULATION ENGINE <b>READY</b></div>
    <article className="landing-match-card">
     <div className="landing-card-top"><span>WEEKLY MATCHUP</span><span className="landing-preview-tag">PREVIEW</span></div>
     <div className="landing-match-teams"><div><span className="landing-team-mark">RR</span><b>Rim Runners</b><small>PROJECTED SCORE</small><strong>126.4</strong></div><span className="landing-versus">VS</span><div><span className="landing-team-mark alt">NF</span><b>No Fly Zone</b><small>PROJECTED SCORE</small><strong>119.8</strong></div></div>
     <div className="landing-odds"><div className="landing-odds-copy"><span>WIN PROBABILITY</span><b>64% <small>Rim Runners</small></b></div><div className="landing-odds-bar"><i/></div><div className="landing-odds-ends"><span>64%</span><span>36%</span></div></div>
    </article>
    <article className="landing-projection-card"><div><span>PLAYER PROJECTION</span><b>Shai Gilgeous-Alexander</b><small>PG · OKC</small></div><strong>51.8<small>FPTS</small></strong><div className="landing-projection-spark"><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/><i/></div></article>
    <div className="landing-art-caption"><span>01 / 03</span> BUILT AROUND THE GAME</div>
   </div>
  </section>
  <section className="landing-features" id="experience">
   <div className="landing-section-head"><div><span className="landing-section-eyebrow">THE COURTSIDE EXPERIENCE</span><h2>More than a draft room.</h2></div><p>Every decision matters. Every roster has a story. Your league runs on your rules.</p></div>
   <div className="landing-feature-grid">{highlights.map((item,index)=>{const Icon=item.icon;return <article className="landing-feature" key={item.title}><div className="landing-feature-number">0{index+1}</div><span className="landing-feature-icon"><Icon size={21}/></span><h3>{item.title}</h3><p>{item.body}</p></article>;})}</div>
  </section>
  <footer className="landing-footer"><div className="landing-brand"><span className="brand-mark"><Activity size={16}/></span><span>COURTSIDE</span><small>FANTASY BASKETBALL</small></div><span>YOUR LEAGUE. YOUR CALL.</span></footer>
 </main>;
}
