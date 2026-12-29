// How well known a player is, from 0 to 1, worked out from his own seasons: how good he got, how often he was honored,
// how he's playing today, and how recently people watched him. Packs use it so the names you know come up more.
const clamp=v=>Math.max(0,Math.min(1,v)),HONORS=new Set(['MVP','ALLNBA','ALLSTAR','DEFENSE','SIXTH']);
const known=new WeakMap();
export function fameOf(library,card){
 let all=known.get(library);if(!all)known.set(library,all=new Map());
 const id=card.player.id;let value=all.get(id);
 if(value===undefined){
  const seasons=(library.people.get(String(id).slice(2))||[card]).filter(c=>!c.night),best=Math.max(...seasons.map(c=>c.ovr)),last=Math.max(...seasons.map(c=>c.player.season)),today=seasons.find(c=>c.player.season===library.now);
  const peak=clamp((best-76)/20)**1.2,honors=clamp(seasons.filter(c=>HONORS.has(c.type)).length/5),now=today?clamp((today.ovr-70)/18):0,recent=clamp((last-1965)/45);
  value=clamp((.52*peak+.2*honors+.28*now)*(.45+.55*recent)+.06*recent);all.set(id,value);
 }
 return value;
}
// The weight a player has when a pack picks who you get. Nobody is ever impossible.
export const fameWeight=(library,card)=>.002+fameOf(library,card)**2.4;
// Picks one of a list of player ids. `cardFor` gives a card of that player.
export function pickKnown(library,ids,cardFor,roll){
 const weights=ids.map(id=>fameWeight(library,cardFor.get(id)));let left=Math.min(.999999,Math.max(0,roll))*weights.reduce((a,b)=>a+b,0);
 for(let i=0;i<ids.length;i++){left-=weights[i];if(left<0)return ids[i];}return ids.at(-1);
}
