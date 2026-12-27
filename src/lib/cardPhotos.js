// In-game pictures developers add in the Photo lab. One can be for every card of a player ("lebronjames") or for a
// single season ("lebronjames-2013"). A card with no picture keeps the faceshot.
import {useEffect,useState} from 'react';
export const BUCKET='card-photos',PHOTO_SIZE=[720,864];
const FOLDER='/storage/v1/object/public/'+BUCKET+'/';
export const isGamePhoto=url=>typeof url==='string'&&url.includes(FOLDER);
export const photoKey=(card,whole=true)=>whole?String(card.player.id).replace(/^p-/,''):String(card.v);
let shots=new Map(),asking=null;const watchers=new Set();
const set=next=>{shots=next;watchers.forEach(tell=>tell(next));};
export const gamePhoto=card=>shots.get(String(card.v))||shots.get(photoKey(card))||null;
export function loadGamePhotos(supabase,again=false){
 if(!supabase?.storage)return Promise.resolve(shots);if(asking&&!again)return asking;
 const store=supabase.storage.from(BUCKET);
 asking=(async()=>{const next=new Map();for(let offset=0;offset<20000;offset+=1000){const {data,error}=await store.list('',{limit:1000,offset});if(error)throw error;for(const file of data||[]){const key=/^([a-z0-9]+(?:-\d{4})?)\.jpg$/.exec(file.name)?.[1];if(key)next.set(key,store.getPublicUrl(file.name).data.publicUrl+'?v='+(Date.parse(file.updated_at||file.created_at)||0));}if((data||[]).length<1000)break;}set(next);return next;})().catch(error=>{asking=null;console.warn('Card pictures did not load; faceshots are used instead.',error.message||error);return shots;});
 return asking;
}
export function useGamePhotos(supabase){const [value,setValue]=useState(shots);useEffect(()=>{watchers.add(setValue);setValue(shots);loadGamePhotos(supabase);return()=>{watchers.delete(setValue);};},[supabase]);return value;}
