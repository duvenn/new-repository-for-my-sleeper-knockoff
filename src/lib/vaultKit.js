// What your five wear. In a game both teams have to be easy to tell apart, so a whole team always matches.
// "Their own" only counts on the Vault's floor, where everybody can come dressed as themselves.
import {kitsFor} from './looks.js';
import {TEAM_COLORS} from './teamColors.js';
import {teamName} from './cardLibrary.js';
export const VAULT_KIT={colors:['#7a2fa8','#ffffff'],word:'VAULT'};
export const cleanKit=id=>id==='OWN'||id==='VAULT'||TEAM_COLORS[id]?id:'OWN';
export const wordOf=code=>teamName(code).toUpperCase();
// How your team is dressed in a game: {code, word} or {colors, word}.
export const gameKit=id=>TEAM_COLORS[id]?{code:id,word:wordOf(id)}:VAULT_KIT;
const made=new Map();
export const oneKit=side=>{const key=JSON.stringify(side);if(!made.has(key))made.set(key,kitsFor(side,{colors:['#ffffff','#111111']})[0]);return made.get(key);};
export const kitFor=(id,card)=>oneKit(id==='OWN'?{code:card.player.team,word:wordOf(card.player.team)}:gameKit(id));
