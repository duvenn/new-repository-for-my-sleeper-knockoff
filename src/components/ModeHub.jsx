import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {CalendarDays,ChevronRight,Lock,Music,Newspaper,Plus,Settings,Shield,Trophy} from 'lucide-react';
import MenuStage from './MenuStage.jsx';
import {openMusic} from './MusicPlayer.jsx';
import {TEAM_COLORS} from '../lib/athleteArt.js';
import NbaToday,{headline} from './NbaToday.jsx';
import {supabase} from '../lib/supabase.js';
import {gameDay,useNBAGames} from '../lib/nbaFeed.js';
import {readCachedMyNBAPlayerPool,refreshMyNBAPlayerPool} from '../lib/mynbaPlayerPool.js';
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
const initials=name=>String(name||'CL').split(/\s+/).filter(Boolean).map(x=>x[0]).join('').slice(0,3).toUpperCase();

export default function ModeHub({leagues=[],isDeveloper=false,hasVault=false,userId,onCreate,onJoin,onSelect,onMyNBA,onMyTeam,onMyCareer,onWager,onEvents,onSettings,onUpdates}){
 const franchise=useMemo(readFranchise,[]);
 const [pool,setPool]=useState(readCachedMyNBAPlayerPool);
 const stars=useMemo(()=>pool.filter(p=>p.headshotUrl).sort((a,b)=>b.overall-a.overall),[pool]);
 const loadPool=useCallback(force=>{refreshMyNBAPlayerPool(supabase,{force}).then(rows=>{if(rows?.length)setPool(rows);}).catch(()=>{});},[]);
 useEffect(()=>{loadPool(false);},[loadPool]);
 const nba=useNBAGames(supabase,Boolean(userId),()=>loadPool(true));
 const franchiseStar=useMemo(()=>franchise?stars.find(p=>p.team===franchise.team):null,[franchise,stars]);
 const others=stars.filter(p=>p!==franchiseStar);
 const today=gameDay(new Date().toISOString()),recent=nba.games.filter(game=>game.state!=='pre'||gameDay(game.starts_at)===today).slice(-12);
 const news=recent.length?recent.map(headline):franchise?.news?.length?franchise.news:['Real NBA scores show up here on game days.'];
 const league=leagues[0];
 const modes=[
  {id:'mynba',title:['My','Franchise'],joined:true,tone:'red',pose:'layup',colors:TEAM_COLORS[franchise?.team]||['#c41a30','#ffffff'],photo:(franchiseStar||others[0])?.headshotUrl,artPlayer:franchiseStar||others[0]||{id:'menu-franchise',name:'Franchise Star',team:'LAL',position:'SF'},blurb:'Run a franchise. Trade, train and chase the title.',facts:franchise?[franchise.name,franchise.record,franchise.phase==='playoffs'?'Playoffs':franchise.phase==='offseason'?'Offseason':'Game '+Math.min(82,franchise.played+1)]:[],cta:franchise?'Continue':'Pick a team',onOpen:onMyNBA},
  hasVault&&{id:'myteam',title:['Hardwood','Vault'],joined:true,tone:'purple',pose:'dunk',colors:['#7a2fa8','#ffd97a'],rim:'#e3b6ff',photo:others[1]?.headshotUrl,artPlayer:others[1]||others[0]||{id:'menu-vault',name:'Vault Legend',team:'PHX',position:'SG'},blurb:'Rip packs, build a five and take it online.',facts:['4 ways to play','Legends'],onOpen:onMyTeam},
  isDeveloper&&{id:'mycareer',title:['Road to','the Ring'],tone:'lime',pose:'stand',colors:['#5f8a1c','#ffffff'],rim:'#c7fb62',artPlayer:others[2]||others[0]||{id:'menu-career',name:'Rising Rookie',team:'OKC',position:'PG'},blurb:'Build a player, get drafted and chase the ring.',onOpen:onMyCareer},
  {id:'fantasy',title:['Fantasy','League'],tone:'crimson',pose:'jumper',colors:['#8c1526','#ffc7cd'],artPlayer:others[3]||others[0]||{id:'menu-fantasy',name:'League Captain',team:'BOS',position:'SG'},blurb:'Draft, trade and beat your friends every week.',facts:league?[league.name]:[],cta:league?'Open league':'Create a league',onOpen:()=>league?onSelect(league.id):onCreate()},
  isDeveloper&&{id:'wager',title:['Wager','Mode'],tone:'gold',pose:'cross',colors:['#8a5a0c','#ffe7a6'],artPlayer:others[4]||others[0]||{id:'menu-wager',name:'Court General',team:'MIA',position:'PG'},blurb:'Call the games with virtual credits.',onOpen:onWager},
 ].filter(Boolean);
 return <main className="hub">
  <MenuStage items={modes} label="Game modes" start="mynba"/>
  <nav className="hub-quick" aria-label="More">{[['Events',CalendarDays,onEvents],['Music',Music,openMusic],["What’s new",Newspaper,onUpdates,APP_VERSION],['Settings',Settings,onSettings]].map(([name,Icon,open,extra])=><button type="button" key={name} onClick={open}><Icon size={21}/><b>{name}</b>{extra&&<small>{extra}</small>}</button>)}</nav>

  {franchise&&<button type="button" className="hub-continue" onClick={onMyNBA}>
   <img src={teamLogo(franchise.team)} alt="" onError={hide}/>
   <span className="hub-continue-copy"><small>Continue MyFranchise</small><b>{franchise.name}</b>
    <span className="hub-progress"><span><i>{franchise.phase==='regular'?'Regular season':franchise.phase==='playoffs'?'Playoffs':'Offseason'}</i><i>{franchise.played}/82</i></span><span className="ui-bar"><i style={{width:franchise.played/82*100+'%'}}/></span></span></span>
   <strong>{franchise.record}</strong><ChevronRight size={20}/>
  </button>}

  {userId&&<NbaToday nba={nba} players={pool}/>}

  <section className="hub-leagues"><header className="ui-head"><h2>Fantasy leagues</h2><span><button type="button" onClick={onCreate}><Plus size={16}/> Create</button><button type="button" onClick={onJoin}>Join</button></span></header>
   {leagues.length?<div className="hub-league-list">{leagues.map(league=><button type="button" key={league.id} onClick={()=>onSelect(league.id)}><i>{initials(league.name)}</i><span><b>{league.name}</b><small>{league.format||'Fantasy'}</small></span><em>{league.role==='commissioner'?'Commissioner':'Manager'}</em><ChevronRight size={18}/></button>)}</div>
    :<div className="ui-empty"><b>No leagues yet</b><p>Create one for your crew, or join with an invite code.</p></div>}
  </section>

  <section className="hub-soon"><header className="ui-head"><h2>Coming later</h2></header><div>{[['MyGM',Shield],['Tournaments',Trophy]].map(([title,Icon])=><span key={title}><Icon size={18}/><b>{title}</b><Lock size={14}/></span>)}</div></section>

  <div className="hub-ticker"><b className="ui-wordmark">{recent.length?<>NBA<em> Scores</em></>:<>League<em> News</em></>}</b><div><p style={{'--n':news.length}}>{[0,1].map(copy=><span key={copy} aria-hidden={copy===1}>{news.map((text,i)=><i key={i}>{text}</i>)}</span>)}</p></div></div>
 </main>;
}
