import React from 'react';
import {TEAM_COLORS} from '../lib/teamColors.js';
const light=hex=>{const n=parseInt(String(hex).slice(1,7),16)||0;return ((n>>16)*299+(n>>8&255)*587+(n&255)*114)/1000>150;};
export const colorsFor=team=>{const [a,b]=TEAM_COLORS[team]||['#4b7a17','#ffffff'];return light(a)===light(b)?[a,light(a)?'#16161d':'#ffffff']:[a,b];};
// A hanging jersey, for players who have no photo.
export default function Jersey({team,number,name,className=''}){
 const [main,trim]=colorsFor(team),last=String(name||'').split(' ').slice(1).join(' ')||String(name||'');
 return <svg className={'jersey '+className} viewBox="0 0 176 196" aria-hidden="true"><path fill={main} d="M52 18Q60 62 88 64 116 62 124 18L146 26Q140 76 160 94L156 186Q88 198 20 186L16 94Q36 76 30 26Z"/><path fill="none" stroke={trim} strokeWidth="6" d="M52 18Q60 62 88 64 116 62 124 18M30 26Q36 76 16 94M146 26Q140 76 160 94M20 178Q88 190 156 178"/><g fill={trim} textAnchor="middle" fontFamily='"Barlow Condensed","Arial Narrow",sans-serif' fontWeight="800"><text x="88" y="92" fontSize="23" textLength={last.length>9?112:undefined} lengthAdjust="spacingAndGlyphs">{last.toUpperCase()}</text><text x="88" y="167" fontSize="84">{number}</text></g></svg>;
}
