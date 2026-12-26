// Music lives on this device. Songs you add are kept in this browser's own storage and are
// never uploaded or shared. The Courtside beats are original and generated right here.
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
export const BEATS=[
 {id:'beat-hardwood',title:'Hardwood',artist:'Courtside beat',bpm:90,root:45,scale:[0,3,5,7,10],swing:.12,kick:[0,7,10],snare:[4,12],lead:'triangle',bell:false},
 {id:'beat-tipoff',title:'Tip-Off',artist:'Courtside beat',bpm:140,root:41,scale:[0,2,3,7,8],swing:0,kick:[0,3,10],snare:[8],lead:'square',bell:false,rolls:true},
 {id:'beat-firstsnow',title:'First Snow',artist:'Courtside beat',bpm:78,root:48,scale:[0,2,4,7,9],swing:.1,kick:[0,8],snare:[4,12],lead:'sine',bell:true},
 {id:'beat-lateclock',title:'Late Clock',artist:'Courtside beat',bpm:104,root:43,scale:[0,3,5,6,10],swing:.05,kick:[0,4,8,12],snare:[4,12],lead:'sawtooth',bell:false},
];
const hz=note=>440*Math.pow(2,(note-69)/12);
export async function renderBeat(beat,rate=32000){
 const step=60/beat.bpm/4,bars=8,length=step*16*bars,Ctx=window.OfflineAudioContext||window.webkitOfflineAudioContext,c=new Ctx(1,Math.ceil(length*rate),rate);
 const master=c.createDynamicsCompressor(),out=c.createGain();out.gain.value=.85;master.connect(out);out.connect(c.destination);
 let seed=beat.root*97;const random=()=>{seed=(seed*16807)%2147483647;return seed/2147483647;};
 const noise=c.createBuffer(1,rate,rate),data=noise.getChannelData(0);for(let i=0;i<rate;i++)data[i]=random()*2-1;
 const env=(at,peak,decay)=>{const g=c.createGain();g.gain.setValueAtTime(peak,at);g.gain.exponentialRampToValueAtTime(.0008,at+decay);g.connect(master);return g;};
 const tone=(type,from,to,at,peak,decay)=>{const o=c.createOscillator();o.type=type;o.frequency.setValueAtTime(from,at);if(to!==from)o.frequency.exponentialRampToValueAtTime(to,at+decay*.5);o.connect(env(at,peak,decay));o.start(at);o.stop(at+decay);};
 const hiss=(at,peak,decay,cut)=>{const s=c.createBufferSource(),f=c.createBiquadFilter();s.buffer=noise;f.type='highpass';f.frequency.value=cut;s.connect(f);f.connect(env(at,peak,decay));s.start(at,random()*.5);s.stop(at+decay);};
 const chords=[0,-4,-2,-5],melody=Array.from({length:32},()=>random()<.55?beat.scale[Math.floor(random()*beat.scale.length)]:null);
 for(let bar=0;bar<bars;bar++)for(let s=0;s<16;s++){
  const at=(bar*16+s+(s%2?beat.swing:0))*step,shift=chords[Math.floor(bar/2)%4],root=beat.root+shift;
  if(beat.kick.includes(s))tone('sine',150,42,at,.95,.32);
  if(beat.snare.includes(s)){hiss(at,.42,.17,1500);tone('triangle',210,120,at,.3,.12);}
  if(s%2===0||(beat.rolls&&bar%2&&s>11))hiss(at,s%4===2?.17:.1,s%4===2?.09:.035,7500);
  if([0,6,10].includes(s))tone('sine',hz(root-12),hz(root-12),at,.55,step*4.500);
  if(s===0)for(const n of [0,3+(beat.scale.includes(4)?1:0),7])tone('triangle',hz(root+12+n),hz(root+12+n),at,.09,step*15);
  const note=melody[(bar%2)*16+s];if(note!==null&&bar>1)tone(beat.lead,hz(root+24+note),hz(root+24+note),at,beat.lead==='square'||beat.lead==='sawtooth'?.05:.13,beat.bell?.9:.24);
  if(beat.bell&&s%4===0&&bar%2===0)tone('sine',hz(root+36+beat.scale[(s/4)%5]),hz(root+36+beat.scale[(s/4)%5]),at,.08,1.100);
 }
 const wave=(await c.startRendering()).getChannelData(0),bytes=new DataView(new ArrayBuffer(44+wave.length*2)),text=(at,value)=>[...value].forEach((ch,i)=>bytes.setUint8(at+i,ch.charCodeAt(0)));
 text(0,'RIFF');bytes.setUint32(4,36+wave.length*2,true);text(8,'WAVEfmt ');bytes.setUint32(16,16,true);bytes.setUint16(20,1,true);bytes.setUint16(22,1,true);bytes.setUint32(24,rate,true);bytes.setUint32(28,rate*2,true);bytes.setUint16(32,2,true);bytes.setUint16(34,16,true);text(36,'data');bytes.setUint32(40,wave.length*2,true);
 for(let i=0;i<wave.length;i++)bytes.setInt16(44+i*2,Math.max(-1,Math.min(1,wave[i]))*32767,true);
 return new Blob([bytes],{type:'audio/wav'});
}
export const clock=seconds=>Number.isFinite(seconds)?Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0'):'0:00';
