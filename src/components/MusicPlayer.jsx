import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ListPlus,Music,Pause,Play,Plus,Repeat,Repeat1,Search,Shuffle,SkipBack,SkipForward,Trash2,Volume2,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import Soundtrack from './Soundtrack.jsx';
import {SOUND_URL,resolveSoundtrack} from '../lib/soundcloud.js';
import {completeDropbox,connectDropbox,disconnectDropbox,dropboxConnected,dropboxFolder,dropboxFolders,dropboxLink,dropboxReady,dropboxTracks,setDropboxFolder,setDropboxKey} from '../lib/dropbox.js';
import {flushBeforeRefresh} from '../lib/release.js';
import {INTRO_SONG,reportMusic} from '../lib/introSong.js';
import {soundPrefs} from '../lib/sound.js';
import {supabase} from '../lib/supabase.js';
import {SOUNDTRACK_SIZE,onSoundtrack,soundtrackOf} from '../data/soundtrack.js';
import {SORTS,addFiles,clock,listTracks,removeTrack,trackFile} from '../lib/music.js';

export const OPEN_MUSIC='courtside:music';
const PREF='courtside-music-prefs';
const BASE={volume:.7,shuffle:false,repeat:'all',sort:'added',last:null,list:'all',met:'',auto:true};
const readPref=()=>{try{const value={...BASE,...JSON.parse(localStorage.getItem(PREF)||'{}')};return {...value,sort:SORTS[value.sort]?value.sort:'added',list:value.list==='soundtrack'?'soundtrack':'all',repeat:['off','all','one'].includes(value.repeat)?value.repeat:'all'};}catch{return BASE;}};
// Two sources share one set of controls: the soundtrack everyone hears (SoundCloud), and your own songs.
export default function MusicPlayer(){
 const [songs,setSongs]=useState([]),[open,setOpen]=useState(false),[current,setCurrent]=useState(null),[state,setState]=useState('idle'),[error,setError]=useState('');
 const [time,setTime]=useState({at:0,length:0}),[query,setQuery]=useState(''),[queue,setQueue]=useState([]),[prefs,setPrefs]=useState(readPref),[note,setNote]=useState(''),[adding,setAdding]=useState(false);
 const audio=useRef(null),url=useRef(''),token=useRef(0),picker=useRef(null);
 const [shared,setShared]=useState(''),[sc,setSc]=useState({ready:false,playing:false,title:'',artist:'',link:'',count:0,at:0,length:0,trouble:false}),remote=useRef(null);
 const [cloud,setCloud]=useState({on:dropboxConnected(),tracks:[],busy:false,folders:null});
 const all=useMemo(()=>[...[...cloud.tracks].sort(SORTS[prefs.sort][1]),...[...songs].sort(SORTS[prefs.sort][1])],[songs,cloud.tracks,prefs.sort]);
 // Skip, shuffle and repeat stay inside the list you're listening to.
 const picks=useMemo(()=>soundtrackOf(all),[all]),onShared=Boolean(shared)&&prefs.list==='soundtrack',onPicks=prefs.list==='soundtrack',line=onPicks&&picks.length?picks:all;
 const shown=useMemo(()=>{const q=query.trim().toLowerCase();return q?all.filter(track=>(track.title+' '+track.artist+' '+(track.fileName||'')).toLowerCase().includes(q)):all;},[all,query]),listed=onPicks?shown.filter(track=>picks.includes(track)):shown;
 const refresh=useCallback(()=>listTracks().then(setSongs).catch(()=>setError('This browser is not letting Courtside store songs. Private browsing can cause that.')),[]);

 const loadCloud=useCallback(async()=>{
  if(!dropboxConnected()){setCloud({on:false,tracks:[],busy:false,folders:null});return;}
  setCloud(value=>({...value,on:true,busy:true}));
  try{const tracks=await dropboxTracks();setCloud({on:true,tracks,busy:false,folders:null});}
  catch(problem){const folders=problem.missing?await dropboxFolders().catch(()=>[]):null;setCloud({on:dropboxConnected(),tracks:[],busy:false,folders});if(!problem.missing)setError(problem.message);}
 },[]);
 useEffect(()=>{if(!dropboxReady())return;completeDropbox().then(done=>{if(done){setOpen(true);refresh();loadCloud();}}).catch(problem=>{setOpen(true);setError(problem.message);});},[]);
 const linkDropbox=async()=>{setError('');try{await flushBeforeRefresh();}catch{setError('Your latest progress has not saved yet. Try again in a moment.');return;}connectDropbox().catch(()=>setError('Dropbox could not be opened.'));};
 useEffect(()=>{const show=()=>{setOpen(true);refresh();if(dropboxConnected())loadCloud();};window.addEventListener(OPEN_MUSIC,show);return()=>window.removeEventListener(OPEN_MUSIC,show);},[refresh,loadCloud]);
 useEffect(()=>{try{localStorage.setItem(PREF,JSON.stringify(prefs));}catch{}if(audio.current)audio.current.volume=prefs.volume;},[prefs]);
 useEffect(()=>{remote.current?.volume(prefs.volume);},[prefs.volume,sc.ready]);
 useEffect(()=>()=>{if(url.current)URL.revokeObjectURL(url.current);},[]);
 const play=useCallback(async track=>{
  const mine=++token.current,el=audio.current;remote.current?.pause();setCurrent(track);setPrefs(value=>({...value,last:track.id}));setState('loading');setError('');setTime({at:0,length:0});
  try{
   if(track.dropbox){const link=await dropboxLink(track.dropbox);if(mine!==token.current)return;if(url.current){URL.revokeObjectURL(url.current);url.current='';}el.src=link;el.loop=false;el.volume=prefs.volume;await el.play();return;}
   const file=await trackFile(track.id);
   if(mine!==token.current)return;
   if(!file)throw new Error('That song is no longer on this device.');
   if(url.current)URL.revokeObjectURL(url.current);
   url.current=URL.createObjectURL(file);el.src=url.current;el.loop=false;el.volume=prefs.volume;
   await el.play();
  }catch(problem){if(mine===token.current&&problem.name!=='AbortError'){setState('idle');setError(problem.name==='NotSupportedError'?'This browser cannot play that file type.':problem.name==='NotAllowedError'?'Press play again to start.':problem.message||'That song could not be played.');}}
 },[prefs.volume]);
 const step=useCallback((way,ended=false)=>{
  if(onShared&&!ended){remote.current?.step(way);return;}
  if(way>0&&queue.length){const [next,...rest]=queue;setQueue(rest);play(next);return;}
  if(!line.length)return;
  if(ended&&prefs.repeat==='one'&&current){play(current);return;}
  if(ended&&prefs.repeat==='off'&&!prefs.shuffle&&line.at(-1).id===current?.id)return;
  const at=line.findIndex(track=>track.id===current?.id);
  {const others=line.filter(track=>track.id!==current?.id);play(prefs.shuffle&&way>0&&others.length?others[Math.floor(Math.random()*others.length)]:line[(at+way+line.length)%line.length]);}
 },[line,current,play,prefs.shuffle,prefs.repeat,queue,onShared]);
 const toggle=()=>{if(onShared){if(sc.playing)remote.current?.pause();else{audio.current.pause();remote.current?.play();}return;}if(!current){const first=line.find(track=>track.id===prefs.last)||listed[0]||line[0];if(first)play(first);else picker.current?.click();return;}if(state==='playing')audio.current.pause();else if(audio.current.src)audio.current.play().catch(()=>play(current));else play(current);};
 useEffect(()=>{
  const m=navigator.mediaSession;if(!m||!current)return;
  try{m.metadata=new window.MediaMetadata({title:current.title,artist:current.artist||'Courtside'});m.setActionHandler('play',()=>audio.current?.play());m.setActionHandler('pause',()=>audio.current?.pause());m.setActionHandler('nexttrack',()=>step(1));m.setActionHandler('previoustrack',()=>step(-1));}catch{}
 },[current,step]);
 // Music starts with the opening, if there is any and you have not turned that off.
 const have=useRef({});have.current={all,sc,prefs,onShared};
 useEffect(()=>{reportMusic(all.length||(sc.ready?sc.count:0),state==='playing'||sc.playing);},[all.length,state,sc.ready,sc.count,sc.playing]);
 useEffect(()=>{refresh();},[refresh]);
 useEffect(()=>{const start=()=>{const now=have.current;if(now.onShared&&now.sc.ready){if(now.prefs.auto)remote.current?.play();return;}const list=soundtrackOf(now.all).length?soundtrackOf(now.all):now.all;if(list.length)play(list[Math.floor(Math.random()*list.length)]);};window.addEventListener(INTRO_SONG,start);return()=>window.removeEventListener(INTRO_SONG,start);},[play]);
 // It can finish loading after the opening. Then it starts by itself, but only where the browser has seen a tap already.
 useEffect(()=>{const now=have.current;if(sc.ready&&now.onShared&&now.prefs.auto&&state!=='playing'&&navigator.userActivation?.hasBeenActive&&soundPrefs().intro)remote.current?.play();},[sc.ready]);
 // The Dropbox app key is public and set once by a developer, so it can be turned on without an update.
 const [linkable,setLinkable]=useState(dropboxReady()),[dev,setDev]=useState(false),[keyText,setKeyText]=useState('');
 const readSettings=useCallback(async()=>{if(!supabase)return;const {data}=await supabase.auth.getSession(),user=data?.session?.user;if(!user)return;setDev(user.app_metadata?.role==='developer');const {data:rows}=await supabase.from('app_settings').select('key,value'),find=key=>(rows||[]).find(row=>row.key===key)?.value;
  if(find('dropbox_app_key')){setDropboxKey(find('dropbox_app_key'));setLinkable(true);if(dropboxConnected())loadCloud();}
  const url=find('soundtrack')||'';if(SOUND_URL.test(url)){setShared(url);setPrefs(value=>value.met===url?value:{...value,met:url,list:'soundtrack'});}else setShared('');},[loadCloud]);
 useEffect(()=>{const timer=window.setTimeout(()=>readSettings().catch(()=>{}),1200),listener=supabase?.auth.onAuthStateChange(event=>{if(event==='SIGNED_IN')window.setTimeout(()=>readSettings().catch(()=>{}),50);});return()=>{window.clearTimeout(timer);listener?.data?.subscription?.unsubscribe();};},[readSettings]);
 useEffect(()=>{if(open)readSettings().catch(()=>{});},[open,readSettings]);
 const [linkText,setLinkText]=useState(''),[saving,setSaving]=useState(false);
 const saveSoundtrack=async event=>{event.preventDefault();setSaving(true);setError('');try{const found=await resolveSoundtrack(linkText),{error:problem}=await supabase.rpc('set_app_setting',{p_key:'soundtrack',p_value:found.url});if(problem)throw new Error(problem.message);setSc(value=>({...value,ready:false,playing:false}));setShared(found.url);setPrefs(value=>({...value,met:found.url,list:'soundtrack'}));setLinkText('');setNote(found.title+' is now the soundtrack for everyone.');}catch(problem){setError(problem.message||'That could not be saved.');}finally{setSaving(false);}};
 const saveKey=async event=>{event.preventDefault();const value=keyText.trim().toLowerCase();if(!/^[a-z0-9]{8,40}$/.test(value)){setError('That does not look like an app key. It is about 15 letters and numbers.');return;}const {error:problem}=await supabase.rpc('set_app_setting',{p_key:'dropbox_app_key',p_value:value});if(problem){setError(problem.message);return;}setDropboxKey(value);setLinkable(true);setError('');setNote('Saved. Now connect your Dropbox.');};
 const add=async event=>{
  const files=[...event.target.files];event.target.value='';if(!files.length)return;setAdding(true);setError('');
  try{const {added,skipped}=await addFiles(files,songs);await refresh();setNote(added+(added===1?' song added':' songs added')+(skipped?', '+skipped+' skipped (already added or not audio)':'')+'.');}
  catch(problem){await refresh();setError(problem?.name==='QuotaExceededError'?'This device is out of space for more songs. The ones already added are safe.':'Those songs could not be saved.');}
  finally{setAdding(false);}
 };
 const remove=async track=>{if(current?.id===track.id){token.current++;audio.current.pause();audio.current.removeAttribute('src');setCurrent(null);setState('idle');}setQueue(items=>items.filter(item=>item.id!==track.id));await removeTrack(track.id);refresh();};
 const row=track=><li key={track.id} className={current?.id===track.id?'on':''}><button type="button" className="mu-pick" onClick={()=>current?.id===track.id?toggle():play(track)}><i>{current?.id===track.id&&state==='playing'?<Pause size={16}/>:<Play size={16}/>}</i><span><b>{track.title}</b>{track.artist&&<small>{track.artist}</small>}</span>{!onPicks&&onSoundtrack(track)&&<em>Soundtrack</em>}</button><button type="button" onClick={()=>{setQueue(items=>[...items,track]);setNote(track.title+' plays next.');}} aria-label={'Add '+track.title+' to the queue'}><ListPlus size={18}/></button>{!track.dropbox&&<button type="button" onClick={()=>remove(track)} aria-label={'Remove '+track.title}><Trash2 size={17}/></button>}</li>;
 const playing=onShared?sc.playing:state==='playing',name=onShared?sc.title||'Courtside soundtrack':current?.title,by=onShared?sc.artist:current?.artist,pos=onShared?sc:time;
 const linked=listed.filter(track=>track.dropbox),mine=listed.filter(track=>!track.dropbox);
 return <>
  <audio ref={audio} preload="none" onPlay={()=>{setState('playing');remote.current?.pause();}} onPause={()=>setState(value=>value==='loading'?value:'paused')} onEnded={()=>{setState('paused');step(1,true);}} onError={()=>{if(audio.current?.getAttribute('src')){setState('idle');setError('This browser cannot play that file.');}}} onTimeUpdate={()=>{if(open)setTime({at:audio.current.currentTime,length:audio.current.duration});}}/>
  {shared&&<Soundtrack url={shared} show={open&&onShared} remote={remote} options={prefs} onChange={change=>setSc(value=>change.at!==undefined&&!open?value:{...value,...change})}/>}
  {(onShared?sc.ready&&(sc.playing||sc.at>0||sc.started):current)&&!open&&<div className="mu-mini"><button type="button" onClick={toggle} aria-label={playing?'Pause music':'Play music'}>{playing?<Pause size={17}/>:<Play size={17}/>}</button><button type="button" className="mu-mini-name" onClick={()=>{setOpen(true);refresh();}}><b>{name}</b></button><button type="button" onClick={()=>step(1)} aria-label="Next song"><SkipForward size={17}/></button></div>}
  {open&&<Overlay className="ui-sheet-layer" onClose={()=>setOpen(false)} closeOnBackdrop label="Music"><section className={'ui-sheet mu'+(onShared?' with-sc':'')}>
   <button type="button" className="ui-close" onClick={()=>setOpen(false)} aria-label="Close"><X size={18}/></button><h2>Music</h2>
   <div className="mu-now"><div><b>{name||'Nothing playing'}</b><small>{onShared?sc.trouble&&!sc.ready?'SoundCloud could not be reached':sc.ready?by||'\u00a0':'Loading…':state==='loading'?'Loading…':by||(current?'\u00a0':all.length?'Pick a song below':'Add your songs to get started')}</small></div>
    <input type="range" min="0" max={pos.length||1} step="0.1" value={Math.min(pos.at,pos.length||1)} disabled={!pos.length} aria-label="Position in song" onChange={event=>{const at=Number(event.target.value);if(onShared){remote.current?.seek(at);setSc(value=>({...value,at}));return;}audio.current.currentTime=at;setTime(value=>({...value,at}));}}/><p><span>{clock(pos.at)}</span><span>{clock(pos.length)}</span></p>
    <div className="mu-buttons"><button type="button" className={prefs.shuffle?'on':''} aria-pressed={prefs.shuffle} aria-label="Shuffle" onClick={()=>setPrefs(value=>({...value,shuffle:!value.shuffle}))}><Shuffle size={19}/></button><button type="button" onClick={()=>step(-1)} aria-label="Previous song"><SkipBack size={22}/></button><button type="button" className="main" onClick={toggle} disabled={onShared?!sc.ready:state==='loading'} aria-label={playing?'Pause':'Play'}>{playing?<Pause size={26}/>:<Play size={26}/>}</button><button type="button" onClick={()=>step(1)} aria-label="Next song"><SkipForward size={22}/></button><button type="button" className={prefs.repeat!=='off'?'on':''} aria-label={'Repeat: '+({off:'off',all:'all songs',one:'this song'})[prefs.repeat]} onClick={()=>setPrefs(value=>({...value,repeat:({off:'all',all:'one',one:'off'})[value.repeat]}))}>{prefs.repeat==='one'?<Repeat1 size={19}/>:<Repeat size={19}/>}</button><label aria-label="Volume"><Volume2 size={19}/><input type="range" min="0" max="1" step="0.05" value={prefs.volume} onChange={event=>setPrefs(value=>({...value,volume:Number(event.target.value)}))}/></label></div></div>
   {(error||note)&&<p className={'mu-note'+(error?' bad':'')} role="status">{error||note}</p>}
   <div className="ui-seg mu-lists" role="group" aria-label="Which songs">{[['soundtrack','Soundtrack',shared?sc.count:picks.length],['all',shared?'Your songs':'All songs',all.length]].map(([id,name,n])=><button type="button" key={id} className={prefs.list===id?'active':''} aria-pressed={prefs.list===id} onClick={()=>setPrefs(value=>({...value,list:id}))}>{name}{n?' ('+n+')':''}</button>)}</div>
   {onShared&&<section className="mu-shared"><p className="mu-empty">Everyone on Courtside hears this playlist. It streams from SoundCloud, so if it doesn’t start on your phone, press play once on their player below.</p><label className="mu-auto"><input type="checkbox" checked={prefs.auto} onChange={event=>setPrefs(value=>({...value,auto:event.target.checked}))}/> Start it when I open Courtside</label></section>}
   {dev&&onPicks&&<section className="mu-setup"><header className="ui-head"><h2>{shared?'Change the soundtrack':'Soundtrack for everyone'}</h2></header>{!shared&&<p className="mu-empty">Put the songs in a SoundCloud playlist, then paste its link. Everyone hears it from then on, with skip and shuffle.</p>}<form onSubmit={saveSoundtrack}><input value={linkText} onChange={event=>setLinkText(event.target.value)} placeholder="SoundCloud playlist link" aria-label="SoundCloud playlist link" inputMode="url" autoComplete="off"/><button type="submit" className="ui-btn" disabled={saving||!linkText.trim()}>{saving?'Checking…':'Save'}</button></form></section>}
   {!onShared&&<div className="mu-find"><label><Search size={17}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search songs" aria-label="Search songs"/></label><button type="button" className="ui-btn" disabled={adding} onClick={()=>picker.current.click()}><Plus size={18}/>{adding?'Adding…':'Add songs'}</button><input ref={picker} type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac" multiple hidden onChange={add}/></div>}
   {onPicks&&!onShared&&<p className="mu-empty">{picks.length>=SOUNDTRACK_SIZE?'All '+SOUNDTRACK_SIZE+' songs picked for Courtside. They play first in the opening.':picks.length?picks.length+' of the '+SOUNDTRACK_SIZE+' songs picked for Courtside are here. They play first in the opening.':'None of the '+SOUNDTRACK_SIZE+' songs picked for Courtside are on this device yet. Add the files, or connect your Dropbox, and they show up here.'}</p>}
   {!!queue.length&&!onShared&&<section><header className="ui-head"><h2>Up next</h2><button type="button" onClick={()=>setQueue([])}>Clear</button></header><ol className="mu-queue">{queue.map((track,i)=><li key={i}>{track.title}</li>)}</ol></section>}
   {!linkable&&dev&&!onShared&&<section className="mu-setup"><header className="ui-head"><h2>Turn on Dropbox</h2></header><ol><li>Open <a href="https://www.dropbox.com/developers/apps" target="_blank" rel="noreferrer">dropbox.com/developers/apps</a> and create an app with Scoped access and Full Dropbox.</li><li>In Permissions, turn on files.metadata.read and files.content.read, then submit.</li><li>In Settings, add this redirect URI: <code>{window.location.origin}/</code></li><li>Paste the App key here. Never the App secret.</li></ol><form onSubmit={saveKey}><input value={keyText} onChange={event=>setKeyText(event.target.value)} placeholder="App key" aria-label="Dropbox app key" autoComplete="off"/><button type="submit" className="ui-btn">Save</button></form></section>}
   {linkable&&!onShared&&<section><header className="ui-head"><h2>Your Dropbox</h2>{cloud.on&&<button type="button" onClick={async()=>{if(current?.dropbox){token.current++;audio.current.pause();audio.current.removeAttribute('src');setCurrent(null);setState('idle');}setQueue(items=>items.filter(item=>!item.dropbox));await disconnectDropbox();setCloud({on:false,tracks:[],busy:false,folders:null});}}>Disconnect</button>}</header>
    {!cloud.on?<><p className="mu-empty">Stream from a folder in your own Dropbox. Courtside can only read it, nothing is copied, and nobody else hears it.</p><button type="button" className="ui-btn" onClick={linkDropbox}>Connect Dropbox</button></>
    :cloud.busy&&!cloud.tracks.length?<p className="mu-empty">Loading your songs…</p>
    :cloud.folders?<><p className="mu-empty">Pick the folder your music is in.</p><ul className="mu-list">{cloud.folders.map(folder=><li key={folder.path}><button type="button" className="mu-pick" onClick={()=>{setDropboxFolder(folder.path);loadCloud();}}><span><b>{folder.name}</b></span></button></li>)}</ul></>
    :linked.length?<ul className="mu-list">{linked.map(row)}</ul>:<p className="mu-empty">{query?'No song matches that.':onPicks?'None of them are in '+dropboxFolder()+'.':'No songs found in '+dropboxFolder()+'.'}</p>}</section>}
   {!onShared&&(!onPicks||mine.length>0)&&<section><header className="ui-head"><h2>Your songs</h2>{songs.length>1?<select className="mu-sort" aria-label="Sort songs" value={prefs.sort} onChange={event=>setPrefs(value=>({...value,sort:event.target.value}))}>{Object.entries(SORTS).map(([id,[name]])=><option key={id} value={id}>{name}</option>)}</select>:<small>{songs.length||''}</small>}</header>{mine.length?<ul className="mu-list">{mine.map(row)}</ul>:<p className="mu-empty">{query?'No song matches that.':'Tap Add songs, then choose Dropbox or any folder in the file picker, and select them all at once. They stay on this device and nobody else can hear them.'}</p>}</section>}
  </section></Overlay>}
 </>;
}
export const openMusic=()=>window.dispatchEvent(new Event(OPEN_MUSIC));
export {Music as MusicIcon};
