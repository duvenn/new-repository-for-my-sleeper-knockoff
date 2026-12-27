import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Check,Music,Pencil,Play,Plus,Square,Trash2} from 'lucide-react';
import {SONGS_CHANGED,addSong,listSongs,removeSong,renameSong} from '../lib/music.js';
import {sfx} from '../lib/sound.js';
const megabytes=bytes=>(bytes/1048576).toFixed(1)+' MB';
// Where developers add the songs everybody hears.
export default function MusicLab({supabase}){
 const [songs,setSongs]=useState(null),[busy,setBusy]=useState(''),[note,setNote]=useState({text:'',bad:false}),[edit,setEdit]=useState(null),[armed,setArmed]=useState(null),[hearing,setHearing]=useState(null),picker=useRef(null),audio=useRef(null);
 const load=useCallback(()=>listSongs(supabase).then(setSongs).catch(problem=>{setSongs([]);setNote({text:problem.message||'The list did not load.',bad:true});}),[supabase]);
 useEffect(()=>{load();},[load]);
 const changed=async()=>{await load();window.dispatchEvent(new Event(SONGS_CHANGED));};
 const add=async event=>{
  const files=[...event.target.files];event.target.value='';if(!files.length)return;const wrong=[];let done=0;setNote({text:'',bad:false});
  for(const [i,file] of files.entries()){setBusy('Uploading '+(i+1)+' of '+files.length+'…');try{await addSong(supabase,file);done++;}catch(problem){wrong.push(problem.message||file.name+' did not upload.');}}
  await changed();setBusy('');sfx(done?'coin':'no');setNote({text:[done?done+(done===1?' song':' songs')+' added for everyone.':'',...wrong].filter(Boolean).join(' '),bad:wrong.length>0});
 };
 const run=async(work,text)=>{setBusy('Saving…');try{await work();await changed();setNote({text,bad:false});}catch(problem){sfx('no');setNote({text:problem.message||'That did not save.',bad:true});}finally{setBusy('');}};
 const remove=song=>{if(armed!==song.id){setArmed(song.id);return;}setArmed(null);if(hearing===song.id){audio.current.pause();setHearing(null);}run(()=>removeSong(supabase,song),song.title+' is gone.');};
 const hear=song=>{const el=audio.current;if(hearing===song.id){el.pause();setHearing(null);return;}el.src=song.url;setHearing(song.id);el.play().catch(()=>{setHearing(null);setNote({text:'That song could not be played.',bad:true});});};
 const total=(songs||[]).reduce((sum,song)=>sum+(Number(song.size)||0),0);
 return <section className="ui-panel dp ml"><header className="ui-head"><h2><Music size={20}/> Soundtrack</h2></header><p>Add MP3s here and everyone hears them, up to 20 MB each. Name files “Artist - Title.mp3” to fill in both. Only add songs you made or have permission to share.</p>
  <input ref={picker} type="file" accept=".mp3,audio/mpeg,audio/mp3" multiple hidden onChange={add}/><audio ref={audio} preload="none" onEnded={()=>setHearing(null)}/>
  <button type="button" className="ui-btn" disabled={Boolean(busy)} onClick={()=>picker.current.click()}><Plus size={18}/> {busy||'Add MP3s'}</button>
  {note.text&&<p className={note.bad?'dv-error':''} role="status">{note.text}</p>}
  {!songs?<p>Loading…</p>:songs.length?<><p className="ml-sum">{songs.length} {songs.length===1?'song':'songs'}, {megabytes(total)}</p><ul>{songs.map(song=>edit?.id===song.id?<li key={song.id}><form onSubmit={event=>{event.preventDefault();if(!edit.title.trim())return;const next=edit;setEdit(null);run(()=>renameSong(supabase,next.id,next),'Saved.');}}><input value={edit.title} maxLength={140} aria-label="Title" placeholder="Title" onChange={event=>setEdit({...edit,title:event.target.value})}/><input value={edit.artist} maxLength={140} aria-label="Artist" placeholder="Artist" onChange={event=>setEdit({...edit,artist:event.target.value})}/><button type="submit" aria-label="Save"><Check size={18}/></button></form></li>
   :<li key={song.id}><button type="button" onClick={()=>hear(song)} aria-label={(hearing===song.id?'Stop ':'Listen to ')+song.title}>{hearing===song.id?<Square size={16}/>:<Play size={16}/>}</button><span><b>{song.title}</b><small>{[song.artist,megabytes(song.size)].filter(Boolean).join(', ')}</small></span><button type="button" onClick={()=>setEdit({id:song.id,title:song.title,artist:song.artist})} aria-label={'Rename '+song.title}><Pencil size={16}/></button><button type="button" className={armed===song.id?'sure':''} disabled={Boolean(busy)} onClick={()=>remove(song)} aria-label={'Remove '+song.title}>{armed===song.id?'Sure?':<Trash2 size={16}/>}</button></li>)}</ul></>:<p>No songs yet.</p>}</section>;
}
