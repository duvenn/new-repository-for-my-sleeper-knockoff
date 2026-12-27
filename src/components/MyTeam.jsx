import React,{useCallback,useDeferredValue,useEffect,useMemo,useRef,useState} from 'react';
import {skipIntro,rememberPlace,resumeOnce} from '../lib/resume.js';
import {createPortal} from 'react-dom';
import {Check,ChevronRight,Coins,Gamepad2,Home,Layers,Lock,LockOpen,PackageOpen,Plus,Search,Trash2,Users,Wand2,Wifi,X} from 'lucide-react';
import {supabase} from '../lib/supabase.js';
import {AUTO_SELL_TIERS,METER_REWARD,METER_SIZE,PACK_GROUPS,PACK_TYPES,POSITIONS,RARITIES,RARITY_ORDER,SERIES,SERIES_CHANCE,assignCardToLineup,autoSellList,bestLineup,canSellCard,cardKey,cardRating,clashIn,fitsPosition,openVaultPack,packCostFor,rarityBounds,rarityOf,realOdds,sellCardValue} from '../lib/myteamRules.js';
import {TYPES,franchiseOf,seasonLabel,teamName,versionsOf} from '../lib/cardLibrary.js';
import {loadLibrary,useLibrary} from '../lib/useLibrary.js';
import {NBA_TEAMS} from '../lib/mynba.js';
import Overlay from './Overlay.jsx';
import {onBeforeRefresh} from '../lib/release.js';
import PackOpening from './PackOpening.jsx';
import Intro from './Intro.jsx';
import VaultGame from './VaultGame.jsx';
import VaultContest,{ContestPicker} from './VaultContest.jsx';
import Exhibition from './Exhibition.jsx';
import {teamFrom} from '../lib/seasonTeams.js';
import OnlineGame,{LiveGames,OnlineSearch} from './VaultOnline.jsx';
import {useQueueStatus} from '../lib/vaultOnline.js';
import {MODS} from '../lib/court.js';
import {sfx} from '../lib/sound.js';
import {FLOORS,LEVELS,emptyRecord,settleClimb} from '../lib/myteamGame.js';
import {timeLeft} from '../lib/liveEvents.js';
import {CourtTimePanel,MatesPanel,PickOne,SetsBoard,TradeDesk} from './VaultDesk.jsx';
import {fameOf,pickKnown} from '../lib/fame.js';
import {DEAL_OFF,MAX_LEVEL,MAX_REWARD,dayOf,dealOfDay,levelFor,matesIn,readyLineup,setReady,setsFor,tradeChoices,xpFor} from '../lib/vaultSystems.js';
import {teamPhotoCredit} from '../lib/teamPhotos.js';
import {CardGrid,CardPhoto,PackArt,PlayerCard} from './MyTeamCards.jsx';

const uid=()=>globalThis.crypto?.randomUUID?.()||'mt-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const fits=fitsPosition;
// What a save keeps about a card. Its season stats come back from the library, so they are never stored twice.
const makeCard=pull=>({id:uid(),v:pull.v,ovr:pull.ovr,rarity:pull.rarity,type:pull.type,prime:Boolean(pull.prime),acquiredAt:new Date().toISOString(),isDuplicate:Boolean(pull.isDuplicate),...(pull.series?{series:pull.series}:{}),player:pull.player});
function restoreCard(raw,library){
 const known=library?.byId.get(raw.v),player=known?.player||raw.player;if(!player?.name)return null;const ovr=known?.ovr??cardRating(raw);
 return {id:String(raw.id||uid()),v:String(raw.v||raw.id),ovr,rarity:rarityOf(ovr),type:known?.type||raw.type||'SEASON',prime:Boolean(known?.prime??raw.prime),acquiredAt:raw.acquiredAt||new Date().toISOString(),isDuplicate:Boolean(raw.isDuplicate),...(SERIES[raw.series]?{series:raw.series}:{}),player:{stats:{},...player}};
}
const slim=save=>({...save,collection:save.collection.map(({player:{stats,...player},...card})=>({...card,player}))});
// Opening packs moves the free-pack meter. Every tenth one earns a Galaxy Chase.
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
  meter:clampInt(raw.meter,0,METER_SIZE-1,0),contestBest:clampInt(raw.contestBest,0,30,0),locked:Array.isArray(raw.locked)?raw.locked.map(String).slice(0,2000):[],
  // Added in 0.18.1: Court Time by card, which perks you picked, rewards taken from Sets, deals made, saved lineups, and a card choice still waiting.
  xp:numbers(raw.xp,1e6),perks:Object.fromEntries(Object.entries(plain(raw.perks)).filter(([,list])=>Array.isArray(list)).map(([key,list])=>[key,[0,1,2].map(i=>list[i]===1?1:0)])),sets:numbers(raw.sets,3),deals:Array.isArray(raw.deals)?raw.deals.map(String).slice(0,30):[],
  board:clampInt(raw.board,0,2,0),boards:[0,1,2].map(i=>Object.fromEntries(Object.entries(plain(raw.boards?.[i])).filter(([slot,id])=>POSITIONS.includes(slot)&&typeof id==='string'))),firstWin:clampInt(raw.firstWin,0,1e6,0),
  pending:raw.pending&&Array.isArray(raw.pending.cards)&&raw.pending.cards.length?{title:String(raw.pending.title||'Pick one').slice(0,60),cards:raw.pending.cards.slice(0,6).map(row=>({v:String(row.v),...(SERIES[row.series]?{series:row.series}:{})}))}:null};
}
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
// Season 2 started everyone fresh. Season 1 saves stay in the database under their own slot and are never written to.
const SLOT='season2',OLD_KEY='courtside-myteam-v1:';
function saveRow(userId,save){return {user_id:userId,save_slot:SLOT,save_state:slim(save),updated_at:new Date().toISOString()};}
// What a card can be found by. Worked out once per card, so typing stays quick with every card in the list.
const searchable=new WeakMap();
const searchText=card=>{let text=searchable.get(card);if(text===undefined){text=(card.player.name+' '+card.player.team+' '+teamName(card.player.team)+' '+card.player.season+' '+TYPES[card.type]?.[0]).toLowerCase();if(/[^\x20-\x7e]|'/.test(text))text=text.normalize('NFKD').replace(/[\u0300-\u036f’']/g,'');searchable.set(card,text);}return text;};

export default function MyTeam({onBack,userId,isDeveloper=false,isTester=false,live}){
 const storageKey='courtside-vault-s2:'+String(userId||'local'),{library,failed}=useLibrary();
 const [save,setSave]=useState(()=>normalizeSave(readLocal('courtside-vault-s2:'+String(userId||'local')),null));
 const [tab,setTab]=useState(()=>{const was=resumeOnce('vault');return ['play','packs','lineup','collection'].includes(was)?was:'home';}),[search,setSearch]=useState(''),[position,setPosition]=useState('ALL'),[tier,setTier]=useState('ALL');
 const [selected,setSelected]=useState(null),[pickSlot,setPickSlot]=useState(null),[packType,setPackType]=useState('tipoff'),[packSession,setPackSession]=useState(null),[toast,setToast]=useState(''),[game,setGame]=useState(null),[claiming,setClaiming]=useState('');
 const [saveStatus,setSaveStatus]=useState(userId?'SYNCING':'LOCAL SAVE'),[showIntro,setShowIntro]=useState(()=>!skipIntro('myteam'));
 const [view,setView]=useState('mine'),[autoSell,setAutoSell]=useState(null),[contest,setContest]=useState(null),[online,setOnline]=useState(null),[searching,setSearching]=useState(false),[picking,setPicking]=useState(null),[format,setFormat]=useState('quarters'),[exhibit,setExhibit]=useState(false),[packGroup,setPackGroup]=useState('store'),[sort,setSort]=useState('rating'),[kind,setKind]=useState('ALL'),[club,setClub]=useState('ALL');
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
   try{localStorage.removeItem(OLD_KEY+userId);}catch{/* nothing to clear */}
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
 const listKey=[sort,view,tier,position,kind,club,deferred.join(' ')].join('|');
 const shownGallery=useMemo(()=>gallery.filter(matches),[gallery,matches]);
 const tierCounts=useMemo(()=>Object.fromEntries(RARITY_ORDER.map(name=>[name,save.collection.filter(c=>c.rarity===name).length])),[save.collection]);
 const isSyncing=Boolean(userId)&&saveStatus==='SYNCING';
 const accessLevel=(isDeveloper||isTester)&&!save.payWithCredits?isDeveloper?'developer':'tester':'public';
 const freeCount=save.freePacks[packType]||0,today=dealOfDay(),priceFor=id=>Math.round(packCostFor(id,accessLevel)*(id===today?1-DEAL_OFF:1)/10)*10;
 // Cards in any of your three lineups, and locked ones, are safe from trades and auto-sell.
 const boards=useMemo(()=>save.boards.map((board,i)=>i===save.board?save.lineup:board),[save.boards,save.board,save.lineup]),keep=useMemo(()=>new Set([...save.locked,...boards.flatMap(board=>Object.values(board)).filter(Boolean)]),[boards,save.locked]);
 const five=useMemo(()=>lineupCards.map(row=>row.card).filter(Boolean),[lineupCards]),pairs=useMemo(()=>matesIn(library,five),[library,five]);
 const owned=ownedKeys,pendingCards=useMemo(()=>library&&save.pending?save.pending.cards.map(row=>library.byId.get(row.v)&&{...library.byId.get(row.v),...(row.series?{series:row.series}:{})}).filter(Boolean):[],[library,save.pending]);
 const waiting=useMemo(()=>library?setsFor(library,save.collection).filter(set=>setReady(set,save.sets[set.id])).length:0,[library,save.collection,save.sets]);
 const queue=useQueueStatus(supabase,Boolean(userId)&&(isDeveloper||isTester)&&(tab==='home'||tab==='play'));
 const liveNow=live?.live||[],boostEvent=liveNow.find(event=>event.kind==='odds'),boost=Number(boostEvent?.payload.multiplier)||1,doubleEvent=liveNow.find(event=>event.kind==='double'),credit=Number(doubleEvent?.payload.multiplier)||1,mods=liveNow.filter(event=>event.kind==='mod').map(event=>event.payload.mod).filter(id=>MODS[id]);
 const drops=liveNow.filter(event=>(event.kind==='pack'||event.kind==='credits')&&!save.claims.includes(event.id));
 const activePackCost=freeCount?0:priceFor(packType),many=freeCount?Math.min(5,freeCount):5;
 const openPack=(count=1)=>{
  if(isSyncing){notify('Loading your saved collection.');return;}
  if(!library){notify('The cards are still loading. Try again in a moment.');return;}
  const config=PACK_TYPES[packType]||PACK_TYPES.tipoff,free=save.freePacks[packType]>0,cost=free?0:priceFor(packType)*count;
  if(free&&save.freePacks[packType]<count)return;
  if(save.credits<cost){notify('You need '+cost.toLocaleString()+' credits for '+(count>1?'those packs.':'this pack.'));return;}
  const have=new Set(save.collection.map(cardKey)),pulls=Array.from({length:count},()=>{const cards=openVaultPack(library,packType,{owned:have,boost});if(!config.pick)cards.forEach(card=>have.add(cardKey(card)));return cards;}).flat(),drawn=config.pick?[]:pulls.map(makeCard);
  if(config.pick&&pulls.length){setSave(s=>({...s,credits:s.credits-cost,...spendPacks(s,packType,free,count),pending:{title:config.name,cards:pulls.map(card=>({v:card.v,...(card.series?{series:card.series}:{})}))}}));sfx('rip');return;}
  if(!drawn.length){notify('That pack is empty right now. Try another one.');return;}
  setSave(s=>({...s,credits:s.credits-cost,...spendPacks(s,packType,free,count),collection:[...s.collection,...drawn]}));
  setPackSession({id:uid(),packType:config.id,name:count>1?count+' '+config.name+' packs':config.name,count,cards:drawn});
 };
 const keepOne=card=>{const fresh=makeCard({...card,isDuplicate:save.collection.some(item=>cardKey(item)===cardKey(card))});setSave(s=>s.pending?{...s,pending:null,collection:[...s.collection,fresh]}:s);notify(card.player.name+' is yours.');};
 const tradeUp=(row,used)=>{const gone=new Set(used.map(card=>card.id)),choices=tradeChoices(library,row.gets,{owned:ownedKeys});setSave(s=>({...s,collection:s.collection.filter(card=>!gone.has(card.id)),pending:{title:'Trade-Up: '+RARITIES[row.gets].name,cards:choices.map(card=>({v:card.v}))}}));};
 const makeDeal=(deal,used)=>{if(save.deals.includes(deal.id))return;const gone=new Set(used.map(card=>card.id)),card=makeCard({...deal.card,isDuplicate:ownedKeys.has(deal.card.v)});setSave(s=>s.deals.includes(deal.id)?s:({...s,deals:[deal.id,...s.deals].slice(0,30),collection:[...s.collection.filter(item=>!gone.has(item.id)),card]}));setPackSession({id:uid(),packType:'headliners',name:'This week’s deal',deal:true,cards:[card]});};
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
 const lineupReady=!isSyncing&&lineupCards.every(row=>row.card);
 const playable=()=>{if(isSyncing){notify('Loading your saved collection.');return false;}if(!lineupReady){notify('Fill all five lineup spots first.');return false;}return true;};
 const startGame=(level,mode='quick',play=format)=>{if(!playable())return;const slots=mode==='triples'?['PG','SF','C']:POSITIONS;setGame({id:uid(),mode,level,slots,target:mode==='triples'?21:15,timed:mode==='quick'&&play==='quarters'?{quarters:4,length:120}:null,lineup:readyLineup(library,lineupCards.filter(row=>slots.includes(row.slot)).map(row=>row.card),save)});};
 const startClimb=()=>startGame(FLOORS[save.climb.floor-1],'climb');
 const settleFloor=won=>{const out=settleClimb(latest.current.climb,won);return {...out,record:latest.current.record,note:won?(out.over?'You cleared the whole Climb.':'Floor '+out.climb.floor+' is next.'):out.over?'Out of lives. Back to floor 1.':out.climb.lives+(out.climb.lives===1?' life left.':' lives left.'),again:won&&!out.over?'Next floor':out.over?'Start over':'Try again'};};
 const finishGame=(outcome,played)=>{
  const before=latest.current,day=dayOf(Date.now()),daily=played?.won&&before.firstWin!==day?'startingfive':null,gains=(played?.lines||[]).filter(line=>line.card.v&&line.row).map(({card,row})=>{const old=before.xp[card.v]||0,gain=xpFor(row,played.won);return {card,gain,xp:old+gain,from:levelFor(old),to:levelFor(old+gain)};}),maxed=gains.filter(item=>item.to>=MAX_LEVEL&&item.from<MAX_LEVEL).length;
  setSave(s=>{const packs={};for(const [id,n] of [[outcome.pack,1],[daily,1],[MAX_REWARD,maxed]])if(id&&n)packs[id]=(packs[id]||0)+n;return {...s,record:outcome.record,climb:outcome.climb||s.climb,credits:s.credits+outcome.credits,freePacks:addPacks(s.freePacks,packs),firstWin:daily?day:s.firstWin,xp:{...s.xp,...Object.fromEntries(gains.map(item=>[item.card.v,item.xp]))}};});
  return {gains,daily};
 };
 const finishContest=({score,credits})=>setSave(s=>({...s,credits:s.credits+credits,contestBest:Math.max(s.contestBest,score)}));
 const onlineWin=match=>setSave(s=>s.claims.includes('online:'+match.id)?s:{...s,credits:s.credits+500*credit,claims:['online:'+match.id,...s.claims].slice(0,200)});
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
 const benchFor=slot=>save.collection.filter(card=>fits(card.player,slot)).sort((a,b)=>cardRating(b)-cardRating(a));
 useEffect(()=>{rememberPlace({vault:tab});},[tab]);
 const goTo=(id,next)=>{setTab(id);if(id==='collection')setView(next||'mine');window.scrollTo({top:0});};
 if(!isDeveloper&&!isTester)return <main className="mt-mode"><section className="ui-panel"><h2>Private beta</h2><p>HardwoodVault is open to testers right now.</p><button type="button" className="ui-btn" onClick={onBack}>Back to modes</button></section></main>;
 const introArt=lineupCards.map(row=>photoFor(row.card)).filter(Boolean);
 const pack=PACK_TYPES[packType]||PACK_TYPES.tipoff,odds=[...RARITY_ORDER].reverse(),rangeOf=name=>rarityBounds(name).join('–'),label=name=>RARITIES[name].name;
 const packSeries=(pack.series?.ids||[]).map(id=>SERIES[id]),packOdds=realOdds(library,pack.id,'odds',boost),guaranteeOdds=realOdds(library,pack.id,'guarantee',boost);
 const priceOf=id=>{if(save.freePacks[id])return save.freePacks[id]+' free';const cost=priceFor(id);return cost?cost.toLocaleString():'Free';};
 const recent=save.collection.slice(-8).reverse(),featured=Object.keys(save.freePacks).find(id=>PACK_TYPES[id]&&save.freePacks[id]>0)||today,versions=selected?versionsOf(library,selected):[];
 return <main className="mt-mode ui-mode ui-purple">
  {showIntro&&<Intro theme="myteam" images={introArt} onDone={()=>setShowIntro(false)}/>}
  <header className="ui-modebar"><h1 className="ui-wordmark">Hardwood<em>Vault</em></h1><div className="ui-wallet"><span><Coins size={16}/><b title={save.credits.toLocaleString()}>{save.credits>=1e5?(Math.floor(save.credits/(save.credits>=1e6?1e5:1e3))/(save.credits>=1e6?10:1)).toLocaleString()+(save.credits>=1e6?'M':'K'):save.credits.toLocaleString()}</b></span><span><Layers size={16}/><b>{save.collection.length}</b></span></div></header>
  <nav className="ui-tabs" aria-label="HardwoodVault">{[['home','Home',Home],['play','Play',Gamepad2],['packs','Packs',PackageOpen],['lineup','Lineup',Users],['collection','Cards',Layers]].map(([id,label,Icon])=><button type="button" key={id} className={tab===id?'active':''} aria-current={tab===id?'page':undefined} onClick={()=>{setTab(id);window.scrollTo({top:0});}}><i><Icon size={20}/></i>{label}</button>)}</nav>

  {failed&&!library&&<section className="ui-panel" role="alert"><h2>The cards didn’t load</h2><p>Your collection is safe. Check your connection and reload.</p><button type="button" className="ui-btn" onClick={()=>window.location.reload()}>Reload</button></section>}
  {!!(boostEvent||doubleEvent||mods.length||drops.length)&&<div className="le-bar">{doubleEvent&&<p><b>{credit}x credits on every win</b><span>{timeLeft(doubleEvent,live.now)} left</span></p>}{liveNow.filter(event=>event.kind==='mod'&&MODS[event.payload.mod]).map(event=><p key={event.id}><b>{MODS[event.payload.mod].name}</b><span>{timeLeft(event,live.now)} left</span></p>)}{boostEvent&&<p><b>{boost}x Diamond, Galaxy and Supernova odds</b><span>{timeLeft(boostEvent,live.now)} left</span></p>}{drops.map(event=><button type="button" key={event.id} disabled={!!claiming||isSyncing} onClick={()=>claim(event)}><b>{event.kind==='credits'?Number(event.payload.amount).toLocaleString()+' free credits':event.payload.quantity+' free '+(PACK_TYPES[event.payload.pack]?.name||'packs')}</b><span>{claiming===event.id?'Claiming…':'Claim'}</span></button>)}</div>}
  {tab==='play'&&<div className="vp">
   {!lineupReady&&!isSyncing&&<button type="button" className="ui-btn vp-fix" onClick={autoPick}><Wand2 size={18}/> Auto-pick a lineup to play</button>}
   {supabase&&userId&&<button type="button" className="vp-mode online" disabled={!lineupReady} onClick={goOnline}><span><small>{queue.searching?queue.searching+(queue.searching===1?' player is':' players are')+' looking for a game':queue.playing?queue.playing+(queue.playing===1?' game':' games')+' being played':'Matched with whoever’s next'}</small><b>Play online</b><em>Full court against a real person, first to 15</em></span><i><Wifi size={26}/></i></button>}
   <button type="button" className="vp-mode climb" disabled={!lineupReady} onClick={startClimb}><span><small>{save.climb.lives} {save.climb.lives===1?'life':'lives'} left</small><b>The Climb</b><em>Floor {save.climb.floor} of 10, {FLOORS[save.climb.floor-1].rating} OVR, {(FLOORS[save.climb.floor-1].reward*credit).toLocaleString()} credits</em></span><ol aria-hidden="true">{FLOORS.map(row=><li key={row.floor} className={row.floor<save.climb.floor?'done':row.floor===save.climb.floor?'now':''}/>)}</ol></button>
   <div className="vp-pair"><button type="button" className="vp-mode five" disabled={!lineupReady} onClick={()=>setPicking('quick')}><span><b>5 on 5</b><em>Four quarters or first to 15</em></span></button><button type="button" className="vp-mode three" disabled={!lineupReady} onClick={()=>setPicking('triples')}><span><b>3 on 3</b><em>Full court, first to 21</em></span></button></div>
   <button type="button" className="vp-mode history" disabled={!library} onClick={()=>setExhibit(true)}><span><small>Play it or watch it</small><b>Any team, any season</b><em>The ’96 Bulls against the ’17 Warriors, or any two teams you want</em></span></button>
   <button type="button" className="vp-mode contest" disabled={isSyncing||!save.collection.length} onClick={()=>setContest('pick')}><span><small>{save.contestBest?'Your best is '+save.contestBest:'25 shots, five racks'}</small><b>Three-point contest</b><em>{(250*credit).toLocaleString()} credits for first place</em></span></button>
   <p className="vp-small">{save.record.wins}–{save.record.losses}{save.record.streak>1?', '+save.record.streak+' in a row':''}. Win streaks pay up to 50% more. {5-save.record.wins%5} more {5-save.record.wins%5===1?'win':'wins'} for a free In Their Prime pack.</p>
   {supabase&&userId&&<LiveGames supabase={supabase} userId={userId} onOpen={setOnline}/>}</div>}

  {tab==='home'&&<div className="vh">
   <section className="vh-hero"><span className="vh-lights" aria-hidden="true"/><div className="vh-five">{[1,3,0,4,2].map(i=>{const {slot,card}=lineupCards[i];return <button type="button" key={slot} className={'p'+i} onClick={()=>card?setSelected(card):setPickSlot(slot)} aria-label={card?card.player.name+', '+slot:'Add a '+slot}>{card?<><CardPhoto url={photoFor(card)} name={card.player.name} width={350}/><b>{cardRating(card)}</b></>:<Plus size={24}/>}</button>;})}</div>
    <div className="vh-copy"><strong>{lineupRating||'–'}<small>OVR</small></strong><div><h2>Your starting five</h2><p>{save.record.wins+save.record.losses?save.record.wins+'–'+save.record.losses+(save.record.streak>1?', '+save.record.streak+' in a row':''):'No games played yet'}</p></div></div>
    <div className="vh-go"><button type="button" className="ui-btn" onClick={()=>lineupReady?goTo('play'):autoPick()}>{lineupReady||isSyncing?<><Gamepad2 size={20}/> Play</>:<><Wand2 size={20}/> Auto-pick five</>}</button><button type="button" className="ui-btn ghost" onClick={()=>goTo('lineup')}>Lineup</button></div></section>
   {queue.searching>0&&lineupReady&&<button type="button" className="vh-alert" onClick={goOnline}><Wifi size={20}/><span><b>Someone is looking for a game</b><small>Join the queue and you’ll be matched</small></span><ChevronRight size={20}/></button>}
   <button type="button" className="vh-pack" onClick={()=>{setPackGroup(PACK_TYPES[featured].group);setPackType(featured);goTo('packs');}}><PackArt type={featured}/><span><small>{save.freePacks[featured]?save.freePacks[featured]+' free to open':'Deal of the day, '+DEAL_OFF*100+'% off'}</small><b>{PACK_TYPES[featured].name}</b><em>{PACK_TYPES[featured].description}</em></span></button>
   <div className="vh-track"><button type="button" onClick={()=>goTo('play')}><small>The Climb</small><b>Floor {save.climb.floor}</b><span className="ui-bar"><i style={{width:(save.climb.floor-1)*10+'%'}}/></span></button><button type="button" onClick={()=>goTo('packs')}><small>Free Galaxy Chase in</small><b>{METER_SIZE-save.meter} {METER_SIZE-save.meter===1?'pack':'packs'}</b><span className="ui-bar"><i style={{width:save.meter/METER_SIZE*100+'%'}}/></span></button><button type="button" className={waiting?'hot':''} onClick={()=>goTo('collection','sets')}><small>Sets</small><b>{waiting?waiting+(waiting===1?' reward ready':' rewards ready'):'Collect to earn packs'}</b></button><button type="button" onClick={()=>goTo('collection','trade')}><small>Trade-Up</small><b>New deals every week</b></button></div>
   {!!recent.length&&<section className="vh-recent"><header className="ui-head"><h2>Latest pulls</h2><button type="button" onClick={()=>{setTier('ALL');goTo('collection');}}>All {save.collection.length} <ChevronRight size={16}/></button></header><div className="mt-rail">{recent.map(card=><PlayerCard key={card.id} card={card} photo={photoFor(card)} compact onClick={()=>setSelected(card)}/>)}</div></section>}
   <div className="vh-tiers" role="group" aria-label="Your cards by rarity">{odds.map(name=><button type="button" key={name} className={'tier-'+name.toLowerCase()} onClick={()=>{setTier(name);goTo('collection');}}><strong>{tierCounts[name]}</strong><small>{label(name)}</small></button>)}</div>
  </div>}

  {tab==='packs'&&<div className="mt-market">
   <div className="ui-seg mt-groups" role="group" aria-label="Pack type">{PACK_GROUPS.map(([id,label])=><button type="button" key={id} className={packGroup===id?'active':''} aria-pressed={packGroup===id} onClick={()=>{setPackGroup(id);setPackType(Object.values(PACK_TYPES).find(config=>config.group===id).id);}}>{label}</button>)}</div>
   <div className="mt-shelf" role="listbox" aria-label="Packs" key={packGroup}>{Object.values(PACK_TYPES).filter(config=>config.group===packGroup).map(config=><button type="button" role="option" aria-selected={packType===config.id} key={config.id} className={packType===config.id?'active':''} onClick={event=>{setPackType(config.id);event.currentTarget.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});}}><PackArt type={config.id}/>{config.id===today&&!save.freePacks[config.id]&&<em className="mt-off">{DEAL_OFF*100}% off today</em>}<span className="mt-price">{priceOf(config.id)}</span></button>)}</div>
   <div className="mt-meter"><span><b>{METER_SIZE-save.meter}</b> more {METER_SIZE-save.meter===1?'pack':'packs'} for a free Galaxy Chase</span><span className="ui-bar"><i style={{width:save.meter/METER_SIZE*100+'%'}}/></span></div>
   <section className="ui-panel mt-pack-detail">
    <header><div><h2>{pack.name}</h2><p>{pack.description}</p></div></header>
    <div className="mt-pack-facts"><span><b>{pack.count}</b> {pack.count===1?'card':'cards'}{pack.pick?', keep 1':''}</span><span className={'tier-'+pack.guarantee.min.toLowerCase()}><b>{label(pack.guarantee.min)}+</b> guaranteed</span></div>
    {packSeries.length>0&&<ul className="mt-series">{packSeries.map(item=><li key={item.id} className={'series-'+item.id}><b>{item.name}</b><span>{item.text}</span></li>)}</ul>}
    <button type="button" className="ui-btn mt-open" onClick={()=>openPack()} disabled={isSyncing||!library||save.credits<activePackCost}><PackageOpen size={19}/>{activePackCost?'Open for '+activePackCost.toLocaleString():freeCount?'Open free pack ('+freeCount+' left)':'Open free pack'}</button>
    {!pack.pick&&many>1&&<button type="button" className="ui-btn ghost mt-many" onClick={()=>openPack(many)} disabled={isSyncing||!library||save.credits<activePackCost*many}>Open {many} at once{activePackCost?' for '+(activePackCost*many).toLocaleString():''}</button>}
    <small className="mt-open-note">{activePackCost?(save.credits<activePackCost?'You need '+(activePackCost-save.credits).toLocaleString()+' more credits.':'Leaves you with '+(save.credits-activePackCost).toLocaleString()+' credits.'):freeCount?'From a reward or a live event.':'Free during the beta. Regular price is '+pack.cost.toLocaleString()+' credits.'}</small>
    <label className="mt-pay"><input type="checkbox" checked={save.payWithCredits} onChange={e=>{const on=e.target.checked;setSave(s=>({...s,payWithCredits:on}));}}/> Spend credits like a regular player</label>
   </section>
   <details className="ui-panel mt-odds"><summary>Drop rates</summary>
    <table><thead><tr><th scope="col">Rarity</th><th scope="col">Each card</th><th scope="col">Guaranteed card</th></tr></thead><tbody>{odds.filter(name=>packOdds[name]||guaranteeOdds[name]).map(name=><tr key={name} className={'tier-'+name.toLowerCase()}><th scope="row"><i/>{label(name)}<small>{rangeOf(name)}</small></th><td>{pack.count>1&&!pack.roster&&packOdds[name]?<><span style={{width:Math.max(2,packOdds[name]*1.6)+'%'}}/>{packOdds[name]}%</>:'–'}</td><td>{guaranteeOdds[name]?guaranteeOdds[name]+'%':'–'}</td></tr>)}</tbody></table>
    <p className="mt-perfect">{Math.round((pack.series?.chance??SERIES_CHANCE)*100)}% of Gold or better cards here are a foil{pack.series?.first?', and the guaranteed card always is':''}. {pack.roster?'The first card is rolled with these odds. The others come from his real roster that season, so what they are depends on the team.':'Your rarity is rolled first, then the player, then which of his seasons you get.'} The better known a player is, the more often he comes up. Everybody is still in there.</p>
   </details>
  </div>}

  {tab==='lineup'&&<div className="vl"><header className="vl-top"><strong>{lineupRating||'–'}<small>OVR</small></strong><p>{lineupReady?'Tap a card to swap it.':'Fill all five spots to play.'}</p><button type="button" className="ui-btn" onClick={autoPick} disabled={isSyncing}><Wand2 size={18}/> Auto-pick</button></header>
   <div className="ui-seg vl-boards" role="group" aria-label="Saved lineups">{[0,1,2].map(i=><button type="button" key={i} className={save.board===i?'active':''} aria-pressed={save.board===i} disabled={isSyncing} onClick={()=>switchBoard(i)}>Lineup {i+1}</button>)}</div>
   <div className="vl-court">{['SF','C','PF','SG','PG'].map(slot=>{const card=lineupCards.find(row=>row.slot===slot).card;return <div key={slot} className={'vl-spot '+slot.toLowerCase()}><b>{slot}</b>{card?<PlayerCard card={card} photo={photoFor(card)} compact onClick={()=>setPickSlot(slot)}/>:<button type="button" className="vl-empty" onClick={()=>setPickSlot(slot)}><Plus size={26}/>Add</button>}</div>;})}</div><MatesPanel pairs={pairs}/></div>}

  {tab==='collection'&&<section className="mt-cards">
   <div className="mt-view"><div className="ui-seg" role="group" aria-label="Which cards"><button type="button" className={view==='mine'?'active':''} onClick={()=>setView('mine')}>My cards</button><button type="button" className={view==='all'?'active':''} onClick={()=>setView('all')}>Every card</button><button type="button" className={(view==='sets'?'active':'')+(waiting?' dot':'')} onClick={()=>setView('sets')}>Sets</button><button type="button" className={view==='trade'?'active':''} onClick={()=>setView('trade')}>Trade-Up</button></div>{view==='mine'&&<button type="button" className="ui-btn ghost" onClick={()=>setAutoSell({tiers:['BRONZE','SILVER'],duplicatesOnly:true})}><Trash2 size={17}/> Auto-sell</button>}</div>
   {view==='sets'&&library&&<SetsBoard library={library} cards={save.collection} taken={save.sets} photoFor={photoFor} onClaim={claimSet} onLook={pickGallery}/>}
   {view==='trade'&&library&&<TradeDesk library={library} cards={save.collection} keep={keep} doneDeals={save.deals} photoFor={photoFor} onTradeUp={tradeUp} onDeal={makeDeal} onLook={pickGallery}/>}
   {(view==='mine'||view==='all')&&<>
   {view==='all'&&<p className="mt-owned"><b>{ownedKeys.size}</b> of {gallery.length.toLocaleString()} collected. Every season of {(library?.people.size||0).toLocaleString()} players. Dimmed cards are the ones you don’t have.</p>}
   <div className="mt-tiers ui-seg" role="group" aria-label="Filter by rarity"><button type="button" className={tier==='ALL'?'active':''} onClick={()=>setTier('ALL')}>All{view==='mine'?' '+save.collection.length:''}</button>{odds.map(name=><button type="button" key={name} className={'tier-'+name.toLowerCase()+(tier===name?' active':'')} onClick={()=>setTier(name)}><i/>{label(name)}{view==='mine'?' '+tierCounts[name]:''}</button>)}</div>
   <div className="mt-find"><label><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Name, team or year" aria-label="Search cards"/></label>{view==='mine'&&<select value={sort} onChange={e=>setSort(e.target.value)} aria-label="Sort by"><option value="rating">Best first</option><option value="new">Newest first</option><option value="time">Most Court Time</option><option value="name">A to Z</option></select>}<select value={position} onChange={e=>setPosition(e.target.value)} aria-label="Position"><option value="ALL">All positions</option>{POSITIONS.map(p=><option key={p}>{p}</option>)}</select><select value={kind} onChange={e=>setKind(e.target.value)} aria-label="Kind of card"><option value="ALL">Every kind</option>{Object.entries(TYPES).map(([id,[name]])=><option key={id} value={id}>{name[0]+name.slice(1).toLowerCase()}</option>)}<option value="FOIL">Foils</option></select><select value={club} onChange={e=>setClub(e.target.value)} aria-label="Team"><option value="ALL">Every team</option>{NBA_TEAMS.map(([code])=><option key={code} value={code}>{teamName(code)}</option>)}</select></div>
   {view==='all'?shownGallery.length?<CardGrid listKey={listKey} cards={shownGallery} photoFor={photoFor} onPick={pickGallery} isMissing={isMissing}/>:<div className="ui-empty"><b>No cards match</b><p>Clear the search or filters to see more.</p></div>:filtered.length?<CardGrid listKey={listKey} cards={filtered} photoFor={photoFor} onPick={setSelected}/>:<div className="ui-empty"><b>{tier==='ALL'?'No cards match':'No '+label(tier)+' cards here yet'}</b><p>{search||position!=='ALL'||kind!=='ALL'||club!=='ALL'?'Clear the search or filters to see more.':'Open packs to pull one.'}</p>{!search&&position==='ALL'&&kind==='ALL'&&club==='ALL'&&<button type="button" className="ui-btn" onClick={()=>goTo('packs')}><PackageOpen size={18}/> Go to packs</button>}</div>}</>}
  </section>}

  {game&&<VaultGame key={game.id} lineup={game.lineup} level={game.level} slots={game.slots} target={game.target} timed={game.timed} settle={game.mode==='climb'?settleFloor:undefined} credit={credit} mods={mods} library={library} record={save.record} photoFor={photoFor} onFinish={finishGame} onClose={()=>setGame(null)} onRematch={()=>game.mode==='climb'?startClimb():startGame(game.level,game.mode)}/>}
  {exhibit&&library&&<Exhibition library={library} mods={mods} mine={lineupReady?teamFrom(lineupCards.map(row=>row.card),{key:'mine',name:'Your five'}):null} onClose={()=>setExhibit(false)}/>}
  {contest==='pick'&&<ContestPicker cards={[...save.collection].sort((a,b)=>cardRating(b)-cardRating(a)).slice(0,30)} photoFor={photoFor} onPick={setContest} onClose={()=>setContest(null)}/>}
  {contest?.id&&<VaultContest credit={credit} card={contest} library={library} photoFor={photoFor} onFinish={finishContest} onClose={()=>setContest(null)}/>}
  {searching&&<OnlineSearch supabase={supabase} cards={lineupCards.map(row=>({...row.card,photo:photoFor(row.card)}))} onFound={id=>{setSearching(false);setOnline(id);}} onClose={()=>setSearching(false)} onPlayCpu={()=>{setSearching(false);setPicking('quick');}}/>}
  {online&&<OnlineGame key={online} id={online} supabase={supabase} userId={userId} mods={mods} onWin={onlineWin} onClose={()=>setOnline(null)}/>}
  {picking&&<Overlay className="ui-sheet-layer ui-purple" onClose={()=>setPicking(null)} closeOnBackdrop label="Choose a level"><section className="ui-sheet"><button type="button" className="ui-close" onClick={()=>setPicking(null)} aria-label="Close"><X size={18}/></button><h2>{picking==='triples'?'3 on 3':'5 on 5'}</h2>{picking==='quick'&&<div className="ui-seg vp-format" role="group" aria-label="Game length">{[['quarters','4 quarters'],['target','First to 15']].map(([id,name])=><button type="button" key={id} className={format===id?'active':''} aria-pressed={format===id} onClick={()=>setFormat(id)}>{name}</button>)}</div>}<p>{picking==='triples'?'First to 21. ':format==='quarters'?'Two minutes a quarter, with timeouts. Pays double. ':'First to 15. '}Harder teams have better cards and think faster.</p><div className="vp-levels">{Object.values(LEVELS).map(level=><button type="button" key={level.id} onClick={()=>{const mode=picking;setPicking(null);startGame(level.id,mode);}}><b>{level.name}</b><small>{level.rating} OVR</small><strong><Coins size={15}/>{Math.round(level.reward*(1+Math.min(5,save.record.streak)*.1)*credit*(picking==='quick'&&format==='quarters'?2:1)).toLocaleString()}</strong></button>)}</div></section></Overlay>}
  {autoSell&&(()=>{const list=autoSellList(save.collection,save.lineup,[...keep],autoSell),value=list.reduce((sum,card)=>sum+sellCardValue(cardRating(card)),0);return <Overlay className="ui-sheet-layer ui-purple" onClose={()=>setAutoSell(null)} closeOnBackdrop label="Auto-sell"><section className="ui-sheet mt-auto"><button type="button" className="ui-close" onClick={()=>setAutoSell(null)} aria-label="Close"><X size={18}/></button><h2>Auto-sell</h2><p>Lineup, locked, foil and Emerald or better cards are never sold.</p>
   <div className="ui-seg" role="group" aria-label="Which tiers">{AUTO_SELL_TIERS.map(name=>{const on=autoSell.tiers.includes(name);return <button type="button" key={name} className={on?'active':''} aria-pressed={on} onClick={()=>setAutoSell(value=>({...value,tiers:on?value.tiers.filter(item=>item!==name):[...value.tiers,name]}))}>{label(name)}</button>;})}</div>
   <label className="mt-pay"><input type="checkbox" checked={autoSell.duplicatesOnly} onChange={event=>{const duplicatesOnly=event.target.checked;setAutoSell(value=>({...value,duplicatesOnly}));}}/> Only sell duplicates, keep one of each</label>
   {list.length?<ul>{list.slice(0,60).map(card=><li key={card.id}><b>{card.player.name}</b><small>{seasonLabel(card.player.season)}, {label(card.rarity)}</small><strong>{cardRating(card)}</strong></li>)}{list.length>60&&<li><b>and {list.length-60} more</b></li>}</ul>:<p className="mt-none">Nothing here to sell.</p>}
   <button type="button" className="ui-btn" disabled={!list.length||isSyncing} onClick={()=>{sellMany(list.map(card=>card.id));setAutoSell(null);}}>{list.length?'Sell '+list.length+(list.length===1?' card':' cards')+' for '+value.toLocaleString():'Nothing to sell'}</button></section></Overlay>;})()}
  {packSession&&<PackOpening session={packSession} photoFor={photoFor} sellable={new Set(save.collection.filter(card=>canSellCard(card.id,save.lineup)).map(card=>card.id))} onSellDuplicates={sellMany} onOpenAnother={packSession.deal?null:()=>openPack(packSession.count>1?many:1)} canOpenAnother={save.credits>=activePackCost*(packSession.count>1?many:1)} onClose={()=>setPackSession(null)}/>}
  {pendingCards.length>0&&!packSession&&!game&&<PickOne title={save.pending.title} cards={pendingCards} owned={owned} photoFor={photoFor} onKeep={keepOne}/>}
  {pickSlot&&<Overlay className="ui-sheet-layer ui-purple" onClose={()=>setPickSlot(null)} closeOnBackdrop label={'Choose a '+pickSlot}><section className="ui-sheet"><button type="button" className="ui-close" onClick={()=>setPickSlot(null)} aria-label="Close"><X size={18}/></button><h2>Choose your {pickSlot}</h2><div className="mt-picker">{benchFor(pickSlot).map(card=>{const current=save.lineup?.[pickSlot]===card.id,elsewhere=!current&&assignedIds.has(card.id);return <button type="button" key={card.id} className={'tier-'+card.rarity.toLowerCase()+(current?' current':'')} disabled={isSyncing} onClick={()=>current?setPickSlot(null):assign(card.id,pickSlot)}><CardPhoto url={photoFor(card)} name={card.player.name}/><span><b>{card.player.name}</b><small>{card.player.position}, {seasonLabel(card.player.season)} {teamName(card.player.team)}{elsewhere?', starting at '+POSITIONS.find(slot=>save.lineup[slot]===card.id):''}</small></span>{current&&<Check size={18}/>}<strong>{cardRating(card)}</strong></button>;})}{!benchFor(pickSlot).length&&<p>None of your cards can play {pickSlot}. Open a pack to find one.</p>}</div>{save.lineup?.[pickSlot]&&<button type="button" className="ui-btn ghost" onClick={()=>{setSave(s=>({...s,lineup:{...s.lineup,[pickSlot]:null}}));setPickSlot(null);}}>Remove from lineup</button>}</section></Overlay>}
  {selected&&<Overlay className="ui-sheet-layer ui-purple" onClose={()=>setSelected(null)} closeOnBackdrop label={selected.player.name}><section className="ui-sheet mt-detail"><button type="button" className="ui-close" onClick={()=>setSelected(null)} aria-label="Close"><X size={18}/></button><PlayerCard card={selected} photo={photoFor(selected)} as="div"/><div><h2>{selected.player.name}</h2><p>{seasonLabel(selected.player.season)} {teamName(selected.player.team)}, {selected.player.position}</p><p className={'mt-kind tier-'+selected.rarity.toLowerCase()}><b>{label(selected.rarity)}</b> {selected.prime&&selected.type!=='PRIME'?'The best season of his career':TYPES[selected.type]?.[1]}</p>{SERIES[selected.series]&&<p className="mt-boost"><b>{SERIES[selected.series].name}</b> {SERIES[selected.series].text}</p>}{teamPhotoCredit(selected.player)&&(credit=><p className="mt-credit">Photo: <a href={credit.source} target="_blank" rel="noreferrer">{credit.by}</a>, <a href={credit.licenseUrl} target="_blank" rel="noreferrer">{credit.license}</a>, cropped</p>)(teamPhotoCredit(selected.player))}<div className="ui-facts">{[['PTS','ppg'],['REB','rpg'],['AST','apg'],['3PT','threePct']].map(([name,key])=>{const value=selected.player.stats?.[key];return <span key={key}><b>{value==null?'–':key==='threePct'?Math.round(value*100)+'%':Number(value).toFixed(1)}</b><small>{name}</small></span>;})}</div>{versions.length>1&&<><h3>All {versions.length} versions</h3><div className="mt-versions">{versions.map(card=><button type="button" key={card.v} className={'tier-'+card.rarity.toLowerCase()+(card.v===selected.v?' active':'')+(ownedKeys.has(card.v)?' have':'')} aria-pressed={card.v===selected.v} onClick={()=>pickGallery(card)}><b>{card.ovr}</b><small>{seasonLabel(card.player.season)}</small><em>{card.player.team}</em></button>)}</div></>}{selected.missing?<button type="button" className="ui-btn" onClick={()=>{setSelected(null);const home='team'+String(franchiseOf(selected.player.team)||'').toLowerCase();setPackGroup(PACK_TYPES[home]?'teams':'store');setPackType(PACK_TYPES[home]?home:'tipoff');goTo('packs');}}><PackageOpen size={18}/> You don’t have this one. Go to packs</button>:<><CourtTimePanel xp={save.xp[selected.v]} picks={save.perks[selected.v]} onPick={(at,which)=>pickPerk(selected.v,at,which)}/><h3>Add to lineup</h3><div className="mt-slots">{POSITIONS.map(slot=><button type="button" key={slot} className={save.lineup?.[slot]===selected.id?'active':''} disabled={isSyncing||!fits(selected.player,slot)} onClick={()=>assign(selected.id,slot)}>{slot}</button>)}</div><button type="button" className="ui-btn ghost" disabled={assignedIds.has(selected.id)||isSyncing} onClick={()=>sell(selected.id)}><Trash2 size={17}/>{assignedIds.has(selected.id)?'In your lineup, so it can’t be sold':'Sell for '+sellCardValue(cardRating(selected)).toLocaleString()+' credits'}</button><button type="button" className="ui-btn ghost" aria-pressed={save.locked.includes(selected.id)} onClick={()=>toggleLock(selected.id)}>{save.locked.includes(selected.id)?<><Lock size={17}/> Locked, auto-sell skips it</>:<><LockOpen size={17}/> Lock this card</>}</button></>}</div></section></Overlay>}
  {toast&&typeof document!=='undefined'&&createPortal(<div className="ui-toast purple" role="status">{toast}</div>,document.body)}
  <p className="ui-savestate">{({'CLOUD SAVED':'Saved to the cloud','SYNCING':'Syncing your cards…','LOCAL SAVE':'Saved on this device','LOCAL ONLY':'Cloud is unavailable. Saved on this device.'})[saveStatus]||saveStatus}</p>
 </main>;
}
