// A few words about your Vault for the main menu, so it doesn't have to load the whole collection to say them.
const KEY='courtside-vault-brief:';
export function writeBrief(userId,brief){try{localStorage.setItem(KEY+String(userId||'local'),JSON.stringify(brief));}catch{/* no storage, no summary */}}
export function readBrief(userId){try{const value=JSON.parse(localStorage.getItem(KEY+String(userId||'local'))||'null');return value&&typeof value==='object'?value:null;}catch{return null;}}
