import React,{useMemo,useState} from 'react';
import {ChevronRight,Coins,GraduationCap,Star,Wand2,Wifi,X} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import {CardPhoto,PlayerCard} from '../MyTeamCards.jsx';
import {LiveGames} from '../VaultOnline.jsx';
import {FLOORS} from '../../lib/myteamGame.js';
import {TEAM_COLORS} from '../../lib/teamColors.js';
import {NIGHT_GAMES,STAR_LEVELS,needLine,nightCardId} from '../../lib/nightGames.js';
import {seasonTeams} from '../../lib/seasonTeams.js';
import {seasonLabel,teamName} from '../../lib/cardLibrary.js';
import {quarterName,gameClock} from '../ScoreBug.jsx';

export const Stars=({have,size=16})=><i className="vn-stars" aria-label={have+' of 3 stars'}>{[1,2,3].map(n=><Star key={n} size={size} className={have>=n?'on':''}/>)}</i>;
const sides=game=>[game.team,game.foe].map(key=>{const [code,season]=key.split('-');return {code,season:Number(season)};});
// The story, the two real teams, and what you have to do.
export function NightSheet({game,library,have,owned,photoFor,credit=1,onPlay,onClose}){
 const card=library.byId.get(nightCardId(game)),teams=sides(game),all=seasonTeams(library),five=key=>(all.get(key)?.cards||[]).slice().sort((a,b)=>b.ovr-a.ovr);
 return <Overlay className="ui-sheet-layer ui-purple" onClose={onClose} closeOnBackdrop label={game.name}><section className="ui-sheet vn"><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button>
  <div className="vn-top"><PlayerCard card={card} photo={photoFor(card)} as="div"/><div><small>{card.night.date}</small><h2>{game.name}</h2><Stars have={have} size={20}/><p>{card.night.text}</p></div></div>
  <div className="vn-board">{teams.map(({code,season},i)=><div key={code+i} style={{'--main':TEAM_COLORS[code]?.[0]}}><small>{seasonLabel(season)}</small><b>{teamName(code)}</b><strong>{i?game.cpu:game.you}</strong></div>)}<span><small>{quarterName(game.q)}</small><b>{gameClock(game.left)}</b></span></div>
  <p className="vn-need"><b>{needLine(game)}</b> {game.text}</p>
  <div className="vn-fives">{[game.team,game.foe].map(key=><span key={key}>{five(key).map(c=><CardPhoto key={c.id} url={c.player.headshotUrl} name={c.player.name}/>)}</span>)}</div>
  <div className="vp-levels">{STAR_LEVELS.map(level=><button type="button" key={level.stars} className={have>=level.stars?'done':''} onClick={()=>onPlay(game,level)}><b>{level.name}</b><Stars have={level.stars} size={14}/><strong>{have>=level.stars?'Done':<><Coins size={15}/>{(level.credits*credit).toLocaleString()}</>}</strong></button>)}</div>
  <p className="vp-small">{owned?'You have this card.':have>=3?'Finished.':'Beat it on Legend and the '+card.ovr+' '+card.player.name+' is yours.'}</p></section></Overlay>;
}
export default function VaultPlay({save,library,photoFor,supabase,userId,queue,lineupReady,isSyncing,credit,owned,onAutoPick,onOnline,onClimb,onPick,onExhibit,onContest,onNight,onLearn,onWatch,onPark}){
 const [shown,setShown]=useState(false),floor=FLOORS[save.climb.floor-1],won=NIGHT_GAMES.reduce((sum,game)=>sum+(save.stars[game.id]||0),0),nights=useMemo(()=>[...NIGHT_GAMES].sort((a,b)=>((save.stars[a.id]||0)>=3)-((save.stars[b.id]||0)>=3)),[save.stars]);
 return <div className="vp">
  {!lineupReady&&!isSyncing&&<button type="button" className="ui-btn vp-fix" onClick={onAutoPick}><Wand2 size={18}/> Build a five to play</button>}
  <button type="button" className="vp-mode park" onClick={onPark}><span><small>{save.park.streak>1?save.park.streak+' in a row on the main court':'Five courts, and somebody’s always got next'}</small><b>The park</b><em>Walk around, hold the court, meet other people</em></span></button>
  {library&&<section className="vp-nights"><header className="ui-head"><h2>One Night Only</h2><span><Star size={15} className="on"/> {won} of {NIGHT_GAMES.length*3}</span></header><p>Go back to the real moment and do it yourself.</p>
   <div className={shown?'vp-wall':'vp-reel'}>{nights.map(game=>{const card=library.byId.get(nightCardId(game));if(!card)return null;const [you]=sides(game);return <button type="button" key={game.id} style={{'--main':TEAM_COLORS[you.code]?.[0]}} className={'vp-night tier-'+card.rarity.toLowerCase()} onClick={()=>onNight(game)}><CardPhoto url={card.player.headshotUrl} name={card.player.name} width={350}/><span><small>{card.night.date.split(', ')[1]}</small><b>{game.name}</b><Stars have={save.stars[game.id]||0} size={13}/></span></button>;})}</div>
   <button type="button" className="vp-more" onClick={()=>setShown(on=>!on)}>{shown?'Show less':'See all '+NIGHT_GAMES.length}</button></section>}
  {supabase&&userId&&<button type="button" className="vp-mode online" disabled={!lineupReady} onClick={onOnline}><span><small>{queue.searching?queue.searching+(queue.searching===1?' player is':' players are')+' looking for a game':queue.playing?queue.playing+(queue.playing===1?' game':' games')+' being played':'Matched with whoever’s next'}</small><b>Play online</b><em>Full court against a real person, first to 15</em></span><i><Wifi size={26}/></i></button>}
  <button type="button" className="vp-mode climb" disabled={!lineupReady} onClick={onClimb}><span><small>{save.climb.lives} {save.climb.lives===1?'life':'lives'} left</small><b>The Climb</b><em>Floor {save.climb.floor} of 10, {floor.rating} OVR, {(floor.reward*credit).toLocaleString()} credits</em></span><ol aria-hidden="true">{FLOORS.map(row=><li key={row.floor} className={row.floor<save.climb.floor?'done':row.floor===save.climb.floor?'now':''}/>)}</ol></button>
  <div className="vp-pair"><button type="button" className="vp-mode five" disabled={!lineupReady} onClick={()=>onPick('quick')}><span><b>5 on 5</b><em>Four quarters or first to 15</em></span></button><button type="button" className="vp-mode three" disabled={!lineupReady} onClick={()=>onPick('triples')}><span><b>3 on 3</b><em>The cage. One basket, first to 21</em></span></button></div>
  <button type="button" className="vp-mode history" disabled={!library} onClick={onExhibit}><span><small>Play it or watch it</small><b>Any team, any season</b><em>The ’96 Bulls against the ’17 Warriors, or any two teams you want</em></span></button>
  <button type="button" className="vp-mode contest" disabled={isSyncing||!save.collection.length} onClick={onContest}><span><small>{save.contestBest?'Your best is '+save.contestBest+' of 40':'Five racks, two deep balls, 70 seconds'}</small><b>Three-point contest</b><em>Beat seven shooters. {(400*credit).toLocaleString()} credits for winning it</em></span></button>
  <button type="button" className="vp-learn" onClick={onLearn}><GraduationCap size={24}/><span><b>Learn the controls</b><small>A quick practice on the real court</small></span><ChevronRight size={20}/></button>
  <p className="vp-small">{save.record.wins}–{save.record.losses}{save.record.streak>1?', '+save.record.streak+' in a row':''}. Win streaks pay up to 50% more. {5-save.record.wins%5} more {5-save.record.wins%5===1?'win':'wins'} for a free In Their Prime pack.</p>
  {supabase&&userId&&<LiveGames supabase={supabase} userId={userId} onOpen={onWatch}/>}
 </div>;
}
