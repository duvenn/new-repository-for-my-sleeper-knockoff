// The Courtside soundtrack. Developers add MP3s in the dev menu, and everyone hears the same list.
export const SONG_BUCKET='soundtrack',MAX_SONG=20*1024*1024;
export const SONGS_CHANGED='courtside:songs-changed';
// "Artist - Title.mp3" gives both. Anything else keeps the file name as the title and no artist.
export function parseName(name){
 const base=String(name).replace(/\.[a-z0-9]+$/i,'').replace(/_/g,' ').trim(),clean=base.replace(/^\d{1,3}\s*[.-]\s+/,'');
 const cut=clean.match(/^(.+?)\s+[-–—]\s+(.+)$/);
 return cut&&/[\p{L}\p{N}]/u.test(cut[1].replace(/\u3164/g,''))?{artist:cut[1].trim(),title:cut[2].trim()}:cut?{artist:'',title:cut[2].trim()}:{artist:'',title:clean||base||'Untitled'};
}
// Looks at the file itself, so a renamed video or M4A is caught before it is sent.
export function isMp3(bytes){return bytes.length>3&&(bytes[0]===0x49&&bytes[1]===0x44&&bytes[2]===0x33||bytes[0]===0xff&&(bytes[1]&0xe0)===0xe0&&(bytes[1]&0x06)===0x02);}
export async function checkSong(file){
 if(!file.size)return 'is empty';if(file.size>MAX_SONG)return 'is over 20 MB';
 return isMp3(new Uint8Array(await file.slice(0,4).arrayBuffer()))?'':'isn’t an MP3';
}
export async function listSongs(supabase){
 if(!supabase?.storage)return [];
 const {data,error}=await supabase.from('soundtrack_songs').select('id,title,artist,path,size,created_at').order('created_at',{ascending:true}).limit(1000);if(error)throw error;
 return (data||[]).map(row=>({...row,url:supabase.storage.from(SONG_BUCKET).getPublicUrl(row.path).data.publicUrl}));
}
export async function addSong(supabase,file){
 const problem=await checkSong(file);if(problem)throw new Error(file.name+' '+problem+'.');
 const id=crypto.randomUUID(),path=id+'.mp3',store=supabase.storage.from(SONG_BUCKET),{title,artist}=parseName(file.name);
 const sent=await store.upload(path,file,{contentType:'audio/mpeg',cacheControl:'31536000'});if(sent.error)throw sent.error;
 const {error}=await supabase.from('soundtrack_songs').insert({id,title:title.slice(0,140),artist:artist.slice(0,140),path,size:file.size});
 if(error){await store.remove([path]);throw error;}
}
export async function renameSong(supabase,id,{title,artist}){const {error}=await supabase.from('soundtrack_songs').update({title:title.trim().slice(0,140),artist:artist.trim().slice(0,140)}).eq('id',id);if(error)throw error;}
// The list entry goes first, so nobody is ever offered a song that's already gone.
export async function removeSong(supabase,song){const {error}=await supabase.from('soundtrack_songs').delete().eq('id',song.id);if(error)throw error;const gone=await supabase.storage.from(SONG_BUCKET).remove([song.path]);if(gone.error)throw gone.error;}
// The next song, going one way or the other. Shuffle never plays the same one twice in a row.
export function nextSong(list,current,way,{shuffle=false,random=Math.random}={}){
 if(!list.length)return null;const at=list.findIndex(song=>song.id===current?.id);
 if(shuffle&&way>0&&list.length>1){const others=list.filter(song=>song.id!==current?.id);return others[Math.min(others.length-1,Math.floor(random()*others.length))];}
 return list[at<0?0:(at+way+list.length)%list.length];
}
export const clock=seconds=>Number.isFinite(seconds)?Math.floor(seconds/60)+':'+String(Math.floor(seconds%60)).padStart(2,'0'):'0:00';
