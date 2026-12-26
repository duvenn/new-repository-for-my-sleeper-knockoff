import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {skipIntro,rememberPlace,resumeOnce} from '../lib/resume.js';
import {createPortal} from 'react-dom';
import {Check,ChevronRight,Coins,Gamepad2,Home,Layers,Lock,LockOpen,PackageOpen,Plus,Search,Trash2,Users,Wand2,Wifi,X} from 'lucide-react';
import {seedPlayers} from '../data/players.js';
import {LEGENDS,legendFace} from '../data/legends.js';
import {supabase} from '../lib/supabase.js';
import {POSITIONS,ratingOf,rarityOf,rarityBounds,fitsPosition,PACK_TYPES,RARITY_ORDER,packCostFor,assignCardToLineup,canSellCard,sellCardValue,cardKey,cardRating,openVaultPack,boostOdds,perfectChance,bestLineup,autoSellList,buildGallery,AUTO_SELL_TIERS,METER_REWARD,METER_SIZE,PACK_GROUPS,SERIES,SERIES_CHANCE} from '../lib/myteamRules.js';
import {normalizeNBAPlayerRecord} from '../lib/playerRatings.js';
import Overlay from './Overlay.jsx';
import {onBeforeRefresh} from '../lib/release.js';
import PackOpening from './PackOpening.jsx';
import Intro from './Intro.jsx';
import VaultGame from './VaultGame.jsx';
import VaultContest,{ContestPicker} from './VaultContest.jsx';
import OnlineGame,{LiveGames,OnlineSearch} from './VaultOnline.jsx';
import {useQueueStatus} from '../lib/vaultOnline.js';
import {MODS} from '../lib/court.js';
import {sfx} from '../lib/sound.js';
import {FLOORS,LEVELS,emptyRecord,settleClimb} from '../lib/myteamGame.js';
import {cardArtCredit} from '../lib/cardArt.js';
import {timeLeft} from '../lib/liveEvents.js';
import {CardGrid,CardPhoto,PackArt,PlayerCard} from './MyTeamCards.jsx';

const uid=()=>globalThis.crypto?.randomUUID?.()||'mt-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const fits=fitsPosition;
const nameKey=name=>String(name||'').normalize('NFKD').replace(/[^a-zA-Z]/g,'').toLowerCase();
const normalizePlayer=p=>{
 const normalized=normalizeNBAPlayerRecord(p);
 return {
  ...normalized,id:String(p.id||normalized.id),name:normalized.name,
  position:normalized.position,team:normalized.team,overall:normalized.overall,
  headshotUrl:normalized.headshotUrl||p.headshot_url||null,
  stats:normalized.stats||{},injuryStatus:normalized.injuryStatus||'Healthy'
 };
};
const makeCard=(raw,edition=null)=>{
 const player=normalizePlayer(raw),ovr=edition?.ovr??ratingOf(player);
 return {id:uid(),player,acquiredAt:new Date().toISOString(),ovr,rarity:edition?.rarity??rarityOf(ovr),...(edition?.series?{series:edition.series}:{}),isDuplicate:Boolean(edition?.isDuplicate)};
};
// Cards saved before editions existed have a rarity but no rating of their own.
// Keep the best tier the card has ever shown, so nobody's pull is downgraded.
function restoreCard(raw,pool){
 const player=normalizePlayer(raw.player||pool.find(p=>String(p.id)===String(raw.playerId))||{});
 let ovr=Number(raw.ovr)||0;
 if(!ovr){
  ovr=ratingOf(player);
  if(RARITY_ORDER.indexOf(raw.rarity)>RARITY_ORDER.indexOf(rarityOf(ovr)))ovr=rarityBounds(raw.rarity)[0];
 }
 return {id:String(raw.id||uid()),player,acquiredAt:raw.acquiredAt||new Date().toISOString(),ovr,rarity:rarityOf(ovr),...(SERIES[raw.series]?{series:raw.series}:{}),isDuplicate:Boolean(raw.isDuplicate)};
}
const addPacks=(packs,changes)=>{const next={...packs};for(const [id,count] of Object.entries(changes))next[id]=Math.max(0,(next[id]||0)+count);return next;};
function choose(pool,used,slot){
 let options=pool.filter(p=>!used.has(String(p.id))&&fits(p,slot));
 if(!options.length)options=pool.filter(p=>!used.has(String(p.id)));
 if(!options.length)options=pool;
 options=options.slice().sort((a,b)=>ratingOf(b)-ratingOf(a));
 const shortlist=options.slice(0,Math.min(12,options.length));
 return shortlist[Math.floor(Math.random()*shortlist.length)];
}
function createStarterSave(pool){
 const used=new Set(),collection=[],lineup={};
 POSITIONS.forEach(slot=>{
  const player=choose(pool,used,slot);
  if(player){used.add(String(player.id));const card=makeCard(player);collection.push(card);lineup[slot]=card.id;}
 });
 for(let i=0;i<5;i++){
  const player=choose(pool,used,'BN');
  if(!player)break;
  used.add(String(player.id));collection.push(makeCard(player));
 }
 return {version:1,credits:1500,packsOpened:0,collection,lineup,...normalizeExtras({}),createdAt:new Date().toISOString()};
}
const clampInt=(value,low,high,fallback)=>{const n=Math.floor(Number(value));return Number.isFinite(n)?Math.max(low,Math.min(high,n)):fallback;};
// Added after the first release, so older saves will not have them.
function normalizeExtras(raw){
 const record=raw.record&&typeof raw.record==='object'?raw.record:{},freePacks={};
 for(const [id,count] of Object.entries(raw.freePacks&&typeof raw.freePacks==='object'?raw.freePacks:{}))if(PACK_TYPES[id]&&Number(count)>0)freePacks[id]=Math.min(999,Math.floor(Number(count)));
 return {record:Object.fromEntries(Object.keys(emptyRecord()).map(key=>[key,Math.max(0,Math.floor(Number(record[key])||0))])),freePacks,claims:Array.isArray(raw.claims)?raw.claims.map(String).slice(0,200):[],payWithCredits:Boolean(raw.payWithCredits),
  climb:{floor:clampInt(raw.climb?.floor,1,FLOORS.length,1),lives:clampInt(raw.climb?.lives,1,3,3),best:clampInt(raw.climb?.best,0,FLOORS.length,0),clears:clampInt(raw.climb?.clears,0,1e6,0)},
  meter:clampInt(raw.meter,0,METER_SIZE-1,0),contestBest:clampInt(raw.contestBest,0,30,0),locked:Array.isArray(raw.locked)?raw.locked.map(String).slice(0,2000):[]};
}
function normalizeSave(raw,pool){
 if(!raw||typeof raw!=='object')return createStarterSave(pool);
 const collection=Array.isArray(raw.collection)?raw.collection.filter(c=>c&&(c.player?.name||c.playerId)).map(c=>restoreCard(c,pool)).filter(c=>c.player.name):[];
 const lineup={};
 POSITIONS.forEach(slot=>{const id=raw.lineup?.[slot];if(id&&collection.some(c=>c.id===id))lineup[slot]=id;});
 return {version:1,credits:Math.max(0,Number(raw.credits)||0),packsOpened:Math.max(0,Number(raw.packsOpened)||0),collection,lineup,...normalizeExtras(raw),createdAt:raw.createdAt||new Date().toISOString()};
}
function readLocal(key){try{const value=JSON.parse(localStorage.getItem(key)||'null');return value&&typeof value==='object'?value:null;}catch{return null;}}
function writeLocal(key,value){try{localStorage.setItem(key,JSON.stringify(value));}catch(error){console.warn('HardwoodVault local save failed:',error);}}
function saveRow(userId,saveState){return {user_id:userId,save_slot:'main',save_state:saveState,updated_at:new Date().toISOString()};}
export default function MyTeam({onBack,userId,isDeveloper=false,isTester=false,live}){
 const storageKey='courtside-myteam-v1:'+String(userId||'local');
 const [pool,setPool]=useState(seedPlayers.map(normalizePlayer));
 const [save,setSave]=useState(()=>normalizeSave(readLocal('courtside-myteam-v1:'+String(userId||'local')),seedPlayers));
 const [tab,setTab]=useState(()=>{const was=resumeOnce('vault');return ['play','packs','lineup','collection'].includes(was)?was:'home';}),[search,setSearch]=useState(''),[position,setPosition]=useState('ALL'),[tier,setTier]=useState('ALL');
 const [selected,setSelected]=useState(null),[pickSlot,setPickSlot]=useState(null),[packType,setPackType]=useState('frostbite'),[packSession,setPackSession]=useState(null),[toast,setToast]=useState(''),[game,setGame]=useState(null),[claiming,setClaiming]=useState('');
 const [saveStatus,setSaveStatus]=useState(userId?'SYNCING':'LOCAL SAVE'),[showIntro,setShowIntro]=useState(()=>!skipIntro('myteam'));
 const [view,setView]=useState('mine'),[autoSell,setAutoSell]=useState(null),[contest,setContest]=useState(null),[online,setOnline]=useState(null),[searching,setSearching]=useState(false),[picking,setPicking]=useState(null),[packGroup,setPackGroup]=useState('winter');
 const ready=useRef(false),saveTimer=useRef(null),cloudReady=useRef(false),localTimer=useRef(null),latest=useRef(null);
 latest.current=save;
 const notify=message=>{setToast(message);window.setTimeout(()=>setToast(''),2600);};
 useEffect(()=>{
  let cancelled=false;
  if(!supabase){ready.current=true;setSaveStatus('LOCAL SAVE');return;}
  ready.current=false;cloudReady.current=false;setSaveStatus('SYNCING');
  (async()=>{
   const local=readLocal(storageKey);
   if(!userId){if(!cancelled){setSave(normalizeSave(local,seedPlayers));ready.current=true;setSaveStatus('LOCAL SAVE');}return;}
   const {data,error}=await supabase.from('myteam_saves').select('save_state').eq('user_id',userId).eq('save_slot','main').maybeSingle();
   if(error)throw error;
   let next;
   if(data?.save_state)next=normalizeSave(data.save_state,seedPlayers);
   else{
    next=normalizeSave(local,seedPlayers);
    const {error:writeError}=await supabase.from('myteam_saves').upsert(saveRow(userId,next),{onConflict:'user_id,save_slot'});
    if(writeError)throw writeError;
   }
   if(!cancelled){setSave(next);ready.current=true;cloudReady.current=true;setSaveStatus('CLOUD SAVED');}
  })().catch(error=>{
   if(cancelled)return;
   const local=readLocal(storageKey);
   setSave(normalizeSave(local,seedPlayers));ready.current=true;setSaveStatus('LOCAL ONLY');
   console.warn('HardwoodVault cloud save unavailable; local progress is preserved.',error.message||error);
   notify('Cloud save unavailable. Your HardwoodVault on this device still works.');
  });
  return()=>{cancelled=true;if(saveTimer.current)window.clearTimeout(saveTimer.current);};
 },[userId,storageKey]);
 useEffect(()=>{
  let cancelled=false;
  if(!supabase)return;
  (async()=>{
   const {data,error}=await supabase.from('players').select('id,full_name,position,nba_team,overall,headshot_url,stats,injury_status').eq('provider','courtside').order('full_name').limit(1500);
   if(error)throw error;
   const live=(data||[]).map(row=>normalizePlayer(row)).filter(p=>p.id&&p.name);
   if(!cancelled&&live.length)setPool(live);
  })().catch(error=>console.warn('HardwoodVault is using its bundled player pool.',error.message||error));
  return()=>{cancelled=true;};
 },[]);
 useEffect(()=>{
  if(!ready.current)return;
  // Writing a big collection takes a moment, so do it once things settle instead of on every tap.
  window.clearTimeout(localTimer.current);
  localTimer.current=window.setTimeout(()=>{localTimer.current=null;writeLocal(storageKey,latest.current);},350);
 },[save,storageKey]);
 useEffect(()=>{
  const flush=()=>{if(!localTimer.current)return;window.clearTimeout(localTimer.current);localTimer.current=null;writeLocal(storageKey,latest.current);};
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
 const filtered=useMemo(()=>save.collection.filter(c=>(tier==='ALL'||c.rarity===tier)&&(position==='ALL'||fits(c.player,position))&&c.player.name.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>cardRating(b)-cardRating(a)),[save.collection,position,tier,search]);
 // Starter cards come from the bundled list, which has no portraits. Borrow them from the live pool.
 const photos=useMemo(()=>new Map(pool.filter(p=>p.headshotUrl).map(p=>[nameKey(p.name),p.headshotUrl])),[pool]);
 const photoFor=useCallback(card=>card?.player.headshotUrl||photos.get(nameKey(card?.player.name))||legendFace(card?.player)||null,[photos]);
 const stars=useMemo(()=>[...pool].filter(p=>p.headshotUrl).sort((a,b)=>ratingOf(b)-ratingOf(a)),[pool]);
 const gallery=useMemo(()=>view==='all'?buildGallery(pool,LEGENDS):[],[view,pool]);
 const ownedKeys=useMemo(()=>new Set(save.collection.map(card=>cardKey(card.player,card.rarity))),[save.collection]);
 const isMissing=useCallback(card=>!ownedKeys.has(cardKey(card.player,card.rarity)),[ownedKeys]);
 const shownGallery=useMemo(()=>gallery.filter(c=>(tier==='ALL'||c.rarity===tier)&&(position==='ALL'||fits(c.player,position))&&c.player.name.toLowerCase().includes(search.trim().toLowerCase())),[gallery,tier,position,search]);
 const tierCounts=useMemo(()=>Object.fromEntries(RARITY_ORDER.map(name=>[name,save.collection.filter(c=>c.rarity===name).length])),[save.collection]);
 const isSyncing=Boolean(userId)&&saveStatus==='SYNCING';
 const accessLevel=(isDeveloper||isTester)&&!save.payWithCredits?isDeveloper?'developer':'tester':'public';
 const freeCount=save.freePacks[packType]||0;
 const queue=useQueueStatus(supabase,Boolean(userId)&&(isDeveloper||isTester)&&(tab==='home'||tab==='play'));
 const liveNow=live?.live||[],boostEvent=liveNow.find(event=>event.kind==='odds'),boost=Number(boostEvent?.payload.multiplier)||1,doubleEvent=liveNow.find(event=>event.kind==='double'),credit=Number(doubleEvent?.payload.multiplier)||1,mods=liveNow.filter(event=>event.kind==='mod').map(event=>event.payload.mod).filter(id=>MODS[id]);
 const drops=liveNow.filter(event=>(event.kind==='pack'||event.kind==='credits')&&!save.claims.includes(event.id));
 const activePackCost=freeCount?0:packCostFor(packType,accessLevel);
 const openPack=()=>{
  if(isSyncing){notify('Loading your saved collection.');return;}
  const config=PACK_TYPES[packType]||PACK_TYPES.pro,free=save.freePacks[packType]>0,cost=free?0:packCostFor(packType,accessLevel);
  if(save.credits<cost){notify('You need '+cost.toLocaleString()+' credits for this pack.');return;}
  const owned=new Set(save.collection.map(card=>cardKey(card.player,card.rarity,card.series)));
  const drawn=openVaultPack(pool,LEGENDS,packType,{owned,boost}).map(pull=>makeCard(pull.player,pull));
  if(!drawn.length){notify('The player pool is still loading. Try again in a moment.');return;}
  setSave(s=>({...s,credits:s.credits-cost,freePacks:addPacks(s.freePacks,{...(free?{[packType]:-1}:{}),...(s.meter+1>=METER_SIZE?{[METER_REWARD]:1+(free&&packType===METER_REWARD?-1:0)}:{})}),meter:(s.meter+1)%METER_SIZE,packsOpened:s.packsOpened+1,collection:[...s.collection,...drawn]}));
  setPackSession({id:uid(),packType:config.id,name:config.name,cards:drawn,missingGuarantee:RARITY_ORDER.indexOf(drawn[0].rarity)<RARITY_ORDER.indexOf(config.guarantee.min)});
 };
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
 const startGame=(level,mode='quick')=>{if(!playable())return;const slots=mode==='triples'?['PG','SF','C']:POSITIONS;setGame({id:uid(),mode,level,slots,target:mode==='triples'?11:15,lineup:lineupCards.filter(row=>slots.includes(row.slot)).map(row=>row.card)});};
 const startClimb=()=>startGame(FLOORS[save.climb.floor-1],'climb');
 const settleFloor=won=>{const out=settleClimb(latest.current.climb,won);return {...out,record:latest.current.record,note:won?(out.over?'You cleared the whole Climb.':'Floor '+out.climb.floor+' is next.'):out.over?'Out of lives. Back to floor 1.':out.climb.lives+(out.climb.lives===1?' life left.':' lives left.'),again:won&&!out.over?'Next floor':out.over?'Start over':'Try again'};};
 const finishGame=outcome=>setSave(s=>({...s,record:outcome.record,climb:outcome.climb||s.climb,credits:s.credits+outcome.credits,freePacks:outcome.pack?addPacks(s.freePacks,{[outcome.pack]:1}):s.freePacks}));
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
 const pickGallery=useCallback(card=>{const own=latest.current.collection.find(item=>cardKey(item.player,item.rarity)===cardKey(card.player,card.rarity));setSelected(own||{...card,missing:true});},[]);
 const assignedIds=new Set(Object.values(save.lineup||{}).filter(Boolean));
 const benchFor=slot=>save.collection.filter(card=>fits(card.player,slot)).sort((a,b)=>cardRating(b)-cardRating(a));
 useEffect(()=>{rememberPlace({vault:tab});},[tab]);
 const goTo=(id,next)=>{setTab(id);if(id==='collection')setView(next||'mine');window.scrollTo({top:0});};
 if(!isDeveloper&&!isTester)return <main className="mt-mode"><section className="ui-panel"><h2>Private beta</h2><p>HardwoodVault is open to testers right now.</p><button type="button" className="ui-btn" onClick={onBack}>Back to modes</button></section></main>;
 const introArt=(lineupCards.map(row=>photoFor(row.card)).filter(Boolean).length>=5?lineupCards.map(row=>photoFor(row.card)):[]).concat(stars.slice(0,12).map(p=>p.headshotUrl));
 const pack=PACK_TYPES[packType],odds=[...RARITY_ORDER].reverse(),rangeOf=name=>rarityBounds(name).join('–');
 const packSeries=(pack.pool==='legends'||pack.legendChance?['legend']:pack.series?.ids||[]).map(id=>SERIES[id]);
 const packOdds=boostOdds(pack.odds,boost),guaranteeOdds=boostOdds(pack.guarantee.odds,boost);
 const priceOf=id=>{if(save.freePacks[id])return save.freePacks[id]+' free';const cost=packCostFor(id,accessLevel);return cost?cost.toLocaleString():'Free';};
 const recent=save.collection.slice(-8).reverse(),featured=Object.keys(save.freePacks).find(id=>PACK_TYPES[id]&&save.freePacks[id]>0)||'frostbite';
 return <main className="mt-mode ui-mode ui-purple">
  {showIntro&&<Intro theme="myteam" images={introArt} onDone={()=>setShowIntro(false)}/>}
  <header className="ui-modebar"><h1 className="ui-wordmark">Hardwood<em>Vault</em></h1><div className="ui-wallet"><span><Coins size={16}/><b>{save.credits.toLocaleString()}</b></span><span><Layers size={16}/><b>{save.collection.length}</b></span></div></header>
  <nav className="ui-tabs" aria-label="HardwoodVault">{[['home','Home',Home],['play','Play',Gamepad2],['packs','Packs',PackageOpen],['lineup','Lineup',Users],['collection','Cards',Layers]].map(([id,label,Icon])=><button type="button" key={id} className={tab===id?'active':''} aria-current={tab===id?'page':undefined} onClick={()=>{setTab(id);window.scrollTo({top:0});}}><i><Icon size={20}/></i>{label}</button>)}</nav>

  {!!(boostEvent||doubleEvent||mods.length||drops.length)&&<div className="le-bar">{doubleEvent&&<p><b>{credit}x credits on every win</b><span>{timeLeft(doubleEvent,live.now)} left</span></p>}{liveNow.filter(event=>event.kind==='mod'&&MODS[event.payload.mod]).map(event=><p key={event.id}><b>{MODS[event.payload.mod].name}</b><span>{timeLeft(event,live.now)} left</span></p>)}{boostEvent&&<p><b>{boost}x Diamond and Galaxy odds</b><span>{timeLeft(boostEvent,live.now)} left</span></p>}{drops.map(event=><button type="button" key={event.id} disabled={!!claiming||isSyncing} onClick={()=>claim(event)}><b>{event.kind==='credits'?Number(event.payload.amount).toLocaleString()+' free credits':event.payload.quantity+' free '+(PACK_TYPES[event.payload.pack]?.name||'packs')}</b><span>{claiming===event.id?'Claiming…':'Claim'}</span></button>)}</div>}
  {tab==='play'&&<div className="vp">
   {!lineupReady&&!isSyncing&&<button type="button" className="ui-btn vp-fix" onClick={autoPick}><Wand2 size={18}/> Auto-pick a lineup to play</button>}
   {supabase&&userId&&<button type="button" className="vp-mode online" disabled={!lineupReady} onClick={goOnline}><span><small>{queue.searching?queue.searching+(queue.searching===1?' player is':' players are')+' looking for a game':queue.playing?queue.playing+(queue.playing===1?' game':' games')+' being played':'Matched with whoever’s next'}</small><b>Play online</b><em>Full court against a real person, first to 15</em></span><i><Wifi size={26}/></i></button>}
   <button type="button" className="vp-mode climb" disabled={!lineupReady} onClick={startClimb}><span><small>{save.climb.lives} {save.climb.lives===1?'life':'lives'} left</small><b>The Climb</b><em>Floor {save.climb.floor} of 10, {FLOORS[save.climb.floor-1].rating} OVR, {(FLOORS[save.climb.floor-1].reward*credit).toLocaleString()} credits</em></span><ol aria-hidden="true">{FLOORS.map(row=><li key={row.floor} className={row.floor<save.climb.floor?'done':row.floor===save.climb.floor?'now':''}/>)}</ol></button>
   <div className="vp-pair"><button type="button" className="vp-mode five" disabled={!lineupReady} onClick={()=>setPicking('quick')}><span><b>5 on 5</b><em>Full court, first to 15</em></span></button><button type="button" className="vp-mode three" disabled={!lineupReady} onClick={()=>setPicking('triples')}><span><b>3 on 3</b><em>Full court, first to 11</em></span></button></div>
   <button type="button" className="vp-mode contest" disabled={isSyncing||!save.collection.length} onClick={()=>setContest('pick')}><span><small>{save.contestBest?'Your best is '+save.contestBest:'25 shots, five racks'}</small><b>Three-point contest</b><em>{(250*credit).toLocaleString()} credits for first place</em></span></button>
   <p className="vp-small">{save.record.wins}–{save.record.losses}{save.record.streak>1?', '+save.record.streak+' in a row':''}. Win streaks pay up to 50% more. {5-save.record.wins%5} more {5-save.record.wins%5===1?'win':'wins'} for a free Prime Time pack.</p>
   {supabase&&userId&&<LiveGames supabase={supabase} userId={userId} onOpen={setOnline}/>}</div>}

  {tab==='home'&&<div className="vh">
   <section className="vh-hero"><span className="vh-lights" aria-hidden="true"/><div className="vh-five">{[1,3,0,4,2].map(i=>{const {slot,card}=lineupCards[i];return <button type="button" key={slot} className={'p'+i} onClick={()=>card?setSelected(card):setPickSlot(slot)} aria-label={card?card.player.name+', '+slot:'Add a '+slot}>{card?<><CardPhoto url={photoFor(card)} name={card.player.name} width={350}/><b>{cardRating(card)}</b></>:<Plus size={24}/>}</button>;})}</div>
    <div className="vh-copy"><strong>{lineupRating||'–'}<small>OVR</small></strong><div><h2>Your starting five</h2><p>{save.record.wins+save.record.losses?save.record.wins+'–'+save.record.losses+(save.record.streak>1?', '+save.record.streak+' in a row':''):'No games played yet'}</p></div></div>
    <div className="vh-go"><button type="button" className="ui-btn" onClick={()=>lineupReady?goTo('play'):autoPick()}>{lineupReady||isSyncing?<><Gamepad2 size={20}/> Play</>:<><Wand2 size={20}/> Auto-pick five</>}</button><button type="button" className="ui-btn ghost" onClick={()=>goTo('lineup')}>Lineup</button></div></section>
   {queue.searching>0&&lineupReady&&<button type="button" className="vh-alert" onClick={goOnline}><Wifi size={20}/><span><b>Someone is looking for a game</b><small>Join the queue and you’ll be matched</small></span><ChevronRight size={20}/></button>}
   <button type="button" className="vh-pack" onClick={()=>{setPackGroup(PACK_TYPES[featured].group);setPackType(featured);goTo('packs');}}><PackArt type={featured}/><span><small>{save.freePacks[featured]?save.freePacks[featured]+' free to open':'Featured pack'}</small><b>{PACK_TYPES[featured].name}</b><em>{PACK_TYPES[featured].description}</em></span></button>
   <div className="vh-track"><button type="button" onClick={()=>goTo('play')}><small>The Climb</small><b>Floor {save.climb.floor}</b><span className="ui-bar"><i style={{width:(save.climb.floor-1)*10+'%'}}/></span></button><button type="button" onClick={()=>goTo('packs')}><small>Free Galaxy Chase in</small><b>{METER_SIZE-save.meter} {METER_SIZE-save.meter===1?'pack':'packs'}</b><span className="ui-bar"><i style={{width:save.meter/METER_SIZE*100+'%'}}/></span></button></div>
   {!!recent.length&&<section className="vh-recent"><header className="ui-head"><h2>Latest pulls</h2><button type="button" onClick={()=>{setTier('ALL');goTo('collection');}}>All {save.collection.length} <ChevronRight size={16}/></button></header><div className="mt-rail">{recent.map(card=><PlayerCard key={card.id} card={card} photo={photoFor(card)} compact onClick={()=>setSelected(card)}/>)}</div></section>}
   <div className="vh-tiers" role="group" aria-label="Your cards by rarity">{odds.map(name=><button type="button" key={name} className={'tier-'+name.toLowerCase()} onClick={()=>{setTier(name);goTo('collection');}}><strong>{tierCounts[name]}</strong><small>{name.toLowerCase()}</small></button>)}</div>
  </div>}

  {tab==='packs'&&<div className="mt-market">
   <div className="ui-seg mt-groups" role="group" aria-label="Pack type">{PACK_GROUPS.map(([id,label])=><button type="button" key={id} className={packGroup===id?'active':''} aria-pressed={packGroup===id} onClick={()=>{setPackGroup(id);setPackType(Object.values(PACK_TYPES).find(config=>config.group===id).id);}}>{label}</button>)}</div>
   <div className="mt-shelf" role="listbox" aria-label="Packs" key={packGroup}>{Object.values(PACK_TYPES).filter(config=>config.group===packGroup).map(config=><button type="button" role="option" aria-selected={packType===config.id} key={config.id} className={packType===config.id?'active':''} onClick={event=>{setPackType(config.id);event.currentTarget.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});}}><PackArt type={config.id}/><span className="mt-price">{priceOf(config.id)}</span></button>)}</div>
   <div className="mt-meter"><span><b>{METER_SIZE-save.meter}</b> more {METER_SIZE-save.meter===1?'pack':'packs'} for a free Galaxy Chase</span><span className="ui-bar"><i style={{width:save.meter/METER_SIZE*100+'%'}}/></span></div>
   <section className="ui-panel mt-pack-detail">
    <header><div><h2>{pack.name}</h2><p>{pack.description}</p></div></header>
    <div className="mt-pack-facts"><span><b>{pack.count}</b> {pack.count===1?'card':'cards'}</span><span className={'tier-'+pack.guarantee.min.toLowerCase()}><b>{pack.guarantee.min}+</b> guaranteed</span></div>
    {packSeries.length>0&&<ul className="mt-series">{packSeries.map(item=><li key={item.id} className={'series-'+item.id}><b>{item.name}</b><span>{item.text}</span></li>)}</ul>}
    <button type="button" className="ui-btn mt-open" onClick={openPack} disabled={isSyncing||save.credits<activePackCost}><PackageOpen size={19}/>{activePackCost?'Open for '+activePackCost.toLocaleString():freeCount?'Open free pack ('+freeCount+' left)':'Open free pack'}</button>
    <small className="mt-open-note">{activePackCost?(save.credits<activePackCost?'You need '+(activePackCost-save.credits).toLocaleString()+' more credits.':'Leaves you with '+(save.credits-activePackCost).toLocaleString()+' credits.'):freeCount?'From a reward or a live event.':'Free during the beta. Regular price is '+pack.cost.toLocaleString()+' credits.'}</small>
    <label className="mt-pay"><input type="checkbox" checked={save.payWithCredits} onChange={e=>{const on=e.target.checked;setSave(s=>({...s,payWithCredits:on}));}}/> Spend credits like a regular player</label>
   </section>
   <details className="ui-panel mt-odds"><summary>Drop rates</summary>
    <table><thead><tr><th scope="col">Rarity</th><th scope="col">Each card</th><th scope="col">Guaranteed card</th></tr></thead><tbody>{odds.map(name=><tr key={name} className={'tier-'+name.toLowerCase()}><th scope="row"><i/>{name}<small>{rangeOf(name)}</small></th><td><span style={{width:Math.max(2,packOdds[name]*1.6)+'%'}}/>{packOdds[name]}%</td><td>{guaranteeOdds[name]?guaranteeOdds[name]+'%':'–'}</td></tr>)}</tbody></table>
    <p className="mt-perfect"><b>99</b> {perfectChance(packType)===1?'Every card in this pack is a 99 OVR.':Math.round(perfectChance(packType)*100)+'% of Galaxy cards from this pack are a 99 OVR.'}</p>
    {pack.pool!=='legends'&&<p className="mt-perfect"><b>+</b> {Math.round((pack.series?.chance??SERIES_CHANCE)*100)}% of Gold or better cards here are a special series{pack.series?.first?', and the guaranteed card always is':''}.</p>}
   </details>
  </div>}

  {tab==='lineup'&&<div className="vl"><header className="vl-top"><strong>{lineupRating||'–'}<small>OVR</small></strong><p>{lineupReady?'Tap a card to swap it.':'Fill all five spots to play.'}</p><button type="button" className="ui-btn" onClick={autoPick} disabled={isSyncing}><Wand2 size={18}/> Auto-pick</button></header>
   <div className="vl-court">{['SF','C','PF','SG','PG'].map(slot=>{const card=lineupCards.find(row=>row.slot===slot).card;return <div key={slot} className={'vl-spot '+slot.toLowerCase()}><b>{slot}</b>{card?<PlayerCard card={card} photo={photoFor(card)} compact onClick={()=>setPickSlot(slot)}/>:<button type="button" className="vl-empty" onClick={()=>setPickSlot(slot)}><Plus size={26}/>Add</button>}</div>;})}</div></div>}

  {tab==='collection'&&<section className="mt-cards">
   <div className="mt-view"><div className="ui-seg" role="group" aria-label="Which cards"><button type="button" className={view==='mine'?'active':''} onClick={()=>setView('mine')}>My cards</button><button type="button" className={view==='all'?'active':''} onClick={()=>setView('all')}>Every card</button></div>{view==='mine'&&<button type="button" className="ui-btn ghost" onClick={()=>setAutoSell({tiers:[...AUTO_SELL_TIERS],duplicatesOnly:true})}><Trash2 size={17}/> Auto-sell</button>}</div>
   {view==='all'&&<p className="mt-owned"><b>{gallery.filter(card=>!isMissing(card)).length}</b> of {gallery.length} collected. Dimmed cards are the ones you don’t have.</p>}
   <div className="mt-tiers ui-seg" role="group" aria-label="Filter by rarity"><button type="button" className={tier==='ALL'?'active':''} onClick={()=>setTier('ALL')}>All{view==='mine'?' '+save.collection.length:''}</button>{odds.map(name=><button type="button" key={name} className={'tier-'+name.toLowerCase()+(tier===name?' active':'')} onClick={()=>setTier(name)}><i/>{name}{view==='mine'?' '+tierCounts[name]:''}</button>)}</div>
   <div className="mt-find"><label><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search players" aria-label="Search players"/></label><select value={position} onChange={e=>setPosition(e.target.value)} aria-label="Position"><option value="ALL">All positions</option>{POSITIONS.map(p=><option key={p}>{p}</option>)}</select></div>
   {view==='all'?shownGallery.length?<CardGrid cards={shownGallery} photoFor={photoFor} onPick={pickGallery} isMissing={isMissing}/>:<div className="ui-empty"><b>No cards match</b><p>Clear the search or filters to see more.</p></div>:filtered.length?<CardGrid cards={filtered} photoFor={photoFor} onPick={setSelected}/>:<div className="ui-empty"><b>{tier==='ALL'?'No cards match':'No '+tier.toLowerCase()+' cards here yet'}</b><p>{search||position!=='ALL'?'Clear the search or position filter to see more.':'Open packs to pull one.'}</p>{!search&&position==='ALL'&&<button type="button" className="ui-btn" onClick={()=>goTo('packs')}><PackageOpen size={18}/> Go to packs</button>}</div>}
  </section>}

  {game&&<VaultGame key={game.id} lineup={game.lineup} level={game.level} slots={game.slots} target={game.target} settle={game.mode==='climb'?settleFloor:undefined} credit={credit} mods={mods} pool={pool} record={save.record} photoFor={photoFor} onFinish={finishGame} onClose={()=>setGame(null)} onRematch={()=>game.mode==='climb'?startClimb():startGame(game.level,game.mode)}/>}
  {contest==='pick'&&<ContestPicker cards={[...save.collection].sort((a,b)=>cardRating(b)-cardRating(a)).slice(0,30)} photoFor={photoFor} onPick={setContest} onClose={()=>setContest(null)}/>}
  {contest?.id&&<VaultContest credit={credit} card={contest} pool={pool} photoFor={photoFor} onFinish={finishContest} onClose={()=>setContest(null)}/>}
  {searching&&<OnlineSearch supabase={supabase} cards={lineupCards.map(row=>({...row.card,photo:photoFor(row.card)}))} onFound={id=>{setSearching(false);setOnline(id);}} onClose={()=>setSearching(false)} onPlayCpu={()=>{setSearching(false);setPicking('quick');}}/>}
  {online&&<OnlineGame key={online} id={online} supabase={supabase} userId={userId} mods={mods} onWin={onlineWin} onClose={()=>setOnline(null)}/>}
  {picking&&<Overlay className="ui-sheet-layer ui-purple" onClose={()=>setPicking(null)} closeOnBackdrop label="Choose a level"><section className="ui-sheet"><button type="button" className="ui-close" onClick={()=>setPicking(null)} aria-label="Close"><X size={18}/></button><h2>{picking==='triples'?'3 on 3':'5 on 5'}</h2><p>First to {picking==='triples'?11:15}. Harder teams have better cards and think faster.</p><div className="vp-levels">{Object.values(LEVELS).map(level=><button type="button" key={level.id} onClick={()=>{const mode=picking;setPicking(null);startGame(level.id,mode);}}><b>{level.name}</b><small>{level.rating} OVR</small><strong><Coins size={15}/>{Math.round(level.reward*(1+Math.min(5,save.record.streak)*.1)*credit).toLocaleString()}</strong></button>)}</div></section></Overlay>}
  {autoSell&&(()=>{const list=autoSellList(save.collection,save.lineup,save.locked,autoSell),value=list.reduce((sum,card)=>sum+sellCardValue(cardRating(card)),0);return <Overlay className="ui-sheet-layer ui-purple" onClose={()=>setAutoSell(null)} closeOnBackdrop label="Auto-sell"><section className="ui-sheet mt-auto"><button type="button" className="ui-close" onClick={()=>setAutoSell(null)} aria-label="Close"><X size={18}/></button><h2>Auto-sell</h2><p>Lineup, locked, special and Gold or better cards are never sold.</p>
   <div className="ui-seg" role="group" aria-label="Which tiers">{AUTO_SELL_TIERS.map(name=>{const on=autoSell.tiers.includes(name);return <button type="button" key={name} className={on?'active':''} aria-pressed={on} onClick={()=>setAutoSell(value=>({...value,tiers:on?value.tiers.filter(item=>item!==name):[...value.tiers,name]}))}>{name}</button>;})}</div>
   <label className="mt-pay"><input type="checkbox" checked={autoSell.duplicatesOnly} onChange={event=>{const duplicatesOnly=event.target.checked;setAutoSell(value=>({...value,duplicatesOnly}));}}/> Only sell duplicates, keep one of each</label>
   {list.length?<ul>{list.slice(0,60).map(card=><li key={card.id}><b>{card.player.name}</b><small>{card.rarity}</small><strong>{cardRating(card)}</strong></li>)}{list.length>60&&<li><b>and {list.length-60} more</b></li>}</ul>:<p className="mt-none">Nothing here to sell.</p>}
   <button type="button" className="ui-btn" disabled={!list.length||isSyncing} onClick={()=>{sellMany(list.map(card=>card.id));setAutoSell(null);}}>{list.length?'Sell '+list.length+(list.length===1?' card':' cards')+' for '+value.toLocaleString():'Nothing to sell'}</button></section></Overlay>;})()}
  {packSession&&<PackOpening session={packSession} photoFor={photoFor} sellable={new Set(save.collection.filter(card=>canSellCard(card.id,save.lineup)).map(card=>card.id))} onSellDuplicates={sellMany} onOpenAnother={openPack} onClose={()=>setPackSession(null)}/>}
  {pickSlot&&<Overlay className="ui-sheet-layer ui-purple" onClose={()=>setPickSlot(null)} closeOnBackdrop label={'Choose a '+pickSlot}><section className="ui-sheet"><button type="button" className="ui-close" onClick={()=>setPickSlot(null)} aria-label="Close"><X size={18}/></button><h2>Choose your {pickSlot}</h2><div className="mt-picker">{benchFor(pickSlot).map(card=>{const current=save.lineup?.[pickSlot]===card.id,elsewhere=!current&&assignedIds.has(card.id);return <button type="button" key={card.id} className={'tier-'+card.rarity.toLowerCase()+(current?' current':'')} disabled={isSyncing} onClick={()=>current?setPickSlot(null):assign(card.id,pickSlot)}><CardPhoto url={photoFor(card)} name={card.player.name}/><span><b>{card.player.name}</b><small>{card.player.position} · {card.rarity}{elsewhere?' · starting at '+POSITIONS.find(slot=>save.lineup[slot]===card.id):''}</small></span>{current&&<Check size={18}/>}<strong>{cardRating(card)}</strong></button>;})}{!benchFor(pickSlot).length&&<p>None of your cards can play {pickSlot}. Open a pack to find one.</p>}</div>{save.lineup?.[pickSlot]&&<button type="button" className="ui-btn ghost" onClick={()=>{setSave(s=>({...s,lineup:{...s.lineup,[pickSlot]:null}}));setPickSlot(null);}}>Remove from lineup</button>}</section></Overlay>}
  {selected&&<Overlay className="ui-sheet-layer ui-purple" onClose={()=>setSelected(null)} closeOnBackdrop label={selected.player.name}><section className="ui-sheet mt-detail"><button type="button" className="ui-close" onClick={()=>setSelected(null)} aria-label="Close"><X size={18}/></button><PlayerCard card={selected} photo={photoFor(selected)} as="div" missing={!!selected.missing}/><div><h2>{selected.player.name}</h2><p>{selected.player.position} · {selected.player.team} · {selected.player.injuryStatus}</p>{SERIES[selected.series]&&<p className="mt-boost"><b>{SERIES[selected.series].name}</b> {SERIES[selected.series].text}</p>}{!String(selected.player.id).startsWith('legend-')&&<div className="ui-facts">{[['PPG','ppg'],['RPG','rpg'],['APG','apg']].map(([label,key])=><span key={key}><b>{Number(selected.player.stats[key]||0).toFixed(1)}</b><small>{label}</small></span>)}<span><b>{ratingOf(selected.player)}</b><small>Real OVR</small></span></div>}{cardArtCredit(selected.player.name)&&<small className="mt-credit">Photo: {cardArtCredit(selected.player.name).photographer}, {cardArtCredit(selected.player.name).license}, edited</small>}{selected.missing?<button type="button" className="ui-btn" onClick={()=>{setSelected(null);setPackGroup(selected.series==='legend'?'special':'store');setPackType(selected.series==='legend'?'legends':'pro');goTo('packs');}}><PackageOpen size={18}/> You don’t have this one. Go to packs</button>:<><h3>Add to lineup</h3><div className="mt-slots">{POSITIONS.map(slot=><button type="button" key={slot} className={save.lineup?.[slot]===selected.id?'active':''} disabled={isSyncing||!fits(selected.player,slot)} onClick={()=>assign(selected.id,slot)}>{slot}</button>)}</div><button type="button" className="ui-btn ghost" disabled={assignedIds.has(selected.id)||isSyncing} onClick={()=>sell(selected.id)}><Trash2 size={17}/>{assignedIds.has(selected.id)?'In your lineup, so it can’t be sold':'Sell for '+sellCardValue(cardRating(selected)).toLocaleString()+' credits'}</button><button type="button" className="ui-btn ghost" aria-pressed={save.locked.includes(selected.id)} onClick={()=>toggleLock(selected.id)}>{save.locked.includes(selected.id)?<><Lock size={17}/> Locked, auto-sell skips it</>:<><LockOpen size={17}/> Lock this card</>}</button></>}</div></section></Overlay>}
  {toast&&typeof document!=='undefined'&&createPortal(<div className="ui-toast purple" role="status">{toast}</div>,document.body)}
  <p className="ui-savestate">{({'CLOUD SAVED':'Saved to the cloud','SYNCING':'Syncing your cards…','LOCAL SAVE':'Saved on this device','LOCAL ONLY':'Cloud is unavailable. Saved on this device.'})[saveStatus]||saveStatus}</p>
 </main>;
}
