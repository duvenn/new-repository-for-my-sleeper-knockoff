// Tonight's list: three small things to do in the Vault, new every day. All three done is a free pack.
import {dayOf} from './vaultSystems.js';
const seeded=n=>{let h=(n*2654435761)>>>0;return()=>{h=Math.imul(h^h>>>15,2246822507)>>>0;h=(h^h>>>13)>>>0;return h/4294967296;};};
// [what it counts, how many, credits, what it says]
const POOL=[['wins',2,500,'Win 2 games'],['games',3,350,'Play 3 games'],['threes',6,400,'Make 6 threes'],['pts',60,400,'Score 60 points'],['reb',20,350,'Grab 20 rebounds'],['ast',12,400,'Get 12 assists'],['stops',6,450,'Get 6 steals or blocks'],['dunks',3,350,'Throw down 3 dunks'],['packs',3,300,'Open 3 packs'],['climb',1,500,'Clear a floor of The Climb'],['contest',12,400,'Score 12 in the three-point contest'],['night',1,700,'Finish a One Night game'],['ft',4,300,'Make 4 free throws'],['trade',1,300,'Make a trade']];
export const DAILY_PACK='startingfive';
export function dailyList(now=Date.now()){
 const random=seeded(dayOf(now)+77),pool=[...POOL],out=[];while(out.length<3)out.push(...pool.splice(Math.floor(random()*pool.length),1));
 return out.map(([stat,need,credits,text])=>({id:stat,stat,need,credits,text}));
}
export const blankDaily=(now=Date.now())=>({day:dayOf(now),count:{},paid:[]});
export const freshDaily=(daily,now=Date.now())=>daily?.day===dayOf(now)?daily:blankDaily(now);
// Adds what just happened: {wins:1, threes:4}. Only what is on tonight's list is kept. The three-point contest goes by
// your best round, everything else adds up.
export function addDaily(daily,done,now=Date.now()){
 const next=freshDaily(daily,now),list=dailyList(now),count={...next.count};for(const item of list)if(done[item.stat])count[item.stat]=Math.min(item.need,item.stat==='contest'?Math.max(count.contest||0,done.contest):(count[item.stat]||0)+done[item.stat]);return {...next,count};
}
export const dailyReady=(daily,item)=>(daily.count[item.id]||0)>=item.need&&!daily.paid.includes(item.id);
