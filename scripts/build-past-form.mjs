// How good every current player was over the last three seasons, taken from the card library. Franchise ratings lean on it,
// so a slow month doesn't sink a star and somebody who hasn't played yet isn't rated like a rookie.
// Run it again whenever data/cards.json changes: node scripts/build-past-form.mjs
import fs from 'node:fs';
import {unpackLibrary} from '../src/lib/cardLibrary.js';
import {formKey} from '../src/lib/gm/form.js';
const library=unpackLibrary(JSON.parse(fs.readFileSync(new URL('../src/data/cards.json',import.meta.url)))),last=library.now-1,years=[last,last-1,last-2],rows=new Map();
for(const card of library.list){const i=years.indexOf(card.player.season);if(i<0||card.type==='NIGHT')continue;const key=formKey(card.player.name),row=rows.get(key)||[0,0,0];row[i]=Math.max(row[i],card.ovr);rows.set(key,row);}
const text=[...rows].sort((a,b)=>a[0]<b[0]?-1:1).map(([key,row])=>key+' '+row.map(v=>v?String(v).padStart(2,'0'):'--').join('')).join('|');
fs.writeFileSync(new URL('../src/data/pastForm.js',import.meta.url),'// Made by scripts/build-past-form.mjs. Each player: his rating last season, the one before, and the one before that.\nexport const PAST_FORM=\''+text+'\';\n');
console.log(rows.size+' players');
