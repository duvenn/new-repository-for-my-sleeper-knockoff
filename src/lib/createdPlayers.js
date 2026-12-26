// Players you make in Settings. They live on this device until you add one to a MyFranchise save,
// and then that copy belongs to that save only.
const KEY='courtside-created-players';export const MAX_CREATED=10,MAX_IN_SAVE=3;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
export const PLAYER_TYPES={scorer:{name:'Scorer',lean:[1.15,.8,.9,1,.8]},shooter:{name:'Shooter',lean:[1.05,.7,.8,.9,.5]},playmaker:{name:'Playmaker',lean:[.85,.75,1.9,1.2,.5]},defender:{name:'Defender',lean:[.7,1.1,.8,1.7,1.5]},big:{name:'Big man',lean:[.85,1.8,.5,.7,2.2]}};
export function makeCreated(raw){
 const position=['PG','SG','SF','PF','C'].includes(raw?.position)?raw.position:'PG',overall=clamp(Math.round(Number(raw?.overall)||75),60,90),type=PLAYER_TYPES[raw?.type]?raw.type:'scorer',lean=PLAYER_TYPES[type].lean,k=overall-60,n=(v,places=1)=>Number(v.toFixed(places));
 return {id:/^created-[a-z0-9-]+$/.test(raw?.id||'')?raw.id:'created-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),created:true,name:String(raw?.name||'').replace(/\s+/g,' ').trim().slice(0,24),number:clamp(Math.round(Number(raw?.number)||0),0,99),position,type,overall,headshotUrl:null,age:clamp(Math.round(Number(raw?.age)||21),19,38),injuryStatus:'Healthy',
  stats:{statsAvailable:false,overall,ppg:n((4+k*.62)*lean[0]),rpg:n((2.4+k*.13)*lean[1]),apg:n((1.4+k*.13)*lean[2]),spg:n((.5+k*.025)*lean[3]),bpg:n((.2+k*.025)*lean[4]),minutes:n(16+k*.6)}};
}
export function readCreated(){try{const list=JSON.parse(localStorage.getItem(KEY)||'[]');return (Array.isArray(list)?list:[]).filter(row=>row?.name).slice(0,MAX_CREATED).map(makeCreated);}catch{return [];}}
export function writeCreated(list){try{localStorage.setItem(KEY,JSON.stringify(list.slice(0,MAX_CREATED)));return true;}catch{return false;}}
export function addToFranchise(state,player){
 const mine=state.createdPlayers||[];if(mine.length>=MAX_IN_SAVE||mine.some(p=>p.id===player.id))return state;
 return {...state,createdPlayers:[...mine,{...makeCreated(player),team:state.franchise}],news:[{id:'created-'+player.id,type:'signing',text:player.name+' signed with your franchise.'},...(state.news||[])].slice(0,80)};
}
