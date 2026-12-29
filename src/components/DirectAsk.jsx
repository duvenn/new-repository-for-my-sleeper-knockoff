import React from 'react';
import {Lock,Zap} from 'lucide-react';
import {setDirect} from '../lib/rtc.js';

// Asked once, the first time you could end up in a game with somebody. Nothing connects straight to another player until
// you've said yes, and it's a switch in Settings after that.
export default function DirectAsk({onPick,compact=false}){
 const pick=on=>{setDirect(on);onPick(on);};
 return <section className={'da'+(compact?' compact':'')} role="group" aria-labelledby="da-title"><h3 id="da-title">Want less lag online?</h3><p>Your device can connect straight to the other players instead of going through our server. While you play, their devices can see your internet address.</p><div><button type="button" className="ui-btn" onClick={()=>pick(true)}><Zap size={17}/> Connect straight</button><button type="button" className="ui-btn ghost" onClick={()=>pick(false)}><Lock size={16}/> Keep it private</button></div></section>;
}
