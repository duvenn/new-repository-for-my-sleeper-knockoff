// Finds the art dropped into src/assets/card-art at build time.
let images={},credits={};
try{
 images=import.meta.glob('../assets/card-art/*.{png,webp}',{eager:true,query:'?url',import:'default'});
 credits=import.meta.glob('../assets/card-art/*.json',{eager:true,import:'default'});
}catch{/* only the Vite build supports glob; without it cards use headshots */}
export const artKey=name=>String(name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const byPlayer=files=>Object.fromEntries(Object.entries(files).map(([path,value])=>[path.split('/').pop().replace(/\.\w+$/,''),value]));
const ART=byPlayer(images),CREDITS=byPlayer(credits);
export const cardArt=name=>ART[artKey(name)]||null;
export const cardArtCredit=name=>ART[artKey(name)]?CREDITS[artKey(name)]||null:null;
