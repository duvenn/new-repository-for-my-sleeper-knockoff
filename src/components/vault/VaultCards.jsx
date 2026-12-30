import React,{useState} from 'react';
import {PackageOpen,Search,SlidersHorizontal,Trash2,X} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import {Emblem,CardGrid} from '../MyTeamCards.jsx';
import {SetsBoard,TradeDesk} from '../VaultDesk.jsx';
import {POSITIONS,RARITIES,RARITY_ORDER} from '../../lib/myteamRules.js';
import {TYPES,teamName} from '../../lib/cardLibrary.js';
import {NBA_TEAMS} from '../../lib/mynba.js';

// MVP and NBA stay capital, everything else reads like a word.
const say=name=>name.split(/([ -])/).map(word=>['MVP','NBA'].includes(word)?word:word[0]?word[0]+word.slice(1).toLowerCase():word).join('');
const label=name=>RARITIES[name].name,SORTS=[['rating','Best first'],['new','Newest first'],['time','Most Court Time'],['name','A to Z']];
export default function VaultCards({view,setView,filters,setFilters,library,save,waiting,list,tierCounts,ownedKeys,keep,photoFor,listKey,isMissing,onPick,onPickAny,onClaimSet,onTradeUp,onDeal,onAutoSell,onShop}){
 const [open,setOpen]=useState(false),{tier,search,sort,position,kind,club}=filters,set=change=>setFilters(old=>({...old,...change})),extra=[position!=='ALL',kind!=='ALL',club!=='ALL',view==='mine'&&sort!=='rating'].filter(Boolean).length,order=[...RARITY_ORDER].reverse(),have=order.filter(name=>tierCounts[name]).length;
 const clear=()=>set({position:'ALL',kind:'ALL',club:'ALL',sort:'rating'}),busy=search||extra||tier!=='ALL';
 return <section className="vc">
  <div className="vc-top"><div className="ui-seg" role="group" aria-label="Which cards">{[['mine','Mine'],['all','Every card'],['sets','Sets'],['trade','Trade-Up']].map(([id,name])=><button type="button" key={id} className={(view===id?'active':'')+(id==='sets'&&waiting?' dot':'')} aria-pressed={view===id} onClick={()=>setView(id)}>{name}</button>)}</div>{view==='mine'&&<button type="button" className="vh-round" onClick={onAutoSell} aria-label="Auto-sell"><Trash2 size={19}/></button>}</div>
  {view==='sets'&&library&&<SetsBoard library={library} cards={save.collection} taken={save.sets} photoFor={photoFor} onClaim={onClaimSet} onLook={onPickAny}/>}
  {view==='trade'&&library&&<TradeDesk library={library} cards={save.collection} keep={keep} doneDeals={save.deals} photoFor={photoFor} onTradeUp={onTradeUp} onDeal={onDeal} onLook={onPickAny}/>}
  {(view==='mine'||view==='all')&&<>
   <div className="vc-gems" role="group" aria-label="Filter by rarity"><button type="button" className={'all'+(tier==='ALL'?' active':'')} onClick={()=>set({tier:'ALL'})}><b>{view==='mine'?save.collection.length:ownedKeys.size}</b><small>{view==='mine'?'All':'Owned'}</small></button>{order.map(name=><button type="button" key={name} className={'tier-'+name.toLowerCase()+(tier===name?' active':'')+(tierCounts[name]?'':' none')} aria-pressed={tier===name} onClick={()=>set({tier:tier===name?'ALL':name})}><i aria-hidden="true"><Emblem rarity={name}/></i><b>{tierCounts[name]}</b><small>{label(name)}</small></button>)}</div>
   <div className="vc-find"><label><Search size={17}/><input value={search} onChange={event=>set({search:event.target.value})} placeholder="Name, team or year" aria-label="Search cards"/>{search&&<button type="button" onClick={()=>set({search:''})} aria-label="Clear"><X size={16}/></button>}</label><button type="button" className={'vh-round'+(extra?' on':'')} onClick={()=>setOpen(true)} aria-label={'Filter and sort'+(extra?', '+extra+' on':'')}><SlidersHorizontal size={19}/>{extra>0&&<em>{extra}</em>}</button></div>
   <p className="vc-count">{view==='all'?<><b>{ownedKeys.size.toLocaleString()}</b> of {(library?.list.length||0).toLocaleString()} collected{busy?', '+list.length.toLocaleString()+' shown':''}</>:<><b>{list.length}</b> {list.length===1?'card':'cards'}, {have} of {RARITY_ORDER.length} rarities</>}</p>
   {list.length?<CardGrid listKey={listKey} cards={list} photoFor={photoFor} onPick={onPick} isMissing={view==='all'?isMissing:undefined}/>:<div className="ui-empty"><b>{busy?'No cards match':'No cards here yet'}</b><p>{busy?'Clear the search or filters to see more.':'Open packs to pull one.'}</p><button type="button" className="ui-btn" onClick={busy?()=>{clear();set({tier:'ALL',search:''});}:onShop}>{busy?'Clear everything':<><PackageOpen size={18}/> Go to packs</>}</button></div>}</>}
  {open&&<Overlay className="ui-sheet-layer ui-purple" onClose={()=>setOpen(false)} closeOnBackdrop label="Filter and sort"><section className="ui-sheet vf"><button type="button" className="ui-close" onClick={()=>setOpen(false)} aria-label="Close"><X size={18}/></button><h2>Filter and sort</h2>
   {view==='mine'&&<><h3>Sort by</h3><div className="vf-chips">{SORTS.map(([id,name])=><button type="button" key={id} className={sort===id?'active':''} aria-pressed={sort===id} onClick={()=>set({sort:id})}>{name}</button>)}</div></>}
   <h3>Position</h3><div className="vf-chips">{['ALL',...POSITIONS].map(id=><button type="button" key={id} className={position===id?'active':''} aria-pressed={position===id} onClick={()=>set({position:id})}>{id==='ALL'?'Any':id}</button>)}</div>
   <h3>Kind of card</h3><div className="vf-chips">{[['ALL','Any'],...Object.entries(TYPES).map(([id,[name]])=>[id,say(name)]),['FOIL','Foils']].map(([id,name])=><button type="button" key={id} className={kind===id?'active':''} aria-pressed={kind===id} onClick={()=>set({kind:id})}>{name}</button>)}</div>
   <h3>Team</h3><select value={club} onChange={event=>set({club:event.target.value})} aria-label="Team"><option value="ALL">Every team</option>{NBA_TEAMS.map(([code])=><option key={code} value={code}>{teamName(code)}</option>)}</select>
   <div className="vf-end"><button type="button" className="ui-btn ghost" onClick={clear}>Clear</button><button type="button" className="ui-btn" onClick={()=>setOpen(false)}>Show {list.length.toLocaleString()}</button></div></section></Overlay>}
 </section>;
}
