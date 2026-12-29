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
function Side({team,score,ball,outs,out,right,bonus}){
 const old=useRef(score),[up,setUp]=useState(null);
 useEffect(()=>{const gain=score-old.current;old.current=score;if(gain<=0||gain>4)return;setUp({gain,at:Date.now()});const timer=window.setTimeout(()=>setUp(null),1500);return()=>window.clearTimeout(timer);},[score]);
 return <div className={'sb-side'+(right?' right':'')+(ball?' ball':'')+(up?' scored':'')} style={{'--main':team.color,'--trim':team.trim}}>
  <span className="sb-logo" aria-hidden="true">{team.logo?<img src={team.logo} alt="" onError={event=>{event.currentTarget.style.visibility='hidden';}}/>:<CardPhoto url={team.face} name={team.who||team.name}/>}</span>
  <span className="sb-name"><b className="long">{team.name}</b><b className={'short'+(team.code?'':' two')}>{team.code||team.name}</b>{outs!==undefined&&<i aria-label={out+' timeouts left'}>{Array.from({length:outs},(_,i)=><u key={i} className={i<out?'on':''}/>)}</i>}{bonus&&<q>Bonus</q>}</span>
  <strong key={score}>{score}</strong>{up&&<em key={up.at}>+{up.gain}</em>}</div>;
}
// The scoreboard for every court game. It reads the game itself ten times a second, so it can never disagree with it.
export default function ScoreBug({game,you,cpu,seat='you',score=null,note=null,middle=null,onMenu,label='Pause'}){
 const [,tick]=useState(0),most=useRef(null);
 useEffect(()=>{const timer=window.setInterval(()=>tick(n=>(n+1)%1e6),100);return()=>window.clearInterval(timer);},[]);
 const s=game,mine=seat,foe=seat==='you'?'cpu':'you',t=s.time,live=s.phase==='live',shot=Math.max(0,Math.ceil(s.clock)),off=Boolean(t&&t.left<s.clock),points=side=>score?score[side===mine?'you':'cpu']:s.score[side];most.current??=t?Math.max(t.outs.you,t.outs.cpu):undefined;
 const team=side=>side===mine?you:cpu,makes=s.events,recent=makes.length&&[...makes.slice(-14)].reverse().find(e=>['make','timeout','quarter'].includes(e.kind)&&s.t-e.at<5.5);
 // One line under the score, only ever something that is true right now.
 let line=note;if(s.run.pts>=8)line=team(s.run.side).name+' on a '+s.run.pts+'–0 run';
 if(recent?.kind==='timeout')line='Timeout, '+team(recent.side).name;
 else if(recent?.kind==='make'){const p=s.P[recent.p],row=s.stats[recent.p];if(row.pts>=6&&s.run.pts<8)line=p.card.player.name+': '+row.pts+' points, '+row.made+' of '+row.shots;}
 if(live&&!off&&shot<=5&&s.ball.s==='held')line='Shot clock '+shot;
 return <header className="sb" aria-label="Scoreboard"><div className="sb-bar">
   <Side team={you} score={points(mine)} ball={s.side===mine&&s.phase!=='over'} outs={most.current} out={t?.outs[mine]} bonus={bonusOn(s,mine)}/>
   <div className={'sb-clock'+(t&&t.left<=10&&live?' last':'')}>{middle?<><small>{middle[0]}</small><b>{middle[1]}</b></>:t?<><small>{quarterName(t.q,t.of)}</small><b>{gameClock(t.left)}</b></>:<><small>{s.target<900?'First to':'Live'}</small><b>{s.target<900?s.target:'–'}</b></>}<span className={live&&shot<=5&&!off?'low':''}>{off?'–':shot}</span></div>
   <Side right team={cpu} score={points(foe)} ball={s.side===foe&&s.phase!=='over'} outs={most.current} out={t?.outs[foe]} bonus={bonusOn(s,foe)}/>
   {onMenu&&<button type="button" className="sb-menu" onClick={onMenu} aria-label={label}><Pause size={18}/></button>}</div>
  <p className={'sb-line'+(line?' on':'')} role="status">{line||'\u00a0'}</p></header>;
}
// Score by quarter, and who is carrying each team. Shown between quarters and at the end.
export function QuarterLine({game:s,you,cpu,seat='you'}){
 const t=s.time;if(!t)return null;const foe=seat==='you'?'cpu':'you',n=Math.max(t.of,t.lines.you.length),lines=everyLine(s);
 return <div className="sb-quarters"><table><thead><tr><th scope="col">Team</th>{Array.from({length:n},(_,i)=><th scope="col" key={i}>{i<t.of?i+1:quarterName(i+1,t.of)}</th>)}<th scope="col">T</th></tr></thead><tbody>{[[you,seat],[cpu,foe]].map(([team,side])=><tr key={side} style={{'--main':team.color}}><th scope="row">{team.name}</th>{Array.from({length:n},(_,i)=><td key={i}>{i<t.q-1||i===t.q-1&&t.left<(i<t.of?t.len:t.ot)?t.lines[side][i]??0:'–'}</td>)}<td><b>{s.score[side]}</b></td></tr>)}</tbody></table>
  <div className="sb-best">{[seat,foe].map(side=>{const top=lines.filter(l=>l.side===side).sort((a,b)=>b.row.pts-a.row.pts)[0];return top&&<p key={side}><CardPhoto url={top.card.photo||top.card.player.headshotUrl} name={top.card.player.name}/><span><b>{top.card.player.name}</b><small>{top.row.pts} pts, {top.row.reb} reb, {top.row.ast} ast</small></span></p>;})}</div></div>;
}
