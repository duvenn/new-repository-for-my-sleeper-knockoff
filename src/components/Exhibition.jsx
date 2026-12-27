import React,{useMemo,useState} from 'react';
import {Dices,Gamepad2,Tv,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import CourtGame from './CourtGame.jsx';
import {CardPhoto} from './MyTeamCards.jsx';
import {TEAM_COLORS} from '../lib/teamColors.js';
import {NBA_TEAMS} from '../lib/mynba.js';
import {LEVELS} from '../lib/myteamGame.js';
import {cardRating} from '../lib/myteamRules.js';
import {seasonLabel,teamName} from '../lib/cardLibrary.js';
import {CLASSICS,seasonTeams,seasonsOf,shuffleTeams,teamTitle} from '../lib/seasonTeams.js';

function Pick({library,side,team,mine,onPick,onClose}){
 const [code,setCode]=useState(NBA_TEAMS.some(([c])=>c===team?.code)?team.code:'CHI'),list=useMemo(()=>seasonsOf(library,code),[library,code]);
 return <Overlay className="ui-sheet-layer ui-purple" onClose={onClose} closeOnBackdrop label="Choose a team"><section className="ui-sheet ex-pick"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>Any team, any season</h2>
  <select value={code} onChange={event=>setCode(event.target.value)} aria-label="Franchise">{NBA_TEAMS.map(([c,name])=><option key={c} value={c}>{name}</option>)}</select>
  <div className="ex-list">{mine&&side===0&&<button type="button" onClick={()=>onPick(mine)}><CardPhoto url={mine.star.player.headshotUrl} name="You"/><span><b>Your lineup</b><small>The five you have starting</small></span><strong>{mine.rating}</strong></button>}{list.map(row=><button type="button" key={row.key} className={row.key===team?.key?'active':''} onClick={()=>onPick(row)}><CardPhoto url={row.star.player.headshotUrl} name={row.star.player.name}/><span><b>{seasonLabel(row.season)}{row.code!==code?' '+teamName(row.code):''}</b><small>{row.star.player.name}, {[...row.cards].sort((a,b)=>cardRating(b)-cardRating(a))[1].player.name}</small></span><strong>{row.rating}</strong></button>)}</div></section></Overlay>;
}
// A free game between any two teams in history. Play it, or watch the computer play it.
export default function Exhibition({library,mine=null,mods=[],onClose}){
 const all=useMemo(()=>seasonTeams(library),[library]),classics=useMemo(()=>CLASSICS.map(pair=>pair.map(key=>all.get(key))).filter(pair=>pair[0]&&pair[1]),[all]);
 const [teams,setTeams]=useState(()=>classics[0]||shuffleTeams(library)),[pick,setPick]=useState(null),[minutes,setMinutes]=useState(2),[level,setLevel]=useState('allstar'),[game,setGame]=useState(null);
 const names=game?teams.map((team,i)=>teams[0].name===teams[1].name&&team.season?'’'+String(team.season).slice(2)+' '+team.name:team.name):null;
 if(game)return <CourtGame key={game.id} title={teamTitle(teams[0])+' vs '+teamTitle(teams[1])} text={'Four '+minutes+'-minute quarters. '+(game.watch?'The computer plays both sides.':'You run the '+names[0]+'.')} you={{...teams[0],name:names[0]}} cpu={{...teams[1],name:names[1]}} timed={{quarters:4,length:minutes*60}} sharp={game.watch?.78:LEVELS[level].sharp} mateSharp={.66} watching={game.watch} mark={names[0].toUpperCase()} mods={mods} onDone={()=>setGame(null)} onQuit={()=>setGame(null)} doneLabel="Back to the matchup"/>;
 return <Overlay className="cg ui-purple ex" onClose={onClose} label="Any team, any season"><div className="cg-ready"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>Any team, any season</h2>
  <div className="ex-teams">{teams.map((team,i)=>{const [main]=TEAM_COLORS[team.code]||['#5b2a86'];return <button type="button" key={i} style={{'--main':main}} onClick={()=>setPick(i)}><CardPhoto url={team.star.player.headshotUrl} name={team.star.player.name} width={350}/><strong>{team.rating}</strong><span><small>{team.season?seasonLabel(team.season):'Your'}</small><b>{team.season?team.name:'Lineup'}</b></span></button>;})}</div>
  <button type="button" className="ui-btn ghost" onClick={()=>setTeams(shuffleTeams(library))}><Dices size={18}/> Surprise me</button>
  <div className="ex-classic" role="group" aria-label="Matchups people argue about">{classics.map(pair=><button type="button" key={pair[0].key} onClick={()=>setTeams(pair)}>{'’'+String(pair[0].season).slice(2)+' '+pair[0].name} vs {'’'+String(pair[1].season).slice(2)+' '+pair[1].name}</button>)}</div>
  <label className="ex-row">Quarters<span className="ui-seg">{[1,2,3,5].map(n=><button type="button" key={n} className={minutes===n?'active':''} aria-pressed={minutes===n} onClick={()=>setMinutes(n)}>{n} min</button>)}</span></label>
  <label className="ex-row">CPU level when you play<span className="ui-seg">{Object.values(LEVELS).map(item=><button type="button" key={item.id} className={level===item.id?'active':''} aria-pressed={level===item.id} onClick={()=>setLevel(item.id)}>{item.name}</button>)}</span></label>
  <div className="ex-go"><button type="button" className="ui-btn" onClick={()=>setGame({id:Date.now(),watch:false})}><Gamepad2 size={19}/> Play</button><button type="button" className="ui-btn" onClick={()=>setGame({id:Date.now(),watch:true})}><Tv size={19}/> Watch</button></div>
  <p>Just for fun. No credits, and it doesn’t touch your record.</p></div>
  {pick!==null&&<Pick library={library} side={pick} team={teams[pick]} mine={mine} onClose={()=>setPick(null)} onPick={team=>{setTeams(list=>list.map((old,i)=>i===pick?team:old));setPick(null);}}/>}</Overlay>;
}
