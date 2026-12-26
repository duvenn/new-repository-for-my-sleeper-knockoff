// Original transparent full-body roster art.
// It is generated per player at runtime, so newly synced NBA players receive art automatically.
// This is separate from provider headshots: never use these assets as portrait replacements.

const TEAM = {
 ATL:['#C8102E','#FDB927'],BOS:['#007A33','#FFFFFF'],BKN:['#171717','#FFFFFF'],
 CHA:['#1D1160','#00A5C8'],CHI:['#CE1141','#111111'],CLE:['#860038','#FDBB30'],
 DAL:['#00538C','#B8C4CA'],DEN:['#0E2240','#FEC524'],DET:['#1D42BA','#C8102E'],
 GSW:['#1D428A','#FFC72C'],HOU:['#CE1141','#C4CED4'],IND:['#002D62','#FDBB30'],
 LAC:['#C8102E','#1D428A'],LAL:['#552583','#FDB927'],MEM:['#12173F','#5D76A9'],
 MIA:['#98002E','#F9A01B'],MIL:['#00471B','#EEE1C6'],MIN:['#0C2340','#78BE20'],
 NOP:['#0C2340','#C8102E'],NYK:['#006BB6','#F58426'],OKC:['#007AC1','#EF3B24'],
 ORL:['#0077C0','#C4CED4'],PHI:['#006BB6','#ED174C'],PHX:['#1D1160','#E56020'],
 POR:['#E03A3E','#111111'],SAC:['#5A2D81','#C4CED4'],SAS:['#1A1D21','#C4CED4'],
 TOR:['#CE1141','#1D1D20'],UTA:['#002B5C','#F9A01B'],WAS:['#002B5C','#E31837']
};
const SKINS = ['#5B382B','#704632','#87563D','#9B6549','#B77A58','#C88E6B','#D9A17B','#E8B994'];
const HAIR = ['#17120F','#231813','#302019','#4A3023','#100F12'];
const POSES = ['hero','dribble','jumper','dunk'];
const hash = value => { let h=2166136261; for (const c of String(value||'')) h=Math.imul(h^c.charCodeAt(0),16777619); return h>>>0; };
const escapeXml = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const safeNumber = value => { const n=Number(value); return Number.isFinite(n)&&n>=0&&n<=99?Math.round(n):null; };

function hairShape(style,color) {
  if (style===0) return `<path fill="${color}" d="M177 53Q166 18 198 14Q221 -1 243 22Q263 40 244 65L234 51Q211 40 184 61Z"/>`;
  if (style===1) return `<path fill="${color}" d="M177 53Q167 25 190 18Q210 7 235 18Q255 29 244 57L235 49Q208 39 183 60Z"/>`;
  if (style===2) return `<path fill="${color}" d="M174 49Q164 9 199 11Q213 -4 239 13Q263 32 245 58Q233 42 222 44Q199 35 180 59Z"/>`;
  if (style===3) return `<path fill="${color}" d="M174 50Q165 30 179 17Q195 3 218 12Q246 4 251 35L241 56Q226 40 212 44Q191 39 179 60Z"/>`;
  return `<path fill="${color}" d="M179 45Q184 18 209 18Q235 18 242 43L234 52Q207 42 182 55Z"/>`;
}

function arms(pose, skin, secondary, sleeve, ink) {
  const left = pose==='jumper'
    ? 'M143 130C117 119 109 94 122 67C129 52 144 49 151 61C158 76 148 94 157 109L176 133Z'
    : pose==='dunk'
    ? 'M143 130C117 142 102 164 86 187C75 204 80 220 94 223C110 225 121 198 136 183L166 151Z'
    : pose==='dribble'
    ? 'M143 130C116 145 105 174 96 207C91 225 95 241 108 242C122 242 126 216 137 190L166 151Z'
    : 'M143 130C117 143 106 177 99 211C95 229 102 242 116 239C131 235 132 208 145 181L168 151Z';
  const right = pose==='jumper'
    ? 'M277 130C303 118 311 94 298 67C291 52 276 49 269 61C262 76 272 94 263 109L244 133Z'
    : pose==='dunk'
    ? 'M277 130C306 112 322 80 335 47C341 31 353 27 363 36C373 48 360 68 353 88C343 119 326 151 298 169L252 153Z'
    : pose==='dribble'
    ? 'M277 130C304 145 315 174 324 207C329 225 325 241 312 242C298 242 294 216 283 190L254 151Z'
    : 'M277 130C303 143 314 177 321 211C325 229 318 242 304 239C289 235 288 208 275 181L252 151Z';
  const armBall = pose==='jumper'
    ? '<g transform="translate(210 26)"><circle r="23" fill="url(#ball)"/><path d="M-23 0H23M0-23V23M-15-17Q0 0-15 17M15-17Q0 0 15 17" fill="none" stroke="#5C2810" stroke-width="2.2"/></g>'
    : pose==='dunk'
    ? '<g transform="translate(365 23)"><circle r="22" fill="url(#ball)"/><path d="M-22 0H22M0-22V22M-14-16Q0 0-14 16M14-16Q0 0 14 16" fill="none" stroke="#5C2810" stroke-width="2.2"/></g>'
    : pose==='dribble'
    ? '<g transform="translate(84 274)"><circle r="22" fill="url(#ball)"/><path d="M-22 0H22M0-22V22M-14-16Q0 0-14 16M14-16Q0 0 14 16" fill="none" stroke="#5C2810" stroke-width="2.2"/></g>'
    : '<g transform="translate(330 276)"><circle r="22" fill="url(#ball)"/><path d="M-22 0H22M0-22V22M-14-16Q0 0-14 16M14-16Q0 0 14 16" fill="none" stroke="#5C2810" stroke-width="2.2"/></g>';
  return `
    <path d="${left}" fill="url(#skin)" stroke="#221915" stroke-opacity=".25" stroke-width="3"/>
    <path d="${right}" fill="url(#skin)" stroke="#221915" stroke-opacity=".25" stroke-width="3"/>
    <path d="M115 228Q128 213 137 186M303 228Q290 213 281 186" fill="none" stroke="#F2C6A3" stroke-opacity=".38" stroke-width="5" stroke-linecap="round"/>
    ${sleeve ? '<path d="M105 203Q116 175 135 151L153 161Q135 189 128 221Z" fill="#17191E"/>' : ''}
    ${ink ? '<path d="M103 188l8 7m-13 4 8 7m-6 5 8 7M302 183l-8 7m13 4-8 7" stroke="#282026" stroke-width="2.5" opacity=".55"/>' : ''}
    <path d="M${pose==='jumper'?122:pose==='dunk'?91:pose==='dribble'?105:105} ${pose==='jumper'?54:pose==='dunk'?211:pose==='dribble'?231:228}q-4 13 8 17q10 1 13-11" fill="url(#skin)"/>
    <path d="M${pose==='dunk'?348:pose==='jumper'?296:pose==='dribble'?310:315} ${pose==='dunk'?35:pose==='jumper'?54:pose==='dribble'?231:228}q4 13-8 17q-10 1-13-11" fill="url(#skin)"/>
    ${armBall}
  `;
}

function legs(pose, primary, secondary, skin) {
  const left = pose==='dunk'
    ? 'M184 338C166 375 136 400 143 429C148 448 177 451 191 432L217 374L211 344Z M154 431C143 459 127 490 134 514Q139 532 157 523L184 456Z'
    : pose==='dribble'
    ? 'M184 338C159 370 135 393 143 419C149 440 179 438 194 418L216 367L211 344Z M151 417C137 448 126 482 131 513Q136 531 154 520L180 443Z'
    : 'M184 338C165 386 160 425 161 463L155 512Q159 531 179 520L197 456L216 345Z';
  const right = pose==='dunk'
    ? 'M236 338C252 376 285 391 280 422C277 443 248 449 232 429L207 374L211 344Z M267 423C282 450 292 486 281 515Q274 532 258 518L240 451Z'
    : pose==='dribble'
    ? 'M236 338C263 370 287 393 279 419C273 440 245 438 230 418L208 367L211 344Z M271 417C284 448 294 482 287 512Q282 530 264 519L242 443Z'
    : 'M236 338C255 386 260 425 259 463L265 512Q261 531 241 520L223 456L204 345Z';
  return `
    <path d="${left}" fill="url(#skin)" stroke="#211915" stroke-opacity=".28" stroke-width="3"/>
    <path d="${right}" fill="url(#skin)" stroke="#211915" stroke-opacity=".28" stroke-width="3"/>
    <path d="M159 474Q170 480 183 474M253 474Q265 480 274 474" stroke="#F3C8A4" stroke-opacity=".35" stroke-width="4" fill="none"/>
    <path d="M133 504L180 504L184 530L128 530Z M254 504L290 504L296 530L252 530Z" fill="#F7F6F2"/>
    <path d="M125 523Q153 514 184 528L192 547Q160 556 118 547Z" fill="${primary}" stroke="#17171B" stroke-width="4"/>
    <path d="M249 523Q275 514 300 528L309 547Q278 556 242 547Z" fill="${secondary}" stroke="#17171B" stroke-width="4"/>
    <path d="M119 546H191M243 546H309" stroke="#F8F8F8" stroke-width="5" stroke-linecap="round"/>
    <path d="M145 529l15 12m-4-14 15 12m78-10 15 12m-3-14 15 12" stroke="#FFFFFF" stroke-width="2.2" opacity=".9"/>
  `;
}

function createSvg(player, variant, requestedPose) {
  const name = player?.name || player?.full_name || player?.id || 'Courtside Player';
  const team = String(player?.team || player?.nba_team || '').toUpperCase();
  const [primary,secondary] = TEAM[team] || ['#263B58','#E6EAF1'];
  const seed = hash([player?.id,name,team].join('|'));
  const skin = SKINS[seed % SKINS.length];
  const hair = HAIR[(seed >>> 5) % HAIR.length];
  const hairStyle = (seed >>> 9) % 5;
  const requested = ({stand:'hero',layup:'jumper',cross:'dribble',fade:'jumper',block:'dunk',post:'hero'})[requestedPose] || requestedPose;\n  const pose = POSES.includes(requested) ? requested : POSES[(seed >>> 13) % POSES.length];
  const sleeve = (seed >>> 17) % 3 !== 0;
  const ink = (seed >>> 20) % 4 === 0;
  const build = ['PG','SG','G'].includes(player?.position) ? .93 : ['C','PF'].includes(player?.position) ? 1.08 : 1;
  const number = safeNumber(player?.jerseyNumber ?? player?.jersey_number ?? player?.number) ?? (seed % 99 + 1);
  const jerseyName = escapeXml(name.split(/\s+/).slice(-1)[0].toUpperCase());
  const shape = legs(pose,primary,secondary,skin);
  const armShapes = arms(pose,skin,secondary,sleeve,ink);
  const face = `
    <path d="M180 58Q178 25 210 23Q242 25 240 58L235 80Q229 101 210 104Q191 101 185 80Z" fill="url(#skin)" stroke="#241915" stroke-width="2.4"/>
    ${hairShape(hairStyle,hair)}
    <path d="M192 67h8m20 0h8" stroke="#24140F" stroke-width="3.5" stroke-linecap="round"/>
    <path d="M207 70l-3 12 7 2m-16 8q15 10 29 0" fill="none" stroke="#5A3027" stroke-width="2" stroke-linecap="round"/>
    <path d="M185 57q24-15 49 0" stroke="#241915" stroke-width="2.2" fill="none"/>
  `;
  const torso = `
    <path d="M178 102L177 119Q153 119 140 133L123 151L144 290Q210 306 276 290L297 151L280 133Q267 119 243 119L242 102Q210 114 178 102Z" fill="url(#skin)" opacity=".98"/>
    <path d="M142 132Q163 119 177 119L188 128H232L243 119Q263 120 278 132L294 293Q210 311 126 293Z" fill="${primary}" stroke="#17171D" stroke-width="4"/>
    <path d="M177 119Q210 138 243 119L232 145H188Z" fill="${secondary}" opacity=".95"/>
    <path d="M145 139L163 146L180 287L151 288Z M275 139L257 146L240 287L269 288Z" fill="${secondary}" opacity=".78"/>
    <path d="M193 150H227V271H193Z" fill="#000" opacity=".07"/>
    <text x="210" y="218" text-anchor="middle" font-family="Arial, sans-serif" font-size="42" font-weight="900" fill="${secondary}" stroke="#101014" stroke-width="1.2" paint-order="stroke">${number}</text>
    <path d="M154 292Q210 302 266 292L270 352Q210 369 150 352Z" fill="${primary}" stroke="#17171D" stroke-width="4"/>
    <path d="M150 349Q210 363 270 349L267 367Q210 382 153 367Z" fill="${secondary}" stroke="#17171D" stroke-width="3"/>
    <path d="M161 300L170 346M259 300L250 346" stroke="${secondary}" stroke-width="3" opacity=".8"/>
    <text x="210" y="341" text-anchor="middle" font-family="Arial, sans-serif" font-size="10" font-weight="700" fill="${secondary}" letter-spacing="1">${jerseyName.slice(0,12)}</text>
  `;
  const neck = '<path d="M190 91L188 121Q210 135 232 121L230 91Z" fill="url(#skin)"/>';
  const headband = (seed >>> 23) % 4 === 0 ? '<path d="M181 48Q210 36 239 48L239 56Q210 45 181 56Z" fill="#F7F7F3"/>' : '';
  const shadow = '<ellipse cx="210" cy="555" rx="108" ry="12" fill="#101014" opacity=".13"/>';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 580" width="${variant==='menu'?630:420}" height="${variant==='menu'?870:580}">
    <defs>
      <linearGradient id="skin" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#F0C3A0"/><stop offset=".25" stop-color="${skin}"/><stop offset=".72" stop-color="${skin}"/><stop offset="1" stop-color="#3A241D"/></linearGradient>
      <linearGradient id="cloth" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${secondary}"/><stop offset=".15" stop-color="${primary}"/><stop offset="1" stop-color="#11131A"/></linearGradient>
      <radialGradient id="ball" cx=".3" cy=".25"><stop offset="0" stop-color="#FFBD78"/><stop offset=".65" stop-color="#D97731"/><stop offset="1" stop-color="#71300F"/></radialGradient>
    </defs>
    <g transform="translate(210 0) scale(${build} 1) translate(-210 0)">
      ${shadow}
      ${neck}
      ${shape}
      ${torso}
      ${armShapes}
      ${face}
      ${headband}
    </g>
  </svg>`;
}

const cache = new Map();
function getArtwork(player,variant,pose) {
  const key = [player?.id,player?.name,player?.full_name,player?.team,player?.nba_team,player?.position,player?.jerseyNumber,variant,pose].join('|');
  if (!cache.has(key)) {
    const svg = createSvg(player,variant,pose);
    cache.set(key,'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg));
    if (cache.size>1800) cache.delete(cache.keys().next().value);
  }
  return cache.get(key);
}

// Card-sized transparent art: one unique uniform, body type, skin palette, hair and action pose per player.
export const playerCardArtwork = player => getArtwork(player,'card');

// Larger, separately styled transparent figures reserved for the main menu stage.
export const menuPlayerArtwork = (player,pose='hero') => getArtwork(player,'menu',pose);
