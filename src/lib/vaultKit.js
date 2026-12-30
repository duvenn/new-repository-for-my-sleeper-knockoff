// What your five wear. In a game both teams have to be easy to tell apart, so a whole team always matches.
// "Their own" only counts on the Vault's floor, where everybody can come dressed as themselves. A uniform is either one of
// the ids below or a design somebody made (see KitMaker.jsx), and everything here takes both.
import {kitsFor} from './looks.js';
import {TEAM_COLORS} from './teamColors.js';
import {teamName} from './cardLibrary.js';
import {cleanDesign} from './wear.js';
export const VAULT_KIT={colors:['#7a2fa8','#ffffff'],word:'VAULT'};
export const cleanKit=id=>id==='OWN'||id==='VAULT'||id==='MINE'||TEAM_COLORS[id]?id:'OWN';
export const wordOf=code=>teamName(code).toUpperCase();
// What a save is wearing: the id he picked, or his own design.
export const wornBy=save=>save?.kit==='MINE'?cleanDesign(save.design)||'VAULT':cleanKit(save?.kit);
export const kitName=save=>{const kit=wornBy(save);return typeof kit==='object'?'Your design':kit==='OWN'?'Their own':kit==='VAULT'?'Vault purple':teamName(kit);};
// How your team is dressed in a game: {code, word}, {colors, word} or {kit, word}.
export const gameKit=kit=>kit&&typeof kit==='object'?(design=>design?{kit:design,word:design.word,colors:[design.main,design.trim]}:VAULT_KIT)(cleanDesign(kit)):TEAM_COLORS[kit]?{code:kit,word:wordOf(kit)}:VAULT_KIT;
// The colors are part of the key because a modded league in MyFranchise can change a team's colors while it's open.
const made=new Map();
export const oneKit=side=>{const key=JSON.stringify([side,TEAM_COLORS[side.code]]);if(!made.has(key)){if(made.size>200)made.clear();made.set(key,kitsFor(side,{colors:['#ffffff','#111111']})[0]);}return made.get(key);};
export const kitFor=(kit,card)=>oneKit(kit==='OWN'||!kit?{code:card.player.team,word:wordOf(card.player.team)}:gameKit(kit));
