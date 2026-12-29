import React,{useEffect,useRef,useState} from 'react';
import {CalendarRange,Trophy} from 'lucide-react';
import {Face,Logo,per} from '../gm/bits.jsx';
import {supabase} from '../../lib/supabase.js';
import {readCachedMyNBAPlayerPool,refreshMyNBAPlayerPool} from '../../lib/mynbaPlayerPool.js';
import {CODES,nick,seasonLabel,standings} from '../../lib/gm/league.js';
import {AWARD_NAMES,advance,createLeague,nextStage} from '../../lib/gm/season.js';
import {rosterOf,release} from '../../lib/gm/market.js';
import {sfx} from '../../lib/sound.js';

const LINES=[['pts','Points'],['reb','Rebounds'],['ast','Assists'],['stl','Steals'],['blk','Blocks']],wait=()=>new Promise(done=>setTimeout(done,0));
// Plays whole NBA seasons with the MyFranchise engine and shows what came out, so a change in the engine can be
// checked in a few seconds. Nothing here touches anyone's franchise.
export default function SeasonLab(){
 const [team,setTeam]=useState('BOS'),[years,setYears]=useState(1),[busy,setBusy]=useState(''),[out,setOut]=useState(null),[error,setError]=useState(''),stop=useRef(false);
 useEffect(()=>()=>{stop.current=true;},[]);
 const run=async()=>{
  stop.current=false;setOut(null);setError('');setBusy('Loading players');
  try{
   let pool=readCachedMyNBAPlayerPool();if(pool.length<300)pool=await refreshMyNBAPlayerPool(supabase);const from=performance.now();let s=createLeague(pool,team,{difficulty:'pro'});const seasons=[];
   for(let y=0;y<years&&!stop.current;y++){
    while(s.phase!=='offseason'&&!stop.current){const regular=s.phase==='regular';s=advance(s,regular?6:3);setBusy(seasonLabel(s.season)+(regular?', day '+s.day:', playoffs'));await wait();}if(stop.current)break;
    const rows=Object.values(s.stats),played=rows.reduce((n,r)=>n+r.gp,0),games=Object.values(s.wins).reduce((a,b)=>a+b,0),leaders=Object.fromEntries(LINES.map(([key])=>[key,rows.filter(r=>r.gp>=50&&s.people[r.id]).sort((a,b)=>b[key]/b.gp-a[key]/a.gp).slice(0,3).map(r=>({p:s.people[r.id],v:per(r,key)}))]));
    seasons.push({season:s.season,table:standings(s).slice(0,5),worst:standings(s).slice(-1)[0],champion:s.playoffs.champion,cup:s.cup?.champion,leaders,awards:Object.entries(AWARD_NAMES).map(([key,name])=>[name,s.people[s.awards?.[key]]]).filter(x=>x[1]),score:Object.values(s.pointsFor).reduce((a,b)=>a+b,0)/Math.max(1,games*2),three:rows.reduce((n,r)=>n+r.threes,0)/Math.max(1,rows.reduce((n,r)=>n+r.threeAtt,0)),shot:rows.reduce((n,r)=>n+r.fgm,0)/Math.max(1,rows.reduce((n,r)=>n+r.fga,0)),big:Math.max(...rows.filter(r=>r.gp>=50).map(r=>r.pts/r.gp)),players:rows.length,played});setOut([...seasons]);
    if(y<years-1)for(let guard=0;guard<12&&s.phase==='offseason'&&!stop.current;guard++){for(const p of rosterOf(s,team).slice(15))s=release(s,p.id);s=nextStage(s);setBusy('Summer of '+(s.season+1));await wait();}
   }
   setBusy('');if(!stop.current)sfx('buzzer');setOut(list=>list&&Object.assign([...list],{ms:Math.round(performance.now()-from)}));
  }catch(problem){setBusy('');setError(problem.message||'The season stopped.');}
 };
 return <section className="ui-panel dp dc-season"><header className="ui-head"><h2><CalendarRange size={20}/> Season lab</h2></header><p>Plays full seasons with the MyFranchise engine: 82 games for everyone, the cup, the playoffs and the awards. Nothing is saved.</p>
  <div className="dp-pair"><select value={team} aria-label="Your team" onChange={event=>setTeam(event.target.value)}>{CODES.map(code=><option key={code} value={code}>{nick(code)}</option>)}</select><select value={years} aria-label="Seasons" onChange={event=>setYears(Number(event.target.value))}>{[1,3,5].map(n=><option key={n} value={n}>{n===1?'1 season':n+' seasons'}</option>)}</select></div>
  <button type="button" className="ui-btn" onClick={busy?()=>{stop.current=true;setBusy('');}:run}>{busy?'Stop. '+busy:'Play it out'}</button>{error&&<p className="dv-error" role="alert">{error}</p>}
  {out?.map(s=><article key={s.season} className="dc-year"><header><Logo team={s.champion} size={46}/><span><small>{seasonLabel(s.season)} champions</small><b>{nick(s.champion)}</b></span><Trophy size={26}/></header>
   <dl>{[['Points a team',s.score.toFixed(1)],['Shooting',(s.shot*100).toFixed(1)+'%'],['Threes',(s.three*100).toFixed(1)+'%'],['Best record',nick(s.table[0].team)+' '+s.table[0].wins+'–'+s.table[0].losses],['Worst record',nick(s.worst.team)+' '+s.worst.wins+'–'+s.worst.losses],['Cup',s.cup?nick(s.cup):'–']].map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
   <ul>{LINES.map(([key,name])=><li key={key}><small>{name}</small>{s.leaders[key].map(row=><span key={row.p.id}><Face p={row.p}/><b>{row.p.name}</b><em>{row.v}</em></span>)}</li>)}</ul><p>{s.awards.map(([name,p])=>name+': '+p.name).join('. ')}.</p></article>)}
  {out?.ms&&<p>{(out.ms/1000).toFixed(1)} seconds.</p>}</section>;
}
