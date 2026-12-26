// Music lives on this device. Songs you add are kept in this browser's own storage and are
// never uploaded or shared.
const DB='courtside-music',STORE='tracks';
const open=()=>new Promise((resolve,reject)=>{const request=indexedDB.open(DB,1);request.onupgradeneeded=()=>request.result.createObjectStore(STORE,{keyPath:'id'});request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);});
async function run(mode,work){const db=await open();try{return await new Promise((resolve,reject)=>{const tx=db.transaction(STORE,mode),request=work(tx.objectStore(STORE));tx.oncomplete=()=>resolve(request?.result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);});}finally{db.close();}}
export const listTracks=async()=>(await run('readonly',store=>store.getAll())||[]).map(({file,...info})=>({...info,size:file?.size||info.size||0})).sort((a,b)=>a.addedAt-b.addedAt);
export const trackFile=async id=>(await run('readonly',store=>store.get(id)))?.file||null;
export const removeTrack=id=>run('readwrite',store=>store.delete(id));
export const isAudio=file=>/^audio\//.test(file.type||'')||/\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(file.name||'');
// "Artist - Title.mp3" gives both. Anything else keeps the file name as the title and no artist.
export function parseName(name){
 const base=String(name).replace(/\.[a-z0-9]+$/i,'').replace(/_/g,' ').trim(),clean=base.replace(/^\d{1,3}\s*[.-]\s+/,'');
 const cut=clean.match(/^(.+?)\s+[-–—]\s+(.+)$/);
 return cut&&/[\p{L}\p{N}]/u.test(cut[1].replace(/\u3164/g,''))?{artist:cut[1].trim(),title:cut[2].trim()}:cut?{artist:'',title:cut[2].trim()}:{artist:'',title:clean||base||'Untitled'};
}
export async function addFiles(files,known=[]){
 const have=new Set(known.map(track=>track.fileName+':'+track.size));let added=0,skipped=0;
 for(const file of files){
  if(!isAudio(file)||have.has(file.name+':'+file.size)){skipped++;continue;}
  await run('readwrite',store=>store.put({id:'song-'+Date.now()+'-'+Math.random().toString(36).slice(2,8),...parseName(file.name),fileName:file.name,size:file.size,addedAt:Date.now()+added,file}));
  have.add(file.name+':'+file.size);added++;
 }
 if(added)navigator.storage?.persist?.().catch(()=>{});
 return {added,skipped};
}
export const SORTS={added:['Newest',(a,b)=>(b.addedAt||0)-(a.addedAt||0)],title:['Title',(a,b)=>a.title.localeCompare(b.title)],artist:['Artist',(a,b)=>(a.artist||'\uffff').localeCompare(b.artist||'\uffff')||a.title.localeCompare(b.title)]};
export const clock=seconds=>Number.isFinite(seconds)?Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0'):'0:00';
