import React,{useEffect,useRef,useState} from 'react';
import {FastForward,Trophy,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {Meter} from './MyTeamGame.jsx';
import {athleteArt,TEAM_COLORS} from '../lib/athleteArt.js';
import {teamLogo} from '../lib/mynba.js';
import {PLAYS,STOPS,momentChance,playMoment} from '../lib/road.js';

const SPEED={drive:900,mid:760,three:620,pass:820},POSE={drive:'dunk',mid:'fade',three:'jumper',pass:'dribble',steal:'layup',block:'block',contest:'block'};
const SPOT={drive:[42,50],mid:[62,60],three:[80,70],pass:[36,74]};
const colorsOf=team=>TEAM_COLORS[team]||['#5f8a1c','#ffffff'];
const Side=({team,label})=>team?<img src={teamLogo(team)} alt={team} onError={event=>{event.currentTarget.style.display='none';}}/>:<small>{label}</small>;
export default function RoadGame({save,game,onChange,onDone,onLeave}){
 const [choice,setChoice]=useState(null),[event,setEvent]=useState(null),timer=useRef(null);
 useEffect(()=>()=>window.clearTimeout(timer.current),[]);
 const moment=game.moments[game.at],busy=!!event,over=game.over&&!busy,[primary,secondary]=colorsOf(save.team),shown=event?event.before:game;
 const act=(id,timing)=>{
  if(busy)return;const next=playMoment(save,game,{choice:id,timing}),last=next.log.at(-1);
  setChoice(null);setEvent({...last,before:last.kind==='offense'&&last.good||last.choice==='steal'&&last.good?{you:game.you,them:game.them}:last});onChange(next);
  timer.current=window.setTimeout(()=>setEvent(null),1500);
 };
 const simRest=()=>{window.clearTimeout(timer.current);let next=game;while(!next.over){const offense=next.moments[next.at].kind==='offense',ids=Object.keys(offense?PLAYS:STOPS),value=id=>momentChance(save,next,id)*(PLAYS[id]?.points||2),best=ids.reduce((a,b)=>value(b)>value(a)?b:a);next=playMoment(save,next,{choice:best,timing:'ok'});}setChoice(null);setEvent(null);onChange(next);};
 const offense=(event||moment)?.kind==='offense',pose=event?POSE[event.choice]:choice?POSE[choice]:offense?'dribble':'stand',spot=event&&SPOT[event.choice]||choice&&SPOT[choice]||(offense?[70,72]:[58,48]);
 const art=athleteArt({pose,primary,secondary,rim:'#f4ffe0',number:String(save.build.number),ball:offense||event?.choice==='steal'});
 const rivals=game.opponent?colorsOf(game.opponent):['#b4451f','#ffffff'];
 const rival=athleteArt({pose:offense?'block':'dribble',primary:rivals[0],secondary:rivals[1],ball:!offense,flip:true});
 return <Overlay className={'mg-screen ui-lime rr-game'+(event?event.good?' scored-you':' scored-cpu':'')} onClose={over?onDone:onLeave} label={game.label}>
  <header className="mg-top"><span><Side team={save.team} label="You"/><b key={'y'+shown.you}>{shown.you}</b></span><div><small>{game.label}</small><strong>{over?'Final'+(game.overtime?' OT':''):'Q'+(event||moment).quarter+' · '+Math.min(game.at+1,game.moments.length)+'/'+game.moments.length}</strong></div><span><Side team={game.opponent} label="Opp"/><b key={'t'+shown.them}>{shown.them}</b></span><button type="button" onClick={over?onDone:onLeave} aria-label={over?'Close':'Leave and finish later'}><X size={20}/></button></header>
  {!over&&<><div className="mg-floor"><div className="mg-court rr-court"><svg viewBox="0 0 500 470" preserveAspectRatio="none" aria-hidden="true"><path d="M3 3H497V467H3Z"/><path d="M170 3V190H330V3"/><circle cx="250" cy="190" r="60"/><path d="M30 3V120A238 238 0 0 0 470 120V3"/><path className="rim" d="M215 38H285"/><circle className="rim" cx="250" cy="55" r="11"/></svg>
    <img className="rr-rival" src={rival} alt="" style={{left:spot[0]-(offense?17:-15)+'%',top:spot[1]-(offense?9:-8)+'%'}}/><img className="rr-you" src={art} alt="" style={{left:spot[0]+'%',top:spot[1]+'%'}}/>
    {event&&event.kind==='offense'&&<span key={event.at} className={'mg-ball fly '+(event.good?'make':'miss')} style={{'--x':spot[0]+'%','--y':spot[1]-18+'%','--rx':event.choice==='pass'?'20%':'50%','--ry':event.choice==='pass'?'40%':'12%'}}/>}
   </div>{event&&<div key={'c'+event.at} className={'rr-call '+(event.good?'good':'bad')} role="status"><b>{event.good?event.choice==='pass'?'Assist':event.kind==='offense'?'+'+PLAYS[event.choice].points:event.choice==='steal'?'Steal':event.choice==='block'?'Block':'Stop':event.kind==='offense'?'No good':'Scored on'}</b><p>{event.text}</p></div>}</div>
   <p className="rr-line"><span><b>{game.line.pts}</b> pts</span><span><b>{game.line.reb}</b> reb</span><span><b>{game.line.ast}</b> ast</span><span><b>{game.line.stl+game.line.blk}</b> stops</span><span>{game.role.name}</span></p>
   <footer className="mg-controls">{busy?<p className="mg-wait">{'\u00a0'}</p>:choice?<Meter speed={SPEED[choice]} onRelease={timing=>act(choice,timing)}/>
    :offense?<><p>Your ball. What’s the move?</p><div className="mg-shots four">{Object.values(PLAYS).map(item=><button type="button" key={item.id} onClick={()=>setChoice(item.id)}><b>{item.name}</b><small>{Math.round(momentChance(save,game,item.id)*100)}%{item.id==='pass'?' · assist':' · '+item.points+' pts'}</small></button>)}</div></>
    :<><p>They’re coming at you. Pick your defense.</p><div className="mg-shots">{Object.values(STOPS).map(item=><button type="button" key={item.id} onClick={()=>act(item.id,'ok')} title={item.text}><b>{item.name}</b><small>{Math.round(momentChance(save,game,item.id)*100)}%</small></button>)}</div></>}
    {!busy&&!choice&&<button type="button" className="mg-skip" onClick={simRest}><FastForward size={16}/> Sim the rest</button>}</footer></>}
  {over&&<div className="mg-final"><div className={game.won?'won':'lost'}><Trophy size={34}/><h2>{game.won?'You win':'You lose'}</h2><strong>{game.you} – {game.them}</strong><p>Your grade</p><span className="rr-grade">{game.grade}</span></div>
   <dl className="rr-box">{[['Points',game.line.pts],['Rebounds',game.line.reb],['Assists',game.line.ast],['Steals',game.line.stl],['Blocks',game.line.blk],['Shooting',game.line.made+'/'+game.line.shots]].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
   <button type="button" className="ui-btn" onClick={onDone}>Continue</button></div>}
 </Overlay>;
}
