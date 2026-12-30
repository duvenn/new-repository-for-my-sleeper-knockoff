// What you can wear out in the park and on the boardwalk, and the plate everybody sees next to your name. Everything here
// also arrives from other people's devices, so nothing is used before it has been cleaned.
import {COLLARS,LETTERS,PATTERNS,SIDES} from './kitArt.js';
const hexes=/^#[0-9a-f]{6}$/i,color=(v,d)=>hexes.test(String(v||''))?String(v):d,one=(list,v,d=list[0][0])=>list.some(row=>row[0]===v)?v:d;
export const FITS=[['kit','Uniform'],['tee','Tee and shorts'],['hoodie','Hoodie and shorts'],['warm','Warmups'],['suit','Suit']];
export const HATS=[['none','Nothing'],['beanie','Beanie'],['santa','Santa hat'],['elf','Elf hat'],['antlers','Antlers'],['phones','Headphones'],['crown','Crown']];
export const SHADES=['#f4f2ee','#17151c','#8a8f98','#b3121d','#d9572b','#e8b84c','#3f7d4a','#1fa3a3','#2c5f8a','#1f3fae','#6b3fb0','#c2417c'];
// [id, name, the level it opens at, the background].
export const PLATES=[
 ['street','Street',1,'linear-gradient(100deg,#2a2733,#4a4358)'],['ice','Ice',1,'linear-gradient(100deg,#0f4a63,#7fd3ea)'],['pine','Evergreen',1,'linear-gradient(100deg,#0f3a2a,#3f9c63)'],['candy','Candy cane',1,'repeating-linear-gradient(115deg,#c9253c 0 14px,#f4efe8 14px 28px)'],
 ['sunset','Sunset',2,'linear-gradient(100deg,#5a2a6b,#e8734a 60%,#f6c465)'],['deep','Deep water',2,'linear-gradient(100deg,#071a3a,#1f6fd0)'],['neon','Neon',3,'linear-gradient(100deg,#2a0b4a,#c2289a 55%,#28d6e8)'],['gold','Gold',4,'linear-gradient(100deg,#5e3f0c,#f0c04c 62%,#fff0b8)'],
 ['ember','Ember',5,'radial-gradient(circle at 78% 120%,#ffb347,#c8321c 46%,#2a0808)'],['galaxy','Galaxy',6,'radial-gradient(circle at 80% 20%,#8f6bff,transparent 46%),radial-gradient(circle at 20% 90%,#d63fb0,transparent 50%),#0b0820'],['holo','Holo',7,'linear-gradient(115deg,#ff9ad5,#ffe28a 26%,#8affc9 50%,#7fb8ff 74%,#d39aff)'],['crown','Untouchable',8,'conic-gradient(from 200deg at 74% 60%,#fff3c4,#e0a02c,#7a4c08,#ffe79a,#fff3c4)']];
export const plateOf=id=>PLATES.find(row=>row[0]===id)||PLATES[0];
export const WORDS=['Got next','Need one more','Run it back','Good game','You’re up','Happy holidays'];
export const blankWear=()=>({fit:'kit',top:'#17151c',bottom:'#17151c',trim:'#f4f2ee',shoe:null,hat:'none',hatColor:'#b3121d',sleeve:false,band:false,socks:false});
export const cleanWear=raw=>({fit:one(FITS,raw?.fit),top:color(raw?.top,'#17151c'),bottom:color(raw?.bottom,'#17151c'),trim:color(raw?.trim,'#f4f2ee'),shoe:raw?.shoe?color(raw.shoe,null):null,hat:one(HATS,raw?.hat),hatColor:color(raw?.hatColor,'#b3121d'),sleeve:Boolean(raw?.sleeve),band:Boolean(raw?.band),socks:Boolean(raw?.socks)});
export const cleanEmotes=raw=>{const list=(Array.isArray(raw)?raw:[]).map(v=>Math.floor(Number(v))).filter(v=>v>=0&&v<16);return [...new Set([...list,9,1,5,11])].slice(0,4);};
// A uniform somebody designed (see KitMaker.jsx). null when it isn't one.
export function cleanDesign(raw){
 if(!raw||typeof raw!=='object'||!hexes.test(String(raw.main||'')))return null;const main=color(raw.main,'#7a2fa8');
 return {main,trim:color(raw.trim,'#ffffff'),shorts:color(raw.shorts,main),ink:color(raw.ink,'#ffffff'),accent:raw.accent?color(raw.accent,null):null,edge:raw.edge?color(raw.edge,null):null,collar:one(COLLARS,raw.collar),side:one(SIDES,raw.side),pattern:one(PATTERNS,raw.pattern),letters:one(LETTERS,raw.letters),piping:Boolean(raw.piping),word:String(raw.word??'').replace(/[^\p{L}\p{N} .'&!-]/gu,'').slice(0,12)};
}
// The same thing in the words looks.js uses.
export const outfitOf=w=>w.fit==='kit'?null:w.fit==='tee'?{kind:'tee',shorts:true,top:w.top,bottom:w.bottom,shirt:w.trim}:w.fit==='hoodie'?{kind:'hoodie',shorts:true,top:w.top,bottom:w.bottom,shirt:w.trim}:w.fit==='suit'?{kind:'suit',top:w.top,bottom:w.bottom,shirt:'#f4f2ee',tie:w.trim}:{kind:'warm',top:w.top,bottom:w.bottom,shirt:w.trim};

// How somebody shows up in the park, kept with his Vault save: who he plays as, his clothes, his plate and his emotes.
export const cleanYou=raw=>({card:typeof raw?.card==='string'?raw.card.slice(0,60):null,show:typeof raw?.show==='string'?raw.show.slice(0,60):null,wear:cleanWear(raw?.wear),plate:plateOf(raw?.plate)[0],emotes:cleanEmotes(raw?.emotes)});
