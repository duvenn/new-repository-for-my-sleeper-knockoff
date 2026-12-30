import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Coins,PackageOpen,Sparkles,X} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import {Emblem,CardPhoto,PackArt,PlayerCard} from '../MyTeamCards.jsx';
import {DEAL_OFF} from '../../lib/vaultSystems.js';
import {METER_SIZE,PACK_GROUPS,PACK_TYPES,RARITIES,RARITY_ORDER,SERIES,SERIES_CHANCE,rarityBounds,realOdds,shelfOf} from '../../lib/myteamRules.js';
import {fameOf} from '../../lib/fame.js';
import {teamLogo} from '../../lib/mynba.js';

const label=name=>RARITIES[name].name,rangeOf=name=>{const [a,b]=rarityBounds(name);return a===b?String(a):a+'–'+b;};
const GROUPS=[['season','Holiday'],['store','Everyday'],['pick','Keep one'],['chase','Chase'],['types','Themes'],['eras','Eras'],['teams','Teams']];
// The best eight a pack can really give you, most famous first, no face twice.
function topOf(library,id){const shelf=shelfOf(library,id),seen=new Set(),out=[];for(const name of [...RARITY_ORDER].reverse()){for(const card of [...shelf[name]].sort((a,b)=>fameOf(library,b)-fameOf(library,a)||b.ovr-a.ovr)){if(seen.has(card.player.id))continue;seen.add(card.player.id);out.push(card);if(out.length===8)return out;if(out.filter(c=>c.rarity===name).length>=4)break;}}return out;}
function PackSheet({pack,library,save,price,free,isDeal,boost,credits,isSyncing,onOpen,onPay,onLook,photoFor,onClose}){
 const odds=useMemo(()=>[...RARITY_ORDER].reverse(),[]),each=useMemo(()=>realOdds(library,pack.id,'odds',boost),[library,pack.id,boost]),sure=useMemo(()=>realOdds(library,pack.id,'guarantee',boost),[library,pack.id,boost]),best=useMemo(()=>library?topOf(library,pack.id):[],[library,pack.id]);
 const cost=free?0:price,many=free?Math.min(5,free):5,series=(pack.series?.ids||[]).map(id=>SERIES[id]);
 return <Overlay className="ui-sheet-layer ui-purple" onClose={onClose} closeOnBackdrop label={pack.name}><section className="ui-sheet ps"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button>
  <div className="ps-top"><PackArt type={pack.id}/><div>{isDeal&&!free&&<em className="ps-off">{DEAL_OFF*100}% off today</em>}<h2>{pack.name}</h2><p>{pack.description}</p><div className="ps-facts"><span><b>{pack.count}</b>{pack.count===1?'card':'cards'}{pack.pick?', keep 1':''}</span><span className={'tier-'+pack.guarantee.min.toLowerCase()}><b>{label(pack.guarantee.min)}+</b>guaranteed</span></div></div></div>
  {series.map(item=><p key={item.id} className={'ps-foil series-'+item.id}><Sparkles size={16}/><b>{item.name}</b> {item.text}</p>)}
  <div className="ps-buy"><button type="button" className="ui-btn" onClick={()=>onOpen(1)} disabled={isSyncing||!library||credits<cost}><PackageOpen size={20}/>{free?'Open free ('+free+' left)':cost?'Open for '+cost.toLocaleString():'Open'}</button>{!pack.pick&&many>1&&<button type="button" className="ui-btn ghost" onClick={()=>onOpen(many)} disabled={isSyncing||!library||credits<cost*many}>Open {many}</button>}</div>
  <small className="ps-note">{cost?credits<cost?'You need '+(cost-credits).toLocaleString()+' more credits.':'Leaves you with '+(credits-cost).toLocaleString()+' credits.':free?'From a reward or an event.':'Free during the beta. It normally costs '+pack.cost.toLocaleString()+'.'}</small>
  {best.length>0&&<><h3>The best in here</h3><div className="mt-rail ps-best">{best.map(card=><PlayerCard key={card.id} card={card} photo={photoFor(card)} compact onClick={()=>onLook(card)}/>)}</div></>}
  <details className="mt-odds" open><summary>Drop rates</summary><table><thead><tr><th scope="col">Rarity</th><th scope="col">Each card</th><th scope="col">Guaranteed</th></tr></thead><tbody>{odds.filter(name=>each[name]||sure[name]).map(name=><tr key={name} className={'tier-'+name.toLowerCase()}><th scope="row"><Emblem rarity={name} size={16}/>{label(name)}<small>{rangeOf(name)}</small></th><td>{pack.count>1&&!pack.roster&&each[name]?<><span style={{width:Math.max(2,each[name]*1.6)+'%'}}/>{each[name]}%</>:'–'}</td><td>{sure[name]?sure[name]+'%':'–'}</td></tr>)}</tbody></table>
   <p>{pack.id!=='onenight'&&Math.round((pack.series?.chance??SERIES_CHANCE)*100)+'% of Brass or better cards here are a foil'+(pack.series?.first?', and the guaranteed card always is':'')+'. '}{pack.roster?'The first card is rolled with these odds. The others are his real teammates that season.':'Your rarity is rolled first, then the player, then which of his seasons you get.'} Better-known players come up more, but everybody is in there.</p></details>
  <label className="mt-pay"><input type="checkbox" checked={save.payWithCredits} onChange={event=>onPay(event.target.checked)}/> Spend credits like a regular player</label></section></Overlay>;
}
export default function VaultShop({library,save,today,priceFor,boost,isSyncing,open,onOpenChange,onOpen,onPay,onLook,photoFor}){
 const pack=PACK_TYPES[open],free=Object.entries(save.freePacks).filter(([id,n])=>PACK_TYPES[id]&&n>0),jump=useRef({}),bar=useRef(null),[at,setAt]=useState('season');
 const Price=({id})=>{const cost=priceFor(id);return save.freePacks[id]?<b className="free">{save.freePacks[id]} free</b>:cost?<b><Coins size={13}/>{cost.toLocaleString()}</b>:<b className="free">Free</b>;};
 const Item=({config})=><button type="button" className="sh-item" onClick={()=>onOpenChange(config.id)} aria-label={config.name}><PackArt type={config.id} small/>{config.id===today&&!save.freePacks[config.id]&&<em>{DEAL_OFF*100}% off</em>}<Price id={config.id}/></button>;
 useEffect(()=>{const watch=new IntersectionObserver(rows=>{for(const row of rows)if(row.isIntersecting)setAt(row.target.dataset.group);},{rootMargin:'-18% 0px -70% 0px'});Object.values(jump.current).forEach(node=>node&&watch.observe(node));return()=>watch.disconnect();},[]);
 useEffect(()=>{const el=bar.current?.querySelector('.active');if(el)bar.current.scrollTo({left:el.offsetLeft-bar.current.clientWidth/2+el.offsetWidth/2,behavior:'smooth'});},[at]);
 return <div className="sh">
  <div className="sh-lead">
   {free.length>0&&<section className="sh-free"><h2>Yours to open</h2><div>{free.map(([id,n])=><button type="button" key={id} onClick={()=>onOpenChange(id)}><PackArt type={id} small/><span><b>{PACK_TYPES[id].name}</b><small>{n} {n===1?'pack':'packs'}</small></span></button>)}</div></section>}
   <button type="button" className="sh-deal" onClick={()=>onOpenChange(today)}><PackArt type={today}/><span><small>Deal of the day, {DEAL_OFF*100}% off</small><b>{PACK_TYPES[today].name}</b><em>{PACK_TYPES[today].description}</em><Price id={today}/></span></button>
   <div className="mt-meter"><span><b>{METER_SIZE-save.meter}</b> more {METER_SIZE-save.meter===1?'pack':'packs'} for a free Aurora Chase</span><span className="ui-bar"><i style={{width:save.meter/METER_SIZE*100+'%'}}/></span></div></div>
  <nav className="sh-jump" ref={bar} aria-label="Kinds of packs">{GROUPS.map(([id,name])=><button type="button" key={id} className={at===id?'active':''} onClick={()=>jump.current[id]?.scrollIntoView({behavior:'smooth',block:'start'})}>{name}</button>)}</nav>
  {GROUPS.map(([id,name])=>{const list=Object.values(PACK_TYPES).filter(config=>config.group===id);if(!list.length)return null;return <section key={id} data-group={id} ref={el=>{jump.current[id]=el;}} className="sh-row"><h2>{name}</h2>{id==='teams'?<div className="sh-teams">{list.map(config=><button type="button" key={config.id} onClick={()=>onOpenChange(config.id)} aria-label={config.name}><img src={teamLogo(config.franchise)} alt="" loading="lazy" decoding="async"/>{save.freePacks[config.id]>0&&<em>{save.freePacks[config.id]}</em>}</button>)}</div>:<div className="sh-rail">{list.map(config=><Item key={config.id} config={config}/>)}</div>}</section>;})}
  {pack&&<PackSheet key={pack.id} pack={pack} library={library} save={save} price={priceFor(pack.id)} free={save.freePacks[pack.id]||0} isDeal={pack.id===today} boost={boost} credits={save.credits} isSyncing={isSyncing} onOpen={count=>onOpen(pack.id,count)} onPay={onPay} onLook={onLook} photoFor={photoFor} onClose={()=>onOpenChange(null)}/>}
 </div>;
}
export {PACK_GROUPS};
