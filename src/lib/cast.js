// Turns whoever a mode has (a franchise player, a pool player, your own guy) into what the 3D side dresses: a card and a kit.
import {kitFor,oneKit,wordOf} from './vaultKit.js';
import {TEAM_COLORS} from './teamColors.js';
import {topFive} from './faces.js';
import {dressed} from './ownFace.js';
import {readCachedMyNBAPlayerPool} from './mynbaPlayerPool.js';
export const asCard=p=>({v:'p'+(p.id??p.name),ovr:Number(p.overall??p.ovr)||null,player:{id:String(p.id??p.name),name:p.name,position:String(p.position||'SF').split(/[/,-]/)[0].trim(),team:p.team,season:Number(p.season)||2027,number:p.number??p.jersey,headshotUrl:p.headshotUrl||null},...(p.look?{look:dressed(p)}:{})});
export const teamKit=code=>TEAM_COLORS[code]?oneKit({code,word:wordOf(code)}):oneKit({colors:['#c41a30','#ffffff'],word:'COURTSIDE'});
// Everybody in his own team's uniform.
export const inOwn=people=>people.map(p=>{const card=asCard(p);return {card,kit:teamKit(card.player.team)};});
// Everybody in one team's uniform.
export const inTeam=(people,code)=>people.map(p=>({card:asCard({...p,team:code}),kit:teamKit(code)}));
export const fromCards=(cards,kit)=>cards.map(card=>({card,kit:kitFor(kit||'OWN',card)}));
// The five best players in the league right now, from what this device already knows.
export const bestFive=()=>{try{return topFive(readCachedMyNBAPlayerPool());}catch{return [];}};
