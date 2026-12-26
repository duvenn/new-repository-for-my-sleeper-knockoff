import React from 'react';
import {ArrowLeft,Boxes,Construction,ShieldCheck} from 'lucide-react';

export default function MyTeamPreview({onBack}){
 return <main className="cs-myteam-preview">
  <header><button onClick={onBack}><ArrowLeft size={16}/> BACK TO MODES</button><span><ShieldCheck size={14}/> DEVELOPER ACCESS</span></header>
  <section className="cs-myteam-hero"><div className="cs-myteam-mark"><Boxes size={31}/></div><small>COURTSIDE · CARD COLLECTION MODE</small><h1>MY<em>TEAM.</em></h1><p>Build your collection. Create your lineup. Compete with your squad.</p><div className="cs-myteam-preview-status"><Construction size={16}/><span><b>DEVELOPER PREVIEW OPEN</b><small>Mode shell is open. Collection, packs, lineup builder, and challenges are not implemented yet.</small></span></div></section>
 </main>;
}
