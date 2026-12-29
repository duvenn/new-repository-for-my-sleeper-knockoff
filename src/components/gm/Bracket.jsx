import React,{useMemo,useState} from 'react';
import {Trophy,X} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import {Face,Logo,Panel} from './bits.jsx';
import {confOf,dayLabel,nick,seasonLabel,standings} from '../../lib/gm/league.js';
import {teamRating,winChance} from '../../lib/gm/game.js';
import {rosterOf} from '../../lib/gm/market.js';
import {ROUNDS_NAMES} from '../../lib/gm/season.js';

// Fills the tree out to 15 series, with empty spots where nobody has qualified yet.
function buildTree(state){
 const p=state.playoffs,live=p?.rounds?.length;let first;
 if(live)first=p.rounds[0].series;
 else first=['East','West'].flatMap(conf=>{const s=p?.seeds?.[conf]||standings(state,conf).map(r=>r.team),slot=k=>p?p.playin.find(g=>g.conf===conf&&g.slot===k):null,seven=p?slot('A')?.winner||null:s[6],eight=p?slot('C')?.winner||null:s[7];return [[s[0],eight,1,8],[s[3],s[4],4,5],[s[1],seven,2,7],[s[2],s[5],3,6]].map(([homeTeam,awayTeam,homeSeed,awaySeed],i)=>({id:conf+i,homeTeam,awayTeam,homeSeed,awaySeed,conf,homeWins:0,awayWins:0,games:[],status:'soon'}));});
 const tree=[first];for(let r=1;r<4;r++){const have=p?.rounds?.[r]?.series||[],count=8/2**r;tree.push(Array.from({length:count},(_,i)=>{if(have[i])return have[i];const above=live?[tree[r-1][i*2],tree[r-1][i*2+1]].map(s=>s?.winner||null):[null,null];return {id:'e'+r+'-'+i,homeTeam:above[0],awayTeam:above[1],conf:r===3?'Finals':i<count/2?'East':'West',homeWins:0,awayWins:0,games:[],status:'empty'};}));}
 return tree;
}
function Side({team,seed,wins,lost,won,mine,show}){return <span className={'br-side'+(won?' won':'')+(lost?' lost':'')+(mine?' mine':'')}>{team?<><i>{seed||''}</i><Logo team={team} size={22}/><b>{team}</b></>:<><i/><u/><b className="none">TBD</b></>}<strong>{show?wins:''}</strong></span>;}
function Series({s,me,onOpen,big}){const done=s.status==='complete',show=done||s.games.length>0,mine=[s.homeTeam,s.awayTeam].includes(me),ready=s.homeTeam&&s.awayTeam;
 return <button type="button" className={'br-series'+(mine?' mine':'')+(big?' big':'')+(ready?'':' empty')} disabled={!ready} onClick={()=>onOpen(s)} aria-label={ready?nick(s.homeTeam)+' '+s.homeWins+', '+nick(s.awayTeam)+' '+s.awayWins:'Not set yet'}><Side team={s.homeTeam} seed={s.homeSeed} wins={s.homeWins} won={s.winner===s.homeTeam&&done} lost={done&&s.winner!==s.homeTeam} mine={s.homeTeam===me} show={show}/><Side team={s.awayTeam} seed={s.awaySeed} wins={s.awayWins} won={s.winner===s.awayTeam&&done} lost={done&&s.winner!==s.awayTeam} mine={s.awayTeam===me} show={show}/></button>;}
const Half=({tree,conf,me,onOpen,flip})=>{const at=conf==='East'?0:1,cols=[0,1,2].map(r=>{const n=4/2**r;return tree[r].slice(at*n,at*n+n);});return <section className={'br-half '+conf.toLowerCase()+(flip?' flip':'')}><h3>{conf}</h3><div className="br-cols">{cols.map((list,r)=><div className={'br-col r'+r} key={r}>{list.map(s=><div className="br-cell" key={s.id}><Series s={s} me={me} onOpen={onOpen}/></div>)}</div>)}</div></section>;};

function SeriesSheet({state,s,onClose}){
 const me=state.franchise,rate=code=>teamRating(rosterOf(state,code),code===me?state.rotation:null).overall,chance=useMemo(()=>{const p=winChance(rate(s.homeTeam),rate(s.awayTeam),true),q=winChance(rate(s.homeTeam),rate(s.awayTeam),false),home=[1,1,0,0,1,0,1],go=(a,b)=>a===4?1:b===4?0:(home[a+b]?p:q)*go(a+1,b)+(1-(home[a+b]?p:q))*go(a,b+1);return go(s.homeWins,s.awayWins);},[s,state]);
 const best=code=>Object.values(state.poStats||{}).filter(r=>r.team===code&&r.gp).sort((a,b)=>b.pts/b.gp-a.pts/a.gp)[0];
 return <Overlay className="ui-sheet-layer ui-lime" onClose={onClose} closeOnBackdrop label="Series"><section className="ui-sheet br-sheet"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button><h2>{nick(s.homeTeam)} vs. {nick(s.awayTeam)}</h2>
  <div className="br-face"><span><Logo team={s.homeTeam} size={64}/><b>{s.homeWins}</b></span><span><b>{s.awayWins}</b><Logo team={s.awayTeam} size={64}/></span></div>
  {s.status==='complete'?<p>{nick(s.winner)} won in {s.games.length}.</p>:<><div className="br-odds"><i style={{width:chance*100+'%'}}/></div><p>{nick(chance>=.5?s.homeTeam:s.awayTeam)} favored, {Math.min(99,Math.round(Math.max(chance,1-chance)*100))}% to win the series.</p></>}
  {!!s.games.length&&<ol className="br-games">{s.games.map(g=><li key={g.id}><small>Game {g.number}, {dayLabel(state.season,g.day)}</small><span className={g.awayScore>g.homeScore?'won':''}>{g.away} <b>{g.awayScore}</b></span><span className={g.homeScore>g.awayScore?'won':''}>{g.home} <b>{g.homeScore}</b></span><em>{g.ot?'OT':''}</em></li>)}</ol>}
  {state.phase!=='regular'&&<div className="br-leaders">{[s.homeTeam,s.awayTeam].map(code=>{const r=best(code),p=r&&state.people[r.id];return p?<span key={code}><Face p={p}/><b>{p.name}</b><small>{(r.pts/r.gp).toFixed(1)} points a game in the playoffs</small></span>:null;})}</div>}</section></Overlay>;
}
export default function Bracket({state}){
 const [open,setOpen]=useState(null),tree=useMemo(()=>buildTree(state),[state]),p=state.playoffs,me=state.franchise,final=tree[3][0],champion=p?.champion,mvp=champion&&state.people[p.mvp],projected=!p,opened=open&&tree.flat().find(s=>s.id===open);
 const playin=['East','West'].map(conf=>{const s=p?.seeds?.[conf]||standings(state,conf).map(r=>r.team),get=k=>p?.playin?.find(g=>g.conf===conf&&g.slot===k),a=get('A'),b=get('B'),c=get('C');return {conf,rows:[['7 vs. 8',a?.home||s[6],a?.away||s[7],a],['9 vs. 10',b?.home||s[8],b?.away||s[9],b],['Last spot',c?.home||(p?a?.loser:null)||null,c?.away||(p?b?.winner:null)||null,c]]};});
 const settled=p&&p.rounds.length>0;
 return <div className="br">
  {champion?<section className="br-champ"><span className="br-shine" aria-hidden="true"/><Trophy size={42}/><Logo team={champion} size={104}/><h2>{nick(champion)}</h2><p>{seasonLabel(state.season)} NBA champions</p>{mvp&&<div className="br-mvp"><Face p={mvp} width={200}/><span><small>Finals MVP</small><b>{mvp.name}</b></span></div>}</section>
  :<header className="ui-head"><h2>{projected?'If the season ended today':p.status==='playin'?'Play-in':ROUNDS_NAMES[p.roundIndex]}</h2></header>}
  <div className="br-tree"><Half tree={tree} conf="West" me={me} onOpen={s=>setOpen(s.id)}/><section className="br-final"><h3><Trophy size={18}/> Finals</h3><Series s={final} me={me} big onOpen={s=>setOpen(s.id)}/></section><Half tree={tree} conf="East" me={me} flip onOpen={s=>setOpen(s.id)}/></div>
  {!settled&&<Panel title="Play-in" className="br-playin"><p className="fr-soft">Seeds 7 to 10 play for the last two spots in each conference.</p><div>{playin.map(({conf,rows})=><section key={conf}><h3>{conf}</h3>{rows.map(([name,home,away,g])=><p key={name} className={[home,away].includes(me)?'mine':''}><small>{name}</small>{home?<Logo team={home} size={24}/>:null}<b className={g&&g.winner!==home?'lost':''}>{home||'TBD'}{g?' '+g.homeScore:''}</b><i>vs.</i>{away?<Logo team={away} size={24}/>:null}<b className={g&&g.winner!==away?'lost':''}>{away||'TBD'}{g?' '+g.awayScore:''}</b></p>)}</section>)}</div></Panel>}
  {opened&&<SeriesSheet state={state} s={opened} onClose={()=>setOpen(null)}/>}
 </div>;
}
export {confOf};
