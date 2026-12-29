// Seasons in HardwoodVault. Each one runs six weeks and then the next one starts by itself: a new name, a new track of
// forty levels, and four new cards at the top of it. Everything you do in the Vault moves you along.
import {fameOf} from './fame.js';
export const SEASON_ONE=Date.UTC(2026,11,29,5),SEASON_DAYS=42,LEVELS_IN=40,LENGTH=SEASON_DAYS*864e5;
// name, the two colors it's drawn in, and what it says about itself.
export const THEMES=[['Opening Night','#ffcf5a','#7a2fd0','Where it all starts.'],['Cold Front','#8fe0ff','#1d4fa8','Nobody’s warm yet. Get warm.'],['Rivalry Week','#ff6b5e','#4a1030','Pick a side.'],['Long Shot','#7dffb2','#0f5a4a','It only has to go in once.'],['Heat Wave','#ff9a3c','#8a1c1c','Hot gym, hot hands.'],['Last Call','#d7b8ff','#2b1a5a','One more run before the lights go out.']];
export function seasonAt(now=Date.now()){const n=Math.max(1,1+Math.floor((now-SEASON_ONE)/LENGTH)),[name,main,deep,text]=THEMES[(n-1)%THEMES.length],ends=SEASON_ONE+n*LENGTH;return {n,name,main,deep,text,ends,days:Math.max(0,Math.ceil((ends-now)/864e5))};}
// XP from one level to the next. It climbs slowly, so a few games a day finishes the track.
export const needFor=level=>420+level*22;
export function progress(xp){let level=0,left=Math.max(0,xp);while(level<LEVELS_IN&&left>=needFor(level+1)){left-=needFor(level+1);level++;}return {level,have:left,need:level>=LEVELS_IN?0:needFor(level+1),part:level>=LEVELS_IN?1:left/needFor(level+1)};}
const CARD_AT={10:'MIDNIGHT',20:'AURORA',30:'LASTSHOT',40:'UNTOUCHABLE'},PACKS=['tipoff','startingfive','draftnight','headliners','primes'];
// What each level gives you: {credits}, {pack} or {card: rarity}.
export function rewardAt(level){if(CARD_AT[level])return {card:CARD_AT[level]};const step=level%5;if(step===1)return {credits:300+level*20};if(step===2)return {pack:level>20?'startingfive':'tipoff'};if(step===3)return {credits:500+level*25};if(step===4)return {pack:PACKS[1+Math.floor(level/14)]||'primes'};return {pack:level>=35?'franchiseplayer':level>=25?'lotterypick':level>=15?'primes':'headliners'};}
const seeded=n=>{let h=(n*2654435761)>>>0;return()=>{h=Math.imul(h^h>>>15,2246822507)>>>0;h=(h^h>>>13)>>>0;return h/4294967296;};};
// The four cards at the top of a season, the same for everybody: names people know, different every time.
export function headliners(library,n){const random=seeded(n*31+7),used=new Set(),out={};for(const [level,rarity] of Object.entries(CARD_AT).reverse()){const list=library.list.filter(card=>card.rarity===rarity&&!card.night&&!used.has(card.player.id)).sort((a,b)=>fameOf(library,b)-fameOf(library,a)).slice(0,24),card=list[Math.floor(random()*list.length)];if(card){used.add(card.player.id);out[level]=card;}}return out;}
export const blankSeason=(n=seasonAt().n)=>({n,xp:0,got:[]});
export const cleanSeason=raw=>raw&&Number.isInteger(raw.n)&&raw.n>0?{n:raw.n,xp:Math.max(0,Math.min(1e7,Math.floor(Number(raw.xp)||0))),got:Array.isArray(raw.got)?[...new Set(raw.got.map(Number).filter(v=>v>=1&&v<=LEVELS_IN))]:[]}:blankSeason();
export const waitingLevels=season=>{const {level}=progress(season.xp);return Array.from({length:level},(_,i)=>i+1).filter(v=>!season.got.includes(v));};
// XP for a finished game, from how it went.
export const gameXp=(lines,won)=>Math.round(110+(won?140:0)+lines.reduce((sum,row)=>sum+(row?.pts||0)*1.4+(row?.reb||0)*2+(row?.ast||0)*2.5+((row?.stl||0)+(row?.blk||0))*5,0));
// Hands over what a list of levels gives. `make` turns a library card into one you own.
export function collect(save,levels,library,make){
 const cards=headliners(library,save.season.n),packs={...save.freePacks},won=[];let credits=save.credits;for(const level of levels){const r=rewardAt(level);if(r.credits)credits+=r.credits;else if(r.pack)packs[r.pack]=(packs[r.pack]||0)+1;else if(cards[level])won.push(make(cards[level]));}
 return {save:{...save,credits,freePacks:packs,collection:won.length?[...save.collection,...won]:save.collection,season:{...save.season,got:[...save.season.got,...levels]}},cards:won};
}
// A season ended while you were away: you get everything you had earned, and the new one starts from zero.
export function rollSeason(save,library,make,now=seasonAt()){if(save.season.n>=now.n)return null;const list=waitingLevels(save.season),out=list.length?collect(save,list,library,make):{save,cards:[]};return {save:{...out.save,season:blankSeason(now.n)},from:save.season.n,levels:list.length,cards:out.cards};}
