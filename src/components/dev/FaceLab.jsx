import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Check,ScanFace,Search,Square} from 'lucide-react';
import Stage3D from '../Stage3D.jsx';
import {CardPhoto} from '../MyTeamCards.jsx';
import {Chips} from '../maker/LookMaker.jsx';
import {BEARDS,CUTS,cleanRecipe,cutOf,faceKey,fillBook,recipeFor} from '../../lib/faceRecipe.js';
import {lookAt,middleOf,openPoints,packPoints,recipeFrom,shapeOf} from '../../lib/faceFit.js';
import {faceUrl} from '../../lib/faces.js';
import {faceShot} from '../../lib/sets.js';
import {sizeOf} from '../../lib/looks.js';
import {kitFor} from '../../lib/vaultKit.js';
import {cleanName} from '../../lib/cardLibrary.js';
import {sfx} from '../../lib/sound.js';

// Google's open face model (Apache License 2.0). It downloads when you press scan, runs on this device, and never sends a
// picture anywhere.
const HOME='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0',MODEL='https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',ALL='everybody',ENOUGH=40;
let finder=null;
const getFinder=()=>finder??=(async()=>{const {FaceLandmarker,FilesetResolver}=await import(/* @vite-ignore */HOME+'/vision_bundle.mjs'),files=await FilesetResolver.forVisionTasks(HOME+'/wasm'),make=delegate=>FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:MODEL,delegate},runningMode:'IMAGE',numFaces:1});try{return await make('GPU');}catch{return make('CPU');}})().catch(error=>{finder=null;throw error;});
// The headshot, twice: as it is, for the colors and the outline of his hair, and on plain gray, for the model to look at.
async function pictureOf(url){
 const big=faceUrl(url,600),near=String(big).replace('https://a.espncdn.com/','/face/espn/').replace('https://cdn.nba.com/','/face/nba/'),tries=[...new Set([near,big+(String(big).includes('?')?'&':'?')+'c=1',url])];
 for(const src of tries){const got=await new Promise(done=>{const img=new Image();img.crossOrigin='anonymous';img.onload=()=>{try{const w=Math.min(600,img.naturalWidth),h=Math.round(w*img.naturalHeight/img.naturalWidth),clear=document.createElement('canvas'),gray=document.createElement('canvas');clear.width=gray.width=w;clear.height=gray.height=h;const a=clear.getContext('2d',{willReadFrequently:true}),b=gray.getContext('2d');a.drawImage(img,0,0,w,h);b.fillStyle='#d9d9dc';b.fillRect(0,0,w,h);b.drawImage(img,0,0,w,h);done({pixels:a.getImageData(0,0,w,h).data,gray,w,h});}catch{done(null);}};img.onerror=()=>done(null);img.src=src;});if(got)return got;}
 return null;
}
const wait=()=>new Promise(done=>window.setTimeout(done,0)),BROWS=[[0,'Thin'],[1,'Regular'],[2,'Thick']];
// Scans every player with a photo, once, and saves two things: the recipe his 3D face is built from, which everybody's app
// loads, and the points it measured, which only developers can read. When the 3D models are remade, Rebuild makes every
// face again from those points, without looking at a single photo.
export default function FaceLab({supabase,library}){
 const [saved,setSaved]=useState(null),[extra,setExtra]=useState([]),[run,setRun]=useState(null),[note,setNote]=useState({text:'',bad:false}),[who,setWho]=useState('stephencurry'),[query,setQuery]=useState(''),[bad,setBad]=useState([]),[edit,setEdit]=useState(null),[version,setVersion]=useState(0),stop=useRef(false),usual=useRef(null),gone=useRef(false);
 const load=useCallback(async()=>{
  try{const rows=[];for(let from=0;;from+=1000){const {data,error}=await supabase.from('player_faces').select('key,name,source,recipe').order('key').range(from,from+999);if(error)throw error;rows.push(...(data||[]));if((data||[]).length<1000)break;}
   const {data:base}=await supabase.from('player_face_scans').select('points').eq('key',ALL).maybeSingle();if(base?.points)usual.current=openPoints(base.points);fillBook(rows);if(!gone.current)setSaved(new Map(rows.map(row=>[row.key,row])));}catch(error){if(!gone.current){setSaved(new Map());setNote({text:'The faces table isn’t there yet. It comes with the 0.3 database update. '+(error.message||''),bad:true});}}
 },[supabase]);
 // Everybody in the card library, and everybody on a roster right now who isn't in it.
 useEffect(()=>{gone.current=false;load();(async()=>{const rows=[];try{for(let from=0;;from+=1000){const {data,error}=await supabase.from('players').select('full_name,headshot_url').range(from,from+999);if(error)throw error;rows.push(...(data||[]));if((data||[]).length<1000)break;}}catch{/* the library alone, then */}if(!gone.current)setExtra(rows.filter(row=>row.full_name&&row.headshot_url));})();return()=>{gone.current=true;stop.current=true;};},[load]);
 const people=useMemo(()=>{const map=new Map();for(const list of library.people.values()){const best=[...list].sort((a,b)=>b.ovr-a.ovr)[0];if(!best)continue;const key=faceKey(best.player.name),url=list.map(c=>c.player.headshotUrl).find(Boolean)||null,old=map.get(key);if(!old||!old.url&&url)map.set(key,{key,name:best.player.name,url,card:best});}for(const row of extra){const key=faceKey(row.full_name),old=map.get(key);if(!old)map.set(key,{key,name:row.full_name,url:row.headshot_url,card:null});else if(!old.url)map.set(key,{...old,url:row.headshot_url});}return map;},[library,extra]);
 const list=useMemo(()=>[...people.values()].filter(p=>p.key).sort((a,b)=>(b.card?.ovr||0)-(a.card?.ovr||0)),[people]),withPhoto=useMemo(()=>list.filter(p=>p.url),[list]),todo=withPhoto.filter(p=>!saved?.has(p.key));
 const keep=async rows=>{for(let i=0;i<rows.length;i+=40){const part=rows.slice(i,i+40),{error}=await supabase.from('player_faces').upsert(part.map(({key,name,recipe,source})=>({key,name,recipe,source,updated_at:new Date().toISOString()})),{onConflict:'key'});if(error)throw error;const points=part.filter(r=>r.points).map(({key,points})=>({key,points,updated_at:new Date().toISOString()}));if(points.length){const {error:second}=await supabase.from('player_face_scans').upsert(points,{onConflict:'key'});if(second)throw second;}}fillBook(rows);setSaved(old=>{const next=new Map(old);for(const row of rows)next.set(row.key,{...next.get(row.key),...row});return next;});setVersion(v=>v+1);};
 const scan=async targets=>{
  stop.current=false;setNote({text:'',bad:false});setBad([]);setRun({done:0,total:targets.length,name:'Getting the face model…',ok:0});const looks=[],fails=[];
  try{
   const model=await getFinder(),queue=[...targets],loading=[];let done=0;const next=()=>{const p=queue.shift();return p?{p,job:pictureOf(p.url)}:null;};for(let i=0;i<4;i++){const q=next();if(q)loading.push(q);}
   while(loading.length&&!stop.current){
    const {p,job}=loading.shift(),pic=await job,q=next();if(q)loading.push(q);let ok=false;
    if(!pic)fails.push([p.name,'the photo didn’t load']);else{const points=model.detect(pic.gray)?.faceLandmarks?.[0];if(!points||points.length<468)fails.push([p.name,'no face found in the photo']);else{const look=lookAt({list:points,pixels:pic.pixels,w:pic.w,h:pic.h});if(look.miss>.02)fails.push([p.name,'the photo was too hard to read']);else{looks.push({p,look});ok=true;}}}
    done++;setRun({done,total:targets.length,name:p.name,ok:looks.length,url:ok?p.url:null});if(done%3===0)await wait();
   }
   // What everybody has in common, once there are enough of them to say.
   if(looks.length>=ENOUGH)usual.current=middleOf(looks.map(row=>row.look.off));
   if(looks.length){setRun({done:looks.length,total:looks.length,name:'Building the faces and saving them…',ok:looks.length});await wait();const rows=[];for(const {p,look} of looks){const mine=saved?.get(p.key),fresh=recipeFrom(look,usual.current),byHand=mine?.source==='hand';rows.push({key:p.key,name:p.name,source:byHand?'hand':'scan',recipe:byHand?cleanRecipe({...mine.recipe,shape:fresh.shape}):fresh,points:packPoints(look.off)});if(rows.length%25===0)await wait();}if(looks.length>=ENOUGH)rows.push({key:ALL,name:'Everybody',source:'scan',recipe:cleanRecipe({from:'scan'}),points:packPoints(usual.current)});await keep(rows);setWho(looks[0].p.key);sfx('win');}
   setBad(fails);setNote({text:looks.length+(looks.length===1?' face':' faces')+' saved'+(fails.length?', '+fails.length+' couldn’t be read. They’re listed below.':'.')+(stop.current?' You stopped it early.':''),bad:false});
  }catch(error){setNote({text:'It stopped: '+(error.message||'something went wrong')+'.',bad:true});sfx('no');}setRun(null);
 };
 // New models, same scans: work every shape out again from the points that were saved.
 const rebuild=async()=>{setRun({done:0,total:1,name:'Reading the saved scans…',ok:0});try{const rows=[];for(let from=0;;from+=1000){const {data,error}=await supabase.from('player_face_scans').select('key,points').order('key').range(from,from+999);if(error)throw error;rows.push(...(data||[]));if((data||[]).length<1000)break;}const out=[];for(const row of rows){const old=saved.get(row.key),off=openPoints(row.points);if(!old||!off||row.key===ALL)continue;out.push({key:row.key,name:old.name,source:old.source,recipe:cleanRecipe({...old.recipe,shape:shapeOf(off,usual.current)})});if(out.length%25===0){setRun({done:out.length,total:rows.length,name:old.name,ok:out.length});await wait();}}await keep(out);setNote({text:out.length+' faces rebuilt from their scans.',bad:false});}catch(error){setNote({text:error.message,bad:true});}setRun(null);};
 const person=people.get(who)||list[0],row=saved?.get(person?.key),recipe=edit||(row?cleanRecipe(row.recipe):person&&recipeFor(person.name)),wanted=cleanName(query),found=wanted.length>2?list.filter(p=>p.key.includes(wanted)).slice(0,6):[],change=next=>{const r=cleanRecipe({...recipe,...next,from:'scan'});setEdit(r);fillBook([{key:person.key,recipe:r}]);setVersion(v=>v+1);};
 const cast=useMemo(()=>{if(!person)return [];const base=person.card||{id:person.key,v:person.key,ovr:75,player:{id:person.key,name:person.name,position:'SF',team:null,season:0,stats:{},headshotUrl:person.url}},card={...base,photo:person.url,player:{...base.player,id:person.key+version}};return [{card,kit:kitFor('OWN',card)}];},[person?.key,version]),set=useMemo(()=>faceShot({glow:'#ff3b50',size:sizeOf(cast[0]?.card.player)}),[cast]);
 const saveEdit=async()=>{try{await keep([{key:person.key,name:person.name,recipe:edit,source:'hand'}]);setEdit(null);setNote({text:person.name+' saved.',bad:false});}catch(error){setNote({text:error.message,bad:true});}};
 return <><section className="ui-panel dp cl fl"><header className="ui-head"><h2><ScanFace size={20}/> Faces</h2></header>
  <p>Reads every player’s headshot once and builds his face on the 3D model. It keeps measurements, never the photo. When the models get remade, Rebuild puts the same scans on the new ones.</p>
  <dl className="fl-count"><div><dt>Scanned</dt><dd>{saved?withPhoto.filter(p=>saved.has(p.key)).length:'…'}</dd></div><div><dt>Have a photo</dt><dd>{withPhoto.length}</dd></div><div><dt>No photo yet</dt><dd>{list.length-withPhoto.length}</dd></div></dl>
  <div className="cl-run"><button type="button" className="ui-btn" disabled={Boolean(run)||!saved||!todo.length} onClick={()=>scan(todo)}>{saved&&!todo.length?'Everybody with a photo is scanned':'Scan '+todo.length+' players'}</button><button type="button" className="ui-btn ghost" disabled={Boolean(run)||!saved||!withPhoto.length} onClick={()=>scan(withPhoto)}>Scan everybody again</button><button type="button" className="ui-btn ghost" disabled={Boolean(run)||!saved?.size} onClick={rebuild}>Rebuild from the saved scans</button></div>
  {run&&<div className="fl-run"><CardPhoto url={run.url} name={run.name}/><div className="cl-bar"><span className="ui-bar"><i style={{width:run.done/Math.max(1,run.total)*100+'%'}}/></span><b>{run.done} of {run.total}</b><button type="button" onClick={()=>{stop.current=true;}}><Square size={14}/> Stop</button></div><small role="status">{run.name}</small></div>}
  {note.text&&<p className={note.bad?'dv-error':'dp-note'} role="status">{note.text}</p>}
  {bad.length>0&&<details><summary>{bad.length} couldn’t be read</summary><ul className="cl-lines">{bad.map(([name,why])=><li key={name}>{name}: {why}</li>)}</ul></details>}</section>
  <section className="ui-panel dp cl fl"><label className="dv-search"><Search size={18}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Find a player" aria-label="Find a player"/></label>{found.map(p=><button type="button" className="dp-find" key={p.key} onClick={()=>{setWho(p.key);setEdit(null);setQuery('');}}><CardPhoto url={p.url} name={p.name}/><b>{p.name}</b><small>{saved?.has(p.key)?'Scanned':p.url?'Not scanned':'No photo'}</small></button>)}
   {person&&<><div className="fl-two"><figure><CardPhoto url={person.url} name={person.name} width={600}/><figcaption>{person.name}</figcaption></figure><Stage3D cast={cast} set={set} look={person.key+version} tone="red" label={person.name+' in 3D'} fallback={<p className="dv-error">This device can’t draw 3D right now.</p>}/></div>
    <p>{row?.source==='hand'?'Fixed by hand. A new scan only changes the shape of his face.':row?'Built from his scan. Change anything it got wrong.':person.url?'Not scanned yet. This is a quick guess.':'There’s no photo of him to scan, so set him up by hand.'}</p>
    {recipe&&<><Chips name="Hair" list={CUTS.map(([id,name])=>[id,name])} value={recipe.cut} onPick={cut=>{const [up,side]=cutOf(cut);change({cut,up:cut==='bald'?null:up,side:cut==='bald'?null:side});}}/><Chips name="Beard" list={BEARDS.map((name,i)=>[i,name])} value={recipe.beard} onPick={beard=>change({beard,long:beard===3?.014:.010})}/><Chips name="Eyebrows" list={BROWS} value={recipe.brows} onPick={brows=>change({brows})}/>
     <div className="fl-colors">{[['skin','Skin'],['hair','Hair color'],['eye','Eyes']].map(([key,name])=><label key={key}><input type="color" value={recipe[key]} onChange={event=>change({[key]:event.target.value})}/>{name}</label>)}</div>{edit&&<button type="button" className="ui-btn" onClick={saveEdit}><Check size={17}/> Save {person.name}</button>}</>}</>}</section></>;
}
