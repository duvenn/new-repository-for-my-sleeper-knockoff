import React,{useEffect,useRef,useState} from 'react';
import {Camera,Trash2} from 'lucide-react';
import {CardPhoto,PlayerCard} from './MyTeamCards.jsx';
import {cleanName,seasonLabel,teamName} from '../lib/cardLibrary.js';
import {BUCKET,PHOTO_SIZE,gamePhoto,loadGamePhotos,photoKey,useGamePhotos} from '../lib/cardPhotos.js';
import {sfx} from '../lib/sound.js';

const [W,H]=PHOTO_SIZE;
// Puts an in-game picture on a player's cards, for everybody. The picture is cropped and shrunk here before it is sent.
export default function PhotoLab({supabase,library}){
 const shots=useGamePhotos(supabase),[query,setQuery]=useState(''),[who,setWho]=useState('lebronjames'),[season,setSeason]=useState('all'),[image,setImage]=useState(null),[crop,setCrop]=useState({x:.5,y:.3,zoom:1}),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[note,setNote]=useState({text:'',bad:false}),input=useRef(null),canvas=useRef(null);
 const mine=[...(library.people.get(who)||[])].sort((a,b)=>b.ovr-a.ovr),base=mine.find(card=>card.v===season)||mine[0],wanted=cleanName(query),found=wanted.length>2?[...library.people.entries()].filter(([key])=>key.includes(wanted)).slice(0,6).map(([key,list])=>[key,[...list].sort((a,b)=>b.ovr-a.ovr)[0]]):[];
 const key=photoKey(base,season==='all'),current=shots.get(key);
 useEffect(()=>()=>{if(image)URL.revokeObjectURL(image.src);},[image]);
 useEffect(()=>{if(!image)return;const node=canvas.current??=document.createElement('canvas');node.width=W;node.height=H;const scale=Math.max(W/image.naturalWidth,H/image.naturalHeight)*crop.zoom,w=image.naturalWidth*scale,h=image.naturalHeight*scale,pen=node.getContext('2d');pen.imageSmoothingQuality='high';pen.drawImage(image,(W-w)*crop.x,(H-h)*crop.y,w,h);setPreview(node.toDataURL('image/jpeg',.7));},[image,crop]);
 const choose=event=>{const file=event.target.files?.[0];event.target.value='';if(!file)return;const next=new Image(),src=URL.createObjectURL(file);next.onload=()=>{setCrop({x:.5,y:.3,zoom:1});setImage(next);setNote({text:Math.min(next.naturalWidth,next.naturalHeight)<500?'That picture is small, so it may look soft.':'',bad:false});};next.onerror=()=>{URL.revokeObjectURL(src);setNote({text:'That file isn’t a picture this browser can open.',bad:true});};next.src=src;};
 const run=async(work,done)=>{setBusy(true);setNote({text:'',bad:false});try{const {error}=await work();if(error)throw error;await loadGamePhotos(supabase,true);sfx('coin');setImage(null);setPreview(null);setNote({text:done,bad:false});}catch(problem){sfx('no');setNote({text:problem.message||'That did not save.',bad:true});}finally{setBusy(false);}};
 const save=()=>run(async()=>{const blob=await new Promise(done=>canvas.current.toBlob(done,'image/jpeg',.86));if(!blob)throw new Error('The picture could not be prepared.');return supabase.storage.from(BUCKET).upload(key+'.jpg',blob,{contentType:'image/jpeg',upsert:true,cacheControl:'31536000'});},'Everyone sees it on '+base.player.name+'’s '+(season==='all'?'cards':'card')+' next time HardwoodVault opens.');
 const remove=()=>run(()=>supabase.storage.from(BUCKET).remove([key+'.jpg']),'Back to the faceshot.');
 const slide=(name,label,min,max)=><label>{label}<input type="range" min={min} max={max} step=".01" value={crop[name]} disabled={!image} onChange={event=>setCrop({...crop,[name]:Number(event.target.value)})}/></label>;
 return <section className="ui-panel dp-lab dp-photo"><header className="ui-head"><h2><Camera size={20}/> Photo lab</h2></header><p>Put an in-game picture on a player’s cards. Use ones you took or have permission to use. {shots.size} added so far.</p>
  <div className="dp-bench"><PlayerCard card={{...base,id:'photo'}} photo={preview||gamePhoto(base)||base.player.headshotUrl} shot={Boolean(preview)} as="div"/><div><label>Player<input value={query} onChange={event=>setQuery(event.target.value)} placeholder={base.player.name}/></label>{found.map(([id,best])=><button type="button" className="dp-find" key={id} onClick={()=>{setWho(id);setSeason('all');setQuery('');setImage(null);setPreview(null);}}><CardPhoto url={best.player.headshotUrl} name={best.player.name}/><b>{best.player.name}</b><small>{shots.has(id)?'has one':'best '+best.ovr}</small></button>)}
   <label>Which cards<select value={season} onChange={event=>setSeason(event.target.value)}><option value="all">All of his cards</option>{[...mine].sort((a,b)=>b.player.season-a.player.season).map(card=><option key={card.v} value={card.v}>Only {seasonLabel(card.player.season)} {teamName(card.player.team)}</option>)}</select></label>
   {image&&<>{slide('zoom','Zoom',1,3)}{slide('x','Left and right',0,1)}{slide('y','Up and down',0,1)}</>}</div></div>
  <input ref={input} type="file" accept="image/*" hidden onChange={choose}/>
  <button type="button" className={'ui-btn'+(image?' ghost':'')} disabled={busy} onClick={()=>input.current.click()}><Camera size={18}/> {image?'Choose a different picture':'Choose a picture'}</button>
  {image&&<button type="button" className="ui-btn" disabled={busy} onClick={save}>{busy?'Saving…':'Use it for everyone'}</button>}
  {current&&!image&&<button type="button" className="ui-btn ghost" disabled={busy} onClick={remove}><Trash2 size={17}/> Remove this picture</button>}
  {note.text&&<p className={note.bad?'dv-error':''} role="status">{note.text}</p>}</section>;
}
