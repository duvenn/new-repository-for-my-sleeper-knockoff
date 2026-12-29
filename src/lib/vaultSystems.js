// The systems around the cards: Court Time (cards level up by playing), Running Mates (real teammates help each other),
// Trade-Up (turn cards you don't use into one you will), this week's deals, and Sets.
// None of it changes a card's rating or rarity. Those are facts about the season.
import {PACK_TYPES,RARITIES,RARITY_ORDER,SERIES,cardRating,cardKey,rarityRank,sellCardValue} from './myteamRules.js';
import {franchiseOf,teamName} from './cardLibrary.js';
import {fameOf,pickKnown} from './fame.js';
import {NBA_TEAMS} from './mynba.js';

// ---- Court Time ------------------------------------------------------------------------------------------
export const XP_AT=[0,150,400,800,1500],MAX_LEVEL=XP_AT.length,MAX_REWARD='headliners';
export const PERKS={
 2:[{id:'shooter',name:'Shooter',text:'+3 from three, +2 midrange',boosts:{three:3,mid:2}},{id:'slasher',name:'Slasher',text:'+4 on drives',boosts:{drive:4}}],
 3:[{id:'floor',name:'Floor leader',text:'+4 passing, +3 handle',boosts:{pass:4,handle:3}},{id:'hustle',name:'Hustle',text:'+4 rebounding, +3 steals',boosts:{rebound:4,steal:3}}],
 4:[{id:'engine',name:'Engine',text:'+4 speed',boosts:{speed:4}},{id:'wall',name:'Wall',text:'+4 defense, +3 blocks',boosts:{defense:4,block:3}}],
};
export const levelFor=xp=>{let level=1;XP_AT.forEach((need,i)=>{if((Number(xp)||0)>=need)level=i+1;});return level;};
export const levelBar=xp=>{const value=Number(xp)||0,level=levelFor(value);if(level>=MAX_LEVEL)return {level,share:1,left:0};const from=XP_AT[level-1],to=XP_AT[level];return {level,share:(value-from)/(to-from),left:to-value};};
export const xpFor=(row,won)=>Math.round((30+(row.pts||0)*3+(row.reb||0)*3+(row.ast||0)*4+(row.stl||0)*5+(row.blk||0)*5)*(won?1.25:1));
export const perksFor=(xp,picks=[])=>Object.entries(PERKS).filter(([level])=>levelFor(xp)>=Number(level)).map(([level,pair])=>pair[picks[Number(level)-2]===1?1:0]);
const addUp=list=>{const out={};for(const boosts of list)for(const [key,value] of Object.entries(boosts))out[key]=(out[key]||0)+value;return out;};

// ---- Running Mates ---------------------------------------------------------------------------------------
const years=new WeakMap();
const rostersOf=(library,card)=>{let all=years.get(library);if(!all)years.set(library,all=new Map());const id=card.player.id;if(!all.has(id))all.set(id,new Set((library.people.get(String(id).slice(2))||[card]).map(c=>c.player.team+c.player.season)));return all.get(id);};
export const playedTogether=(library,a,b)=>{if(a.player.id===b.player.id)return 0;const theirs=rostersOf(library,b);let n=0;for(const key of rostersOf(library,a))if(theirs.has(key))n++;return n;};
export const MATE_BOOST={three:2,mid:2,drive:2,pass:2,defense:2},MATE_LIMIT=2;
// Every pair in a lineup that shared a real roster, and for how many seasons.
export function matesIn(library,cards){const out=[];if(!library)return out;for(let i=0;i<cards.length;i++)for(let j=i+1;j<cards.length;j++){const seasons=playedTogether(library,cards[i],cards[j]);if(seasons)out.push({a:cards[i],b:cards[j],seasons});}return out;}
// A lineup ready for the court, with what each card has earned.
export function readyLineup(library,cards,{xp={},perks={}}={}){
 const pairs=matesIn(library,cards);
 return cards.map(card=>{const links=Math.min(MATE_LIMIT,pairs.filter(pair=>pair.a===card||pair.b===card).length);return {...card,boosts:addUp([...perksFor(xp[card.v],perks[card.v]).map(perk=>perk.boosts),...Array(links).fill(MATE_BOOST)])};});
}

// ---- Trade-Up --------------------------------------------------------------------------------------------
export const TRADE_SIZE=5,TRADE_CHOICES=3;
export const TRADES=RARITY_ORDER.slice(0,-1).map((rarity,i)=>({id:'up-'+rarity.toLowerCase(),gets:RARITY_ORDER[i+1],needs:[{min:rarity,count:TRADE_SIZE}]}));
const seeded=text=>{let h=2166136261;for(const c of String(text))h=Math.imul(h^c.charCodeAt(0),16777619)>>>0;return ()=>{h=Math.imul(h^h>>>15,2246822507)>>>0;h=Math.imul(h^h>>>13,3266489909)>>>0;h=(h^h>>>16)>>>0;return h/4294967296;};};
// Weeks turn over on Monday at midnight, Eastern-ish (05:00 UTC).
const DAY=864e5,MONDAY=Date.UTC(2024,0,1,5);
export const weekOf=now=>Math.floor((Number(now)-MONDAY)/(7*DAY));
export const weekEnds=now=>MONDAY+(weekOf(now)+1)*7*DAY;
export const dayOf=now=>Math.floor((Number(now)-Date.UTC(2024,0,1,5))/DAY);
const SIZES=[{low:90,high:92,needs:[['COBALT',2],['JADE',3],['BRASS',3]]},{low:93,high:95,needs:[['VIOLET',2],['CRIMSON',3],['JADE',3]]},{low:97,high:99,needs:[['GLACIER',1],['MIDNIGHT',2],['VIOLET',3],['COBALT',3]]}];
// Three famous cards a week, each for a mix of cards. The last part of the mix has to come from his franchise.
export function dealsFor(library,now=Date.now()){
 const week=weekOf(now),random=seeded('deals'+week),used=new Set();
 return SIZES.map((size,i)=>{const faces=new Map();for(const card of library.list)if(card.ovr>=size.low&&card.ovr<=size.high&&!used.has(card.player.id)&&fameOf(library,card)>.55&&(!faces.has(card.player.id)||faces.get(card.player.id).ovr<card.ovr))faces.set(card.player.id,card);
  const card=faces.get(pickKnown(library,[...faces.keys()],faces,random()));used.add(card.player.id);const club=franchiseOf(card.player.team),real=NBA_TEAMS.some(([code])=>code===club);
  return {id:week+':'+i,card,needs:size.needs.map(([min,count],n)=>({min,count:real&&n===size.needs.length-1?1:count,...(real&&n===size.needs.length-1?{club}:{})}))};});
}
export const needText=need=>need.count+' '+(need.club?teamName(need.club)+' ':'')+RARITIES[need.min].name+(need.min===RARITY_ORDER.at(-1)?'':' or better');
// Fills a trade with the cards you'd miss least. Lineup, locked and foil cards are never offered.
export function fillTrade(cards,needs,{keep=new Set(),skip=new Set()}={}){
 const seen=new Set(),order=[...cards].sort((a,b)=>cardRating(b)-cardRating(a)),spare=new Set();for(const card of order){const key=cardKey(card);if(seen.has(key))spare.add(card.id);seen.add(key);}
 const free=cards.filter(card=>!keep.has(card.id)&&!skip.has(card.id)&&!card.series).sort((a,b)=>rarityRank(a.rarity)-rarityRank(b.rarity)||spare.has(b.id)-spare.has(a.id)||cardRating(a)-cardRating(b)),used=new Set(),out=needs.map(()=>[]);
 needs.map((need,i)=>({need,i})).sort((a,b)=>Boolean(b.need.club)-Boolean(a.need.club)||rarityRank(b.need.min)-rarityRank(a.need.min)).forEach(({need,i})=>{for(const card of free){if(out[i].length>=need.count)break;if(used.has(card.id)||rarityRank(card.rarity)<rarityRank(need.min)||need.club&&franchiseOf(card.player.team)!==need.club)continue;used.add(card.id);out[i].push(card);}});
 return {parts:out,cards:out.flat(),ready:out.every((list,i)=>list.length===needs[i].count),value:out.flat().reduce((sum,card)=>sum+sellCardValue(cardRating(card)),0)};
}
// Three different players of one rarity to choose from. Ones you don't have come first.
export function tradeChoices(library,rarity,{owned=new Set(),random=Math.random}={}){
 const faces=new Map(),fresh=new Map();for(const card of library.list)if(card.rarity===rarity){const list=faces.get(card.player.id)||[];list.push(card);faces.set(card.player.id,list);}
 for(const [id,list] of faces){const left=list.filter(card=>!owned.has(card.v));if(left.length)fresh.set(id,left);}
 const pool=fresh.size>=TRADE_CHOICES?fresh:faces,first=new Map([...pool].map(([id,list])=>[id,list[0]])),out=[];
 while(out.length<TRADE_CHOICES&&first.size){const id=pickKnown(library,[...first.keys()],first,random()),list=pool.get(id);out.push(list[Math.floor(random()*list.length)]);first.delete(id);}
 return out;
}

// ---- Sets ------------------------------------------------------------------------------------------------
const greats=new WeakMap();
// The ten best players a franchise ever had, by the best season they had there.
export function greatsOf(library,code){let all=greats.get(library);if(!all){all=new Map();const best=new Map();for(const card of library.list){if(card.night)continue;const key=franchiseOf(card.player.team)+'|'+card.player.id;if(!best.has(key)||best.get(key).ovr<card.ovr)best.set(key,card);}for(const card of best.values()){const club=franchiseOf(card.player.team);if(!all.has(club))all.set(club,[]);all.get(club).push(card);}for(const [club,list] of all)all.set(club,list.sort((a,b)=>b.ovr-a.ovr||fameOf(library,b)-fameOf(library,a)).slice(0,10));greats.set(library,all);}return all.get(code)||[];}
const spread=(cards,key)=>new Set(cards.map(key).filter(value=>value!==null&&value!==undefined)).size;
const THEMES=[
 {id:'rainbow',name:'The rainbow',text:'Own a card of each rarity',steps:[[8,'startingfive'],[11,'headliners'],[14,'franchiseplayer']],count:cards=>spread(cards,c=>c.rarity)},
 {id:'nights',name:'One night only',text:'Own One Night cards, each made from one real game',steps:[[1,'lotterypick'],[3,'eclipse'],[8,'onenight']],count:cards=>spread(cards.filter(c=>c.type==='NIGHT'),c=>c.v)},
 {id:'league',name:'Around the league',text:'Own a card from each franchise',steps:[[10,'startingfive'],[20,'primes'],[30,'lotterypick']],count:cards=>spread(cards,c=>{const code=franchiseOf(c.player.team);return NBA_TEAMS.some(([id])=>id===code)?code:null;})},
 {id:'decades',name:'Every decade',text:'Own a card from each decade since the fifties',steps:[[4,'startingfive'],[6,'icons'],[8,'lotterypick']],count:cards=>spread(cards,c=>Math.floor(c.player.season/10))},
 {id:'mvps',name:'MVP club',text:'Own cards from different MVP seasons',steps:[[1,'headliners'],[3,'lotterypick'],[6,'franchiseplayer']],count:cards=>spread(cards.filter(c=>c.type==='MVP'),c=>c.v)},
 {id:'foils',name:'All shiny',text:'Own each of the seven foils',steps:[[3,'startingfive'],[5,'headliners'],[7,'lotterypick']],count:cards=>spread(cards.filter(c=>SERIES[c.series]),c=>c.series)},
 {id:'rookies',name:'Day ones',text:'Own rookie cards of different players',steps:[[8,'rookies'],[16,'draftnight'],[30,'lotterypick']],count:cards=>spread(cards.filter(c=>c.type==='ROOKIE'),c=>c.player.id)},
];
export function setsFor(library,cards){
 const have=new Set(cards.map(card=>card.player.id+'|'+franchiseOf(card.player.team)));
 return [...THEMES.map(({count,...set})=>({...set,kind:'theme',have:count(cards),of:set.steps.at(-1)[0]})),
  ...NBA_TEAMS.map(([code,name])=>{const list=greatsOf(library,code).map(card=>({card,have:have.has(card.player.id+'|'+code)}));return {id:'team-'+code,code,kind:'team',name:name.replace(/^LA /,''),text:'The ten best to play there. Any of their seasons with the team counts.',list,steps:[[3,'team'+code.toLowerCase()],[6,'headliners'],[10,'franchiseplayer']],have:list.filter(row=>row.have).length,of:10};})];
}
// How many rewards of a set are waiting, given how many were taken already.
export const setReady=(set,taken=0)=>set.steps.filter(([need])=>set.have>=need).length>taken;

// ---- deal of the day ---------------------------------------------------------------------------------------
export const DEAL_OFF=.25;
export const dealOfDay=(now=Date.now())=>{const list=Object.values(PACK_TYPES).filter(pack=>pack.cost>=1400&&pack.cost<=9000&&pack.group!=='season');return list[Math.floor(seeded('day'+dayOf(now))()*list.length)].id;};
