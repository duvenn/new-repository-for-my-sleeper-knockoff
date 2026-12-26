import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {ArrowLeft,ArrowRight,CheckCircle2,Coins,PackageOpen,Plus,RefreshCw,Search,Shield,Trash2,Trophy,Users,Wallet,X,Zap,Snowflake,PartyPopper} from 'lucide-react';
import {seedPlayers} from '../data/players.js';
import {supabase} from '../lib/supabase.js';
import {POSITIONS,ratingOf,rarityOf,fitsPosition,packTierForRoll,rarityBounds,PACK_TYPES,packCostFor,assignCardToLineup,canSellCard,sellCardValue} from '../lib/myteamRules.js';
import {normalizeNBAPlayerRecord} from '../lib/playerRatings.js';

const uid=()=>globalThis.crypto?.randomUUID?.()||'mt-'+Date.now()+'-'+Math.random().toString(36).slice(2);
const fits=fitsPosition;
const initials=name=>String(name||'NBA').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();
const normalizePlayer=p=>{
 const normalized=normalizeNBAPlayerRecord(p);
 return {
  ...normalized,id:String(p.id||normalized.id),name:normalized.name,
  position:normalized.position,team:normalized.team,overall:normalized.overall,
  headshotUrl:normalized.headshotUrl||p.headshot_url||null,
  stats:normalized.stats||{},injuryStatus:normalized.injuryStatus||'Healthy'
 };
};
const makeCard=player=>({id:uid(),player:normalizePlayer(player),acquiredAt:new Date().toISOString(),rarity:rarityOf(ratingOf(player))});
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
 return {version:1,credits:1500,packsOpened:0,collection,lineup,createdAt:new Date().toISOString()};
}
function normalizeSave(raw,pool){
 if(!raw||typeof raw!=='object')return createStarterSave(pool);
 const collection=Array.isArray(raw.collection)?raw.collection.map(c=>({
  id:String(c.id||uid()),player:normalizePlayer(c.player||pool.find(p=>String(p.id)===String(c.playerId))||{}),
  acquiredAt:c.acquiredAt||new Date().toISOString(),rarity:rarityOf(ratingOf(c.player)),isDuplicate:Boolean(c.isDuplicate)
 })).filter(c=>c.player.name):[];
 const lineup={};
 POSITIONS.forEach(slot=>{const id=raw.lineup?.[slot];if(id&&collection.some(c=>c.id===id))lineup[slot]=id;});
 return {version:1,credits:Math.max(0,Number(raw.credits)||0),packsOpened:Math.max(0,Number(raw.packsOpened)||0),collection,lineup,createdAt:raw.createdAt||new Date().toISOString()};
}
function readLocal(key){try{const value=JSON.parse(localStorage.getItem(key)||'null');return value&&typeof value==='object'?value:null;}catch{return null;}}
function saveRow(userId,saveState){return {user_id:userId,save_slot:'main',save_state:saveState,updated_at:new Date().toISOString()};}
function PlayerCard({card,onClick,compact=false}){
 const p=card.player,ovr=ratingOf(p),rarity=card.rarity||rarityOf(ovr);
 return <button type="button" className={'mt-card mt-card-'+rarity.toLowerCase()+(compact?' compact':'')} onClick={onClick}>
  <span className="mt-card-top"><b>{rarity}</b><strong>{ovr}<small>OVR</small></strong></span>
  <span className="mt-card-photo">{p.headshotUrl?<img src={p.headshotUrl} alt="" loading="lazy" onError={e=>{e.currentTarget.style.display='none';e.currentTarget.parentElement.textContent=initials(p.name);}}/>:initials(p.name)}</span>
  <span className="mt-card-name">{p.name}</span>
  <span className="mt-card-meta">{p.position} · {p.team}</span>
 </button>;
}
export default function MyTeam({onBack,userId,isDeveloper=false,isTester=false}){
 const storageKey='courtside-myteam-v1:'+String(userId||'local');
 const [pool,setPool]=useState(seedPlayers.map(normalizePlayer));
 const [save,setSave]=useState(()=>normalizeSave(readLocal('courtside-myteam-v1:'+String(userId||'local')),seedPlayers));
 const [tab,setTab]=useState('overview'),[search,setSearch]=useState(''),[position,setPosition]=useState('ALL');
 const [selected,setSelected]=useState(null),[assignSlot,setAssignSlot]=useState('PG'),[lastPack,setLastPack]=useState([]),[packType,setPackType]=useState('pro'),[packSession,setPackSession]=useState(null),[toast,setToast]=useState('');
 const [saveStatus,setSaveStatus]=useState(userId?'SYNCING':'LOCAL SAVE'),[loadingPool,setLoadingPool]=useState(false),[showIntro,setShowIntro]=useState(true);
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
  if(!supabase){setLoadingPool(false);return;}
  setLoadingPool(true);
  (async()=>{
   const {data,error}=await supabase.from('players').select('id,full_name,position,nba_team,overall,headshot_url,stats,injury_status').eq('provider','courtside').order('full_name').limit(1500);
   if(error)throw error;
   const live=(data||[]).map(row=>normalizePlayer(row)).filter(p=>p.id&&p.name);
   if(!cancelled&&live.length)setPool(live);
  })().catch(error=>console.warn('MyTeam is using its bundled player pool.',error.message||error)).finally(()=>{if(!cancelled)setLoadingPool(false);});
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
 const lineupCards=useMemo(()=>POSITIONS.map(slot=>({slot,card:save.collection.find(c=>c.id===save.lineup?.[slot])||null})),[save]);
 const lineupRating=useMemo(()=>{const ratings=lineupCards.map(x=>x.card?ratingOf(x.card.player):0).filter(Boolean);return ratings.length?Math.round(ratings.reduce((a,b)=>a+b,0)/ratings.length):0;},[lineupCards]);
 const filtered=useMemo(()=>save.collection.filter(c=>(position==='ALL'||c.player.position===position)&&c.player.name.toLowerCase().includes(search.toLowerCase())).sort((a,b)=>ratingOf(b.player)-ratingOf(a.player)),[save.collection,position,search]);
 const isSyncing=Boolean(userId)&&saveStatus==='SYNCING';
 const betaAccess=isDeveloper||isTester;
 const accessLevel=isDeveloper?'developer':isTester?'tester':'public';
 const activePackCost=packCostFor(packType,accessLevel);
 const openPack=()=>{
  if(isSyncing){notify('Loading your saved collection.');return;}
  if(packSession){notify('Finish revealing your current pack first.');return;}
  const config=PACK_TYPES[packType]||PACK_TYPES.pro;
  const packCost=packCostFor(packType,accessLevel);
  if(save.credits<packCost){notify('You need '+packCost.toLocaleString()+' credits for this pack.');return;}
  const used=new Set(),duplicateIds=new Set(save.collection.map(card=>String(card.player.id)));
  const drawn=Array.from({length:config.count},(_,index)=>{
   const tier=packTierForRoll(Math.random(),packType,index===0);
   const [min,max]=rarityBounds(tier);
   let options=pool.filter(player=>!used.has(String(player.id))&&ratingOf(player)>=min&&ratingOf(player)<=max);
   if(!options.length)options=pool.filter(player=>!used.has(String(player.id))&&ratingOf(player)>=min);
   if(!options.length)options=pool.filter(player=>!used.has(String(player.id)));
   if(!options.length)options=pool;
   const player=options[Math.floor(Math.random()*options.length)];
   used.add(String(player.id));
   const card=makeCard(player);
   card.isDuplicate=duplicateIds.has(String(card.player.id));
   duplicateIds.add(String(card.player.id));
   return card;
  });
  const missingGuarantee=drawn.length?drawn[0].rarity!== 'GALAXY'&&drawn[0].rarity!== 'DIAMOND'&&drawn[0].rarity!== 'GOLD'&&config.guarantee.min==='GOLD'
    || drawn.length&&config.guarantee.min==='DIAMOND'&&!['GALAXY','DIAMOND'].includes(drawn[0].rarity)
    || drawn.length&&config.guarantee.min==='SILVER'&&!['GALAXY','DIAMOND','GOLD','SILVER'].includes(drawn[0].rarity)
    :false;
  setSave(s=>({...s,credits:s.credits-packCost,packsOpened:s.packsOpened+1,collection:[...s.collection,...drawn]}));
  setPackSession({id:uid(),packType:config.id,name:config.name,cards:drawn,revealed:0,missingGuarantee:Boolean(missingGuarantee)});
  setTab('packs');
  notify(config.name+' opened for free. Reveal your cards one at a time.');
 };
 const revealNext=()=>setPackSession(current=>current?({...current,revealed:Math.min(current.cards.length,current.revealed+1)}):null);
 const finishPack=()=>{
  if(!packSession)return;
  setLastPack(packSession.cards);
  setPackSession(null);
  notify('Pack claimed. '+packSession.cards.filter(card=>card.isDuplicate).length+' duplicate card(s) added.');
 };
 const assign=(cardId,slot)=>{
  if(isSyncing){notify('Loading your saved collection.');return;}
  const card=save.collection.find(c=>c.id===cardId);
  if(!card){notify('That card is no longer in your collection.');return;}
  if(!fits(card.player,slot)){notify(card.player.position+' cannot fill the '+slot+' slot.');return;}
  setSave(s=>({...s,lineup:assignCardToLineup(s.lineup,cardId,slot)}));setSelected(null);notify(card.player.name+' added to '+slot+'.');
 };
 const sell=cardId=>{
  if(isSyncing){notify('Loading your saved collection.');return;}
  const card=save.collection.find(c=>c.id===cardId);
  if(!card)return;
  if(!canSellCard(cardId,save.lineup)){notify('Remove this card from your lineup before selling it.');return;}
  const value=sellCardValue(ratingOf(card.player));
  setSave(s=>({...s,credits:s.credits+value,collection:s.collection.filter(c=>c.id!==cardId)}));
  setSelected(null);notify('Card sold for '+value.toLocaleString()+' credits.');
 };
 const assignedIds=new Set(Object.values(save.lineup||{}).filter(Boolean));
 const openCard=card=>{setSelected(card);setAssignSlot(POSITIONS.find(slot=>fits(card.player,slot))||'PG');};
 if(!betaAccess)return <main className="mt-mode"><section className="mt-panel"><h2>PRIVATE BETA ACCESS REQUIRED</h2><p>MyTeam is currently available to approved developer and tester accounts only.</p><button type="button" onClick={onBack}>BACK TO MODES</button></section></main>;
 return <main className="mt-mode">
  {showIntro&&typeof document!=='undefined'&&createPortal(<div className="mt-launch-intro"><div className="mt-launch-top"><span>COURTSIDE PRESENTS</span><b>{isDeveloper?'DEVELOPER COLLECTION MODE':'PRIVATE TESTER COLLECTION MODE'}</b></div><div className="mt-launch-mark"><Shield size={34}/></div><div className="mt-launch-wordmark">MY<span>TEAM</span></div><p>COLLECT THE TALENT. BUILD THE LINEUP. OWN THE COURT.</p><div className="mt-launch-court"><i/><i/><i/></div><div className="mt-launch-progress"><i/></div><button type="button" onClick={()=>setShowIntro(false)}>ENTER MYTEAM <ArrowRight size={17}/></button><small>{isDeveloper?'PRIVATE DEVELOPER BUILD':'PRIVATE TESTER BUILD'} · COLLECTION MODE</small></div>,document.body)}
  <header className="mt-header"><button type="button" onClick={onBack}><ArrowLeft size={16}/> BACK TO MODES</button><span><Shield size={14}/> {isDeveloper?'DEVELOPER ACCESS':'PRIVATE TESTER ACCESS'}</span></header>
  <section className="mt-hero"><div className="mt-hero-art"><div className="mt-orbit"/><div className="mt-hero-ball">CS</div></div><div className="mt-hero-copy"><small>COURTSIDE · CARD COLLECTION MODE</small><h1>MY<em>TEAM.</em></h1><p>Collect your squad. Build the rotation. Open packs and chase higher-rated cards.</p><div className="mt-hero-badges"><span><CheckCircle2 size={13}/> {isDeveloper?'DEVELOPER BUILD':'TESTER BUILD'}</span><span>{saveStatus}</span></div></div><div className="mt-hero-rating"><small>LINEUP OVR</small><b>{lineupRating||'—'}</b><span>{save.collection.length} CARDS COLLECTED</span></div></section>
  <section className="mt-wallet"><div><span><Wallet size={16}/> CREDITS</span><b>{save.credits.toLocaleString()}</b></div><div><span><Users size={16}/> COLLECTION</span><b>{save.collection.length}</b></div><div><span><Trophy size={16}/> LINEUP RATING</span><b>{lineupRating||'—'}</b></div><div><span><PackageOpen size={16}/> PACKS OPENED</span><b>{save.packsOpened}</b></div></section>
  <nav className="mt-tabs">{[['overview','Overview'],['collection','Collection'],['lineup','Lineup'],['packs','Packs']].map(([id,label])=><button key={id} className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}</nav>
  {tab==='overview'&&<section className="mt-dashboard"><div className="mt-panel mt-featured"><div><small>YOUR NEXT MOVE</small><h2>Build a team worth remembering.</h2><p>Open a pack to add five players, then set your best five in the lineup builder.</p><button type="button" onClick={()=>setTab('packs')}><PackageOpen size={15}/> OPEN PACKS</button></div><div className="mt-featured-mark">MT</div></div><div className="mt-panel"><div className="mt-panel-heading"><div><small>STARTING FIVE</small><h2>Your lineup</h2></div><button type="button" onClick={()=>setTab('lineup')}>EDIT LINEUP <Plus size={14}/></button></div><div className="mt-lineup-strip">{lineupCards.map(({slot,card})=><button key={slot} className="mt-lineup-mini" onClick={()=>{setAssignSlot(slot);setTab('lineup');}}><small>{slot}</small>{card?<><b>{ratingOf(card.player)}</b><span>{card.player.name}</span></>:<span>EMPTY</span>}</button>)}</div></div><div className="mt-panel"><div className="mt-panel-heading"><div><small>RECENT ADDITIONS</small><h2>Collection highlights</h2></div><button type="button" onClick={()=>setTab('collection')}>VIEW ALL <Plus size={14}/></button></div><div className="mt-card-row">{save.collection.slice(-4).reverse().map(card=><PlayerCard key={card.id} card={card} compact onClick={()=>openCard(card)}/>)}</div></div></section>}
  {tab==='collection'&&<section className="mt-panel"><div className="mt-panel-heading"><div><small>MY PLAYER CARDS</small><h2>Collection</h2></div><span>{filtered.length} / {save.collection.length} CARDS</span></div><div className="mt-filters"><label><Search size={15}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search players"/></label><select value={position} onChange={e=>setPosition(e.target.value)}><option value="ALL">All positions</option>{POSITIONS.map(p=><option key={p}>{p}</option>)}</select></div><div className="mt-card-grid">{filtered.map(card=><PlayerCard key={card.id} card={card} onClick={()=>openCard(card)}/>)}</div>{!filtered.length&&<div className="mt-empty">No cards match that search.</div>}</section>}
  {tab==='lineup'&&<section className="mt-panel"><div className="mt-panel-heading"><div><small>STARTING FIVE · 5 POSITIONS</small><h2>Lineup builder</h2></div><b className="mt-lineup-ovr">{lineupRating} OVR</b></div><div className="mt-lineup-builder">{lineupCards.map(({slot,card})=><div className="mt-lineup-slot" key={slot}><span className="mt-slot-name">{slot}</span>{card?<PlayerCard card={card} compact onClick={()=>openCard(card)}/>:<div className="mt-slot-empty">EMPTY SLOT</div>}<select value={save.lineup?.[slot]||''} disabled={isSyncing} onChange={e=>e.target.value?assign(e.target.value,slot):setSave(s=>({...s,lineup:{...s.lineup,[slot]:null}}))}><option value="">Choose a card</option>{save.collection.filter(c=>fits(c.player,slot)).map(c=><option key={c.id} value={c.id}>{c.player.name} · {ratingOf(c.player)} OVR</option>)}</select></div>)}</div><p className="mt-footnote">A player can only occupy one starting slot at a time. Use the collection to build depth and replace cards as you open packs.</p></section>}
  {tab==='packs'&&<section className="mt-pack-workshop">
   <div className="mt-pack-workshop-heading"><div><small>COURTSIDE PACK MARKET</small><h2>Pick your pack. Reveal your squad.</h2><p>Every pull is free in the private beta. Cards are added to your collection immediately, then revealed with rarity-specific effects.</p></div><div><small>RECYCLE CREDITS</small><b>{save.credits.toLocaleString()}</b></div></div>
   <div className="mt-pack-options">{Object.values(PACK_TYPES).map(config=><button type="button" key={config.id} className={'mt-pack-option '+(packType===config.id?'active':'')} onClick={()=>setPackType(config.id)} disabled={!!packSession}><span className={'mt-pack-option-art '+config.id}>{config.id==='christmas'?<Snowflake size={25}/>:config.id==='newyears'?<PartyPopper size={25}/>:<PackageOpen size={25}/>}</span><small>{config.subtitle}</small><b>{config.name}</b><span>{config.count} PLAYER CARDS</span><strong>{packCostFor(config.id,accessLevel)===0?'FREE':config.cost.toLocaleString()+' CREDITS'}</strong><i>{config.guarantee.min}+ GUARANTEE</i></button>)}</div>
   <div className="mt-pack-content">
    <div className={"mt-pack-art mt-pack-art-upgraded mt-pack-art-"+packType}><div className="mt-pack-symbol">CS</div><small>COURTSIDE · {PACK_TYPES[packType].id.toUpperCase()} SERIES</small><h2>{PACK_TYPES[packType].name.split(' ')[0]}<br/><em>COLLECTION.</em></h2><p>{PACK_TYPES[packType].description} {PACK_TYPES[packType].count} cards are added to your collection immediately, then revealed one by one.</p><div className="mt-pack-count"><span>{PACK_TYPES[packType].count} PLAYER CARDS</span><span>1 GUARANTEED {PACK_TYPES[packType].guarantee.min}+</span></div><button type="button" onClick={openPack} disabled={isSyncing||!!packSession||save.credits<activePackCost}><PackageOpen size={16}/> {activePackCost===0?'OPEN FREE PACK':'OPEN · '+activePackCost.toLocaleString()+' CREDITS'}</button><small className="mt-pack-balance">{activePackCost===0?'PRIVATE BETA · NO CREDITS SPENT':'BALANCE AFTER PURCHASE: '+Math.max(0,save.credits-activePackCost).toLocaleString()}</small></div>
    <div className="mt-panel mt-pack-info mt-pack-odds"><small>ACTUAL ODDS · PER NON-GUARANTEED CARD</small><h3>{PACK_TYPES[packType].name} drop rates</h3>{[['GALAXY','95–99'],['DIAMOND','90–94'],['GOLD','80–89'],['SILVER','70–79'],['BRONZE','55–69']].map(([tier,range])=><div key={tier}><span><i className={'mt-dot '+tier.toLowerCase()}/>{tier} · {range}</span><b>{PACK_TYPES[packType].odds[tier]}%</b></div>)}<p>First card guarantee: {PACK_TYPES[packType].guarantee.min}+ OVR. The guaranteed-card odds are calculated separately from the standard drop rates.</p><div className="mt-pack-guarantee"><b>GUARANTEED CARD ODDS</b>{[['GALAXY','95–99'],['DIAMOND','90–94'],['GOLD','80–89'],['SILVER','70–79']].filter(([tier])=>PACK_TYPES[packType].guarantee.odds[tier]>0).map(([tier,range])=><span key={tier}>{tier} <b>{PACK_TYPES[packType].guarantee.odds[tier]}%</b></span>)}</div></div>
   </div>
   {packSession&&<div className={"mt-panel mt-pack-reveal mt-pack-reveal-"+(packSession.packType||"pro")}><div className="mt-panel-heading"><div><small>PACK OPENING · {packSession.name}</small><h2>Card reveal</h2></div><span>{packSession.revealed} / {packSession.cards.length} REVEALED</span></div><div className="mt-reveal-cinematic"><span>COURTSIDE · PACK OPENED</span><b>{packSession.name}</b><i/></div><div className="mt-reveal-progress"><i style={{width:(packSession.revealed/packSession.cards.length*100)+'%'}}/></div><div className="mt-reveal-grid">{packSession.cards.map((card,index)=>index<packSession.revealed?<div className={"mt-reveal-card is-revealed rarity-"+String(card.rarity||rarityOf(ratingOf(card.player))).toLowerCase()} style={{"--reveal-delay":(index*.075)+"s"}} key={card.id}><PlayerCard card={card} compact onClick={()=>openCard(card)}/>{card.isDuplicate&&<small className="mt-duplicate-tag">DUPLICATE · SELL FOR CREDITS</small>}</div>:<button type="button" className="mt-reveal-card mt-card-back" key={card.id} onClick={revealNext}><span className="mt-card-back-logo">CS</span><b>REVEAL CARD {index+1}</b><small>TAP TO FLIP</small></button>)}</div>{packSession.revealed<packSession.cards.length?<div className="mt-reveal-actions"><button type="button" onClick={revealNext}><Zap size={15}/> REVEAL NEXT CARD</button><button type="button" className="secondary" onClick={()=>setPackSession(current=>current?({...current,revealed:current.cards.length}):current)}>REVEAL ALL</button></div>:<div className="mt-reveal-actions"><button type="button" onClick={finishPack}><CheckCircle2 size={15}/> CLAIM CARDS & CONTINUE</button></div>}{packSession.missingGuarantee&&<p className="mt-footnote">The current player pool did not contain a card in the guaranteed rating tier. The highest available eligible player was used.</p>}</div>}
   {!!lastPack.length&&!packSession&&<div className="mt-panel mt-pack-results"><div className="mt-panel-heading"><div><small>LAST OPENED PACK</small><h2>Recently acquired</h2></div><button type="button" onClick={()=>setLastPack([])}><X size={15}/></button></div><div className="mt-card-row">{lastPack.map(card=><PlayerCard key={card.id} card={card} compact onClick={()=>openCard(card)}/>)}</div></div>}
  </section>}
  {selected&&<div className="mt-modal-backdrop" onMouseDown={e=>{if(e.target===e.currentTarget)setSelected(null);}}><section className="mt-card-modal"><button className="mt-modal-close" onClick={()=>setSelected(null)} aria-label="Close card"><X size={17}/></button><PlayerCard card={selected}/><div className="mt-card-detail"><small>PLAYER CARD DETAILS</small><h2>{selected.player.name}</h2><p>{selected.player.position} · {selected.player.team} · {selected.player.injuryStatus}</p><div className="mt-detail-stats"><span><b>{ratingOf(selected.player)}</b><small>OVR</small></span><span><b>{Number(selected.player.stats.ppg||0).toFixed(1)}</b><small>PPG</small></span><span><b>{Number(selected.player.stats.rpg||0).toFixed(1)}</b><small>RPG</small></span><span><b>{Number(selected.player.stats.apg||0).toFixed(1)}</b><small>APG</small></span></div><label>ASSIGN TO POSITION<select value={assignSlot} onChange={e=>setAssignSlot(e.target.value)}>{POSITIONS.map(slot=><option key={slot} value={slot} disabled={!fits(selected.player,slot)}>{slot}</option>)}</select></label><button type="button" className="mt-primary" disabled={!fits(selected.player,assignSlot)||isSyncing} onClick={()=>assign(selected.id,assignSlot)}><Plus size={15}/> ADD TO LINEUP</button><button type="button" className="mt-sell" disabled={assignedIds.has(selected.id)||isSyncing} onClick={()=>sell(selected.id)}><Trash2 size={14}/> SELL CARD · {Math.max(60,ratingOf(selected.player)*4)} CREDITS</button></div></section></div>}
  {toast&&<div className="mt-toast"><CheckCircle2 size={15}/>{toast}</div>}
  <footer className="mt-footer"><Shield size={13}/> {isDeveloper?'Developer preview':'Private tester preview'} · {loadingPool?'Updating player pool…':'Player pool ready'} · {saveStatus}</footer>
 </main>;
}
