import React,{useEffect,useState} from 'react';
import {ChevronRight,Code2,Inbox,Radio,Wifi} from 'lucide-react';
import {CardPhoto} from './MyTeamCards.jsx';
import {Lights,useWinter} from './WinterLayer.jsx';
import {APP_VERSION} from '../lib/release.js';
import {useQueueStatus} from '../lib/vaultOnline.js';
import {ago} from '../lib/nbaFeed.js';

export const OPEN_DEV='courtside:dev';
// The developer's menu: every mode at once, what is happening right now, and a way straight into the fun.
export default function DevDeck({items,faces=[],supabase,live,nba,onDeveloper}){
 const winter=useWinter(),queue=useQueueStatus(supabase,true),[fresh,setFresh]=useState(null),running=live?.live||[];
 useEffect(()=>{let gone=false;supabase?.from('tester_feedback').select('id',{count:'exact',head:true}).eq('status','new').then(({count,error})=>{if(!gone&&!error)setFresh(count||0);});return()=>{gone=true;};},[supabase]);
 const go=tab=>onDeveloper(tab);
 return <section className="dd" aria-label="Developer menu">{winter&&<Lights/>}
  <header className="dd-top"><span><Code2 size={18}/> Dev build <b>{APP_VERSION}</b></span><button type="button" onClick={()=>go('play')}>Open dev menu <ChevronRight size={17}/></button></header>
  <div className="dd-grid">{items.map((item,i)=>{const face=faces.length?faces[item.face%faces.length]:null;return <button type="button" key={item.id} data-mode={item.id} className={'dd-tile tone-'+item.tone+(i===0?' wide':'')} onClick={item.onOpen}>{face&&<CardPhoto url={face.headshotUrl} name={face.name} width={i?300:480}/>}<span><b>{item.title[0]}{item.joined?'':' '}<em>{item.title[1]}</em></b><small>{item.facts?.filter(Boolean)[0]||item.short}</small></span></button>;})}</div>
  <div className="dd-live"><button type="button" onClick={()=>go('events')}><Radio size={19}/><b>{running.length||0}</b><small>{running.length===1?'event live':'events live'}</small></button><button type="button" onClick={()=>go('inbox')}><Inbox size={19}/><b>{fresh??'–'}</b><small>new {fresh===1?'note':'notes'} from testers</small></button><button type="button" onClick={items.find(item=>item.id==='myteam')?.onOpen}><Wifi size={19}/><b>{queue.searching}</b><small>in the online queue</small></button></div>
  <p className="dd-sync">{nba.feeds.stats?.ok_at?'NBA stats updated '+ago(nba.feeds.stats.ok_at):'NBA stats have not updated yet'}{Object.values(nba.feeds).some(feed=>feed.error)?'. A feed has an error, see Status.':''}</p>
 </section>;
}
