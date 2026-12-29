import {traitsFor} from './gm/traits.js';
import {marketPay,skillsFrom} from './gm/people.js';
import {cleanLook} from './playerLook.js';
// Players you make in Settings. They live on this device until you add one to a MyFranchise save,
// and then that copy belongs to that save only.
const KEY='courtside-created-players';export const MAX_CREATED=10,MAX_IN_SAVE=3;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const PLAYER_TYPES={scorer:{name:'Scorer',lean:[1.15,.8,.9,1,.8]},shooter:{name:'Shooter',lean:[1.05,.7,.8,.9,.5]},playmaker:{name:'Playmaker',lean:[.85,.75,1.9,1.2,.5]},defender:{name:'Defender',lean:[.7,1.1,.8,1.7,1.5]},big:{name:'Big man',lean:[.85,1.8,.5,.7,2.2]}};
export function makeCreated(raw){
 const position=['PG','SG','SF','PF','C'].includes(raw?.position)?raw.position:'PG',overall=clamp(Math.round(Number(raw?.overall)||75),60,90),type=PLAYER_TYPES[raw?.type]?raw.type:'scorer',lean=PLAYER_TYPES[type].lean,k=overall-60,n=(v,places=1)=>Number(v.toFixed(places));
 return {id:/^created-[a-z0-9-]+$/.test(raw?.id||'')?raw.id:'created-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),created:true,name:String(raw?.name||'').replace(/\s+/g,' ').trim().slice(0,24),number:clamp(Math.round(Number(raw?.number)||0),0,99),position,type,overall,headshotUrl:null,look:cleanLook(raw?.look),height:clamp(Math.round(Number(raw?.height)||createdHeight(position)),69,89),age:clamp(Math.round(Number(raw?.age)||21),19,38),injuryStatus:'Healthy',
  stats:{statsAvailable:false,overall,ppg:n((4+k*.62)*lean[0]),rpg:n((2.4+k*.13)*lean[1]),apg:n((1.4+k*.13)*lean[2]),spg:n((.5+k*.025)*lean[3]),bpg:n((.2+k*.025)*lean[4]),minutes:n(16+k*.6)}};
}
export function readCreated(){try{const list=JSON.parse(localStorage.getItem(KEY)||'[]');return (Array.isArray(list)?list:[]).filter(row=>row?.name).slice(0,MAX_CREATED).map(makeCreated);}catch{return [];}}
export function writeCreated(list){try{localStorage.setItem(KEY,JSON.stringify(list.slice(0,MAX_CREATED)));return true;}catch{return false;}}
export const createdHeight=position=>({PG:75,SG:77,SF:79,PF:81,C:84})[position]||78;
const TILT={scorer:{0:4,1:5,3:2,8:-4},shooter:{2:9,1:3,0:-5,7:-3},playmaker:{4:9,3:7,2:-3,7:-3},defender:{8:9,5:6,6:4,1:-5,2:-4},big:{0:4,6:7,7:8,2:-9,3:-5}};
// Turns a created player into a real member of one franchise save.
export function addToFranchise(state,made){
 const mine=Object.values(state.people).filter(p=>p.created).length,size=Object.values(state.people).filter(p=>p.team===state.franchise).length;if(mine>=MAX_IN_SAVE||size>=15||state.people[made.id])return state;
 const p=makeCreated(made),skills=skillsFrom(p.position,p.overall).map((v,i)=>Math.round(clamp(v+(TILT[p.type]?.[i]||0),25,99))),tall=p.height;
 const person={id:p.id,name:p.name,position:p.position,style:PLAYER_TYPES[p.type].name,team:state.franchise,overall:p.overall,potential:clamp(p.overall+Math.max(0,(27-p.age)*1.6),p.overall,99)|0,age:p.age,years:Math.max(0,p.age-20),number:p.number,headshotUrl:null,look:p.look,skills,load:Number(clamp(.6+(p.overall-66)*.035,.4,1.9).toFixed(2)),height:tall,fatigue:0,injury:null,created:true,traits:traitsFor(p.id,p),bird:1};
 person.contract={pay:marketPay(person,state.season),years:3};
 return {...state,people:{...state.people,[p.id]:person},news:[{id:'created-'+p.id,type:'sign',text:p.name+' signed with your franchise.',mine:true,season:state.season,day:state.day},...state.news].slice(0,90)};
}
