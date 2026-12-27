// The real card library, read from disk the way the app downloads it.
import fs from 'node:fs';
import {unpackLibrary} from '../src/lib/cardLibrary.js';
export const library=unpackLibrary(JSON.parse(fs.readFileSync(new URL('../src/data/cards.json',import.meta.url))));
export const seeded=(a=7)=>()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
