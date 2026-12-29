import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {CalendarDays,ChevronRight,GraduationCap,Music,Newspaper,PackageOpen,Plus,Radio,Settings,Swords,Wifi,PartyPopper} from 'lucide-react';
import MenuStage from './MenuStage.jsx';
import DevDeck from './DevDeck.jsx';
import TesterBoard from './TesterBoard.jsx';
import HowToPlay from './HowToPlay.jsx';
import Guide from './Guide.jsx';
import {openMusic} from './MusicPlayer.jsx';
import {topFive} from '../lib/faces.js';
import NbaToday from './NbaToday.jsx';
import {supabase} from '../lib/supabase.js';
import {useNBAGames} from '../lib/nbaFeed.js';
import {readCachedMyNBAPlayerPool,refreshMyNBAPlayerPool} from '../lib/mynbaPlayerPool.js';
import {APP_VERSION} from '../lib/release.js';
import {useQueueStatus} from '../lib/vaultOnline.js';
import {timeLeft} from '../lib/liveEvents.js';
import {labelOf} from '../lib/eventNames.js';
import {teamInfo,teamLogo} from '../lib/mynba.js';
import {franchiseSummary} from '../lib/gm/save.js';
import {readBrief} from '../lib/vaultBrief.js';
import {seasonAt} from '../lib/seasons.js';
import {newYearNow} from '../lib/newYear.js';

const hide=event=>{event.currentTarget.style.display='none';};
function readFranchise(){const saved=franchiseSummary();return saved&&{...saved,name:teamInfo(saved.team)[1]};}
const initials=name=>String(name||'CL').split(/\s+/).filter(Boolean).map(x=>x[0]).join('').slice(0,3).toUpperCase();
const stageOf=f=>['playin','playoffs'].includes(f.phase)?'Playoffs':f.phase==='offseason'?'Offseason':'Game '+Math.min(82,f.played+1);
// Things you can jump straight back into. Only what is true right now, so some days there are none.
function Now({items}){return items.length?<section className="nw" aria-label="Right now">{items.map(item=><button type="button" key={item.id} style={{'--t':item.color}} onClick={item.go}><i>{item.logo?<img src={item.logo} alt="" onError={hide}/>:<item.icon size={21}/>}</i><span><b>{item.title}</b><small>{item.text}</small></span></button>)}</section>:null;}

export default function ModeHub({leagues=[],isDeveloper=false,hasVault=false,userId,live,onDeveloper,onCreate,onJoin,onSelect,onMyNBA,onMyTeam,onMyCareer,onWager,onEvents,onSettings,onUpdates}){
 const franchise=useMemo(readFranchise,[]),brief=useMemo(()=>readBrief(userId),[userId]),[help,setHelp]=useState(false);
 const [pool,setPool]=useState(readCachedMyNBAPlayerPool);
 const faces=useMemo(()=>topFive(pool),[pool]);
 const loadPool=useCallback(force=>{refreshMyNBAPlayerPool(supabase,{force}).then(rows=>{if(rows?.length)setPool(rows);}).catch(()=>{});},[]);
 useEffect(()=>{loadPool(false);},[loadPool]);
 const nba=useNBAGames(supabase,Boolean(userId),()=>loadPool(true)),queue=useQueueStatus(supabase,Boolean(userId)&&hasVault),league=leagues[0],running=live?.live||[];
 const modes=[
  {id:'mynba',title:['My','Franchise'],tab:'Franchise',joined:true,face:0,short:'Pick a team',blurb:'Run a franchise. Trade, train and chase the title.',facts:franchise?[franchise.name,franchise.record,stageOf(franchise)]:[],cta:franchise?'Continue':'Pick a team',onOpen:onMyNBA},
  hasVault&&{id:'myteam',title:['Hardwood','Vault'],tab:'Vault',joined:true,face:1,short:'Cards and games',blurb:'Open packs, build a five and run the floor yourself.',facts:brief?.rating?['Season '+seasonAt().n,brief.rating+' overall',brief.record,brief.floor?'Climb floor '+brief.floor:'']:[],onOpen:onMyTeam},
  isDeveloper&&{id:'mycareer',title:['Road to','the Ring'],tab:'Road',face:2,short:'Your career',blurb:'Build a player, get drafted and chase the ring.',onOpen:onMyCareer},
  {id:'fantasy',title:['Fantasy','League'],tab:'Fantasy',face:3,short:'Create a league',blurb:'Draft, trade and beat your friends every week.',facts:league?[league.name]:[],cta:league?'Open league':'Create a league',onOpen:()=>league?onSelect(league.id):onCreate()},
  isDeveloper&&{id:'wager',title:['Wager','Mode'],tab:'Wager',face:4,short:'Virtual credits',blurb:'Call the games with virtual credits.',onOpen:onWager},
 ].filter(Boolean);
 const ny=newYearNow(),now=[
  ny&&hasVault&&{id:'ny',title:ny.eve?'New Year’s Eve':'Happy New Year',text:'2x credits and a free pack today',color:'#ffd35c',icon:PartyPopper,go:onMyTeam},
  ...running.slice(0,2).map(event=>({id:event.id,title:labelOf(event.kind,event.payload),text:timeLeft(event,live.now)+' left',color:'#ffd35c',icon:Radio,go:event.kind==='pack'||event.kind==='credits'||event.kind==='odds'?onMyTeam:onEvents})),
  hasVault&&queue.searching>0&&{id:'queue',title:queue.searching===1?'Someone wants a game':queue.searching+' want a game',text:'HardwoodVault online',color:'#c57bff',icon:Wifi,go:onMyTeam},
  hasVault&&brief?.free>0&&{id:'packs',title:brief.free+(brief.free===1?' free pack':' free packs'),text:'Waiting in the Vault',color:'#c57bff',icon:PackageOpen,go:onMyTeam},
  franchise&&{id:'gm',title:stageOf(franchise),text:franchise.name+', '+franchise.record,color:'#ff5566',logo:teamLogo(franchise.team),go:onMyNBA},
  league&&{id:'league',title:league.name,text:'Fantasy league',color:'#ff4d78',icon:Swords,go:()=>onSelect(league.id)},
 ].filter(Boolean);
 const tries=[{id:'night',name:'Win a One Night game',text:'In the Vault, under Play. Real score, real clock',go:onMyTeam},{id:'school',name:'Do the practice',text:'Also under Play. It gives you a free pack',go:onMyTeam},{id:'gm',name:'Play a franchise game yourself',text:'Pick Play game, then Take over',go:onMyNBA}];
 const quick=[['Events',CalendarDays,onEvents],['Music',Music,openMusic],['How to play',GraduationCap,()=>setHelp(true)],["What’s new",Newspaper,onUpdates,APP_VERSION],['Settings',Settings,onSettings]];
 return <main className={'hub'+(isDeveloper?' hub-dev':'')}>
  <MenuStage items={modes} faces={faces} label="Game modes" start="mynba"/>
  {isDeveloper&&<DevDeck supabase={supabase} live={live} nba={nba} queue={queue} onDeveloper={onDeveloper} onVault={onMyTeam}/>}
  <Now items={now}/>
  <nav className="hub-quick" aria-label="More">{quick.map(([name,Icon,open,extra])=><button type="button" key={name} onClick={open}><Icon size={22}/><b>{name}</b>{extra&&<small>{extra}</small>}</button>)}</nav>
  {hasVault&&!isDeveloper&&userId&&<TesterBoard supabase={supabase} tries={tries}/>}
  {userId&&<NbaToday nba={nba} players={pool}/>}
  <section className="hub-leagues"><header className="ui-head"><h2>Fantasy leagues</h2><span><button type="button" onClick={onCreate}><Plus size={16}/> Create</button><button type="button" onClick={onJoin}>Join</button></span></header>
   {leagues.length?<div className="hub-league-list">{leagues.map(row=><button type="button" key={row.id} onClick={()=>onSelect(row.id)}><i>{initials(row.name)}</i><span><b>{row.name}</b><small>{row.format||'Fantasy'}</small></span><em>{row.role==='commissioner'?'Commissioner':'Manager'}</em><ChevronRight size={18}/></button>)}</div>
    :<div className="ui-empty"><b>No leagues yet</b><p>Create one for your crew, or join with an invite code.</p></div>}
  </section>
  <Guide id="menu"/>
  {help&&<HowToPlay modes={modes} isDeveloper={isDeveloper} onClose={()=>setHelp(false)}/>}
 </main>;
}
