// Everybody's face, as the scanner in the dev panel saved it. Asked for once, kept on the device, and after that only what
// changed comes down. Before anything has been scanned this does nothing, and each device takes its own quick look at a
// headshot instead (see looks.js).
import {fillBook} from './faceRecipe.js';
const KEY='courtside-faces-1';let asked=null;
export function loadFaces(supabase){
 return asked??=(async()=>{
  let saved=null;try{saved=JSON.parse(localStorage.getItem(KEY)||'null');}catch{/* start over */}
  const rows=new Map(Array.isArray(saved?.rows)?saved.rows:[]);let at=saved?.at||null,fresh=0;if(rows.size)fillBook([...rows].map(([key,recipe])=>({key,recipe})));if(!supabase)return rows.size;
  try{for(let from=0,since=at;;from+=1000){let ask=supabase.from('player_faces').select('key,recipe,updated_at').order('updated_at').order('key').range(from,from+999);if(since)ask=ask.gt('updated_at',since);const {data,error}=await ask;if(error)throw error;for(const row of data||[]){rows.set(row.key,row.recipe);at=row.updated_at;fresh++;}if((data||[]).length<1000)break;}}catch{return rows.size;}
  if(fresh){fillBook([...rows].map(([key,recipe])=>({key,recipe})));try{localStorage.setItem(KEY,JSON.stringify({at,rows:[...rows]}));}catch{/* full: ask again next time */}}return rows.size;
 })();
}
