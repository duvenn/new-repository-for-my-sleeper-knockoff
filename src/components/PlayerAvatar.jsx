import React,{useState} from 'react';

const initials=value=>String(value||'NBA').split(/\\s+/).filter(Boolean).slice(0,2).map(part=>part[0]).join('').toUpperCase();

export default function PlayerAvatar({player,name,size=38}) {
 const [failed,setFailed]=useState(false);
 const playerName=name||player?.name||player?.full_name||'NBA Player';
 const espnId=player?.espnId||player?.espn_id||null;
 const providerHeadshot=player?.headshotUrl||player?.headshot_url||null;
 const src=providerHeadshot|| (espnId?('https://a.espncdn.com/i/headshots/nba/players/full/'+encodeURIComponent(String(espnId))+'.png'):null);
 return <span className="player-avatar-photo" style={{width:size,height:size}} aria-label={playerName}>
  {src&&!failed?<img src={src} alt={playerName} loading="lazy" onError={()=>setFailed(true)}/>:<span>{initials(playerName)}</span>}
 </span>;
}
