import React,{useEffect,useState} from 'react';
import {Check,ExternalLink,Headphones,Music2,Pause,Play,Plus,Radio,Search,Trash2,Volume2,X} from 'lucide-react';

const STORAGE_KEY='courtside-radio-clean-queue-v1';
export const SOUNDTRACK_ARTISTS=[
 {name:'Denzel Curry',lane:'Mainstream',tag:'High energy'},
 {name:'Osamason',lane:'Mainstream',tag:'Rage'},
 {name:'Ken Carson',lane:'Mainstream',tag:'Rage'},
 {name:'Drake',lane:'Mainstream',tag:'Main rotation'},
 {name:'Don Toliver',lane:'Mainstream',tag:'Melodic'},
 {name:'Future',lane:'Mainstream',tag:'Prime Future'},
 {name:'Travis Scott',lane:'Mainstream',tag:'Arena energy'},
 {name:'Tana',lane:'Underground',tag:'Underground'},
 {name:'Che',lane:'Underground',tag:'Underground'},
 {name:'Yeat',lane:'Underground',tag:'Rage'},
 {name:'Slayr',lane:'Underground',tag:'Underground'},
 {name:'PradaBagShawty',lane:'Underground',tag:'Underground'},
];

export function parseMusicEmbed(input){
 let url;
 try{url=new URL(String(input||'').trim());}catch{return null;}
 const host=url.hostname.toLowerCase().replace(/^www\./,'');
 if(host==='open.spotify.com'){
  const parts=url.pathname.split('/').filter(Boolean);
  const resourceIndex=parts.findIndex(x=>['track','album','playlist','episode'].includes(x));
  if(resourceIndex<0||!parts[resourceIndex+1])return null;
  const type=parts[resourceIndex],id=parts[resourceIndex+1];
  if(!/^[A-Za-z0-9]{10,40}$/.test(id))return null;
  return {provider:'Spotify',kind:type,embedUrl:'https://open.spotify.com/embed/'+type+'/'+id+'?utm_source=generator&theme=0',height:type==='track'||type==='episode'?152:352,canonicalUrl:'https://open.spotify.com/'+type+'/'+id};
 }
 if(['youtube.com','m.youtube.com','music.youtube.com','youtube-nocookie.com'].includes(host)||host==='youtu.be'){
  const list=url.searchParams.get('list');
  const video=url.searchParams.get('v')||(host==='youtu.be'?url.pathname.split('/').filter(Boolean)[0]:url.pathname.match(/\/(?:embed|shorts)\/([A-Za-z0-9_-]{11})/)?.[1]);
  if(list&&/^[A-Za-z0-9_-]{10,100}$/.test(list)){
   return {provider:'YouTube',kind:'playlist',embedUrl:'https://www.youtube-nocookie.com/embed/videoseries?list='+encodeURIComponent(list)+'&playsinline=1&rel=0',height:230,canonicalUrl:'https://www.youtube.com/playlist?list='+encodeURIComponent(list)};
  }
  if(video&&/^[A-Za-z0-9_-]{11}$/.test(video)){
   return {provider:'YouTube',kind:'video',embedUrl:'https://www.youtube-nocookie.com/embed/'+video+'?playsinline=1&rel=0',height:220,canonicalUrl:'https://www.youtube.com/watch?v='+video};
  }
 }
 return null;
}
function readSaved(){
 try{const rows=JSON.parse(localStorage.getItem(STORAGE_KEY)||'[]');return Array.isArray(rows)?rows.filter(x=>x&&x.embedUrl&&x.cleanConfirmed):[];}catch{return [];}
}
function searchHref(name,provider){
 const q=encodeURIComponent(name+' clean version radio edit');
 return provider==='Spotify'?'https://open.spotify.com/search/'+q:'https://music.youtube.com/search?q='+q;
}

export function SoundtrackPage({onPlay,nowPlaying}){
 const [lane,setLane]=useState('All'),[query,setQuery]=useState(''),[queue,setQueue]=useState(readSaved);
 const [title,setTitle]=useState(''),[artist,setArtist]=useState(''),[url,setUrl]=useState(''),[confirmed,setConfirmed]=useState(false),[error,setError]=useState('');
 useEffect(()=>{try{localStorage.setItem(STORAGE_KEY,JSON.stringify(queue));}catch{}},[queue]);
 const artists=SOUNDTRACK_ARTISTS.filter(a=>(lane==='All'||a.lane===lane)&&a.name.toLowerCase().includes(query.toLowerCase()));
 const tracks=queue.filter(t=>(lane==='All'||SOUNDTRACK_ARTISTS.find(a=>a.name===t.artist)?.lane===lane)&&(!query||(t.title+' '+t.artist).toLowerCase().includes(query.toLowerCase())));
 function addTrack(e){
  e.preventDefault();setError('');
  const parsed=parseMusicEmbed(url);
  if(!parsed){setError('Paste a Spotify track/album/playlist link or a YouTube video/playlist link.');return;}
  if(!confirmed){setError('Confirm that this exact version or every item in the playlist is clean before adding it.');return;}
  const item={id:crypto.randomUUID?.()||String(Date.now()),title:title.trim()||'Untitled clean edit',artist:artist.trim()||'Unknown artist',...parsed,cleanConfirmed:true,addedAt:new Date().toISOString()};
  setQueue(current=>[item,...current.filter(x=>x.canonicalUrl!==item.canonicalUrl)]);
  setTitle('');setArtist('');setUrl('');setConfirmed(false);
  onPlay(item);
 }
 return <>
  <div className="soundtrack-heading"><div><div className="eyebrow">COURTSIDE AUDIO</div><h1>Courtside Radio</h1><p>Play clean versions inside the site with official Spotify or YouTube embeds.</p></div><span className="soundtrack-status"><i/> CLEAN-ONLY QUEUE</span></div>
  <section className="soundtrack-hero">
   <div className="soundtrack-hero-copy"><div className="soundtrack-kicker"><Radio size={14}/> THE COURTSIDE ROTATION</div><h2>Warmups to<br/><em>fourth quarter.</em></h2><p>Pick your lane, add a clean edit, and keep the player open while you manage your league.</p><div className="soundtrack-controls"><span><Volume2 size={15}/> IN-PAGE PLAYER</span><span><Check size={14}/> CLEAN CONFIRMATION REQUIRED</span></div></div>
   <div className="soundtrack-disc"><div className="soundtrack-disc-inner"><Music2 size={28}/><b>CS</b><small>RADIO</small></div></div>
  </section>
  <section className="soundtrack-add panel">
   <div className="panel-heading"><div><div className="eyebrow">ADD A TRACK OR PLAYLIST</div><h3>Build your clean rotation</h3><small>Paste the share link from Spotify or YouTube. Playback opens here, not in another tab.</small></div><Headphones size={20}/></div>
   <form className="soundtrack-add-form" onSubmit={addTrack}>
    <label><span>TRACK / PLAYLIST NAME</span><input value={title} onChange={e=>setTitle(e.target.value)} placeholder="e.g. FE!N (Clean)" /></label>
    <label><span>ARTIST</span><input value={artist} onChange={e=>setArtist(e.target.value)} placeholder="e.g. Travis Scott"/></label>
    <label className="soundtrack-url"><span>SPOTIFY OR YOUTUBE SHARE LINK</span><input value={url} onChange={e=>setUrl(e.target.value)} placeholder="Paste a Spotify or YouTube link…" required/></label>
    <label className="soundtrack-confirm"><input type="checkbox" checked={confirmed} onChange={e=>setConfirmed(e.target.checked)}/><span>I checked this exact version is clean / radio edit. For a playlist, every track is clean.</span></label>
    {error&&<div className="form-error">{error}</div>}
    <button className="primary-button" disabled={!url.trim()||!confirmed}><Plus size={16}/> Add to clean queue</button>
   </form>
   <p className="soundtrack-legal">Courtside embeds the official provider player. It does not download, rehost, or strip audio from copyrighted songs. The clean label is your confirmation because the embed itself does not expose a reliable clean/explicit flag to Courtside.</p>
  </section>
  <div className="soundtrack-toolbar"><div className="soundtrack-tabs">{['All','Mainstream','Underground'].map(x=><button type="button" key={x} className={lane===x?'active':''} onClick={()=>setLane(x)}>{x}</button>)}</div><div className="search-box"><Search/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search artists or saved tracks…"/></div></div>
  <section className="soundtrack-section"><div className="soundtrack-section-heading"><div><div className="eyebrow">YOUR ARTIST MIX</div><h3>Artists in rotation</h3></div><span className="soundtrack-count">{artists.length} ARTISTS</span></div><div className="soundtrack-artists">{artists.map((a,i)=><div className="soundtrack-artist" key={a.name}><span className="soundtrack-artist-index">{String(i+1).padStart(2,'0')}</span><span><b>{a.name}</b><small>{a.tag} · {a.lane}</small></span><div className="soundtrack-artist-actions"><a href={searchHref(a.name,'Spotify')} target="_blank" rel="noreferrer" title="Find clean edit on Spotify"><ExternalLink size={13}/></a><a href={searchHref(a.name,'YouTube')} target="_blank" rel="noreferrer" title="Find clean edit on YouTube"><Headphones size={13}/></a></div></div>)}</div></section>
  <section className="soundtrack-section"><div className="soundtrack-section-heading"><div><div className="eyebrow">CLEAN QUEUE</div><h3>Saved audio</h3></div><span className="soundtrack-count">{tracks.length} SAVED</span></div>
   {tracks.length?<div className="soundtrack-tracks">{tracks.map((t,i)=><div className={'soundtrack-track '+(nowPlaying?.id===t.id?'playing':'')} key={t.id}><span className="soundtrack-track-number">{String(i+1).padStart(2,'0')}</span><span className="soundtrack-track-info"><b>{t.title}</b><small>{t.artist} · {t.provider} {t.kind}</small></span><span className="clean-pill"><Check size={12}/> CONFIRMED CLEAN</span><button type="button" aria-label={'Play '+t.title} onClick={()=>onPlay(t)}>{nowPlaying?.id===t.id?<Volume2 size={16}/>:<Play size={16}/>}</button><button type="button" className="soundtrack-delete" aria-label={'Remove '+t.title} onClick={()=>setQueue(current=>current.filter(x=>x.id!==t.id))}><Trash2 size={14}/></button></div>)}</div>:<div className="soundtrack-empty"><Music2 size={25}/><b>No clean tracks saved yet</b><span>Paste a Spotify or YouTube link above after choosing a clean / radio edit.</span></div>}
  </section>
 </>;
}

export function MusicDock({track,onClose}){
 if(!track)return null;
 const isSpotify=track.provider==='Spotify';
 return <aside className={'music-dock '+(isSpotify?'spotify-dock':'youtube-dock')} aria-label="Courtside music player">
  <div className="music-dock-bar"><div className="music-dock-track"><span className="music-dock-icon"><Music2 size={15}/></span><span><b>{track.title}</b><small>{track.artist} · {track.provider} · clean confirmed</small></span></div><a href={track.canonicalUrl} target="_blank" rel="noreferrer">Open source <ExternalLink size={12}/></a><button onClick={onClose} aria-label="Close player"><X size={16}/></button></div>
  <div className="music-dock-embed" style={{height:isSpotify?track.height:220}}><iframe key={track.id} src={track.embedUrl} title={track.title+' by '+track.artist} allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" loading="eager" referrerPolicy="strict-origin-when-cross-origin" /></div>
 </aside>;
}
