import {useCallback,useEffect,useRef,useState} from 'react';
let running=null;
// Asks the server to refresh whatever is out of date. The server decides, so opening the app often costs nothing.
export function refreshNBAFeeds(supabase){
 if(!supabase)return Promise.resolve([]);
 running??=(async()=>{const ran=[];let problem=null;for(let i=0;i<5;i++){const {data,error}=await supabase.functions.invoke('sync-nba-data',{body:{source:'mynba'}});if(error||data?.error){problem=error||new Error(data.error);continue;}if(data?.ran)ran.push(data.ran);if(!data?.more)break;}
  // One failed feed does not hold up the others.
  if(problem&&!ran.length)throw problem;return ran;})().finally(()=>{running=null;});
 return running;
}
export const isOut=status=>['OUT','DOUBTFUL','SUSPENDED'].includes(String(status||'').toUpperCase());
export const ago=(iso,now=Date.now())=>{const m=Math.max(0,Math.round((now-Date.parse(iso))/60000));return !Number.isFinite(m)?'never':m<1?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+(Math.round(m/60)===1?' hour ago':' hours ago'):Math.round(m/1440)+(Math.round(m/1440)===1?' day ago':' days ago');};
export const gameDay=iso=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date(iso));
export function useNBAGames(supabase,signedIn,onPlayers){
 const changed=useRef(onPlayers);changed.current=onPlayers;
 const [state,setState]=useState({games:[],feeds:{},loaded:false,error:''});
 const load=useCallback(async()=>{
  if(!supabase||!signedIn)return;
  const [games,feeds]=await Promise.all([supabase.from('nba_games').select('*').order('starts_at').limit(80),supabase.from('nba_feeds').select('feed,ok_at,error')]);
  if(games.error){setState(value=>({...value,loaded:true,error:'Scores could not be loaded.'}));return;}
  setState({games:games.data||[],feeds:Object.fromEntries((feeds.data||[]).map(row=>[row.feed,row])),loaded:true,error:''});
 },[supabase,signedIn]);
 useEffect(()=>{
  if(!supabase||!signedIn)return;let gone=false;
  load();
  const refresh=()=>refreshNBAFeeds(supabase).catch(error=>{console.warn('NBA refresh:',error.message||error);return [];}).then(ran=>{if(gone)return;load();if(ran.some(feed=>feed!=='scores'))changed.current?.();});
  const first=window.setTimeout(refresh,2500),timer=window.setInterval(()=>{if(document.visibilityState==='visible')refresh();},5*60000);
  return()=>{gone=true;window.clearTimeout(first);window.clearInterval(timer);};
 },[supabase,signedIn,load]);
 return {...state,reload:load};
}
