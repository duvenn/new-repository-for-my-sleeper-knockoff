import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {Check,Gamepad2,ChevronRight,Coins,Home,Layers,PackageOpen,Plus,Search,Trash2,Users,X} from 'lucide-react';
import {seedPlayers} from '../data/players.js';
import {supabase} from '../lib/supabase.js';
import {POSITIONS,ratingOf,rarityOf,rarityBounds,fitsPosition,PACK_TYPES,RARITY_ORDER,packCostFor,assignCardToLineup,canSellCard,sellCardValue,cardKey,cardRating,drawPack,boostOdds,perfectChance} from '../lib/myteamRules.js';
import {normalizeNBAPlayerRecord} from '../lib/playerRatings.js';
import Overlay from './Overlay.jsx';
import {onBeforeRefresh} from '../lib/release.js';
import PackOpening from './PackOpening.jsx';
import Intro from './Intro.jsx';
import MyTeamGame,{LevelPicker} from './MyTeamGame.jsx';
import {emptyRecord} from '../lib/myteamGame.js';
import {cardArtCredit} from '../lib/cardArt.js';
import {timeLeft} from '../lib/liveEvents.js';
import {CardPhoto,PackArt,PlayerCard} from './MyTeamCards.jsx';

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
 return {id:uid(),player,acquiredAt:new Date().toISOString(),ovr,rarity:edition?.rarity??rarityOf(ovr),isDuplicate:Boolean(edition?.isDuplicate)};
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
 return {id:String(raw.id||uid()),player,acquiredAt:raw.acquiredAt||new Date().toISOString(),ovr,rarity:rarityOf(ovr),isDuplicate:Boolean(raw.isDuplicate)};
}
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
// Added after the first release, so older saves will not have them.
function normalizeExtras(raw){
 const record=raw.record&&typeof raw.record==='object'?raw.record:{},freePacks={};
 for(const [id,count] of Object.entries(raw.freePacks&&typeof raw.freePacks==='object'?raw.freePacks:{}))if(PACK_TYPES[id]&&Number(count)>0)freePacks[id]=Math.min(999,Math.floor(Number(count)));
 return {record:Object.fromEntries(Object.keys(emptyRecord()).map(key=>[key,Math.max(0,Math.floor(Number(record[key])||0))])),freePacks,claims:Array.isArray(raw.claims)?raw.claims.map(String).slice(0,200):[],payWithCredits:Boolean(raw.payWithCredits)};
}
function normalizeSave(raw,pool){
 if(!raw||typeof raw!=='object')return createStarterSave(pool);
 const collection=Array.isArray(raw.collection)?raw.collection.filter(c=>c&&(c.player?.name||c.playerId)).map(c=>restoreCard(c,pool)).filter(c=>c.player.name):[];
 const lineup={};
 POSITIONS.forEach(slot=>{const id=raw.lineup?.[slot];if(id&&collection.some(c=>c.id===id))lineup[slot]=id;});
 return {version:1,credits:Math.max(0,Number(raw.credits)||0),packsOpened:Math.max(0,Number(raw.packsOpened)||0),collection,lineup,...normalizeExtras(raw),createdAt:raw.createdAt||new Date().toISOString()};
}
function readLocal(key){try{const value=JSON.parse(localStorage.getItem(key)||'null');return value&&typeof value==='object'?value:null;}catch{return null;}}
function saveRow(userId,saveState){return {user_id:userId,save_slot:'main',save_state:saveState,updated_at:new Date().toISOString()};}
export default function MyTeam({onBack,userId,isDeveloper=false,live}){
 const storageKey='courtside-myteam-v1:'+String(userId||'local');
 const [pool,setPool]=useState(seedPlayers.map(normalizePlayer));
 const [save,setSave]=useState(()=>normalizeSave(readLocal('courtside-myteam-v1:'+String(userId||'local')),seedPlayers));
 const [tab,setTab]=useState('home'),[search,setSearch]=useState(''),[position,setPosition]=useState('ALL'),[tier,setTier]=useState('ALL');
 const [selected,setSelected]=useState(null),[pickSlot,setPickSlot]=useState(null),[packType,setPackType]=useState('pro'),[packSession,setPackSession]=useState(null),[toast,setToast]=useState(''),[game,setGame]=useState(null),[claiming,setClaiming]=useState('');
 const [saveStatus,setSaveStatus]=useState(userId?'SYNCING':'LOCAL SAVE'),[showIntro,setShowIntro]=useState(true);
 const ready=useRef(false),saveTimer=useRef(null);
 const notify=message=>{setToast(message);window.setTimeout(()=>setToast(''),2600);};
 useEffect(()=>{
  let cancelled=false;
  if(!supabase){ready.current=true;setSaveStatus('LOCAL SAVE');return;}
  ready.current=false;setSaveStatus('SYNCING');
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
   if(!cancelled){setSave(next);ready.current=true;setSaveStatus('CLOUD SAVED');}
  })().catch(error=>{
   if(cancelled)return;
   const local=readLocal(storageKey);
   setSave(normalizeSave(local,seedPlayers));ready.current=true;setSaveStatus('LOCAL ONLY');
   console.warn('MyTeam cloud save unavailable; local progress is preserved.',error.message||error);
   notify('Cloud save unavailable. Your local MyTeam still works.');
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
  })().catch(error=>console.warn('MyTeam is using its bundled player pool.',error.message||error));
  return()=>{cancelled=true;};
 },[]);
 useEffect(()=>{
  if(!ready.current)return;
  try{localStorage.setItem(storageKey,JSON.stringify(save));}catch(error){console.warn('MyTeam local save failed:',error);}
 },[save,storageKey]);
 useEffect(()=>{
  if(!ready.current||!supabase||!userId)return;
  if(saveTimer.current)window.clearTimeout(saveTimer.current);
  saveTimer.current=window.setTimeout(async()=>{
   try{const {error}=await supabase.from('myteam_saves').upsert(saveRow(userId,save),{onConflict:'user_id,save_slot'});if(error)throw error;setSaveStatus('CLOUD SAVED');}
   catch(error){setSaveStatus('LOCAL ONLY');console.warn('MyTeam cloud save failed:',error.message||error);}
  },700);
  return()=>{if(saveTimer.current)window.clearTimeout(saveTimer.current);};
 },[save,userId]);
 useEffect(()=>onBeforeRefresh(async()=>{
  if(!supabase||!userId||!ready.current)return;
  if(saveTimer.current)window.clearTimeout(saveTimer.current);
  const {error}=await supabase.from('myteam_saves').upsert(saveRow(userId,save),{onConflict:'user_id,save_slot'});
  if(error)throw error;
 }),[save,userId]);
 const lineupCards=useMemo(()=>POSITIONS.map(slot=>({slot,card:save.collection.find(c=>c.id===save.lineup?.[slot])||null})),[save]);
 const lineupRating=useMemo(()=>{const ratings=lineupCards.map(x=>x.card?cardRating(x.card):0).filter(Boolean);return ratings.length?Math.round(ratings.reduce((a,b)=>a+b,0)/ratings.length):0;},[lineupCards]);
 const filtered=useMemo(()=>save.collection.filter(c=>(tier==='ALL'||c.rarity===tier)&&(position==='ALL'||fits(c.player,position))&&c.player.name.toLowerCase().includes(search.trim().toLowerCase())).sort((a,b)=>cardRating(b)-cardRating(a)),[save.collection,position,tier,search]);
 // Starter cards come from the bundled list, which has no portraits. Borrow them from the live pool.
 const photos=useMemo(()=>new Map(pool.filter(p=>p.headshotUrl).map(p=>[nameKey(p.name),p.headshotUrl])),[pool]);
 const photoFor=useCallback(card=>card?.player.headshotUrl||photos.get(nameKey(card?.player.name))||null,[photos]);
 const stars=useMemo(()=>[...pool].filter(p=>p.headshotUrl).sort((a,b)=>ratingOf(b)-ratingOf(a)),[pool]);
 const packStar=useCallback(type=>{const allowed=PACK_TYPES[type]?.positions,list=allowed?stars.filter(p=>allowed.includes(p.position)):stars;return list[({pro:1,elite:0,scouting:9,christmas:3,newyears:4,galaxy:2,christmascheer:5,newyearspecial:6,startingfive:7,primetime:8,perfect99:0})[type]??1]||null;},[stars]);
 const tierCounts=useMemo(()=>Object.fromEntries(RARITY_ORDER.map(name=>[name,save.collection.filter(c=>c.rarity===name).length])),[save.collection]);
 const isSyncing=Boolean(userId)&&saveStatus==='SYNCING';
 const accessLevel=isDeveloper&&!save.payWithCredits?'developer':'public';
 const freeCount=save.freePacks[packType]||0;
 const liveNow=live?.live||[],boostEvent=liveNow.find(event=>event.kind==='odds'),boost=Number(boostEvent?.payload.multiplier)||1;
 const drops=liveNow.filter(event=>(event.kind==='pack'||event.kind==='credits')&&!save.claims.includes(event.id));
 const activePackCost=freeCount?0:packCostFor(packType,accessLevel);
 const openPack=()=>{
  if(isSyncing){notify('Loading your saved collection.');return;}
  const config=PACK_TYPES[packType]||PACK_TYPES.pro,free=save.freePacks[packType]>0,cost=free?0:packCostFor(packType,accessLevel);
  if(save.credits<cost){notify('You need '+cost.toLocaleString()+' credits for this pack.');return;}
  const owned=new Set(save.collection.map(card=>cardKey(card.player,card.rarity)));
  const drawn=drawPack(pool,packType,{owned,boost}).map(pull=>makeCard(pull.player,pull));
  if(!drawn.length){notify('The player pool is still loading. Try again in a moment.');return;}
  setSave(s=>({...s,credits:s.credits-cost,freePacks:free?{...s.freePacks,[packType]:Math.max(0,(s.freePacks[packType]||0)-1)}:s.freePacks,packsOpened:s.packsOpened+1,collection:[...s.collection,...drawn]}));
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
   notify(data.kind==='credits'?Number(data.payload.amount).toLocaleString()+' credits added.':data.payload.quantity+' '+(PACK_TYPES[data.payload.pack]?.name||'packs')+' added. Open them in Packs.');
  }catch(error){notify(error.message||'That drop could not be claimed.');}
  finally{setClaiming('');}
 };
 const startGame=level=>{if(isSyncing){notify('Loading your saved collection.');return;}if(lineupCards.some(row=>!row.card)){notify('Fill all five lineup spots first.');return;}setGame({id:uid(),level,lineup:lineupCards.map(row=>row.card)});};
 const finishGame=outcome=>setSave(s=>({...s,record:outcome.record,credits:s.credits+outcome.credits,freePacks:outcome.pack?{...s.freePacks,[outcome.pack]:(s.freePacks[outcome.pack]||0)+1}:s.freePacks}));
 const sellMany=ids=>{
  const selling=save.collection.filter(card=>ids.includes(card.id)&&canSellCard(card.id,save.lineup));
  const value=selling.reduce((sum,card)=>sum+sellCardValue(cardRating(card)),0),gone=new Set(selling.map(card=>card.id));
  setSave(s=>({...s,credits:s.credits+value,collection:s.collection.filter(card=>!gone.has(card.id))}));
  notify(selling.length+(selling.length===1?' duplicate':' duplicates')+' sold for '+value.toLocaleString()+' credits.');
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
 const assignedIds=new Set(Object.values(save.lineup||{}).filter(Boolean));
 const benchFor=slot=>save.collection.filter(card=>fits(card.player,slot)).sort((a,b)=>cardRating(b)-cardRating(a));
 const goTo=id=>{setTab(id);window.scrollTo({top:0});};
 if(!isDeveloper)return <main className="mt-mode"><section className="ui-panel"><h2>Private beta</h2><p>MyTeam is open to developer accounts right now.</p><button type="button" className="ui-btn" onClick={onBack}>Back to modes</button></section></main>;
 const introArt=(lineupCards.map(row=>photoFor(row.card)).filter(Boolean).length>=5?lineupCards.map(row=>photoFor(row.card)):[]).concat(stars.slice(0,12).map(p=>p.headshotUrl));
 const pack=PACK_TYPES[packType],odds=[...RARITY_ORDER].reverse(),rangeOf=name=>rarityBounds(name).join('–');
 const packOdds=boostOdds(pack.odds,boost),guaranteeOdds=boostOdds(pack.guarantee.odds,boost);
 const priceOf=id=>{if(save.freePacks[id])return save.freePacks[id]+' free';const cost=packCostFor(id,accessLevel);return cost?cost.toLocaleString():'Free';};
 const recent=save.collection.slice(-6).reverse(),best=[...save.collection].sort((a,b)=>cardRating(b)-cardRating(a))[0];
 return <main className="mt-mode ui-mode ui-purple">
  {showIntro&&<Intro theme="myteam" images={introArt} onDone={()=>setShowIntro(false)}/>}
  <header className="ui-modebar"><h1 className="ui-wordmark">My<em>Team</em></h1><div className="ui-wallet"><span><Coins size={16}/><b>{save.credits.toLocaleString()}</b></span><span><Layers size={16}/><b>{save.collection.length}</b></span></div></header>
  <nav className="ui-tabs" aria-label="MyTeam">{[['home','Home',Home],['play','Play',Gamepad2],['packs','Packs',PackageOpen],['lineup','Lineup',Users],['collection','Cards',Layers]].map(([id,label,Icon])=><button type="button" key={id} className={tab===id?'active':''} aria-current={tab===id?'page':undefined} onClick={()=>setTab(id)}><i><Icon size={17}/></i>{label}</button>)}</nav>

  {!!(boostEvent||drops.length)&&<div className="le-bar">{boostEvent&&<p><b>{boost}x Diamond and Galaxy odds</b><span>{timeLeft(boostEvent,live.now)} left</span></p>}{drops.map(event=><button type="button" key={event.id} disabled={!!claiming||isSyncing} onClick={()=>claim(event)}><b>{event.kind==='credits'?Number(event.payload.amount).toLocaleString()+' free credits':event.payload.quantity+' free '+(PACK_TYPES[event.payload.pack]?.name||'packs')}</b><span>{claiming===event.id?'Claiming…':'Claim'}</span></button>)}</div>}
  {tab==='play'&&<div className="mg-lobby"><section className="ui-panel"><header className="ui-head"><h2>Pick your challenge</h2></header><p>Five-on-five, first to 15. Time your shots, spread the ball so nobody tires, and read the CPU on defense.</p><LevelPicker record={save.record} lineupReady={!isSyncing&&lineupCards.every(row=>row.card)} onPick={startGame}/>{!lineupCards.every(row=>row.card)&&<button type="button" className="ui-btn ghost" onClick={()=>goTo('lineup')}>Finish your lineup first</button>}</section>
   <section className="ui-panel mg-record"><header className="ui-head"><h2>Your record</h2></header><div className="ui-facts"><span><b>{save.record.wins}</b><small>Wins</small></span><span><b>{save.record.losses}</b><small>Losses</small></span><span><b>{save.record.streak}</b><small>Streak</small></span><span><b>{save.record.best}</b><small>Best</small></span></div><p>Streaks add 10% credits per win, up to 50%. Every fifth win earns a free Prime Time pack. Next one in {5-save.record.wins%5}.</p></section></div>}

  {tab==='home'&&<div className="mt-home">
   <button type="button" className="mt-hero-tile" onClick={()=>goTo('lineup')}>
    <span className="mt-hero-five" aria-hidden="true">{['PF','SF','C','PG','SG'].map(slot=>{const card=lineupCards.find(row=>row.slot===slot)?.card;return <CardPhoto key={slot} url={photoFor(card)} name={card?.player.name||slot}/>;})}</span>
    <span className="mt-hero-label"><b>Starting five</b><small>{lineupCards.filter(row=>row.card).length} of 5 spots set</small></span>
    <span className="mt-hero-ovr"><b>{lineupRating||'–'}</b><small>OVR</small></span>
   </button>
   <button type="button" className="ui-tile mt-tile-play" onClick={()=>goTo('play')}><Gamepad2 size={30}/><span className="ui-tile-copy"><b>Play</b><small>{save.record.wins+save.record.losses?save.record.wins+'-'+save.record.losses+(save.record.streak>1?', '+save.record.streak+' straight':''):'Take your five to the court'}</small></span></button>
   <button type="button" className="ui-tile mt-tile-packs" onClick={()=>goTo('packs')}><span className="mt-tile-stack" aria-hidden="true"><PackArt type="elite" small player={packStar('elite')}/><PackArt type="galaxy" small player={packStar('galaxy')}/><PackArt type="christmas" small player={packStar('christmas')}/></span><span className="ui-tile-copy"><b>Pack market</b><small>{Object.keys(PACK_TYPES).length} packs, {save.packsOpened} opened</small></span></button>
   <button type="button" className="ui-tile" onClick={()=>goTo('collection')}>{best&&<CardPhoto url={photoFor(best)} name={best.player.name}/>}<span className="ui-tile-copy"><b>My cards</b><small>Best: {best?best.player.name+', '+cardRating(best):'none yet'}</small></span></button>
   <section className="ui-panel mt-ladder"><header className="ui-head"><h2>Rarity ladder</h2></header>{odds.map(name=><button type="button" key={name} className={'tier-'+name.toLowerCase()} onClick={()=>{setTier(name);goTo('collection');}}><i/><b>{name}</b><small>{rangeOf(name)} OVR</small><strong>{tierCounts[name]}</strong><ChevronRight size={16}/></button>)}</section>
   {!!recent.length&&<section className="ui-panel mt-recent"><header className="ui-head"><h2>Latest pulls</h2><button type="button" onClick={()=>{setTier('ALL');goTo('collection');}}>All cards <ChevronRight size={16}/></button></header><div className="mt-rail">{recent.map(card=><PlayerCard key={card.id} card={card} photo={photoFor(card)} compact onClick={()=>setSelected(card)}/>)}</div></section>}
  </div>}

  {tab==='packs'&&<div className="mt-market">
   <div className="mt-shelf" role="listbox" aria-label="Packs">{Object.values(PACK_TYPES).map(config=><button type="button" role="option" aria-selected={packType===config.id} key={config.id} className={packType===config.id?'active':''} onClick={event=>{setPackType(config.id);event.currentTarget.scrollIntoView({behavior:'smooth',inline:'center',block:'nearest'});}}><PackArt type={config.id} player={packStar(config.id)}/><span className="mt-price">{priceOf(config.id)}</span></button>)}</div>
   <section className="ui-panel mt-pack-detail">
    <header><div><h2>{pack.name}</h2><p>{pack.description}</p></div></header>
    <div className="mt-pack-facts"><span><b>{pack.count}</b> {pack.count===1?'card':'cards'}</span><span className={'tier-'+pack.guarantee.min.toLowerCase()}><b>{pack.guarantee.min}+</b> guaranteed</span></div>
    <button type="button" className="ui-btn mt-open" onClick={openPack} disabled={isSyncing||save.credits<activePackCost}><PackageOpen size={19}/>{activePackCost?'Open for '+activePackCost.toLocaleString():freeCount?'Open free pack ('+freeCount+' left)':'Open free pack'}</button>
    <small className="mt-open-note">{activePackCost?(save.credits<activePackCost?'You need '+(activePackCost-save.credits).toLocaleString()+' more credits.':'Leaves you with '+(save.credits-activePackCost).toLocaleString()+' credits.'):freeCount?'From a reward or a live event.':'Free for developers. Regular price is '+pack.cost.toLocaleString()+' credits.'}</small>
    <label className="mt-pay"><input type="checkbox" checked={save.payWithCredits} onChange={e=>{const on=e.target.checked;setSave(s=>({...s,payWithCredits:on}));}}/> Spend credits like a regular player</label>
   </section>
   <section className="ui-panel mt-odds"><header className="ui-head"><h2>Drop rates</h2></header>
    <table><thead><tr><th scope="col">Rarity</th><th scope="col">Each card</th><th scope="col">Guaranteed card</th></tr></thead><tbody>{odds.map(name=><tr key={name} className={'tier-'+name.toLowerCase()}><th scope="row"><i/>{name}<small>{rangeOf(name)}</small></th><td><span style={{width:Math.max(2,packOdds[name]*1.6)+'%'}}/>{packOdds[name]}%</td><td>{guaranteeOdds[name]?guaranteeOdds[name]+'%':'–'}</td></tr>)}</tbody></table>
    <p className="mt-perfect"><b>99</b> {perfectChance(packType)===1?'Every card in this pack is a 99 OVR.':Math.round(perfectChance(packType)*100)+'% of Galaxy cards from this pack are a 99 OVR.'}</p>
   </section>
  </div>}

  {tab==='lineup'&&<div className="mt-lineup">
   <div className="mt-court"><svg viewBox="0 0 500 470" aria-hidden="true"><path d="M3 3H497V467H3Z"/><path d="M170 3V190H330V3"/><circle cx="250" cy="190" r="60"/><path d="M30 3V140A238 238 0 0 0 470 140V3"/><path d="M190 467A60 60 0 0 1 310 467"/><path d="M220 40H280"/><circle cx="250" cy="52" r="9"/></svg>
    {lineupCards.map(({slot,card})=><div key={slot} className={'mt-spot spot-'+slot.toLowerCase()}>{card?<PlayerCard card={card} photo={photoFor(card)} compact onClick={()=>setPickSlot(slot)}/>:<button type="button" className="mt-spot-empty" onClick={()=>setPickSlot(slot)}><Plus size={20}/><b>{slot}</b><small>Add card</small></button>}<span>{slot}</span></div>)}
   </div>
   <section className="ui-panel mt-lineup-info"><div className="mt-lineup-total"><b>{lineupRating||'–'}</b><span>Lineup OVR</span></div><div className="mt-lineup-rows">{lineupCards.map(({slot,card})=><button type="button" key={slot} onClick={()=>setPickSlot(slot)}><i>{slot}</i><b>{card?.player.name||'Empty spot'}</b><strong>{card?cardRating(card):'–'}</strong></button>)}</div><p>Tap a spot to swap the card in it.</p></section>
  </div>}

  {tab==='collection'&&<section className="mt-cards">
   <div className="mt-tiers ui-seg" role="group" aria-label="Filter by rarity"><button type="button" className={tier==='ALL'?'active':''} onClick={()=>setTier('ALL')}>All {save.collection.length}</button>{odds.map(name=><button type="button" key={name} className={'tier-'+name.toLowerCase()+(tier===name?' active':'')} onClick={()=>setTier(name)}><i/>{name} {tierCounts[name]}</button>)}</div>
   <div className="mt-find"><label><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search players" aria-label="Search players"/></label><select value={position} onChange={e=>setPosition(e.target.value)} aria-label="Position"><option value="ALL">All positions</option>{POSITIONS.map(p=><option key={p}>{p}</option>)}</select></div>
   {filtered.length?<div className="mt-grid">{filtered.map(card=><PlayerCard key={card.id} card={card} photo={photoFor(card)} compact onClick={()=>setSelected(card)}/>)}</div>:<div className="ui-empty"><b>{tier==='ALL'?'No cards match':'No '+tier.toLowerCase()+' cards here yet'}</b><p>{search||position!=='ALL'?'Clear the search or position filter to see more.':'Open packs to pull one.'}</p>{!search&&position==='ALL'&&<button type="button" className="ui-btn" onClick={()=>goTo('packs')}><PackageOpen size={18}/> Go to packs</button>}</div>}
  </section>}

  {game&&<MyTeamGame key={game.id} lineup={game.lineup} level={game.level} pool={pool} record={save.record} photoFor={photoFor} onFinish={finishGame} onClose={()=>setGame(null)} onRematch={()=>startGame(game.level)}/>}
  {packSession&&<PackOpening session={packSession} photoFor={photoFor} artPlayer={packStar(packSession.packType)} sellable={new Set(save.collection.filter(card=>canSellCard(card.id,save.lineup)).map(card=>card.id))} onSellDuplicates={sellMany} onOpenAnother={openPack} onClose={()=>setPackSession(null)}/>}
  {pickSlot&&<Overlay className="ui-sheet-layer ui-purple" onClose={()=>setPickSlot(null)} closeOnBackdrop label={'Choose a '+pickSlot}><section className="ui-sheet"><button type="button" className="ui-close" onClick={()=>setPickSlot(null)} aria-label="Close"><X size={18}/></button><h2>Choose your {pickSlot}</h2><div className="mt-picker">{benchFor(pickSlot).map(card=>{const current=save.lineup?.[pickSlot]===card.id,elsewhere=!current&&assignedIds.has(card.id);return <button type="button" key={card.id} className={'tier-'+card.rarity.toLowerCase()+(current?' current':'')} disabled={isSyncing} onClick={()=>current?setPickSlot(null):assign(card.id,pickSlot)}><CardPhoto url={photoFor(card)} name={card.player.name}/><span><b>{card.player.name}</b><small>{card.player.position} · {card.rarity}{elsewhere?' · starting at '+POSITIONS.find(slot=>save.lineup[slot]===card.id):''}</small></span>{current&&<Check size={18}/>}<strong>{cardRating(card)}</strong></button>;})}{!benchFor(pickSlot).length&&<p>None of your cards can play {pickSlot}. Open a pack to find one.</p>}</div>{save.lineup?.[pickSlot]&&<button type="button" className="ui-btn ghost" onClick={()=>{setSave(s=>({...s,lineup:{...s.lineup,[pickSlot]:null}}));setPickSlot(null);}}>Remove from lineup</button>}</section></Overlay>}
  {selected&&<Overlay className="ui-sheet-layer ui-purple" onClose={()=>setSelected(null)} closeOnBackdrop label={selected.player.name}><section className="ui-sheet mt-detail"><button type="button" className="ui-close" onClick={()=>setSelected(null)} aria-label="Close"><X size={18}/></button><PlayerCard card={selected} photo={photoFor(selected)} as="div"/><div><h2>{selected.player.name}</h2><p>{selected.player.position} · {selected.player.team} · {selected.player.injuryStatus}</p><div className="ui-facts">{[['PPG','ppg'],['RPG','rpg'],['APG','apg']].map(([label,key])=><span key={key}><b>{Number(selected.player.stats[key]||0).toFixed(1)}</b><small>{label}</small></span>)}<span><b>{ratingOf(selected.player)}</b><small>Real OVR</small></span></div>{cardArtCredit(selected.player.name)&&<small className="mt-credit">Photo: {cardArtCredit(selected.player.name).photographer}, {cardArtCredit(selected.player.name).license}, edited</small>}<h3>Add to lineup</h3><div className="mt-slots">{POSITIONS.map(slot=><button type="button" key={slot} className={save.lineup?.[slot]===selected.id?'active':''} disabled={isSyncing||!fits(selected.player,slot)} onClick={()=>assign(selected.id,slot)}>{slot}</button>)}</div><button type="button" className="ui-btn ghost" disabled={assignedIds.has(selected.id)||isSyncing} onClick={()=>sell(selected.id)}><Trash2 size={17}/>{assignedIds.has(selected.id)?'In your lineup, so it can’t be sold':'Sell for '+sellCardValue(cardRating(selected)).toLocaleString()+' credits'}</button></div></section></Overlay>}
  {toast&&typeof document!=='undefined'&&createPortal(<div className="ui-toast purple" role="status">{toast}</div>,document.body)}
  <p className="ui-savestate">{({'CLOUD SAVED':'Saved to the cloud','SYNCING':'Syncing your cards…','LOCAL SAVE':'Saved on this device','LOCAL ONLY':'Cloud is unavailable. Saved on this device.'})[saveStatus]||saveStatus}</p>
 </main>;
}
