import React,{Suspense,useCallback,useDeferredValue,useEffect,useMemo,useRef,useState} from 'react';
import {VAULT_LOCAL,VAULT_SLOT} from '../lib/slots.js';
import {skipIntro,rememberPlace,resumeOnce} from '../lib/resume.js';
import {createPortal} from 'react-dom';
import {Coins,Gamepad2,Home,Layers,PackageOpen,Users,X} from 'lucide-react';
import {supabase} from '../lib/supabase.js';
import {AUTO_SELL_TIERS,METER_REWARD,METER_SIZE,PACK_TYPES,POSITIONS,RARITIES,RARITY_ORDER,SERIES,assignCardToLineup,autoSellList,bestLineup,canSellCard,cardKey,cardRating,clashIn,fitsPosition,openVaultPack,packCostFor,rarityOf,sellCardValue} from '../lib/myteamRules.js';
import {TYPES,franchiseOf,seasonLabel,teamName,versionsOf} from '../lib/cardLibrary.js';
import {loadLibrary,useLibrary} from '../lib/useLibrary.js';
import Overlay from './Overlay.jsx';
import Arriving from './Arriving.jsx';
import {useKeepPlace} from '../lib/keepPlace.js';
import {onBeforeRefresh} from '../lib/release.js';
import PackOpening from './PackOpening.jsx';
import Intro from './Intro.jsx';
import VaultGame from './VaultGame.jsx';
import VaultContest,{ContestPicker} from './VaultContest.jsx';
import Exhibition from './Exhibition.jsx';
import {teamFrom} from '../lib/seasonTeams.js';
import OnlineGame,{OnlineSearch} from './VaultOnline.jsx';
import {useQueueStatus} from '../lib/vaultOnline.js';
import {MODS} from '../lib/court.js';
import {sfx} from '../lib/sound.js';
import {FLOORS,LEVELS,emptyRecord,settleClimb} from '../lib/myteamGame.js';
import {timeLeft} from '../lib/liveEvents.js';
import {PickOne} from './VaultDesk.jsx';
import {pickKnown} from '../lib/fame.js';
import {DEAL_OFF,MAX_LEVEL,MAX_REWARD,dayOf,dealOfDay,levelFor,matesIn,readyLineup,setReady,setsFor,tradeChoices,xpFor} from '../lib/vaultSystems.js';
import VaultHome from './vault/VaultHome.jsx';
import VaultPlay,{NightSheet} from './vault/VaultPlay.jsx';
import VaultShop from './vault/VaultShop.jsx';
import VaultLineup,{SwapSheet} from './vault/VaultLineup.jsx';
import VaultCards from './vault/VaultCards.jsx';
import CardSheet from './vault/CardSheet.jsx';
import NightGame from './vault/NightGame.jsx';
import CourtSchool from './CourtSchool.jsx';
import ModeSlot from './ModeSlot.jsx';
import Guide,{takeAsk} from './Guide.jsx';
import {writeBrief} from '../lib/vaultBrief.js';
import {cleanKit,gameKit,wornBy} from '../lib/vaultKit.js';
import {fromCards} from '../lib/cast.js';
import {DAILY_PACK,addDaily,blankDaily,dailyList,dailyReady,freshDaily} from '../lib/vaultDaily.js';
import {STAR_LEVELS,nightCardId} from '../lib/nightGames.js';
import SeasonSheet from './vault/SeasonTrack.jsx';
import {blankSeason,cleanSeason,collect,gameXp,rollSeason,seasonAt,waitingLevels} from '../lib/seasons.js';
import {NY_CREDIT,NY_WIN,giftId,giftNow,newYearNow,winId} from '../lib/newYear.js';
import {cleanPark,payFor,settlePark} from '../lib/places.js';
import {cleanDesign,cleanYou} from '../lib/wear.js';
import {lazyMode} from '../lib/lazyMode.jsx';
const VaultPark=lazyMode(()=>import('./park/VaultPark.jsx'));
import {CardPhoto} from './MyTeamCards.jsx';

const uid=()=>globalThis.crypto?.randomUUID?.()||'mt-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const fits=fitsPosition;
// What a save keeps about a card. Its season stats come back from the library, so they are never stored twice.
const makeCard=pull=>({id:uid(),v:pull.v,ovr:pull.ovr,rarity:pull.rarity,type:pull.type,prime:Boolean(pull.prime),acquiredAt:new Date().toISOString(),isDuplicate:Boolean(pull.isDuplicate),...(pull.series?{series:pull.series}:{}),...(pull.night?{night:pull.night}:{}),player:pull.player});
function restoreCard(raw,library){
 const known=library?.byId.get(raw.v),player=known?.player||raw.player;if(!player?.name)return null;const ovr=known?.ovr??cardRating(raw);
 return {id:String(raw.id||uid()),v:String(raw.v||raw.id),ovr,rarity:rarityOf(ovr),type:known?.type||raw.type||'SEASON',prime:Boolean(known?.prime??raw.prime),acquiredAt:raw.acquiredAt||new Date().toISOString(),isDuplicate:Boolean(raw.isDuplicate),...(SERIES[raw.series]?{series:raw.series}:{}),...(known?.night?{night:known.night}:{}),player:{stats:{},...player}};
}
const slim=save=>({...save,collection:save.collection.map(({player:{stats,...player},night,...card})=>({...card,player}))});
// Opening packs moves the free-pack meter. Every tenth one earns an Aurora Chase.
const spendPacks=(s,id,free,count)=>{const filled=Math.floor((s.meter+count)/METER_SIZE),packs=free?addPacks(s.freePacks,{[id]:-count}):s.freePacks;return {freePacks:filled?addPacks(packs,{[METER_REWARD]:filled}):packs,meter:(s.meter+count)%METER_SIZE,packsOpened:s.packsOpened+count};};
const addPacks=(packs,changes)=>{const next={...packs};for(const [id,count] of Object.entries(changes))next[id]=Math.max(0,(next[id]||0)+count);return next;};
// Ten real cards to begin with: today's players, good enough for a first win.
function createStarterSave(library){
 const used=new Set(),collection=[],lineup={},today=library.list.filter(card=>card.type==='CURRENT'),take=(low,high,slot)=>{const list=today.filter(card=>!used.has(card.player.id)&&card.ovr>=low&&card.ovr<=high&&(!slot||card.player.position===slot)),faces=new Map(list.map(card=>[card.player.id,card])),pick=list.length?faces.get(pickKnown(library,[...faces.keys()],faces,Math.random())):null;if(!pick)return null;used.add(pick.player.id);const card=makeCard(pick);collection.push(card);return card;};
 for(const slot of POSITIONS){const card=take(74,80,slot);if(card)lineup[slot]=card.id;}for(let i=0;i<5;i++)take(68,76);
 return {version:2,credits:2500,packsOpened:0,collection,lineup,...normalizeExtras({freePacks:{tipoff:3,startingfive:1}}),createdAt:new Date().toISOString()};
}
const clampInt=(value,low,high,fallback)=>{const n=Math.floor(Number(value));return Number.isFinite(n)?Math.max(low,Math.min(high,n)):fallback;};
// Added after the first release, so older saves will not have them.
function normalizeExtras(raw){
 const record=raw.record&&typeof raw.record==='object'?raw.record:{},freePacks={};
 for(const [id,count] of Object.entries(raw.freePacks&&typeof raw.freePacks==='object'?raw.freePacks:{}))if(PACK_TYPES[id]&&Number(count)>0)freePacks[id]=Math.min(999,Math.floor(Number(count)));
 return {record:Object.fromEntries(Object.keys(emptyRecord()).map(key=>[key,Math.max(0,Math.floor(Number(record[key])||0))])),freePacks,claims:Array.isArray(raw.claims)?raw.claims.map(String).slice(0,200):[],payWithCredits:Boolean(raw.payWithCredits),
  climb:{floor:clampInt(raw.climb?.floor,1,FLOORS.length,1),lives:clampInt(raw.climb?.lives,1,3,3),best:clampInt(raw.climb?.best,0,FLOORS.length,0),clears:clampInt(raw.climb?.clears,0,1e6,0)},
  meter:clampInt(raw.meter,0,METER_SIZE-1,0),contestBest:clampInt(raw.contestBest,0,40,0),locked:Array.isArray(raw.locked)?raw.locked.map(String).slice(0,2000):[],
  // Added in 0.18.1: Court Time by card, which perks you picked, rewards taken from Sets, deals made, saved lineups, and a card choice still waiting.
  xp:numbers(raw.xp,1e6),perks:Object.fromEntries(Object.entries(plain(raw.perks)).filter(([,list])=>Array.isArray(list)).map(([key,list])=>[key,[0,1,2].map(i=>list[i]===1?1:0)])),sets:numbers(raw.sets,3),deals:Array.isArray(raw.deals)?raw.deals.map(String).slice(0,30):[],
  board:clampInt(raw.board,0,2,0),boards:[0,1,2].map(i=>Object.fromEntries(Object.entries(plain(raw.boards?.[i])).filter(([slot,id])=>POSITIONS.includes(slot)&&typeof id==='string'))),firstWin:clampInt(raw.firstWin,0,1e6,0),
  // Added in 0.1: what your five wear, stars from One Night games, tonight's list, and whether you've been to practice.
  kit:cleanKit(raw.kit),stars:numbers(raw.stars,3),daily:cleanDaily(raw.daily),school:Boolean(raw.school),
  // Added in 0.2: where you are in the season, and how you're doing in the park.
  season:cleanSeason(raw.season),park:cleanPark(raw.park),
  // Added in 0.3: who you are in the park, and a uniform of your own.
  you:cleanYou(raw.you),design:cleanDesign(raw.design),
  pending:raw.pending&&Array.isArray(raw.pending.cards)&&raw.pending.cards.length?{title:String(raw.pending.title||'Pick one').slice(0,60),cards:raw.pending.cards.slice(0,6).map(row=>({v:String(row.v),...(SERIES[row.series]?{series:row.series}:{})}))}:null};
}
const cleanDaily=raw=>raw&&typeof raw==='object'&&Number.isInteger(raw.day)?freshDaily({day:raw.day,count:numbers(raw.count,1e4),paid:Array.isArray(raw.paid)?raw.paid.map(String).slice(0,3):[]}):blankDaily();
const plain=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{};
const numbers=(value,max)=>Object.fromEntries(Object.entries(plain(value)).map(([key,n])=>[key,clampInt(n,0,max,0)]).filter(([,n])=>n>0));
const EMPTY={version:2,credits:0,packsOpened:0,collection:[],lineup:{},...normalizeExtras({}),createdAt:new Date().toISOString()};
function normalizeSave(raw,library){
 if(!raw||typeof raw!=='object')return library?createStarterSave(library):EMPTY;
 const collection=(Array.isArray(raw.collection)?raw.collection:[]).map(card=>card&&restoreCard(card,library)).filter(Boolean),lineup={};
 POSITIONS.forEach(slot=>{const id=raw.lineup?.[slot];if(id&&collection.some(c=>c.id===id))lineup[slot]=id;});
 return {version:2,credits:Math.max(0,Number(raw.credits)||0),packsOpened:Math.max(0,Number(raw.packsOpened)||0),collection,lineup,...normalizeExtras(raw),createdAt:raw.createdAt||new Date().toISOString()};
}
function readLocal(key){try{const value=JSON.parse(localStorage.getItem(key)||'null');return value&&typeof value==='object'?value:null;}catch{return null;}}
function writeLocal(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch(error){console.warn('HardwoodVault local save failed:',error);}}
// Older seasons stay in the database under their own slots and are never written to.
const SLOT=VAULT_SLOT,KEY=VAULT_LOCAL,OLD_KEYS=['courtside-myteam-v1:','courtside-vault-s2:'];
function saveRow(userId,save){return {user_id:userId,save_slot:SLOT,save_state:slim(save),updated_at:new Date().toISOString()};}
// What a card can be found by. Worked out once per card, so typing stays quick with every card in the list.
const searchable=new WeakMap();
const searchText=card=>{let text=searchable.get(card);if(text===undefined){text=(card.player.name+' '+card.player.team+' '+teamName(card.player.team)+' '+card.player.season+' '+TYPES[card.type]?.[0]).toLowerCase();if(/[^\x20-\x7e]|'/.test(text))text=text.normalize('NFKD').replace(/[\u0300-\u036f’']/g,'');searchable.set(card,text);}return text;};

export default function MyTeam({onBack,userId,name='',isDeveloper=false,isTester=false,live}){
 const storageKey=KEY+String(userId||'local'),{library,failed}=useLibrary();
 const [save,setSave]=useState(()=>normalizeSave(readLocal(KEY+String(userId||'local')),null));
 const [tab,setTab]=useState(()=>{const was=resumeOnce('vault');return ['play','packs','lineup','collection'].includes(was)?was:'home';}),[filters,setFilters]=useState({tier:'ALL',search:'',sort:'rating',position:'ALL',kind:'ALL',club:'ALL'}),{tier,search,sort,position,kind,club}=filters;
 const [selected,setSelected]=useState(null),[pickSlot,setPickSlot]=useState(null),[packSession,setPackSession]=useState(null),[toast,setToast]=useState(''),[game,setGame]=useState(null),[claiming,setClaiming]=useState('');
 const [saveStatus,setSaveStatus]=useState(userId?'SYNCING':'LOCAL SAVE'),[showIntro,setShowIntro]=useState(()=>!skipIntro('myteam'));
 const [view,setView]=useState('mine'),[autoSell,setAutoSell]=useState(null),[contest,setContest]=useState(null),[online,setOnline]=useState(null),[searching,setSearching]=useState(false),[picking,setPicking]=useState(null),[format,setFormat]=useState('quarters'),[exhibit,setExhibit]=useState(false),[shop,setShop]=useState(null),[night,setNight]=useState(null),[nightGame,setNightGame]=useState(null),[school,setSchool]=useState(null),[track,setTrack]=useState(false),[inPark,setInPark]=useState(false),[ny,setNy]=useState(newYearNow);
 useEffect(()=>{const id=window.setInterval(()=>setNy(newYearNow()),30000);return()=>window.clearInterval(id);},[]);
 const ready=useRef(false),saveTimer=useRef(null),cloudReady=useRef(false),localTimer=useRef(null),latest=useRef(null);
 latest.current=save;
 const notify=message=>{setToast(message);window.setTimeout(()=>setToast(''),2600);};
 useEffect(()=>{
  let cancelled=false;
  ready.current=false;cloudReady.current=false;setSaveStatus('SYNCING');
  (async()=>{
   const cards=await loadLibrary(),local=readLocal(storageKey);
   if(!supabase||!userId){if(!cancelled){setSave(normalizeSave(local,cards));ready.current=true;setSaveStatus('LOCAL SAVE');}return;}
   const {data,error}=await supabase.from('myteam_saves').select('save_state').eq('user_id',userId).eq('save_slot',SLOT).maybeSingle();
   if(error)throw error;
   let next;
   if(data?.save_state)next=normalizeSave(data.save_state,cards);
   else{
    next=normalizeSave(local,cards);
    const {error:writeError}=await supabase.from('myteam_saves').upsert(saveRow(userId,next),{onConflict:'user_id,save_slot'});
    if(writeError)throw writeError;
   }
   try{OLD_KEYS.forEach(key=>localStorage.removeItem(key+userId));}catch{/* nothing to clear */}
   if(!cancelled){setSave(next);ready.current=true;cloudReady.current=true;setSaveStatus('CLOUD SAVED');}
  })().catch(error=>{
   if(cancelled)return;
   loadLibrary().then(cards=>{if(cancelled)return;setSave(normalizeSave(readLocal(storageKey),cards));ready.current=true;}).catch(()=>{});setSaveStatus('LOCAL ONLY');
   console.warn('HardwoodVault cloud save unavailable; local progress is preserved.',error.message||error);
   notify('Cloud save unavailable. Your HardwoodVault on this device still works.');
  });
  return()=>{cancelled=true;if(saveTimer.current)window.clearTimeout(saveTimer.current);};
 },[userId,storageKey]);
 useEffect(()=>{
  if(!ready.current)return;
  // Writing a big collection takes a moment, so do it once things settle instead of on every tap.
  window.clearTimeout(localTimer.current);
  localTimer.current=window.setTimeout(()=>{localTimer.current=null;writeLocal(storageKey,slim(latest.current));},350);
 },[save,storageKey]);
 useEffect(()=>{
  const flush=()=>{if(!localTimer.current)return;window.clearTimeout(localTimer.current);localTimer.current=null;writeLocal(storageKey,slim(latest.current));};
  const hidden=()=>{if(document.visibilityState==='hidden')flush();};
  window.addEventListener('pagehide',flush);document.addEventListener('visibilitychange',hidden);
  return()=>{flush();window.removeEventListener('pagehide',flush);document.removeEventListener('visibilitychange',hidden);};
 },[storageKey]);
 useEffect(()=>{
  // If the cloud save could not be read, never write over it with whatever this device has.
  if(!ready.current||!cloudReady.current||!supabase||!userId)return;
  if(saveTimer.current)window.clearTimeout(saveTimer.current);
  saveTimer.current=window.setTimeout(async()=>{
   try{const {error}=await supabase.from('myteam_saves').upsert(saveRow(userId,save),{onConflict:'user_id,save_slot'});if(error)throw error;setSaveStatus('CLOUD SAVED');}
   catch(error){setSaveStatus('LOCAL ONLY');console.warn('HardwoodVault cloud save failed:',error.message||error);}
  },700);
  return()=>{if(saveTimer.current)window.clearTimeout(saveTimer.current);};
 },[save,userId]);
 useEffect(()=>onBeforeRefresh(async()=>{
  if(!supabase||!userId||!cloudReady.current)return;
  if(saveTimer.current)window.clearTimeout(saveTimer.current);
  const {error}=await supabase.from('myteam_saves').upsert(saveRow(userId,save),{onConflict:'user_id,save_slot'});
  if(error)throw error;
 }),[save,userId]);
 const lineupCards=useMemo(()=>POSITIONS.map(slot=>({slot,card:save.collection.find(c=>c.id===save.lineup?.[slot])||null})),[save]);
 const lineupRating=useMemo(()=>{const ratings=lineupCards.map(x=>x.card?cardRating(x.card):0).filter(Boolean);return ratings.length?Math.round(ratings.reduce((a,b)=>a+b,0)/ratings.length):0;},[lineupCards]);
 const wanted=useMemo(()=>search.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f’']/g,'').split(/\s+/).filter(Boolean),[search]),deferred=useDeferredValue(wanted);
 // Search by name, team, year or kind of card, in any order: "bulls 1996", "rookie lebron".
 const matches=useCallback(card=>(tier==='ALL'||card.rarity===tier)&&(position==='ALL'||card.player.position===position)&&(kind==='ALL'||card.type===kind||kind==='FOIL'&&card.series||kind==='PRIME'&&card.prime)&&(club==='ALL'||franchiseOf(card.player.team)===club)&&(!deferred.length||(text=>deferred.every(word=>text.includes(word)))(searchText(card))),[tier,position,kind,club,deferred]);
 const filtered=useMemo(()=>save.collection.filter(matches).sort((sort==='new'?(a,b)=>String(b.acquiredAt).localeCompare(String(a.acquiredAt)):sort==='name'?(a,b)=>a.player.name.localeCompare(b.player.name)||cardRating(b)-cardRating(a):sort==='time'?(a,b)=>(save.xp[b.v]||0)-(save.xp[a.v]||0)||cardRating(b)-cardRating(a):()=>0)).sort(sort==='rating'?(a,b)=>cardRating(b)-cardRating(a):()=>0),[save.collection,matches,sort,save.xp]);
 const photoFor=useCallback(card=>card?.player.headshotUrl||null,[]);
 const gallery=useMemo(()=>view==='all'&&library?[...library.list].sort((a,b)=>b.ovr-a.ovr||b.player.season-a.player.season):[],[view,library]);
 const ownedKeys=useMemo(()=>new Set(save.collection.map(card=>card.v)),[save.collection]);
 const isMissing=useCallback(card=>!ownedKeys.has(card.v),[ownedKeys]);
 const listKey=[sort,view,tier,position,kind,club,deferred.join(' '),view==='all'?ownedKeys.size:''].join('|');
 const shownGallery=useMemo(()=>gallery.filter(matches),[gallery,matches]);
 const tierCounts=useMemo(()=>Object.fromEntries(RARITY_ORDER.map(name=>[name,save.collection.filter(c=>c.rarity===name).length])),[save.collection]);
 const ownedTiers=useMemo(()=>{const out=Object.fromEntries(RARITY_ORDER.map(name=>[name,0]));if(library)for(const v of ownedKeys){const card=library.byId.get(v);if(card)out[card.rarity]++;}return out;},[library,ownedKeys]);
 const isSyncing=Boolean(userId)&&saveStatus==='SYNCING';
 const accessLevel=(isDeveloper||isTester)&&!save.payWithCredits?isDeveloper?'developer':'tester':'public';
 const today=dealOfDay(),priceFor=id=>Math.round(packCostFor(id,accessLevel)*(id===today?1-DEAL_OFF:1)/10)*10;
 // Cards in any of your three lineups, and locked ones, are safe from trades and auto-sell.
 const boards=useMemo(()=>save.boards.map((board,i)=>i===save.board?save.lineup:board),[save.boards,save.board,save.lineup]),keep=useMemo(()=>new Set([...save.locked,...boards.flatMap(board=>Object.values(board)).filter(Boolean)]),[boards,save.locked]);
 const five=useMemo(()=>lineupCards.map(row=>row.card).filter(Boolean),[lineupCards]),pairs=useMemo(()=>matesIn(library,five),[library,five]);
 const owned=ownedKeys,pendingCards=useMemo(()=>library&&save.pending?save.pending.cards.map(row=>library.byId.get(row.v)&&{...library.byId.get(row.v),...(row.series?{series:row.series}:{})}).filter(Boolean):[],[library,save.pending]);
 const waiting=useMemo(()=>library?setsFor(library,save.collection).filter(set=>setReady(set,save.sets[set.id])).length:0,[library,save.collection,save.sets]);
 const queue=useQueueStatus(supabase,Boolean(userId)&&(isDeveloper||isTester)&&(tab==='home'||tab==='play'));
 const liveNow=live?.live||[],boostEvent=liveNow.find(event=>event.kind==='odds'),boost=Number(boostEvent?.payload.multiplier)||1,doubleEvent=liveNow.find(event=>event.kind==='double'),credit=Math.max(Number(doubleEvent?.payload.multiplier)||1,ny?NY_CREDIT:1),mods=liveNow.filter(event=>event.kind==='mod').map(event=>event.payload.mod).filter(id=>MODS[id]);
 const drops=liveNow.filter(event=>(event.kind==='pack'||event.kind==='credits')&&!save.claims.includes(event.id));
 const tally=(state,done)=>({...state,daily:addDaily(state.daily,done)});
 // Season XP. New Year's and double credits count for it too.
 const withXp=(state,xp)=>{const now=seasonAt().n;return {...state,season:{...(state.season.n===now?state.season:blankSeason(now)),xp:(state.season.n===now?state.season.xp:0)+Math.round(xp*credit)}};};
 const takeLevels=levels=>{if(!library)return;const open=waitingLevels(latest.current.season),list=levels.filter(level=>open.includes(level));if(!list.length)return;const out=collect(latest.current,list,library,makeCard);setSave(s=>{const again=waitingLevels(s.season),mine=list.filter(level=>again.includes(level));return mine.length?{...collect(s,mine,library,()=>null).save,collection:[...s.collection,...out.cards]}:s;});sfx('coin');if(out.cards.length){setTrack(false);setPackSession({id:uid(),packType:'headliners',name:'Season '+save.season.n,deal:true,cards:out.cards});}else notify(list.length===1?'It’s yours.':list.length+' rewards are yours.');};
 useEffect(()=>{if(!library||!ready.current||isSyncing)return;const out=rollSeason(latest.current,library,makeCard);if(!out)return;setSave(s=>s.season.n>=out.save.season.n?s:out.save);notify(out.levels?'Season '+out.from+' is over. Everything you earned is in your account.':'Season '+out.save.season.n+' has started.');},[library,saveStatus]);
 const gift=giftNow(ny,save.claims),takeGift=()=>{if(!gift)return;const id=giftId(ny);setSave(s=>s.claims.includes(id)?s:{...s,claims:[id,...s.claims].slice(0,200),freePacks:addPacks(s.freePacks,{[gift.pack]:1})});sfx('coin');notify('Your '+gift.name+' is waiting in Packs.');};
 const openPack=(id,count=1)=>{
  if(isSyncing){notify('Loading your saved collection.');return;}
  if(!library){notify('The cards are still loading. Try again in a moment.');return;}
  const config=PACK_TYPES[id]||PACK_TYPES.tipoff,free=save.freePacks[id]>0,cost=free?0:priceFor(id)*count;
  if(free&&save.freePacks[id]<count)return;
  if(save.credits<cost){notify('You need '+cost.toLocaleString()+' credits for '+(count>1?'those packs.':'this pack.'));return;}
  setShop(null);const have=new Set(save.collection.map(cardKey)),pulls=Array.from({length:count},()=>{const cards=openVaultPack(library,id,{owned:have,boost});if(!config.pick)cards.forEach(card=>have.add(cardKey(card)));return cards;}).flat(),drawn=config.pick?[]:pulls.map(makeCard);
  if(config.pick&&pulls.length){setSave(s=>tally({...s,credits:s.credits-cost,...spendPacks(s,id,free,count),pending:{title:config.name,cards:pulls.map(card=>({v:card.v,...(card.series?{series:card.series}:{})}))}},{packs:count}));sfx('rip');return;}
  if(!drawn.length){notify('That pack is empty right now. Try another one.');return;}
  setSave(s=>tally({...s,credits:s.credits-cost,...spendPacks(s,id,free,count),collection:[...s.collection,...drawn]},{packs:count}));
  setPackSession({id:uid(),packType:config.id,name:count>1?count+' '+config.name+' packs':config.name,count,cards:drawn});
 };
 const keepOne=card=>{const fresh=makeCard({...card,isDuplicate:save.collection.some(item=>cardKey(item)===cardKey(card))});setSave(s=>s.pending?{...s,pending:null,collection:[...s.collection,fresh]}:s);notify(card.player.name+' is yours.');};
 const tradeUp=(row,used)=>{const gone=new Set(used.map(card=>card.id)),choices=tradeChoices(library,row.gets,{owned:ownedKeys});setSave(s=>tally({...s,collection:s.collection.filter(card=>!gone.has(card.id)),pending:{title:'Trade-Up: '+RARITIES[row.gets].name,cards:choices.map(card=>({v:card.v}))}},{trade:1}));};
 const makeDeal=(deal,used)=>{if(save.deals.includes(deal.id))return;const gone=new Set(used.map(card=>card.id)),card=makeCard({...deal.card,isDuplicate:ownedKeys.has(deal.card.v)});setSave(s=>s.deals.includes(deal.id)?s:tally({...s,deals:[deal.id,...s.deals].slice(0,30),collection:[...s.collection.filter(item=>!gone.has(item.id)),card]},{trade:1}));setPackSession({id:uid(),packType:'headliners',name:'This week’s deal',deal:true,cards:[card]});};
 const claimSet=set=>{const got=save.sets[set.id]||0;if(!setReady(set,got))return;const id=set.steps[got][1];setSave(s=>(s.sets[set.id]||0)!==got?s:({...s,sets:{...s.sets,[set.id]:got+1},freePacks:addPacks(s.freePacks,{[id]:1})}));sfx('coin');notify('A free '+PACK_TYPES[id].name+' pack is waiting in Packs.');};
 const pickPerk=(v,at,which)=>setSave(s=>{const list=[0,1,2].map(i=>s.perks[v]?.[i]||0);list[at]=which;return {...s,perks:{...s.perks,[v]:list}};});
 const switchBoard=i=>{if(i===save.board)return;setSave(s=>{const next=s.boards.map((board,n)=>n===s.board?s.lineup:board),lineup=Object.fromEntries(Object.entries(next[i]).filter(([,id])=>s.collection.some(card=>card.id===id)));return {...s,boards:next,board:i,lineup};});};
 const claim=async event=>{
  if(claiming||isSyncing)return;
  setClaiming(event.id);
  try{
   const {data,error}=await supabase.rpc('claim_live_event',{p_id:event.id});
   if(error)throw error;
   setSave(s=>{
    if(s.claims.includes(event.id))return s;
    const next={...s,claims:[event.id,...s.claims].slice(0,200)};
    if(data.kind==='credits')next.credits=s.credits+Number(data.payload.amount);
    else if(PACK_TYPES[data.payload.pack])next.freePacks={...s.freePacks,[data.payload.pack]:(s.freePacks[data.payload.pack]||0)+Number(data.payload.quantity)};
    return next;
   });
   sfx('coin');notify(data.kind==='credits'?Number(data.payload.amount).toLocaleString()+' credits added.':data.payload.quantity+' '+(PACK_TYPES[data.payload.pack]?.name||'packs')+' added. Open them in Packs.');
  }catch(error){notify(error.message||'That drop could not be claimed.');}
  finally{setClaiming('');}
 };
 const takeDaily=item=>{const now=freshDaily(save.daily);if(!dailyReady(now,item))return;const last=now.paid.length===2;setSave(s=>{const daily=freshDaily(s.daily);return dailyReady(daily,item)?{...withXp(s,250),credits:s.credits+item.credits,daily:{...daily,paid:[...daily.paid,item.id]},freePacks:last?addPacks(s.freePacks,{[DAILY_PACK]:1}):s.freePacks}:s;});notify(last?'That’s all three. A free '+PACK_TYPES[DAILY_PACK].name+' pack is waiting.':item.credits+' credits.');};
 const lineupReady=!isSyncing&&lineupCards.every(row=>row.card);
 const playable=()=>{if(isSyncing){notify('Loading your saved collection.');return false;}if(!lineupReady){notify('Fill all five lineup spots first.');return false;}return true;};
 // A game in the park, once it's over: rep, credits, and everything the card he played as gets from it.
 const settleRun=({court,won,people,row,quit},card)=>{const before=latest.current.park,{park,rep}=settlePark(before,court,won,people),credits=quit?0:Math.round(payFor(court,won,before.streak,people)*credit);const earned=finishGame({park,credits,record:latest.current.record,pack:null},{won,dunks:0,lines:[{card,row}]});return {rep,total:park.rep,text:'+'+credits.toLocaleString()+' credits'+(court.stay&&won&&park.streak>1?', '+park.streak+' in a row':court.stay&&!won&&before.streak>1?'. Your run ends at '+before.streak:'')+(earned.daily?'. First win of the day, so there’s a free pack too':'')+'.'};};
 const startGame=(level,mode='quick',play=format)=>{if(!playable())return;const slots=mode==='triples'?['PG','SF','C']:POSITIONS;setGame({id:uid(),mode,level,slots,target:mode==='triples'?21:15,timed:mode==='quick'&&play==='quarters'?{quarters:4,length:120}:null,...(mode==='triples'?{venue:'threes'}:{}),lineup:readyLineup(library,lineupCards.filter(row=>slots.includes(row.slot)).map(row=>row.card),save)});};
 const startClimb=()=>startGame(FLOORS[save.climb.floor-1],'climb');
 const settleFloor=won=>{const out=settleClimb(latest.current.climb,won);return {...out,record:latest.current.record,note:won?(out.over?'You cleared the whole Climb.':'Floor '+out.climb.floor+' is next.'):out.over?'Out of lives. Back to floor 1.':out.climb.lives+(out.climb.lives===1?' life left.':' lives left.'),again:won&&!out.over?'Next floor':out.over?'Start over':'Try again'};};
 const finishGame=(outcome,played)=>{
  const before=latest.current,day=dayOf(Date.now()),daily=played?.won&&before.firstWin!==day?'startingfive':null,gains=(played?.lines||[]).filter(line=>line.card.v&&line.row).map(({card,row})=>{const old=before.xp[card.v]||0,gain=xpFor(row,played.won);return {card,gain,xp:old+gain,from:levelFor(old),to:levelFor(old+gain)};}),maxed=gains.filter(item=>item.to>=MAX_LEVEL&&item.from<MAX_LEVEL).length;
  setSave(s=>{const packs={};for(const [id,n] of [[outcome.pack,1],[daily,1],[MAX_REWARD,maxed]])if(id&&n)packs[id]=(packs[id]||0)+n;const mine=(played?.lines||[]).map(line=>line.row).filter(Boolean),add=key=>mine.reduce((sum,row)=>sum+(row[key]||0),0),did={games:1,wins:played?.won?1:0,threes:add('threes'),pts:add('pts'),reb:add('reb'),ast:add('ast'),stops:add('stl')+add('blk'),ft:add('ftm'),dunks:played?.dunks||0,climb:outcome.climb&&played?.won?1:0};const win1=ny&&!ny.eve&&played?.won&&!s.claims.includes(winId(ny));if(win1)packs[NY_WIN]=(packs[NY_WIN]||0)+1;return {...withXp(s,gameXp(mine,played?.won)*(outcome.park?1.15:1)),...(win1?{claims:[winId(ny),...s.claims].slice(0,200)}:{}),...(outcome.park?{park:outcome.park}:{}),daily:addDaily(s.daily,did),record:outcome.record,climb:outcome.climb||s.climb,credits:s.credits+outcome.credits,freePacks:addPacks(s.freePacks,packs),firstWin:daily?day:s.firstWin,xp:{...s.xp,...Object.fromEntries(gains.map(item=>[item.card.v,item.xp]))}};});
  if(ny&&!ny.eve&&played?.won&&!before.claims.includes(winId(ny)))notify('First win of '+ny.year+'. A Franchise Player pack is waiting.');
  return {gains,daily};
 };
 const finishContest=({score,credits})=>setSave(s=>({...withXp(s,60+score*7),credits:s.credits+credits,contestBest:Math.max(s.contestBest,score),daily:addDaily(s.daily,{contest:score})}));
 // A One Night game: stars for how hard it was, credits for each new one, and the card itself at three.
 const prize=useRef(null),finishNight=(game,level)=>{
  const had=latest.current.stars[game.id]||0,fresh=STAR_LEVELS.filter(row=>row.stars>had&&row.stars<=level.stars),credits=fresh.reduce((sum,row)=>sum+row.credits,0)*credit,won=level.stars===3&&had<3,source=won?library.byId.get(nightCardId(game)):null,card=source?makeCard({...source,isDuplicate:ownedKeys.has(source.v)}):null;
  setSave(s=>({...withXp(s,260+level.stars*90),credits:s.credits+credits,stars:{...s.stars,[game.id]:Math.max(had,level.stars)},collection:card?[...s.collection,card]:s.collection,daily:addDaily(s.daily,{night:1})}));if(card)prize.current={id:uid(),packType:'onenight',name:game.name,deal:true,cards:[card]};return {credits,card:Boolean(card)};
 };
 const leaveNight=()=>{setNightGame(null);if(prize.current){setPackSession(prize.current);prize.current=null;}};
 const onlineWin=match=>setSave(s=>s.claims.includes('online:'+match.id)?s:{...withXp(s,340),credits:s.credits+500*credit,claims:['online:'+match.id,...s.claims].slice(0,200)});
 const goOnline=()=>{if(!playable())return;if(saveStatus!=='CLOUD SAVED'){notify('Your cards are still saving. Try again in a second.');return;}setSearching(true);};
 const autoPick=()=>{if(isSyncing){notify('Loading your saved collection.');return;}const next=bestLineup(save.collection),filled=Object.keys(next).length;if(!filled){notify('Open a pack first, then Auto-pick can build a lineup.');return;}if(POSITIONS.every(slot=>(next[slot]||null)===(save.lineup[slot]||null))){notify('That is already your best five.');return;}setSave(s=>({...s,lineup:next}));notify(filled===5?'Best five set.':'Set '+filled+' of 5 spots. No card you own fits the rest.');};
 const toggleLock=id=>setSave(s=>({...s,locked:s.locked.includes(id)?s.locked.filter(item=>item!==id):[...s.locked,id]}));
 const sellMany=ids=>{
  const selling=save.collection.filter(card=>ids.includes(card.id)&&canSellCard(card.id,save.lineup));
  const value=selling.reduce((sum,card)=>sum+sellCardValue(cardRating(card)),0),gone=new Set(selling.map(card=>card.id));
  setSave(s=>({...s,credits:s.credits+value,collection:s.collection.filter(card=>!gone.has(card.id))}));
  notify(selling.length+(selling.length===1?' card':' cards')+' sold for '+value.toLocaleString()+' credits.');
 };
 const assign=(cardId,slot)=>{
  if(isSyncing){notify('Loading your saved collection.');return;}
  const card=save.collection.find(c=>c.id===cardId);
  if(!card){notify('That card is no longer in your collection.');return;}
  if(!fits(card.player,slot)){notify(card.player.position+' cannot fill the '+slot+' slot.');return;}
  if(clashIn(save.lineup,save.collection,card,slot)){notify(card.player.name+' is already in your lineup from another season.');return;}
  setSave(s=>({...s,lineup:assignCardToLineup(s.lineup,cardId,slot)}));setSelected(null);setPickSlot(null);notify(card.player.name+' added to '+slot+'.');
 };
 const sell=cardId=>{
  if(isSyncing){notify('Loading your saved collection.');return;}
  const card=save.collection.find(c=>c.id===cardId);
  if(!card)return;
  if(!canSellCard(cardId,save.lineup)){notify('Remove this card from your lineup before selling it.');return;}
  const value=sellCardValue(cardRating(card));
  setSave(s=>({...s,credits:s.credits+value,collection:s.collection.filter(c=>c.id!==cardId)}));
  setSelected(null);notify('Card sold for '+value.toLocaleString()+' credits.');
 };
 const pickGallery=useCallback(card=>{const own=latest.current.collection.find(item=>item.v===card.v);setSelected(own||{...card,missing:true});},[]);
 const assignedIds=new Set(Object.values(save.lineup||{}).filter(Boolean));
 useEffect(()=>{rememberPlace({vault:tab});},[tab]);
 const goTo=(id,next)=>{setTab(id);if(id==='collection')setView(next||'mine');window.scrollTo({top:0});},openShop=id=>{goTo('packs');setShop(id);};
 // Three guys against three, for practice. Yours if you have them, today's players if you don't.
 const practice=()=>{if(!library)return;const mine=lineupCards.filter(row=>row.card&&['PG','SF','C'].includes(row.slot)).map(row=>row.card),today=library.list.filter(card=>card.type==='CURRENT'&&card.ovr>=80&&card.ovr<=88),used=new Set(mine.map(card=>card.player.id)),take=(slot,i)=>{const card=today.find((c,n)=>n>=i*3&&c.player.position===slot&&!used.has(c.player.id))||today.find(c=>!used.has(c.player.id));used.add(card.player.id);return card;},ready=(list,tag)=>list.map((card,i)=>({...card,id:tag+i,photo:card.player.headshotUrl}));setSchool({you:ready(mine.length===3?mine:['PG','SF','C'].map(take),'y'),cpu:ready(['PG','SF','C'].map((slot,i)=>take(slot,i+4)),'c')});};
 useEffect(()=>{if(ready.current)writeBrief(userId,{season:seasonAt().n,rating:lineupRating,record:save.record.wins+'-'+save.record.losses,floor:save.climb.floor,free:Object.entries(save.freePacks).reduce((sum,[id,n])=>PACK_TYPES[id]?sum+n:sum,0)});},[save,lineupRating,userId]);
 useEffect(()=>{if(library&&!showIntro&&takeAsk('practice'))practice();},[library,showIntro]);
 const introCast=useMemo(()=>{const mine=lineupCards.map(row=>row.card).filter(Boolean).sort((a,b)=>cardRating(b)-cardRating(a));return mine.length>=3?{cast:fromCards(mine,wornBy(save)),colors:mine.map(card=>RARITIES[card.rarity].color)}:{};},[]);
 if(!isDeveloper&&!isTester)return <main className="mt-mode"><section className="ui-panel"><h2>Private beta</h2><p>HardwoodVault is open to testers right now.</p><button type="button" className="ui-btn" onClick={onBack}>Back to modes</button></section></main>;
 const label=name=>RARITIES[name].name;
 const recent=save.collection.slice(-8).reverse(),featured=Object.keys(save.freePacks).find(id=>PACK_TYPES[id]&&save.freePacks[id]>0)||today,money=save.credits>=1e5?(Math.floor(save.credits/(save.credits>=1e6?1e5:1e3))/(save.credits>=1e6?10:1)).toLocaleString()+(save.credits>=1e6?'M':'K'):save.credits.toLocaleString(),jobs=dailyList().filter(item=>dailyReady(freshDaily(save.daily),item)).length,freeNow=Object.entries(save.freePacks).reduce((sum,[id,n])=>PACK_TYPES[id]?sum+n:sum,0);
 const lastPack=packSession&&!packSession.deal?packSession.packType:null,againCount=packSession?.count>1?save.freePacks[lastPack]?Math.min(5,save.freePacks[lastPack]):5:1,againCost=lastPack?save.freePacks[lastPack]>0?0:priceFor(lastPack)*againCount:0;
 const TABS=[['home','Home',Home,jobs],['play','Play',Gamepad2],['packs','Packs',PackageOpen,freeNow],['lineup','Lineup',Users],['collection','Cards',Layers,waiting]];
 // Something is on top of this screen. What's under it is taken down, 3D and all, and comes back where you left it.
 const away=Boolean(inPark&&library||game||nightGame||online||contest?.id||school||exhibit);useKeepPlace(away);
 return <main className="mt-mode ui-mode ui-purple">
  {showIntro&&<Intro theme="myteam" {...introCast} onDone={()=>setShowIntro(false)}/>}
  <ModeSlot><div className="ui-wallet"><span title={save.credits.toLocaleString()+' credits'}><Coins size={16}/><b>{money}</b></span></div></ModeSlot>
  <nav className="ui-tabs" aria-label="HardwoodVault">{TABS.map(([id,name,Icon,dot])=><button type="button" key={id} data-guide={'tab-'+id} className={tab===id?'active':''} aria-current={tab===id?'page':undefined} onClick={()=>goTo(id)}><i><Icon size={20}/>{dot>0&&tab!==id&&<u aria-hidden="true"/>}</i>{name}</button>)}</nav>

  {failed&&!library&&<section className="ui-panel" role="alert"><h2>The cards didn’t load</h2><p>Your collection is safe. Check your connection and reload.</p><button type="button" className="ui-btn" onClick={()=>window.location.reload()}>Reload</button></section>}
  {!!(boostEvent||doubleEvent||mods.length||drops.length||ny)&&<div className="le-bar">{ny&&(gift?<button type="button" className="ny" disabled={isSyncing} onClick={takeGift}><b>Free {gift.name}</b><span>Take it</span></button>:<p className="ny"><b>New Year’s: 2x credits and season XP</b><span>{ny.eve?'Until January 2':'Ends January 2'}</span></p>)}{doubleEvent&&<p><b>{credit}x credits on every win</b><span>{timeLeft(doubleEvent,live.now)} left</span></p>}{liveNow.filter(event=>event.kind==='mod'&&MODS[event.payload.mod]).map(event=><p key={event.id}><b>{MODS[event.payload.mod].name}</b><span>{timeLeft(event,live.now)} left</span></p>)}{boostEvent&&<p><b>{boost}x odds on Glacier and better</b><span>{timeLeft(boostEvent,live.now)} left</span></p>}{drops.map(event=><button type="button" key={event.id} disabled={!!claiming||isSyncing} onClick={()=>claim(event)}><b>{event.kind==='credits'?Number(event.payload.amount).toLocaleString()+' free credits':event.payload.quantity+' free '+(PACK_TYPES[event.payload.pack]?.name||'packs')}</b><span>{claiming===event.id?'Claiming…':'Claim'}</span></button>)}</div>}
  {!away&&tab==='home'&&<VaultHome save={save} five={lineupCards} rating={lineupRating} lineupReady={lineupReady} isSyncing={isSyncing} photoFor={photoFor} library={library} queue={queue} featured={featured} waiting={waiting} recent={recent} onCard={setSelected} onSlot={setPickSlot} onKit={kit=>setSave(s=>({...s,kit:cleanKit(kit)}))} onDesign={design=>setSave(s=>({...s,design,kit:'MINE'}))} goTo={goTo} openShop={openShop} onAutoPick={autoPick} onOnline={goOnline} onTakeDaily={takeDaily} onNight={setNight} onSeason={()=>library&&setTrack(true)} onPark={()=>library&&setInPark(true)}/>}
  {!away&&tab==='play'&&<VaultPlay save={save} library={library} photoFor={photoFor} supabase={supabase} userId={userId} queue={queue} lineupReady={lineupReady} isSyncing={isSyncing} credit={credit} onAutoPick={autoPick} onOnline={goOnline} onClimb={startClimb} onPick={setPicking} onExhibit={()=>setExhibit(true)} onContest={()=>setContest('pick')} onNight={setNight} onLearn={practice} onWatch={setOnline} onPark={()=>library&&setInPark(true)}/>}
  {tab==='packs'&&<VaultShop library={library} save={save} today={today} priceFor={priceFor} boost={boost} isSyncing={isSyncing} open={shop} onOpenChange={setShop} onOpen={openPack} onPay={on=>setSave(s=>({...s,payWithCredits:on}))} onLook={pickGallery} photoFor={photoFor}/>}
  {tab==='lineup'&&<VaultLineup save={save} library={library} lineupCards={lineupCards} rating={lineupRating} pairs={pairs} photoFor={photoFor} isSyncing={isSyncing} lineupReady={lineupReady} onSwitch={switchBoard} onSlot={setPickSlot} onAutoPick={autoPick} onKit={kit=>setSave(s=>({...s,kit:cleanKit(kit)}))} onDesign={design=>setSave(s=>({...s,design,kit:'MINE'}))}/>}
  {tab==='collection'&&<VaultCards view={view} setView={setView} filters={filters} setFilters={setFilters} library={library} save={save} waiting={waiting} list={view==='all'?shownGallery:filtered} tierCounts={view==='all'?ownedTiers:tierCounts} ownedKeys={ownedKeys} keep={keep} photoFor={photoFor} listKey={listKey} isMissing={isMissing} onPick={view==='all'?pickGallery:setSelected} onPickAny={pickGallery} onClaimSet={claimSet} onTradeUp={tradeUp} onDeal={makeDeal} onAutoSell={()=>setAutoSell({tiers:['BLACKTOP','STEEL'],duplicatesOnly:true})} onShop={()=>goTo('packs')}/>}

  {track&&library&&<SeasonSheet season={save.season} library={library} photoFor={photoFor} onClaim={takeLevels} onClose={()=>setTrack(false)}/>}
  {inPark&&library&&!game&&contest===null&&!online&&!searching&&<Suspense fallback={<Overlay className="prk cg ui-purple" label="The park" onClose={()=>setInPark(false)}><Arriving title="The park" kind="park" onClose={()=>setInPark(false)}/></Overlay>}><VaultPark save={save} setSave={setSave} library={library} name={name||'Player'} supabase={supabase} userId={userId} five={lineupCards.map(row=>row.card).filter(Boolean)} giftReady={save.park.cart!==dayOf(Date.now())} onGift={()=>{const day=dayOf(Date.now()),pack=new Date().getMonth()===11||new Date().getMonth()===0&&new Date().getDate()<7;setSave(s=>s.park.cart===day?s:{...s,credits:s.credits+250,freePacks:pack?addPacks(s.freePacks,{tipoff:1}):s.freePacks,park:{...s.park,cart:day}});return pack?'250 credits and a Tip Off pack.':'250 credits.';}} onContest={card=>setContest({...card,outside:true})} onSettle={settleRun} onClose={()=>setInPark(false)}/></Suspense>}
  {game&&<VaultGame key={game.id} lineup={game.lineup} level={game.level} slots={game.slots} target={game.target} timed={game.timed} settle={game.mode==='climb'?settleFloor:undefined} venue={game.venue} title={game.title} kit={gameKit(wornBy(save))} credit={credit} mods={mods} library={library} record={save.record} photoFor={photoFor} onFinish={finishGame} onClose={()=>setGame(null)} onRematch={()=>game.mode==='climb'?startClimb():startGame(game.level,game.mode)}/>}
  {exhibit&&library&&<Exhibition library={library} mods={mods} mine={lineupReady?teamFrom(lineupCards.map(row=>row.card),{key:'mine',name:'Your five'}):null} onClose={()=>setExhibit(false)}/>}
  {contest==='pick'&&<ContestPicker cards={[...save.collection].sort((a,b)=>cardRating(b)-cardRating(a)).slice(0,30)} photoFor={photoFor} onPick={setContest} onClose={()=>setContest(null)}/>}
  {contest?.id&&<VaultContest credit={credit} card={contest} library={library} photoFor={photoFor} kit={wornBy(save)} outside={contest.outside} onFinish={finishContest} onClose={()=>setContest(null)}/>}
  {searching&&<OnlineSearch supabase={supabase} cards={lineupCards.map(row=>({...row.card,photo:photoFor(row.card)}))} onFound={id=>{setSearching(false);setOnline(id);}} onClose={()=>setSearching(false)} onPlayCpu={()=>{setSearching(false);setPicking('quick');}}/>}
  {night&&library&&<NightSheet game={night} library={library} have={save.stars[night.id]||0} owned={ownedKeys.has(nightCardId(night))} photoFor={photoFor} credit={credit} onClose={()=>setNight(null)} onPlay={(row,level)=>{setNight(null);setNightGame({id:uid(),row,level});}}/>}
  {nightGame&&library&&<NightGame key={nightGame.id} game={nightGame.row} level={nightGame.level} library={library} onDone={finishNight} onClose={leaveNight}/>}
  {school&&<CourtSchool {...school} mark="HARDWOOD" onDone={()=>{if(!latest.current.school){setSave(s=>s.school?s:({...s,school:true,freePacks:addPacks(s.freePacks,{startingfive:1})}));notify('Practice done. A free Starting Five pack is waiting.');}}} onClose={()=>setSchool(null)}/>}
  {online&&<OnlineGame key={online} id={online} supabase={supabase} userId={userId} mods={mods} design={save.design} onWin={onlineWin} onClose={()=>setOnline(null)}/>}
  {picking&&<Overlay className="ui-sheet-layer ui-purple" onClose={()=>setPicking(null)} closeOnBackdrop label="Choose a level"><section className="ui-sheet"><button type="button" className="ui-close" onClick={()=>setPicking(null)} aria-label="Close"><X size={18}/></button><h2>{picking==='triples'?'3 on 3':'5 on 5'}</h2>{picking==='quick'&&<div className="ui-seg vp-format" role="group" aria-label="Game length">{[['quarters','4 quarters'],['target','First to 15']].map(([id,name])=><button type="button" key={id} className={format===id?'active':''} aria-pressed={format===id} onClick={()=>setFormat(id)}>{name}</button>)}</div>}<p>{picking==='triples'?'First to 21. ':format==='quarters'?'Two minutes a quarter, with timeouts. Pays double. ':'First to 15. '}Harder teams have better cards and think faster.</p><div className="vp-levels">{Object.values(LEVELS).map(level=><button type="button" key={level.id} onClick={()=>{const mode=picking;setPicking(null);startGame(level.id,mode);}}><b>{level.name}</b><small>{level.rating} OVR</small><strong><Coins size={15}/>{Math.round(level.reward*(1+Math.min(5,save.record.streak)*.1)*credit*(picking==='quick'&&format==='quarters'?2:1)).toLocaleString()}</strong></button>)}</div></section></Overlay>}
  {autoSell&&(()=>{const list=autoSellList(save.collection,save.lineup,[...keep],autoSell),value=list.reduce((sum,card)=>sum+sellCardValue(cardRating(card)),0);return <Overlay className="ui-sheet-layer ui-purple" onClose={()=>setAutoSell(null)} closeOnBackdrop label="Auto-sell"><section className="ui-sheet mt-auto"><button type="button" className="ui-close" onClick={()=>setAutoSell(null)} aria-label="Close"><X size={18}/></button><h2>Auto-sell</h2><p>Lineup, locked, foil and Cobalt or better cards are never sold.</p>
   <div className="ui-seg" role="group" aria-label="Which tiers">{AUTO_SELL_TIERS.map(name=>{const on=autoSell.tiers.includes(name);return <button type="button" key={name} className={on?'active':''} aria-pressed={on} onClick={()=>setAutoSell(value=>({...value,tiers:on?value.tiers.filter(item=>item!==name):[...value.tiers,name]}))}>{label(name)}</button>;})}</div>
   <label className="mt-pay"><input type="checkbox" checked={autoSell.duplicatesOnly} onChange={event=>{const duplicatesOnly=event.target.checked;setAutoSell(value=>({...value,duplicatesOnly}));}}/> Only sell duplicates, keep one of each</label>
   {list.length?<ul>{list.slice(0,60).map(card=><li key={card.id}><b>{card.player.name}</b><small>{seasonLabel(card.player.season)}, {label(card.rarity)}</small><strong>{cardRating(card)}</strong></li>)}{list.length>60&&<li><b>and {list.length-60} more</b></li>}</ul>:<p className="mt-none">Nothing here to sell.</p>}
   <button type="button" className="ui-btn" disabled={!list.length||isSyncing} onClick={()=>{sellMany(list.map(card=>card.id));setAutoSell(null);}}>{list.length?'Sell '+list.length+(list.length===1?' card':' cards')+' for '+value.toLocaleString():'Nothing to sell'}</button></section></Overlay>;})()}
  {packSession&&<PackOpening session={packSession} photoFor={photoFor} sellable={new Set(save.collection.filter(card=>canSellCard(card.id,save.lineup)).map(card=>card.id))} onSellDuplicates={sellMany} onOpenAnother={lastPack?()=>openPack(lastPack,againCount):null} canOpenAnother={save.credits>=againCost} onClose={()=>setPackSession(null)}/>}
  {pendingCards.length>0&&!packSession&&!game&&!nightGame&&<PickOne title={save.pending.title} cards={pendingCards} owned={owned} photoFor={photoFor} onKeep={keepOne}/>}
  {pickSlot&&<SwapSheet slot={pickSlot} save={save} library={library} lineupCards={lineupCards} isSyncing={isSyncing} photoFor={photoFor} onAssign={assign} onClear={slot=>{setSave(s=>({...s,lineup:{...s.lineup,[slot]:null}}));setPickSlot(null);}} onClose={()=>setPickSlot(null)}/>}
  {selected&&<CardSheet card={selected} library={library} save={save} ownedKeys={ownedKeys} inLineup={assignedIds.has(selected.id)} isSyncing={isSyncing} photoFor={photoFor} onAssign={assign} onSell={sell} onLock={toggleLock} onPerk={pickPerk} onVersion={pickGallery} onFindPack={card=>{setSelected(null);const home='team'+String(franchiseOf(card.player.team)||'').toLowerCase();openShop(card.night?'onenight':PACK_TYPES[home]?home:'tipoff');}} onClose={()=>setSelected(null)}/>}
  <Guide id="myteam" ready={!showIntro&&Boolean(library)&&!isSyncing} go={goTo}/>
  {toast&&typeof document!=='undefined'&&createPortal(<div className="ui-toast purple" role="status">{toast}</div>,document.body)}
  <p className="ui-savestate">{({'CLOUD SAVED':'Saved to the cloud','SYNCING':'Syncing your cards…','LOCAL SAVE':'Saved on this device','LOCAL ONLY':'Cloud is unavailable. Saved on this device.'})[saveStatus]||saveStatus}</p>
 </main>;
}
