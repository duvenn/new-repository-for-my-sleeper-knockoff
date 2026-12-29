// HardwoodVault cards and packs. A card is one season of one player (see cardLibrary.js), so its rating, team and
// rarity are facts about the card and never roll. What a pack rolls is the rarity, and then which season you get.
import {NBA_TEAMS} from './mynba.js';
import {RARITIES,RARITY_ORDER,TOP_RATING,rarityBounds,rarityOf,rarityRank,sellCardValue} from './rarity.js';
import {franchiseOf} from './cardLibrary.js';
import {fameOf,pickKnown} from './fame.js';
export {RARITIES,RARITY_ORDER,rarityBounds,rarityOf,rarityRank,sellCardValue};
export const POSITIONS=['PG','SG','SF','PF','C'];
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export const cardRating=card=>{const own=Number(card?.ovr??card?.player?.overall);return Number.isFinite(own)&&own>0?clamp(Math.round(own),55,TOP_RATING):65;};

// Foils. A foil is a card with something extra that counts in games. Any Brass or better card can come out as one.
export const SERIES={
 frostbite:{id:'frostbite',name:'FROSTBITE',boost:{drive:3,mid:3,three:3},defense:2,text:'+3 on every shot and +2 on defense'},
 deeprange:{id:'deeprange',name:'DEEP RANGE',boost:{three:7},defense:0,text:'+7 from three'},
 rimrattler:{id:'rimrattler',name:'RIM RATTLER',boost:{drive:7},defense:0,text:'+7 on drives'},
 clamps:{id:'clamps',name:'CLAMPS',boost:{},defense:6,skill:{steal:4},text:'+6 on defense and +4 on steals'},
 general:{id:'general',name:'GENERAL',boost:{},defense:0,skill:{pass:8,handle:6},text:'+8 passing and +6 handle'},
 glass:{id:'glass',name:'GLASS EATER',boost:{drive:2},defense:0,skill:{rebound:9,block:4},text:'+9 rebounding and +4 on blocks'},
 burner:{id:'burner',name:'BURNER',boost:{drive:2},defense:0,skill:{speed:8},text:'+8 speed'},
};
export const SERIES_CHANCE=.12;

// ---- packs ---------------------------------------------------------------------------------------------
// Each row is how common the rarities are next to each other, from Blacktop up to Immortal. They're turned into
// percentages that add up to 100 here, so a row never has to.
const odds=(...list)=>{const sum=list.reduce((a,b)=>a+b,0);if(!sum)return Object.fromEntries(RARITY_ORDER.map(name=>[name,0]));const parts=RARITY_ORDER.map((_,i)=>Math.round((list[i]||0)/sum*100000)),big=parts.indexOf(Math.max(...parts));parts[big]+=100000-parts.reduce((a,b)=>a+b,0);return Object.fromEntries(RARITY_ORDER.map((name,i)=>[name,parts[i]/1000]));};
const from=(rarity,...list)=>odds(...Array(rarityRank(rarity)).fill(0),...list);
const MIX={
 low:odds(20,25,21,14,8.5,5.5,3,1.5,.8,.4,.2,.08,.02),mid:odds(0,22,24,20,13,9,5.5,3,1.8,.95,.5,.2,.05),high:odds(0,0,17,23,20,15.5,10.5,6.4,3.8,2.1,1.1,.45,.13,.02),chase:odds(0,0,0,0,19,23,20,15,11,6.5,3.4,1.5,.5,.08,.02),
 STEEL:from('STEEL',42,27,15,8,4.5,2,.9,.4,.15,.05),JADE:from('JADE',52,24,13,6,3,1.3,.5,.2,.07,.02),CRIMSON:from('CRIMSON',50,26,13,6.5,3,1.1,.4,.1,.01),VIOLET:from('VIOLET',50,25,14,7,3,.9,.25,.05,.01),MIDNIGHT:from('MIDNIGHT',52,26,13,6,2.4,.5,.09,.01),
 GLACIER:from('GLACIER',60,25,10,4,.8,.16,.04),AURORA:from('AURORA',72,24,3.2,.6,.15,.05),ECLIPSE:from('ECLIPSE',88,10,1.4,.5,.1),LASTSHOT:from('LASTSHOT',93,5,1.6,.4),CENTURY:from('CENTURY',80,16,4),
};
const S=key=>card=>Number(card.player.stats[key])||0,ppg=S('ppg'),rpg=S('rpg'),apg=S('apg'),threes=S('threes'),pct=S('threePct');
const years=(from,to)=>card=>card.player.season>=from&&card.player.season<=to;
const pack=(id,name,group,cost,count,mix,sure,description,extra={})=>[id,{id,name,group,cost,count,description,odds:MIX[mix],guarantee:{min:sure,odds:MIX[sure]},...extra}];
const honored=new Set(['MVP','ALLNBA','ALLSTAR']);
export const PACK_GROUPS=[['season','Holiday'],['pick','Pick one'],['teams','Teams'],['eras','Eras'],['types','Themes'],['store','Everyday'],['chase','Chase']];
export const PACK_TYPES=Object.fromEntries([
 pack('frostbite','FROSTBITE','season',3200,5,'high','CRIMSON','Five cards. The best one is always a Frostbite foil.',{series:{ids:['frostbite'],chance:.4,first:true},look:'snow'}),
 pack('christmasday','CHRISTMAS DAY','season',4800,7,'high','VIOLET','Seven cards from the players people unwrap on Christmas: 20 a night or better.',{only:card=>ppg(card)>=20||card.ovr<80,look:'gift'}),
 pack('newyearseve','NEW YEAR’S EVE','season',6500,6,'chase','MIDNIGHT','Six cards and no filler. Everything is Cobalt or better.',{look:'fireworks'}),
 ...NBA_TEAMS.map(([code,full])=>{const name=code==='POR'?'TRAIL BLAZERS':full.split(' ').pop().toUpperCase();return pack('team'+code.toLowerCase(),name,'teams',1500,5,'mid','CRIMSON','Five cards from every season of '+full+' history, old cities included.',{franchise:code,look:'team',only:card=>franchiseOf(card.player.team)===code});}),
 // Pick packs: every card is face up, and you keep the one you want.
 pack('draftnight','DRAFT NIGHT','pick',1600,5,'high','CRIMSON','Five cards on the board. Look at all of them, keep one.',{pick:true,look:'board'}),
 pack('lotterypick','LOTTERY PICK','pick',4600,4,'MIDNIGHT','MIDNIGHT','Four cards, all Midnight or better. Keep one.',{pick:true,look:'lottery'}),
 pack('franchiseplayer','FRANCHISE PLAYER','pick',9800,3,'GLACIER','GLACIER','Three cards, all Glacier or better. Keep the one you build around.',{pick:true,look:'throne'}),
 pack('era70s','BEFORE THE ARC','eras',1700,5,'mid','CRIMSON','Five cards from 1950 to 1979. No three-point line.',{only:years(1950,1979),look:'film'}),
 pack('era80s','SHOWTIME ERA','eras',1700,5,'mid','CRIMSON','Five cards from 1980 to 1989.',{only:years(1980,1989),look:'neon'}),
 pack('era90s','THE NINETIES','eras',1700,5,'mid','CRIMSON','Five cards from 1990 to 1999.',{only:years(1990,1999),look:'splash'}),
 pack('era00s','Y2K','eras',1700,5,'mid','CRIMSON','Five cards from 2000 to 2009.',{only:years(2000,2009),look:'chrome'}),
 pack('era10s','SPACE AND PACE','eras',1700,5,'mid','CRIMSON','Five cards from 2010 to 2019.',{only:years(2010,2019),look:'arc'}),
 pack('era20s','THE TWENTIES','eras',1700,5,'mid','CRIMSON','Five cards from 2020 to now.',{only:years(2020,2100),look:'grid'}),
 pack('headliners','HEADLINERS','types',3800,4,'high','VIOLET','Four cards and no strangers. Everybody in here is a name you know.',{only:(card,library)=>fameOf(library,card)>=.5,look:'marquee'}),
 pack('realteammates','REAL TEAMMATES','types',3000,3,'high','VIOLET','Three guys who shared a locker room that very season. They start with Running Mates boosts together.',{roster:true,look:'chalk'}),
 pack('icons','ICONS','types',4200,3,'high','MIDNIGHT','Three cards of the biggest names who’ve hung it up.',{only:(card,library)=>!library.active.has(card.player.id)&&fameOf(library,card)>=.5,look:'statue'}),
 pack('allstars','ALL-STAR WEEKEND','types',4400,4,'high','MIDNIGHT','Four cards from All-Star, All-NBA and MVP seasons.',{only:card=>honored.has(card.type),look:'star'}),
 pack('dowork','DO IT ALL','types',2600,3,'high','VIOLET','Three players who gave you 15, 6 and 6 a night.',{only:card=>ppg(card)>=15&&rpg(card)>=6&&apg(card)>=6,look:'orbit'}),
 pack('breakouts','BREAKOUT YEAR','types',2200,4,'high','CRIMSON','Four cards from the season everything clicked.',{only:card=>card.type==='BREAKOUT',look:'burst'}),
 pack('today','RIGHT NOW','types',1500,5,'mid','CRIMSON','Five cards of this season’s players, rated on how they’re playing.',{only:card=>card.type==='CURRENT',look:'live'}),
 pack('rookies','ROOKIE YEAR','types',1400,5,'mid','JADE','Five first-season cards. Somebody in here turned into something.',{only:card=>card.type==='ROOKIE',look:'draft'}),
 pack('primes','IN THEIR PRIME','types',3400,4,'high','VIOLET','Four cards, each the best season that player ever had.',{only:card=>card.prime,look:'crown'}),
 pack('mvps','MVP SEASON','types',9000,1,'chase','GLACIER','One card from a season that won MVP.',{only:card=>card.type==='MVP',look:'trophy'}),
 pack('snipers','SNIPERS','types',2200,4,'mid','CRIMSON','Four shooters: two threes a game at 38% or better. The best one is a Deep Range foil.',{only:card=>threes(card)>=2&&pct(card)>=.38,series:{ids:['deeprange'],chance:.35,first:true},look:'target'}),
 pack('glasscleaners','GLASS CLEANERS','types',2200,4,'mid','CRIMSON','Four players who grabbed 10 a night. The best one is a Glass Eater foil.',{only:card=>rpg(card)>=10,series:{ids:['glass'],chance:.35,first:true},look:'glass'}),
 pack('dimes','DIME DROPPERS','types',2200,4,'mid','CRIMSON','Four players with 7 assists a night. The best one is a General foil.',{only:card=>apg(card)>=7,series:{ids:['general'],chance:.35,first:true},look:'lines'}),
 pack('buckets','25 A NIGHT','types',3600,3,'chase','MIDNIGHT','Three cards of players who averaged 25 or more.',{only:card=>ppg(card)>=25,look:'flame'}),
 pack('lockdown','LOCKDOWN','types',2600,3,'high','CRIMSON','Three stoppers: All-Defense, steals or blocks. The best one is a Clamps foil.',{only:card=>['LOCKDOWN','DEFENSE'].includes(card.type)||S('spg')(card)>=1.8||S('bpg')(card)>=2,series:{ids:['clamps'],chance:.35,first:true},look:'shield'}),
 pack('oldheads','OLD HEADS','types',1300,4,'mid','JADE','Four cards of players 35 and older who still had it.',{only:card=>card.type==='VETERAN',look:'wood'}),
 pack('warmup','WARM UP','store',350,3,'low','STEEL','Three cards for not much.',{look:'stripes'}),
 pack('tipoff','TIP OFF','store',800,5,'low','JADE','Five cards with a guaranteed Jade or better.',{look:'ball'}),
 pack('backcourt','BACKCOURT','store',950,4,'low','JADE','Four guards with a guaranteed Jade or better.',{positions:['PG','SG'],look:'bolt'}),
 pack('frontcourt','FRONTCOURT','store',950,4,'low','JADE','Four forwards and centers with a guaranteed Jade or better.',{positions:['SF','PF','C'],look:'block'}),
 pack('startingfive','STARTING FIVE','store',2400,5,'mid','CRIMSON','One card for every position.',{slots:POSITIONS,look:'five'}),
 pack('rubyrush','VIOLET RUSH','chase',2800,4,'high','VIOLET','Four cards with a guaranteed Violet or better.',{look:'violet'}),
 pack('diamondvault','GLACIER VAULT','chase',7000,4,'chase','GLACIER','Four cards, Cobalt or better, with a guaranteed Glacier or better.',{look:'vault'}),
 pack('galaxychase','AURORA CHASE','chase',12500,3,'chase','AURORA','Three cards with a guaranteed Aurora or better.',{look:'aurora'}),
 pack('eclipse','ECLIPSE','chase',18500,2,'AURORA','ECLIPSE','Two cards. One is a 97 or better, and the other is right behind it.',{look:'eclipse'}),
 pack('supernova','LAST SHOT','chase',27000,1,'chase','LASTSHOT','One card. Always a 99 or better.',{look:'horn'}),
 pack('onenight','ONE NIGHT ONLY','chase',48000,1,'chase','CENTURY','One card rated 100 or better, made from one real game people still talk about.',{only:card=>card.type==='NIGHT',look:'night'}),
]);
// Every tenth pack you open earns a free Aurora Chase.
export const METER_SIZE=10,METER_REWARD='galaxychase';

// Live event boost: Glacier and better are multiplied, and the extra comes out of the lowest tiers first, so the
// numbers always add up to 100.
const round=v=>Math.round(v*1000)/1000;
export function boostOdds(list,multiplier=1){
 const boost=clamp(Number(multiplier)||1,1,5),next={...list};if(boost===1)return next;const low=RARITY_ORDER.filter(name=>rarityRank(name)<rarityRank('GLACIER'));
 for(const tier of [...RARITY_ORDER].reverse().filter(name=>rarityRank(name)>=rarityRank('GLACIER'))){let extra=Math.min(low.reduce((sum,name)=>sum+next[name],0),(list[tier]||0)*(boost-1)),owed=extra;next[tier]=round((list[tier]||0)+extra);for(const name of low){const take=Math.min(owed,next[name]);next[name]=round(next[name]-take);owed-=take;}}
 return next;
}
export const packCostFor=(id,access='public')=>access==='developer'||access==='tester'?0:(PACK_TYPES[id]||PACK_TYPES.tipoff).cost;

// ---- opening one ------------------------------------------------------------------------------------------
const shelves=new WeakMap();
// The cards that can come out of a pack, sorted by rarity. Worked out once for each pack.
export function shelfOf(library,id){
 let known=shelves.get(library);if(!known)shelves.set(library,known=new Map());
 if(!known.has(id)){const config=PACK_TYPES[id]||PACK_TYPES.tipoff,shelf=Object.fromEntries(RARITY_ORDER.map(name=>[name,[]]));for(const card of library.list)if((!config.positions||config.positions.includes(card.player.position))&&(!config.only||config.only(card,library)))shelf[card.rarity].push(card);known.set(id,shelf);}
 return known.get(id);
}
// Who is on the front of the pack: the best card in it, never the same face twice in one row of the store.
const covers=new WeakMap();
export function packStar(library,id){
 if(!library)return null;let known=covers.get(library);if(!known)covers.set(library,known={});const group=PACK_TYPES[id]?.group;
 if(!known[id]){const taken=new Set();for(const config of Object.values(PACK_TYPES).filter(item=>item.group===group)){const shelf=shelfOf(library,config.id),best=[...RARITY_ORDER].reverse().flatMap(name=>shelf[name].length>400?[]:[...shelf[name]].sort((a,b)=>b.ovr-a.ovr||b.player.season-a.player.season));known[config.id]=best.find(card=>!taken.has(card.player.id))||best[0]||null;if(known[config.id])taken.add(known[config.id].player.id);}}
 return known[id]||null;
}
// Some packs have no cards at a rarity (no MVP was ever a Steel). That share moves down to the next rarity the pack
// does have, or up if there is nothing below, and the odds on screen are these real ones.
export function realOdds(library,id,which='odds',boost=1){
 const config=PACK_TYPES[id]||PACK_TYPES.tipoff,wanted=boostOdds(which==='odds'?config.odds:config.guarantee.odds,boost);if(!library)return wanted;
 const shelf=shelfOf(library,id),floor=which==='odds'?0:rarityRank(config.guarantee.min),out=odds(),has=i=>shelf[RARITY_ORDER[i]].length>0;
 RARITY_ORDER.forEach((name,i)=>{if(!wanted[name])return;let to=i;while(to>=floor&&!has(to))to--;if(to<floor){to=i;while(to<RARITY_ORDER.length&&!has(to))to++;}if(to<RARITY_ORDER.length)out[RARITY_ORDER[to]]=round(out[RARITY_ORDER[to]]+wanted[name]);});
 return out;
}
export function rollRarity(list,roll){let left=clamp(Number(roll)||0,0,.999999)*Object.values(list).reduce((a,b)=>a+b,0);for(const name of [...RARITY_ORDER].reverse()){left-=list[name]||0;if(left<0)return name;}return RARITY_ORDER.find(name=>list[name]>0)||'BLACKTOP';}
export const cardKey=card=>(card.v||card.id)+(card.series?':'+card.series:'');
// One star, then his real teammates from that same season, best known first in line.
function openRoster(library,shelf,sure,config,random,pull){
 const rarity=rollRarity(sure,random()),mates=star=>library.list.filter(card=>!card.night&&card.player.team===star.player.team&&card.player.season===star.player.season&&card.player.id!==star.player.id),pickFrom=list=>{const faces=new Map(list.map(card=>[card.player.id,card]));return faces.get(pickKnown(library,[...faces.keys()],faces,random()));};
 let star,crew=[];for(let i=0;i<12&&crew.length<config.count-1;i++){const who=pickFrom(shelf[rarity]),mine=shelf[rarity].filter(card=>card.player.id===who.player.id);star=mine[Math.min(mine.length-1,Math.floor(random()*mine.length))];crew=mates(star);}
 const out=[star];while(out.length<config.count&&crew.length){const next=pickFrom(crew);out.push(next);crew=crew.filter(card=>card!==next);}
 return out.map(pull);
}
// Draws a pack. `owned` holds the cardKey of every card already collected.
export function openVaultPack(library,id,{owned=new Set(),random=Math.random,boost=1}={}){
 const config=PACK_TYPES[id]||PACK_TYPES.tipoff,shelf=shelfOf(library,id),usual=realOdds(library,id,'odds',boost),sure=realOdds(library,id,'guarantee',boost),used=new Set(),seen=new Set(owned);
 const foil=(rarity,certain)=>{if(rarityRank(rarity)<2)return null;const rule=config.series;if(!certain&&random()>=(rule?.chance??SERIES_CHANCE))return null;const ids=rule?.ids||['deeprange','rimrattler','clamps','general','glass','burner'];return ids[Math.min(ids.length-1,Math.floor(random()*ids.length))];};
 const pull=(card,series)=>{const out={...card,...(series&&!card.night?{series}:{})},key=cardKey(out),isDuplicate=seen.has(key);seen.add(key);used.add(card.player.id);return {...out,isDuplicate};};
 if(config.roster)return openRoster(library,shelf,sure,config,random,(card)=>pull(card,foil(card.rarity,false)));
 return Array.from({length:config.count},(_,index)=>{
  const rolled=rarityRank(rollRarity(index?usual:sure,random())),slot=config.slots?.[index],order=[...RARITY_ORDER.slice(rolled),...RARITY_ORDER.slice(0,rolled).reverse()];
  for(const rarity of order){
   const free=shelf[rarity].filter(card=>!used.has(card.player.id)&&(!slot||card.player.position===slot));if(!free.length)continue;
   // Pick the player first, then the season, so somebody with twenty seasons isn't twenty times as likely. Well-known players come up more.
   const faces=new Map(free.map(card=>[card.player.id,card])),who=pickKnown(library,[...faces.keys()],faces,random()),mine=free.filter(card=>card.player.id===who),pick=mine[Math.min(mine.length-1,Math.floor(random()*mine.length))];
   return pull(pick,foil(rarity,!index&&config.series?.first));
  }
  return null;
 }).filter(Boolean);
}

// ---- lineups and selling --------------------------------------------------------------------------------
export function fitsPosition(player,slot){const position=String(player?.position||'').toUpperCase();return ({PG:['PG','G'],SG:['SG','G','PG'],SF:['SF','F','SG'],PF:['PF','F','C'],C:['C','PF']}[slot]||[slot]).includes(position);}
export function assignCardToLineup(lineup,cardId,slot){const next={...(lineup||{})};for(const key of Object.keys(next))if(next[key]===cardId)next[key]=null;next[slot]=cardId;return next;}
export const canSellCard=(cardId,lineup)=>!Object.values(lineup||{}).includes(cardId);
// The best lineup these cards can make. Never uses the same player twice, whatever the season.
export function bestLineup(cards){
 const personOf=card=>card.player.id;
 const options=POSITIONS.map(slot=>{const seen=new Set();return cards.filter(card=>fitsPosition(card.player,slot)).sort((a,b)=>cardRating(b)-cardRating(a)).filter(card=>!seen.has(personOf(card))&&seen.add(personOf(card))).slice(0,6);});
 let best={score:-1,cards:[]};
 const search=(index,picked,used,score)=>{
  if(index===POSITIONS.length){if(score>best.score)best={score,cards:picked};return;}
  for(const card of options[index])if(!used.has(personOf(card)))search(index+1,[...picked,card],new Set(used).add(personOf(card)),score+cardRating(card)+1000);
  search(index+1,[...picked,null],used,score);
 };
 search(0,[],new Set(),0);
 return Object.fromEntries(POSITIONS.map((slot,index)=>[slot,best.cards[index]?.id||null]).filter(([,id])=>id));
}
// The same player can't be in a lineup twice as two different seasons.
export const clashIn=(lineup,cards,card,slot)=>Object.entries(lineup||{}).some(([key,id])=>key!==slot&&id&&id!==card.id&&cards.find(item=>item.id===id)?.player.id===card.player.id);
// Cards an auto-sell would take. Lineup, locked, foil and Cobalt-or-better cards are never included.
export const AUTO_SELL_TIERS=['BLACKTOP','STEEL','BRASS','JADE'];
export function autoSellList(cards,lineup,locked=[],{tiers=['BLACKTOP','STEEL'],duplicatesOnly=false}={}){
 const kept=new Set(locked),allowed=tiers.filter(tier=>AUTO_SELL_TIERS.includes(tier)),counts=new Map(),free=card=>allowed.includes(card.rarity)&&!card.series&&!kept.has(card.id)&&canSellCard(card.id,lineup);
 if(!duplicatesOnly)return cards.filter(free);
 for(const card of cards)counts.set(cardKey(card),(counts.get(cardKey(card))||0)+1);
 return cards.filter(card=>{const key=cardKey(card);if(!free(card)||counts.get(key)<2)return false;counts.set(key,counts.get(key)-1);return true;});
}
