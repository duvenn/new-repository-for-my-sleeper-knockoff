// Real teams from any season, put together from the card library: who played for them that year and how good they were.
import {POSITIONS,bestLineup,cardRating} from './myteamRules.js';
import {franchiseOf,seasonLabel,teamName} from './cardLibrary.js';
const known=new WeakMap();
const five=cards=>{
 const slots=bestLineup(cards),used=new Set(Object.values(slots)),out=POSITIONS.map(slot=>cards.find(card=>card.id===slots[slot])||null);
 return out.map(card=>card||(card=cards.find(c=>!used.has(c.id)),used.add(card.id),card));
};
// Minutes come from ratings: starters around 34, then a bench that gets shorter as it goes.
const BENCH=[.52,.42,.32,.22,.12];
export function teamFrom(cards,{key,name,code,season}){
 const sorted=[...cards].sort((a,b)=>cardRating(b)-cardRating(a)).slice(0,10),start=five(sorted),rest=sorted.filter(card=>!start.includes(card)).slice(0,5),list=[...start,...rest];
 return {key,name,code,season,cards:start.map(card=>({...card,share:rest.length?.7:1})),bench:rest.map((card,i)=>({...card,share:BENCH[i]})),rating:Math.round(start.reduce((n,c)=>n+cardRating(c),0)/5*(rest.length?.8:1)+(rest.length?rest.reduce((n,c)=>n+cardRating(c),0)/rest.length*.2:0)),star:list.reduce((a,b)=>cardRating(b)>cardRating(a)?b:a)};
}
export function seasonTeams(library){
 if(!library)return new Map();if(known.has(library))return known.get(library);
 const groups=new Map(),out=new Map();for(const card of library.list){if(card.night)continue;const key=card.player.team+'-'+card.player.season;if(!groups.has(key))groups.set(key,[]);groups.get(key).push(card);}
 for(const [key,cards] of groups){if(cards.length<6)continue;const {team,season}=cards[0].player;out.set(key,teamFrom(cards,{key,code:team,season,name:teamName(team)}));}
 known.set(library,out);return out;
}
export const teamTitle=team=>team.season?seasonLabel(team.season)+' '+team.name:team.name;
// A franchise's seasons, newest first, old cities included.
export const seasonsOf=(library,code)=>[...seasonTeams(library).values()].filter(team=>(franchiseOf(team.code)||team.code)===code).sort((a,b)=>b.season-a.season);
export const CLASSICS=[['CHI-1996','GSW-2017'],['BOS-1986','LAL-1987'],['MIA-2013','CLE-2016'],['LAL-2001','SAS-2014'],['DET-2004','BOS-2008'],['OKC-2012','DEN-2023'],['PHX-2005','SEA-1996'],['HOU-2018','DAL-2011'],['UTA-1998','IND-2000'],['PHI-1983','LAL-2020']];
// Two strong teams from different years that should be a real game.
export function shuffleTeams(library,random=Math.random){
 const list=[...seasonTeams(library).values()].filter(team=>team.rating>=82),a=list[Math.floor(random()*list.length)],near=list.filter(team=>team.code!==a.code&&Math.abs(team.rating-a.rating)<=2);return [a,near[Math.floor(random()*near.length)]||list[0]];
}
