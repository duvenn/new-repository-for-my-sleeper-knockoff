// The winter look is one layer. Outside these dates, or with the setting off, nothing of it is on the page.
const KEY='courtside-app-preferences';
export const isWinter=(date=new Date())=>{const m=date.getMonth(),d=date.getDate();return m===11||(m===0&&d<=15);};
export const isHoliday=(date=new Date())=>{const m=date.getMonth(),d=date.getDate();return m===11||(m===0&&d<=6);};
export function readPrefs(){try{return JSON.parse(localStorage.getItem(KEY)||'{}')||{};}catch{return {};}}
export const winterOn=(prefs=readPrefs(),date=new Date())=>prefs.winter==='on'||(prefs.winter!=='off'&&isWinter(date));
export const PREFS_CHANGED='courtside:prefs';
export function writePrefs(prefs){
 try{localStorage.setItem(KEY,JSON.stringify(prefs));}catch{}
 document.documentElement.dataset.reducedMotion=String(!!prefs.reducedMotion);document.documentElement.dataset.compactMode=String(!!prefs.compactMode);
 window.dispatchEvent(new Event(PREFS_CHANGED));
}
