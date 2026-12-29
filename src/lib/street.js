// People from Road to the Ring as they are out on the boardwalk: what everybody else needs to know to see your player and
// play with him, and the regulars who fill a side when there aren't enough of you. Whatever comes from another device is
// cleaned here before anything uses it.
import {cleanLook,randomLook} from './playerLook.js';
import {cleanDesign,cleanWear} from './wear.js';
const SKILLS=['finish','mid','three','handle','pass','steal','block','rebound','defense','speed'],SPOTS=['PG','SG','SF','PF','C'],{max,min,round}=Math,num=(v,a,b,d)=>{const n=Number(v);return Number.isFinite(n)?max(a,min(b,n)):d;};
export function cleanOwn(raw){
 const pos=SPOTS.includes(raw?.pos)?raw.pos:'SF';return {pos,nm:String(raw?.nm??'').slice(0,24)||'Player',num:round(num(raw?.num,0,99,0)),sk:SKILLS.map((_,i)=>round(num(raw?.sk?.[i],25,99,70))),look:{...cleanLook(raw?.look),tall:num(raw?.look?.tall,.8,1.14,.98),wide:num(raw?.look?.wide,-.03,.07,0)}};
}
// Everything but the scan of your face, which never leaves your device.
export const ownOf=(card)=>{const {face,...look}=card.look||{};return cleanOwn({pos:card.player.position,nm:card.player.name,num:card.player.number,sk:SKILLS.map(key=>card.skills?.[key]),look});};
export function cardOf(info){
 const own=cleanOwn(info?.own),design=info?.k&&typeof info.k==='object'?cleanDesign(info.k):null;
 return {id:'r-'+own.nm+own.num,v:'r-'+own.nm+own.num,ovr:round(num(info?.o,40,99,70)),skills:Object.fromEntries(SKILLS.map((key,i)=>[key,own.sk[i]])),photo:null,look:own.look,wear:info?.w?cleanWear(info.w):null,design,player:{id:'r-'+own.nm+own.num,name:own.nm,position:own.pos,number:own.num,team:null,season:0,stats:{}}};
}
const NAMES=['Slim','Deuce','Tray','Moss','Rell','Juice','Bones','Dot','Fitz','Marlo','Quan','Smoke','Tico','Zeke','Rico','Pops','Doc','Lefty','Tank','Hops','Cheddar','Skip','Coop','Jet','Wes','Nine','Ghost','Uncle Ray','Biscuit','Switch'];
// How each spot's game leans, on top of how good he is.
const LEAN={PG:[-2,2,3,7,7,3,-12,-14,0,6],SG:[1,3,5,3,1,2,-9,-10,1,4],SF:[2,1,1,0,-1,1,-3,-2,2,1],PF:[4,-2,-6,-8,-4,-2,5,7,2,-3],C:[6,-6,-16,-14,-6,-5,10,12,3,-8]};
export function streetPlayer(rating,slot='SF',used=new Set(),random=Math.random){
 const open=NAMES.filter(name=>!used.has(name)),name=(open.length?open:NAMES)[Math.floor(random()*(open.length||NAMES.length))];used.add(name);const o=round(num(rating+(random()-.5)*5,58,96,74)),look=randomLook(random),tall={PG:.93,SG:.96,SF:1,PF:1.03,C:1.07}[slot]+(random()-.5)*.03;
 return {n:name,o,own:cleanOwn({pos:slot,nm:name,num:Math.floor(random()*56),sk:LEAN[slot].map(k=>o+k+(random()-.5)*7),look:{...look,tall,wide:slot==='C'?.03*random():0}})};
}
export {SKILLS as STREET_SKILLS};
