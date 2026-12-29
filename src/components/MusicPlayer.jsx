import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Music,Pause,Play,Repeat,Repeat1,Search,Shuffle,SkipBack,SkipForward,Volume2,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {INTRO_SONG,MUSIC_HOLD,musicHeld,reportMusic} from '../lib/introSong.js';
import {soundPrefs} from '../lib/sound.js';
import {supabase} from '../lib/supabase.js';
import {SONGS_CHANGED,clock,listSongs,nextSong} from '../lib/music.js';

export const OPEN_MUSIC='courtside:music';
const PREF='courtside-music-prefs',BASE={volume:.7,shuffle:true,repeat:'all',auto:true,last:null};
const readPref=()=>{try{const {volume,shuffle,repeat,auto,last}={...BASE,...JSON.parse(localStorage.getItem(PREF)||'{}')};return {volume:Math.max(0,Math.min(1,Number(volume)||0)),shuffle:Boolean(shuffle),repeat:['off','all','one'].includes(repeat)?repeat:'all',auto:auto!==false,last};}catch{return BASE;}};
export default function MusicPlayer(){
 const [songs,setSongs]=useState([]),[loaded,setLoaded]=useState(false),[open,setOpen]=useState(false),[current,setCurrent]=useState(null),[state,setState]=useState('idle'),[error,setError]=useState(''),[time,setTime]=useState({at:0,length:0}),[query,setQuery]=useState(''),[prefs,setPrefs]=useState(readPref),audio=useRef(null),token=useRef(0),now=useRef({}),wanted=useRef(false),waiting=useRef(false);
 now.current={songs,current,prefs,state};
 const load=useCallback(()=>listSongs(supabase).then(list=>{setSongs(list);setLoaded(true);setError('');}).catch(problem=>{setLoaded(true);console.warn('The soundtrack did not load:',problem.message||problem);setError('The soundtrack didn’t load. Check your connection and open Music again.');}),[]);
 // Sign-ins left over from the old Dropbox option.
 useEffect(()=>{try{for(const key of Object.keys(localStorage))if(key.startsWith('courtside-dropbox'))localStorage.removeItem(key);}catch{/* private browsing */}},[]);
 useEffect(()=>{load();const show=()=>{setOpen(true);load();};window.addEventListener(OPEN_MUSIC,show);window.addEventListener(SONGS_CHANGED,load);return()=>{window.removeEventListener(OPEN_MUSIC,show);window.removeEventListener(SONGS_CHANGED,load);};},[load]);
 useEffect(()=>{try{localStorage.setItem(PREF,JSON.stringify(prefs));}catch{/* private browsing */}if(audio.current)audio.current.volume=prefs.volume;},[prefs]);
 const play=useCallback(async song=>{
  const mine=++token.current,el=audio.current;setCurrent(song);setPrefs(value=>({...value,last:song.id}));setState('loading');setError('');setTime({at:0,length:0});el.src=song.url;el.volume=now.current.prefs.volume;
  try{await el.play();}catch(problem){if(mine===token.current&&problem.name!=='AbortError'){setState('idle');setError(problem.name==='NotAllowedError'?'Press play again to start.':'That song could not be played.');}}
 },[]);
 const step=useCallback((way,ended=false)=>{const {songs,current,prefs}=now.current;if(!songs.length)return;if(ended&&prefs.repeat==='one'&&current){play(current);return;}if(ended&&prefs.repeat==='off'&&songs.at(-1).id===current?.id&&!prefs.shuffle)return;play(nextSong(songs,current,way,{shuffle:prefs.shuffle}));},[play]);
 const begin=useCallback(()=>{const {songs,prefs}=now.current;if(songs.length)play(prefs.shuffle?nextSong(songs,{id:prefs.last},1,{shuffle:true}):songs.find(song=>song.id===prefs.last)||songs[0]);},[play]);
 const toggle=()=>{const el=audio.current;if(!current)begin();else if(state==='playing')el.pause();else if(el.getAttribute('src'))el.play().catch(()=>play(current));else play(current);};
 // A song that was taken down stops, instead of playing on with no name.
 useEffect(()=>{if(current&&loaded&&songs.length&&!songs.some(song=>song.id===current.id)||current&&loaded&&!songs.length){token.current++;audio.current.pause();audio.current.removeAttribute('src');setCurrent(null);setState('idle');}},[songs]);
 useEffect(()=>{reportMusic(prefs.auto?songs.length:0,state==='playing');},[songs.length,state,prefs.auto]);
 // A game turns the music off. It comes back when the game is over, but only if the game was what stopped it.
 useEffect(()=>{const hold=event=>{const el=audio.current;if(!el)return;if(event.detail){waiting.current=!el.paused;if(waiting.current)el.pause();}else if(waiting.current){waiting.current=false;el.play().catch(()=>{});}};window.addEventListener(MUSIC_HOLD,hold);return()=>window.removeEventListener(MUSIC_HOLD,hold);},[]);
 // Music starts with the opening. If the list loads after it, it starts then, where the browser has already seen a tap.
 useEffect(()=>{const start=()=>{if(now.current.prefs.auto&&now.current.state!=='playing'&&!musicHeld())begin();};window.addEventListener(INTRO_SONG,start);return()=>window.removeEventListener(INTRO_SONG,start);},[begin]);
 useEffect(()=>{if(wanted.current||!loaded)return;wanted.current=true;if(songs.length&&prefs.auto&&state==='idle'&&!musicHeld()&&navigator.userActivation?.hasBeenActive&&soundPrefs().intro)begin();},[loaded,songs.length]);
 useEffect(()=>{const m=navigator.mediaSession;if(!m||!current)return;try{m.metadata=new window.MediaMetadata({title:current.title,artist:current.artist||'Courtside'});m.setActionHandler('play',()=>audio.current?.play());m.setActionHandler('pause',()=>audio.current?.pause());m.setActionHandler('nexttrack',()=>step(1));m.setActionHandler('previoustrack',()=>step(-1));}catch{/* not every browser has all four */}},[current,step]);
 const shown=useMemo(()=>{const words=query.trim().toLowerCase();return words?songs.filter(song=>(song.title+' '+song.artist).toLowerCase().includes(words)):songs;},[songs,query]),playing=state==='playing';
 return <>
  <audio ref={audio} preload="none" onPlay={()=>setState('playing')} onPause={()=>setState(value=>value==='loading'?value:'paused')} onEnded={()=>{setState('paused');step(1,true);}} onError={()=>{if(audio.current?.getAttribute('src')){setState('idle');setError('That song could not be played.');}}} onTimeUpdate={()=>{if(open)setTime({at:audio.current.currentTime,length:audio.current.duration});}}/>
  {current&&!open&&<div className="mu-mini"><button type="button" onClick={toggle} aria-label={playing?'Pause music':'Play music'}>{playing?<Pause size={17}/>:<Play size={17}/>}</button><button type="button" className="mu-mini-name" onClick={()=>setOpen(true)}><b>{current.title}</b></button><button type="button" onClick={()=>step(1)} aria-label="Next song"><SkipForward size={17}/></button></div>}
  {open&&<Overlay className="ui-sheet-layer" onClose={()=>setOpen(false)} closeOnBackdrop label="Music"><section className="ui-sheet mu">
   <button type="button" className="ui-close" onClick={()=>setOpen(false)} aria-label="Close"><X size={18}/></button><h2>Music</h2>
   <div className="mu-now"><div><b>{current?.title||'Courtside soundtrack'}</b><small>{state==='loading'?'Loading…':current?current.artist||'\u00a0':songs.length?songs.length+(songs.length===1?' song':' songs'):loaded?'No songs yet':'Loading…'}</small></div>
    <input type="range" min="0" max={time.length||1} step="0.1" value={Math.min(time.at,time.length||1)} disabled={!Number.isFinite(time.length)||!time.length} aria-label="Position in song" onChange={event=>{const at=Number(event.target.value);audio.current.currentTime=at;setTime(value=>({...value,at}));}}/><p><span>{clock(time.at)}</span><span>{clock(time.length)}</span></p>
    <div className="mu-buttons"><button type="button" className={prefs.shuffle?'on':''} aria-pressed={prefs.shuffle} aria-label="Shuffle" onClick={()=>setPrefs(value=>({...value,shuffle:!value.shuffle}))}><Shuffle size={19}/></button><button type="button" onClick={()=>step(-1)} disabled={!songs.length} aria-label="Previous song"><SkipBack size={22}/></button><button type="button" className="main" onClick={toggle} disabled={!songs.length||state==='loading'} aria-label={playing?'Pause':'Play'}>{playing?<Pause size={26}/>:<Play size={26}/>}</button><button type="button" onClick={()=>step(1)} disabled={!songs.length} aria-label="Next song"><SkipForward size={22}/></button><button type="button" className={prefs.repeat!=='off'?'on':''} aria-label={'Repeat: '+({off:'off',all:'all songs',one:'this song'})[prefs.repeat]} onClick={()=>setPrefs(value=>({...value,repeat:({off:'all',all:'one',one:'off'})[value.repeat]}))}>{prefs.repeat==='one'?<Repeat1 size={19}/>:<Repeat size={19}/>}</button><label aria-label="Volume"><Volume2 size={19}/><input type="range" min="0" max="1" step="0.05" value={prefs.volume} onChange={event=>setPrefs(value=>({...value,volume:Number(event.target.value)}))}/></label></div></div>
   {error&&<p className="mu-note bad" role="status">{error}</p>}
   <label className="mu-auto"><input type="checkbox" checked={prefs.auto} onChange={event=>setPrefs(value=>({...value,auto:event.target.checked}))}/> Start it when I open Courtside</label>
   {songs.length>8&&<div className="mu-find"><label><Search size={17}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search songs" aria-label="Search songs"/></label></div>}
   {shown.length?<ul className="mu-list">{shown.map(song=>{const on=current?.id===song.id;return <li key={song.id} className={on?'on':''}><button type="button" className="mu-pick" onClick={()=>on?toggle():play(song)}><i>{on&&playing?<Pause size={16}/>:<Play size={16}/>}</i><span><b>{song.title}</b>{song.artist&&<small>{song.artist}</small>}</span></button></li>;})}</ul>:loaded&&!error&&<p className="mu-empty">{query?'No song matches that.':'The soundtrack is empty right now.'}</p>}
  </section></Overlay>}
 </>;
}
export const openMusic=()=>window.dispatchEvent(new Event(OPEN_MUSIC));
export {Music as MusicIcon};
