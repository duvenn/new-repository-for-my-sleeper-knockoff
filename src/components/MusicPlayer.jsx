import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ListPlus,Music,Pause,Play,Plus,Search,Shuffle,SkipBack,SkipForward,Trash2,Volume2,X} from 'lucide-react';
import Overlay from './Overlay.jsx';
import {BEATS,addFiles,clock,listTracks,removeTrack,renderBeat,trackFile} from '../lib/music.js';

export const OPEN_MUSIC='courtside:music';
const PREF='courtside-music-prefs';
const readPref=()=>{try{return {volume:.7,shuffle:false,...JSON.parse(localStorage.getItem(PREF)||'{}')};}catch{return {volume:.7,shuffle:false};}};
// Nothing plays until someone presses play.
export default function MusicPlayer(){
 const [songs,setSongs]=useState([]),[open,setOpen]=useState(false),[current,setCurrent]=useState(null),[state,setState]=useState('idle'),[error,setError]=useState('');
 const [time,setTime]=useState({at:0,length:0}),[query,setQuery]=useState(''),[queue,setQueue]=useState([]),[prefs,setPrefs]=useState(readPref),[note,setNote]=useState(''),[adding,setAdding]=useState(false);
 const audio=useRef(null),url=useRef(''),token=useRef(0),picker=useRef(null),beats=useRef(new Map());
 const all=useMemo(()=>[...songs,...BEATS],[songs]);
 const shown=useMemo(()=>{const q=query.trim().toLowerCase();return q?all.filter(track=>(track.title+' '+track.artist+' '+(track.fileName||'')).toLowerCase().includes(q)):all;},[all,query]);
 const refresh=useCallback(()=>listTracks().then(setSongs).catch(()=>setError('This browser is not letting Courtside store songs. Private browsing can cause that.')),[]);
 useEffect(()=>{const show=()=>{setOpen(true);refresh();};window.addEventListener(OPEN_MUSIC,show);return()=>window.removeEventListener(OPEN_MUSIC,show);},[refresh]);
 useEffect(()=>{try{localStorage.setItem(PREF,JSON.stringify(prefs));}catch{}if(audio.current)audio.current.volume=prefs.volume;},[prefs]);
 useEffect(()=>()=>{if(url.current)URL.revokeObjectURL(url.current);},[]);
 const play=useCallback(async track=>{
  const mine=++token.current,el=audio.current;setCurrent(track);setState('loading');setError('');setTime({at:0,length:0});
  try{
   let file;
   if(track.bpm){file=beats.current.get(track.id);if(!file){file=await renderBeat(track);beats.current.set(track.id,file);}}
   else file=await trackFile(track.id);
   if(mine!==token.current)return;
   if(!file)throw new Error('That song is no longer on this device.');
   if(url.current)URL.revokeObjectURL(url.current);
   url.current=URL.createObjectURL(file);el.src=url.current;el.loop=!!track.bpm;el.volume=prefs.volume;
   await el.play();
  }catch(problem){if(mine===token.current&&problem.name!=='AbortError'){setState('idle');setError(problem.name==='NotSupportedError'?'This browser cannot play that file type.':problem.name==='NotAllowedError'?'Press play again to start.':problem.message||'That song could not be played.');}}
 },[prefs.volume]);
 const step=useCallback(way=>{
  if(way>0&&queue.length){const [next,...rest]=queue;setQueue(rest);play(next);return;}
  if(!all.length)return;
  const at=all.findIndex(track=>track.id===current?.id);
  play(prefs.shuffle&&way>0&&all.length>1?all.filter(track=>track.id!==current?.id)[Math.floor(Math.random()*(all.length-1))]:all[(at+way+all.length)%all.length]);
 },[all,current,play,prefs.shuffle,queue]);
 const toggle=()=>{if(!current){play(shown[0]||all[0]);return;}if(state==='playing')audio.current.pause();else if(audio.current.src)audio.current.play().catch(()=>play(current));else play(current);};
 useEffect(()=>{
  const m=navigator.mediaSession;if(!m||!current)return;
  try{m.metadata=new window.MediaMetadata({title:current.title,artist:current.artist||'Courtside'});m.setActionHandler('play',()=>audio.current?.play());m.setActionHandler('pause',()=>audio.current?.pause());m.setActionHandler('nexttrack',()=>step(1));m.setActionHandler('previoustrack',()=>step(-1));}catch{}
 },[current,step]);
 const add=async event=>{
  const files=[...event.target.files];event.target.value='';if(!files.length)return;setAdding(true);setError('');
  try{const {added,skipped}=await addFiles(files,songs);await refresh();setNote(added+(added===1?' song added':' songs added')+(skipped?', '+skipped+' skipped (already added or not audio)':'')+'.');}
  catch(problem){await refresh();setError(problem?.name==='QuotaExceededError'?'This device is out of space for more songs. The ones already added are safe.':'Those songs could not be saved.');}
  finally{setAdding(false);}
 };
 const remove=async track=>{if(current?.id===track.id){token.current++;audio.current.pause();audio.current.removeAttribute('src');setCurrent(null);setState('idle');}setQueue(items=>items.filter(item=>item.id!==track.id));await removeTrack(track.id);refresh();};
 const row=track=><li key={track.id} className={current?.id===track.id?'on':''}><button type="button" className="mu-pick" onClick={()=>current?.id===track.id?toggle():play(track)}><i>{current?.id===track.id&&state==='playing'?<Pause size={16}/>:<Play size={16}/>}</i><span><b>{track.title}</b>{track.artist&&<small>{track.artist}</small>}</span></button><button type="button" onClick={()=>{setQueue(items=>[...items,track]);setNote(track.title+' plays next.');}} aria-label={'Add '+track.title+' to the queue'}><ListPlus size={18}/></button>{!track.bpm&&<button type="button" onClick={()=>remove(track)} aria-label={'Remove '+track.title}><Trash2 size={17}/></button>}</li>;
 const mine=shown.filter(track=>!track.bpm),built=shown.filter(track=>track.bpm);
 return <>
  <audio ref={audio} preload="none" onPlay={()=>setState('playing')} onPause={()=>setState(value=>value==='loading'?value:'paused')} onEnded={()=>step(1)} onError={()=>{if(audio.current?.getAttribute('src')){setState('idle');setError('This browser cannot play that file.');}}} onTimeUpdate={()=>{if(open)setTime({at:audio.current.currentTime,length:audio.current.duration});}}/>
  {current&&!open&&<div className="mu-mini"><button type="button" onClick={toggle} aria-label={state==='playing'?'Pause music':'Play music'}>{state==='playing'?<Pause size={17}/>:<Play size={17}/>}</button><button type="button" className="mu-mini-name" onClick={()=>{setOpen(true);refresh();}}><b>{current.title}</b></button><button type="button" onClick={()=>step(1)} aria-label="Next song"><SkipForward size={17}/></button></div>}
  {open&&<Overlay className="ui-sheet-layer" onClose={()=>setOpen(false)} closeOnBackdrop label="Music"><section className="ui-sheet mu">
   <button type="button" className="ui-close" onClick={()=>setOpen(false)} aria-label="Close"><X size={18}/></button><h2>Music</h2>
   <div className="mu-now"><div><b>{current?.title||'Nothing playing'}</b><small>{state==='loading'?'Loading…':current?.artist||(current?'\u00a0':'Pick a song below')}</small></div>
    <input type="range" min="0" max={time.length||1} step="0.1" value={Math.min(time.at,time.length||1)} disabled={!time.length} aria-label="Position in song" onChange={event=>{audio.current.currentTime=Number(event.target.value);setTime(value=>({...value,at:Number(event.target.value)}));}}/><p><span>{clock(time.at)}</span><span>{clock(time.length)}</span></p>
    <div className="mu-buttons"><button type="button" className={prefs.shuffle?'on':''} aria-pressed={prefs.shuffle} aria-label="Shuffle" onClick={()=>setPrefs(value=>({...value,shuffle:!value.shuffle}))}><Shuffle size={19}/></button><button type="button" onClick={()=>step(-1)} aria-label="Previous song"><SkipBack size={22}/></button><button type="button" className="main" onClick={toggle} disabled={state==='loading'} aria-label={state==='playing'?'Pause':'Play'}>{state==='playing'?<Pause size={26}/>:<Play size={26}/>}</button><button type="button" onClick={()=>step(1)} aria-label="Next song"><SkipForward size={22}/></button><label aria-label="Volume"><Volume2 size={19}/><input type="range" min="0" max="1" step="0.05" value={prefs.volume} onChange={event=>setPrefs(value=>({...value,volume:Number(event.target.value)}))}/></label></div></div>
   {(error||note)&&<p className={'mu-note'+(error?' bad':'')} role="status">{error||note}</p>}
   <div className="mu-find"><label><Search size={17}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search songs" aria-label="Search songs"/></label><button type="button" className="ui-btn" disabled={adding} onClick={()=>picker.current.click()}><Plus size={18}/>{adding?'Adding…':'Add songs'}</button><input ref={picker} type="file" accept="audio/*,.mp3,.m4a,.wav,.ogg,.flac,.aac" multiple hidden onChange={add}/></div>
   {!!queue.length&&<section><header className="ui-head"><h2>Up next</h2><button type="button" onClick={()=>setQueue([])}>Clear</button></header><ol className="mu-queue">{queue.map((track,i)=><li key={i}>{track.title}</li>)}</ol></section>}
   <section><header className="ui-head"><h2>Your songs</h2><small>{songs.length||''}</small></header>{mine.length?<ul className="mu-list">{mine.map(row)}</ul>:<p className="mu-empty">{query?'No song matches that.':'Tap Add songs and pick files from your phone or cloud drive. They stay on this device and nobody else can hear them.'}</p>}</section>
   {!!built.length&&<section><header className="ui-head"><h2>Courtside beats</h2></header><ul className="mu-list">{built.map(row)}</ul></section>}
  </section></Overlay>}
 </>;
}
export const openMusic=()=>window.dispatchEvent(new Event(OPEN_MUSIC));
export {Music as MusicIcon};
