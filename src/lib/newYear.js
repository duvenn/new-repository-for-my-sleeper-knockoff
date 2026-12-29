// New Year's. It starts by itself at noon on December 31 and ends when January 2 does, by the clock on your own device,
// so midnight is your midnight. Nothing has to be switched on.
const ON='courtside-ny-on',DAY=864e5;
export const NY_START=[11,31,12],NY_CHANGED='courtside-ny-changed',NY_SHOW='courtside-ny-show';
// Developers can turn it on early on their own device to look at it.
export const nyForced=()=>{try{return globalThis.localStorage?.getItem(ON)==='1';}catch{return false;}};
export const forceNy=on=>{try{on?localStorage.setItem(ON,'1'):localStorage.removeItem(ON);}catch{/* private mode */}globalThis.dispatchEvent?.(new Event(NY_CHANGED));};
export function newYearAt(at=new Date(),forced=false){
 const m=at.getMonth(),d=at.getDate(),eve=m===11&&d===31&&at.getHours()>=NY_START[2],after=m===0&&d<=2;if(!eve&&!after&&!forced)return null;
 const year=after?at.getFullYear():at.getFullYear()+1,midnight=new Date(year,0,1),day=eve?0:after?d:1;return {year,eve,day,midnight,ends:new Date(year,0,3),left:midnight-at,key:'ny'+year};
}
export const newYearNow=()=>newYearAt(new Date(),nyForced());
// How long until something changes: the start, midnight, or the end.
export function nyWait(at=new Date()){const y=at.getFullYear(),marks=[new Date(y,11,31,12),new Date(y+1,0,1),new Date(y,0,1),new Date(y,0,3),new Date(y+1,0,3)].map(d=>d-at).filter(n=>n>0);return Math.min(DAY/2,...marks);}
// What you can pick up, once each. ny.day is 0 on New Year's Eve, then 1 and 2.
export const NY_CREDIT=2,NY_GIFTS=[{day:0,pack:'newyearseve',name:'New Year’s Eve pack'},{day:1,pack:'newyearseve',name:'New Year’s Day pack'},{day:2,pack:'lotterypick',name:'Lottery Pick'}],NY_WIN='franchiseplayer';
export const giftId=ny=>ny.key+':gift'+ny.day,winId=ny=>ny.key+':win';
export const giftNow=(ny,claims=[])=>{const gift=ny&&NY_GIFTS.find(row=>row.day===ny.day);return gift&&!claims.includes(giftId(ny))?gift:null;};
