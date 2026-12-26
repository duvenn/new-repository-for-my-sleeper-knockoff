// A made-up league of 480 players, the same every run, shaped like the live player pool.
import {CODES,seeded} from '../src/lib/gm/league.js';
export function fakePool(){
 const random=seeded('pool'),out=[];
 CODES.forEach((team,t)=>{for(let i=0;i<16;i++){const level=Math.max(0,1-i/13)*(.72+((t*7)%30)/100)+random()*.12,position=['PG','SG','SF','PF','C'][i%5],big=position==='C'||position==='PF';
  out.push({id:'p'+t+'-'+i,name:'Player '+team+' '+i,team,position,overall:70+Math.round(level*22),headshotUrl:null,injuryStatus:'Healthy',stats:{age:19+Math.floor(random()*17),gamesPlayed:60,minutes:10+level*26,ppg:3+level*24,rpg:(big?4:2)+level*(big?7:3),apg:(position==='PG'?3:1)+level*4,spg:.4+level,bpg:big?.4+level:.2,threePct:.3+random()*.1,fgPct:.42+random()*.12,ftPct:.75}});}});
 return out;
}
