// The soundtrack everyone hears. A developer pastes one SoundCloud playlist and SoundCloud's own player streams it to
// each person, so the artists get their plays and no song is ever copied or hosted here.
const API='https://w.soundcloud.com/player/api.js';
export const SOUND_URL=/^https:\/\/api\.soundcloud\.com\/(playlists|tracks)\/[A-Za-z0-9%:]{1,80}(\?secret_token=s-[A-Za-z0-9]{1,40})?$/;
export const looksLikeSoundCloud=text=>{try{const url=new URL(String(text).trim());return url.protocol==='https:'&&/(^|\.)soundcloud\.com$/.test(url.hostname);}catch{return false;}};
// SoundCloud's answer holds the real address of the playlist inside its embed code.
export function soundFrom(answer){
 const src=/src="([^"]+)"/.exec(answer?.html||'')?.[1];if(!src)return null;
 try{const inner=new URL(src.replace(/&amp;/g,'&')).searchParams.get('url'),url=new URL(inner),token=url.searchParams.get('secret_token'),clean='https://api.soundcloud.com'+url.pathname+(token?'?secret_token='+token:'');return SOUND_URL.test(clean)?{url:clean,title:String(answer.title||'Soundtrack').slice(0,120)}:null;}catch{return null;}
}
export async function resolveSoundtrack(text){
 if(!looksLikeSoundCloud(text))throw new Error('Paste a link from SoundCloud.');
 let response;try{response=await fetch('https://soundcloud.com/oembed?'+new URLSearchParams({format:'json',url:String(text).trim()}));}catch{throw new Error('SoundCloud could not be reached. Try again.');}
 if(!response.ok)throw new Error(response.status===403||response.status===404?'SoundCloud says that link is private or gone. Make the playlist public and try again.':'SoundCloud could not read that link.');
 const found=soundFrom(await response.json().catch(()=>null));if(!found)throw new Error('That link is not a playlist or a song.');return found;
}
export const playerSrc=url=>'https://w.soundcloud.com/player/?'+new URLSearchParams({url,color:'#e5484d',auto_play:'false',hide_related:'true',show_comments:'false',show_user:'true',show_reposts:'false',show_teaser:'false',visual:'false',sharing:'false',buying:'false',download:'false',single_active:'false'});
let api=null;
export const loadPlayer=()=>api??=new Promise((resolve,reject)=>{if(window.SC?.Widget){resolve(window.SC);return;}const script=document.createElement('script');script.src=API;script.async=true;script.onload=()=>window.SC?.Widget?resolve(window.SC):reject(new Error('player'));script.onerror=()=>{api=null;script.remove();reject(new Error('player'));};document.head.append(script);});
