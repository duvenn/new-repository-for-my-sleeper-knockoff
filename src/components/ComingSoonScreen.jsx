import React from 'react';
import {Activity,Lock,LogOut} from 'lucide-react';

export default function ComingSoonScreen({onSignOut,onUpdates}){
 return <main className="cs-access-screen">
  <div className="cs-access-mark"><Activity size={25}/><span>COURTSIDE</span></div>
  <div className="cs-access-card">
   <div className="cs-access-lock"><Lock size={22}/></div>
   <small>PRIVATE EARLY ACCESS</small>
   <h1>THE NEXT<br/><em>SEASON STARTS SOON.</em></h1>
   <p>Courtside is currently in a private testing phase. Your account does not have tester access yet.</p>
   <div className="cs-access-status"><i/> PUBLIC RELEASE · COMING SOON</div>
   <button onClick={onUpdates}>WHAT’S NEW</button>
   <button onClick={onSignOut}><LogOut size={15}/> SIGN OUT</button>
  </div>
  <footer>COURTSIDE · PRIVATE BUILD</footer>
 </main>;
}
