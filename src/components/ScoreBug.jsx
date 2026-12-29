import React,{useEffect,useRef,useState} from 'react';
import {Pause} from 'lucide-react';
import {CardPhoto} from './MyTeamCards.jsx';
import {TEAM_COLORS} from '../lib/teamColors.js';
import {teamLogo,NBA_TEAMS} from '../lib/mynba.js';
import {bonusOn,everyLine} from '../lib/court.js';

const REAL=new Set(NBA_TEAMS.map(row=>row[0]));
export const quarterName=(q,of=4)=>q>of?(q>of+1?q-of:'')+'OT':['1st','2nd','3rd','4th'][q-1]||q+'th';
// Minutes and seconds, then tenths inside the last minute.
export const gameClock=left=>left>=60?Math.floor(Math.ceil(left)/60)+':'+String(Math.ceil(left)%60).padStart(2,'0'):left.toFixed(1);
// How a team shows up on the scoreboard: its logo and colors when it has them, the best player's face when it doesn't.
export function benchOf(cards,{name,code,color}={}){const best=[...cards].sort((a,b)=>(b.ovr||0)-(a.ovr||0))[0],pair=TEAM_COLORS[code]||[color||'#3a3a48','#ffffff'];return {name:name||code||'',code,color:color||pair[0],trim:pair[1],logo:REAL.has(code)?teamLogo(code):null,face:best?.photo||best?.player?.headshotUrl,who:best?.player?.name};}
function Side({team,score,ball,outs,out,right,bonus,fouls,run}){
 const old=useRef(score),[up,setUp]=useState(null);
 useEffect(()=>{const gain=score-old.current;old.current=score;if(gain<=0||gain>4)return;setUp({gain,at:Date.now()});const timer=window.setTimeout(()=>setUp(null),1500);return()=>window.clearTimeout(timer);},[score]);
 return <div className={'sb-side'+(right?' right':'')+(team.code||String(team.name).length<5?'':' named')+(ball?' ball':'')+(up?' scored':'')} style={{'--main':team.color,'--trim':team.trim}}>
  <span className="sb-logo" aria-hidden="true">{team.logo?<img src={team.logo} alt="" onError={event=>{event.currentTarget.style.visibility='hidden';}}/>:<CardPhoto url={team.face} name={team.who||team.name}/>}</span>
  <span className="sb-name"><b className={'long'+(String(team.name).length>8?' wrap':'')}>{team.name}</b><b className={'short'+(team.code?'':' two')}>{team.code||team.name}</b>
   <small>{bonus?<q>Bonus</q>:run>=8?<q className="run">{run}–0 run</q>:fouls!==null&&fouls!==undefined?<span aria-label={fouls+' fouls'}>Fouls {fouls}</span>:null}{outs!==undefined&&<i aria-label={out+' timeouts left'}>{Array.from({length:outs},(_,i)=><u key={i} className={i<out?'on':''}/>)}</i>}</small></span>
  <strong key={score} className={score>99?'k3':undefined}>{score}</strong>{up&&<em key={up.at}>+{up.gain}</em>}{ball&&<span className="sb-has" role="img" aria-label="Has the ball"/>}</div>;
}
const PLAY={dunk:'Slam',layup:'Layup',euro:'Euro step',floater:'Floater',hook:'Hook shot',turn:'Turnaround',fade:'Fadeaway',step:'Up and under'};
// The last thing worth putting a name on, for a few seconds after it happens.
function thirdOf(s){
 for(let i=s.events.length-1,n=0;i>=0&&n<22;i--,n++){const e=s.events[i];if(s.t-e.at>3.4)break;if(!['make','block','steal'].includes(e.kind))continue;const id=e.kind==='make'?e.p:e.by,p=s.P[id],row=s.stats[id];if(!p||!row)continue;
  return {key:e.id,side:p.side,card:p.card,play:e.kind==='block'?'Block':e.kind==='steal'?'Steal':e.oop?'Alley-oop':e.poster?'Poster':e.and1?'And one':e.pts>2?'Three':PLAY[e.shot]||'Bucket',line:e.kind==='make'?row.pts+' pts, '+row.made+'/'+row.shots:e.kind==='block'?row.blk+(row.blk===1?' block':' blocks'):row.stl+(row.stl===1?' steal':' steals')};}
 return null;
}
// The scoreboard for every court game, drawn like the one on TV. It reads the game itself ten times a second, so it can
// never disagree with it.
export default function ScoreBug({game,you,cpu,seat='you',score=null,note=null,middle=null,onMenu,label='Pause'}){
 const [,tick]=useState(0),most=useRef(null);
 useEffect(()=>{const timer=window.setInterval(()=>tick(n=>(n+1)%1e6),100);return()=>window.clearInterval(timer);},[]);
 const s=game,mine=seat,foe=seat==='you'?'cpu':'you',t=s.time,live=s.phase==='live',shot=Math.max(0,Math.ceil(s.clock)),off=Boolean(t&&t.left<s.clock),points=side=>score?score[side===mine?'you':'cpu']:s.score[side];most.current??=t?Math.max(t.outs.you,t.outs.cpu):undefined;
 const team=side=>side===mine?you:cpu,recent=[...s.events.slice(-14)].reverse().find(e=>['timeout','quarter'].includes(e.kind)&&s.t-e.at<5.5),third=thirdOf(s);
 // One line under the score, only ever something that is true right now.
 const line=recent?.kind==='timeout'?'Timeout, '+team(recent.side).name:note,hot=live&&!off&&shot<=5&&s.ball.s==='held';
 return <header className="sb" aria-label="Scoreboard"><div className="sb-bug">
   <Side team={you} score={points(mine)} ball={s.side===mine&&s.phase!=='over'} outs={most.current} out={t?.outs[mine]} bonus={bonusOn(s,mine)} fouls={s.fouls?s.fouls[mine]:null} run={s.run.side===mine?s.run.pts:0}/>
   <div className={'sb-clock'+(t&&t.left<=10&&live?' last':'')}>{middle?<><small>{middle[0]}</small><b>{middle[1]}</b></>:t?<><small>{quarterName(t.q,t.of)}</small><b>{gameClock(t.left)}</b></>:<><small>{s.target<900?'First to':'Live'}</small><b>{s.target<900?s.target:'–'}</b></>}</div>
   <Side right team={cpu} score={points(foe)} ball={s.side===foe&&s.phase!=='over'} outs={most.current} out={t?.outs[foe]} bonus={bonusOn(s,foe)} fouls={s.fouls?s.fouls[foe]:null} run={s.run.side===foe?s.run.pts:0}/>
   {onMenu&&<button type="button" className="sb-menu" onClick={onMenu} aria-label={label}><Pause size={18}/></button>}</div>
  <div className="sb-under"><span className={'sb-shot'+(hot?' low':'')} aria-label={'Shot clock '+shot}>{off?'–':shot}</span>
   {third?<p className={'sb-third'+(third.side===mine?'':' right')} key={third.key} style={{'--main':team(third.side).color,'--trim':team(third.side).trim}} role="status"><CardPhoto url={third.card.photo||third.card.player.headshotUrl} name={third.card.player.name}/><span><b>{third.card.player.name}</b><small>{third.line}</small></span><em>{third.play}</em></p>
   :line?<p className="sb-line" role="status">{line}</p>:null}</div></header>;
}
// Score by quarter, and who is carrying each team. Shown between quarters and at the end.
export function QuarterLine({game:s,you,cpu,seat='you'}){
 const t=s.time;if(!t)return null;const foe=seat==='you'?'cpu':'you',n=Math.max(t.of,t.lines.you.length),lines=everyLine(s);
 return <div className="sb-quarters"><table><thead><tr><th scope="col">Team</th>{Array.from({length:n},(_,i)=><th scope="col" key={i}>{i<t.of?i+1:quarterName(i+1,t.of)}</th>)}<th scope="col">T</th></tr></thead><tbody>{[[you,seat],[cpu,foe]].map(([team,side])=><tr key={side} style={{'--main':team.color}}><th scope="row">{team.name}</th>{Array.from({length:n},(_,i)=><td key={i}>{i<t.q-1||i===t.q-1&&t.left<(i<t.of?t.len:t.ot)?t.lines[side][i]??0:'–'}</td>)}<td><b>{s.score[side]}</b></td></tr>)}</tbody></table>
  <div className="sb-best">{[seat,foe].map(side=>{const top=lines.filter(l=>l.side===side).sort((a,b)=>b.row.pts-a.row.pts)[0];return top&&<p key={side}><CardPhoto url={top.card.photo||top.card.player.headshotUrl} name={top.card.player.name}/><span><b>{top.card.player.name}</b><small>{top.row.pts} pts, {top.row.reb} reb, {top.row.ast} ast</small></span></p>;})}</div></div>;
}
