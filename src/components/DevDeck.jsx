import React,{useEffect,useState} from 'react';
import {ChevronRight,Code2,Inbox,Radio,Wifi} from 'lucide-react';
import {APP_VERSION} from '../lib/release.js';
import {ago} from '../lib/nbaFeed.js';

export const OPEN_DEV='courtside:dev';
// Only developers see this: what is happening right now, and a way straight into the panel.
export default function DevDeck({supabase,live,nba,queue,onDeveloper,onVault}){
 const [fresh,setFresh]=useState(null),running=live?.live||[];
 useEffect(()=>{let gone=false;supabase?.from('tester_feedback').select('id',{count:'exact',head:true}).eq('status','new').then(({count,error})=>{if(!gone&&!error)setFresh(count||0);});return()=>{gone=true;};},[supabase]);
 const stats=nba.feeds.stats?.ok_at?'NBA stats updated '+ago(nba.feeds.stats.ok_at):'NBA stats have not updated yet';
 return <section className="dd" aria-label="Developer">
  <button type="button" className="dd-open" onClick={()=>onDeveloper('play')}><Code2 size={24}/><span><b>Dev panel</b><small>{stats}{Object.values(nba.feeds).some(feed=>feed.error)?'. A feed has an error':''}</small></span><em>{APP_VERSION}</em><ChevronRight size={20}/></button>
  <div className="dd-live"><button type="button" onClick={()=>onDeveloper('events')}><Radio size={19}/><b>{running.length||0}</b><small>{running.length===1?'event live':'events live'}</small></button><button type="button" onClick={()=>onDeveloper('inbox')}><Inbox size={19}/><b>{fresh??'–'}</b><small>new {fresh===1?'note':'notes'}</small></button><button type="button" onClick={onVault}><Wifi size={19}/><b>{queue.searching}</b><small>in queue</small></button></div>
 </section>;
}
