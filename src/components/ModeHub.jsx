import React,{useMemo} from 'react';
import {CalendarDays,ChevronRight,Coins,Lock,Plus,Settings,Shield,Trophy,Users,Zap} from 'lucide-react';
import {readCachedMyNBAPlayerPool} from '../lib/mynbaPlayerPool.js';
import {APP_VERSION} from '../lib/release.js';
import {teamInfo,teamLogo} from '../lib/mynba.js';

const hide=event=>{event.currentTarget.style.display='none';};
function readFranchise(){
 try{
  const save=JSON.parse(localStorage.getItem('courtside-mynba-v2')||'null');
  if(!save?.franchise||!save.introSeen)return null;
  const wins=save.wins?.[save.franchise]||0,losses=save.losses?.[save.franchise]||0;
  return {team:save.franchise,name:teamInfo(save.franchise)[1],record:wins+'-'+losses,phase:save.phase,season:save.season,day:Math.min(82,Number(save.day)||1),played:Math.min(82,wins+losses),news:(Array.isArray(save.news)?save.news:[]).map(item=>item?.text).filter(Boolean).slice(0,6)};
 }catch{return null;}
}
const Cutout=({player,className=''})=>player?<img className={'hub-cutout '+className} src={player.headshotUrl} alt="" onError={hide}/>:null;
const initials=name=>String(name||'CL').split(/\s+/).filter(Boolean).map(x=>x[0]).join('').slice(0,3).toUpperCase();

export default function ModeHub({leagues=[],isDeveloper=false,onCreate,onJoin,onSelect,onMyNBA,onMyTeam,onMyCareer,onWager,onEvents,onSettings,onUpdates}){
 const franchise=useMemo(readFranchise,[]);
 const stars=useMemo(()=>readCachedMyNBAPlayerPool().filter(p=>p.headshotUrl).sort((a,b)=>b.overall-a.overall),[]);
 const franchiseStar=useMemo(()=>franchise?stars.find(p=>p.team===franchise.team):null,[franchise,stars]);
 const others=stars.filter(p=>p!==franchiseStar);
 const news=franchise?.news?.length?franchise.news:['Pick a franchise in MyNBA to start your league news.'];
 const hasMyTeam=isDeveloper;
 return <main className="hub">
  <header className="hub-top"><h1 className="hub-title ui-wordmark">My<em>League</em></h1><button type="button" onClick={onUpdates}>What’s new <b>{APP_VERSION}</b></button></header>
  <section className={'hub-hero'+(hasMyTeam?' split':'')}>
   <button type="button" className="hub-side hub-nba" onClick={onMyNBA}>
    <Cutout player={franchiseStar||others[0]}/>
    <span className="hub-side-copy"><b className="ui-wordmark">My<em>NBA</em></b><small>Run a franchise. Trade, train and chase the title.</small></span>
   </button>
   {hasMyTeam&&<button type="button" className="hub-side hub-team" onClick={onMyTeam}>
    <Cutout player={others[1]}/>
    <span className="hub-side-copy"><b className="ui-wordmark">My<em>Team</em></b><small>Rip packs, collect cards, build a starting five.</small></span>
   </button>}
   {hasMyTeam&&<span className="hub-emblem" aria-hidden="true">CS</span>}
  </section>

  <section className="hub-tiles" aria-label="More modes">
   {isDeveloper&&<button type="button" className="hub-tile career" onClick={onMyCareer}><Zap size={34}/><b>MyCareer</b></button>}
   {isDeveloper&&<button type="button" className="hub-tile" onClick={onWager}><Coins size={34}/><b>Wager</b></button>}
   <button type="button" className="hub-tile fantasy" onClick={()=>leagues[0]?onSelect(leagues[0].id):onCreate()}><Users size={34}/><b>Fantasy</b></button>
   {onEvents&&<button type="button" className="hub-tile" onClick={onEvents}><CalendarDays size={34}/><b>Events</b></button>}
   {onSettings&&<button type="button" className="hub-tile" onClick={onSettings}><Settings size={34}/><b>Settings</b></button>}
  </section>

  {franchise&&<button type="button" className="hub-continue" onClick={onMyNBA}>
   <img src={teamLogo(franchise.team)} alt="" onError={hide}/>
   <span className="hub-continue-copy"><small>Continue MyNBA</small><b>{franchise.name}</b>
    <span className="hub-progress"><span><i>{franchise.phase==='regular'?'Regular season':franchise.phase==='playoffs'?'Playoffs':'Offseason'}</i><i>{franchise.played}/82</i></span><span className="ui-bar"><i style={{width:franchise.played/82*100+'%'}}/></span></span></span>
   <strong>{franchise.record}</strong><ChevronRight size={20}/>
  </button>}

  <section className="hub-leagues"><header className="ui-head"><h2>Fantasy leagues</h2><span><button type="button" onClick={onCreate}><Plus size={16}/> Create</button><button type="button" onClick={onJoin}>Join</button></span></header>
   {leagues.length?<div className="hub-league-list">{leagues.map(league=><button type="button" key={league.id} onClick={()=>onSelect(league.id)}><i>{initials(league.name)}</i><span><b>{league.name}</b><small>{league.format||'Fantasy'}</small></span><em>{league.role==='commissioner'?'Commissioner':'Manager'}</em><ChevronRight size={18}/></button>)}</div>
    :<div className="ui-empty"><b>No leagues yet</b><p>Create one for your crew, or join with an invite code.</p></div>}
  </section>

  <section className="hub-soon"><header className="ui-head"><h2>Coming later</h2></header><div>{[['MyGM',Shield],['Tournaments',Trophy]].map(([title,Icon])=><span key={title}><Icon size={18}/><b>{title}</b><Lock size={14}/></span>)}</div></section>

  <div className="hub-ticker"><b className="ui-wordmark">My<em>News</em></b><div><p style={{'--n':news.length}}>{[0,1].map(copy=><span key={copy} aria-hidden={copy===1}>{news.map((text,i)=><i key={i}>{text}</i>)}</span>)}</p></div></div>
 </main>;
}
