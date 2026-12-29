// How a player you make looks and moves. Used by Road to the Ring and by the players you make for MyFranchise.
// The face scan is kept apart (see ownFace.js): it never goes into a cloud save.
import {CUTS} from './looks.js';
import {BEARDS,BROWS,EYES} from './faceScan.js';
import {DUNKS,FORMS,HANDLES,PARTY} from './actors.js';
export {BEARDS,BROWS,CUTS,DUNKS,EYES,FORMS,HANDLES,PARTY};
export const SKINS=['#f0c8a6','#dca77d','#c68a5e','#a86f48','#8a5636','#6a3f27','#4d2c1c'],HAIRS=['#17110e','#3a2417','#6b4528','#b98a4a','#d9c7a3','#8d2f1c','#6d6d74','#e8e6e1','#4a6fd0','#c03a7a'];
export const GEAR=[['band','Headband'],['sleeve','Arm sleeve'],['wrist','Wristband'],['knee','Knee sleeve']];
const has=(list,id)=>list.some(row=>(Array.isArray(row)?row[0]:row.id)===id),int=(v,max,d)=>{const n=Math.round(Number(v));return Number.isFinite(n)?Math.max(0,Math.min(max,n)):d;},hex=(v,d)=>/^#[0-9a-f]{6}$/i.test(String(v))?String(v).toLowerCase():d;
export const STYLE={cut:'fade',beard:0,brows:1,eye:EYES[0],band:false,wrist:false,knee:false,sock:'#f4f2ee',jumper:'smooth',dunk:'one',party:'fist',handle:'simple'};
export function cleanStyle(raw){const r=raw&&typeof raw==='object'?raw:{};return {cut:has(CUTS,r.cut)?r.cut:STYLE.cut,beard:int(r.beard,BEARDS.length-1,0),brows:int(r.brows,BROWS.length-1,1),eye:hex(r.eye,STYLE.eye),band:Boolean(r.band),wrist:Boolean(r.wrist),knee:Boolean(r.knee),sock:hex(r.sock,STYLE.sock),jumper:has(FORMS,r.jumper)?r.jumper:STYLE.jumper,dunk:has(DUNKS,r.dunk)?r.dunk:STYLE.dunk,party:has(PARTY,r.party)?r.party:STYLE.party,handle:has(HANDLES,r.handle)?r.handle:STYLE.handle};}
export const cleanLook=raw=>({...cleanStyle(raw),skin:hex(raw?.skin,SKINS[3]),hair:hex(raw?.hair,HAIRS[0]),sleeve:Boolean(raw?.sleeve),hand:raw?.hand==='left'?'left':'right',shoe:hex(raw?.shoe,'#f4f2ee')});
// Somebody new, all of it picked at random.
export function randomLook(random=Math.random){const any=list=>list[Math.floor(random()*list.length)],id=row=>Array.isArray(row)?row[0]:row.id;return cleanLook({skin:any(SKINS),hair:any(HAIRS.slice(0,5)),cut:id(any(CUTS)),beard:Math.floor(random()*BEARDS.length),brows:Math.floor(random()*3),eye:any(EYES),band:random()<.25,sleeve:random()<.4,wrist:random()<.4,knee:random()<.25,jumper:id(any(FORMS)),dunk:id(any(DUNKS)),party:id(any(PARTY)),handle:id(any(HANDLES)),hand:random()<.14?'left':'right',shoe:any(['#f4f2ee','#17151c','#c0392b','#2c5f8a','#e6b422','#3f9e63'])});}
