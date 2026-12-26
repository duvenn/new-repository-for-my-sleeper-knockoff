import React,{useEffect,useState} from 'react';
const initials=value=>String(value||'NBA').split(/\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase();
export default function PlayerAvatar({player,name,size=38}) {
 const playerName=name||player?.name||player?.full_name||'NBA Player';
 const espnId=player?.espnId||player?.espn_id||null;
 const providerHeadshot=player?.headshotUrl||player?.headshot_url||null;
 const espnFallback=espnId?('https://a.espncdn.com/i/headshots/nba/players/full/'+encodeURIComponent(String(espnId))+'.png'):null;
 const preferred=providerHeadshot||espnFallback;
 const [src,setSrc]=useState(preferred),[fallbackUsed,setFallbackUsed]=useState(false),[failed,setFailed]=useState(false);
 useEffect(()=>{setSrc(preferred);setFallbackUsed(false);setFailed(false);},[preferred]);
 function imageFailed(){if(!fallbackUsed&&espnFallback&&src!==espnFallback){setFallbackUsed(true);setSrc(espnFallback);return;}setFailed(true);}
 return <span className="player-avatar-photo" style={{width:size,height:size}} aria-label={playerName}>{src&&!failed?<img src={src} alt={playerName} loading="lazy" decoding="async" onError={imageFailed}/>:<span>{initials(playerName)}</span>}</span>;
}
