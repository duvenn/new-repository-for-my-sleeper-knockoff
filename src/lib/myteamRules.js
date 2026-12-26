import { calculateNBAOverall } from './playerRatings.js';

export const POSITIONS = ['PG','SG','SF','PF','C'];

export function ratingOf(player) {
  const stats = player?.stats || {};
  if (stats.statsAvailable === true) return calculateNBAOverall(stats, player?.position);
  const value = Number(player?.overall ?? stats.overall ?? player?.rating);
  return Number.isFinite(value) && value > 0
    ? Math.max(55,Math.min(99,Math.round(value)))
    : 65;
}

export function rarityOf(rating) {
  const value = Number(rating) || 0;
  if (value >= 95) return 'GALAXY';
  if (value >= 90) return 'DIAMOND';
  if (value >= 80) return 'GOLD';
  if (value >= 70) return 'SILVER';
  return 'BRONZE';
}

export const PACK_TYPES = {
  scouting: {
    id:'scouting', name:'SCOUTING PACK',subtitle:'Build your rotation',
    cost:250,count:3,description:'A low-cost look at the player market.',
    odds:{GALAXY:1,DIAMOND:4,GOLD:15,SILVER:35,BRONZE:45},
    guarantee:{min:'SILVER',odds:{GALAXY:1,DIAMOND:7,GOLD:22,SILVER:70,BRONZE:0}},
  },
  pro: {
    id:'pro',name:'PRO PACK',subtitle:'The main event',
    cost:750,count:5,description:'Five cards with one guaranteed Gold-or-better pull.',
    odds:{GALAXY:2,DIAMOND:8,GOLD:20,SILVER:35,BRONZE:35},
    guarantee:{min:'GOLD',odds:{GALAXY:5,DIAMOND:20,GOLD:75,SILVER:0,BRONZE:0}},
  },
  elite: {
    id:'elite',name:'ELITE PACK',subtitle:'Chase a difference-maker',
    cost:1500,count:5,description:'Five cards with one guaranteed Diamond-or-better pull.',
    odds:{GALAXY:6,DIAMOND:18,GOLD:36,SILVER:30,BRONZE:10},
    guarantee:{min:'DIAMOND',odds:{GALAXY:25,DIAMOND:75,GOLD:0,SILVER:0,BRONZE:0}},
  },
  christmas: {
    id:'christmas',name:'CHRISTMAS PACK',subtitle:'Holiday drop · winter edition',
    cost:1800,count:5,description:'A limited winter collection with a guaranteed Gold-or-better player.',
    odds:{GALAXY:2,DIAMOND:10,GOLD:25,SILVER:33,BRONZE:30},
    guarantee:{min:'GOLD',odds:{GALAXY:10,DIAMOND:30,GOLD:60,SILVER:0,BRONZE:0}},theme:'christmas',
  },
  newyears: {
    id:'newyears',name:'NEW YEAR PACK',subtitle:'The year starts with a bang',
    cost:2200,count:6,description:'Six-card New Year drop with a guaranteed Diamond-or-better pull.',
    odds:{GALAXY:4,DIAMOND:16,GOLD:30,SILVER:30,BRONZE:20},
    guarantee:{min:'DIAMOND',odds:{GALAXY:30,DIAMOND:70,GOLD:0,SILVER:0,BRONZE:0}},theme:'newyears',
  },
  backcourt: {
    id:'backcourt',name:'BACKCOURT PACK',subtitle:'Guards only',
    cost:900,count:4,description:'Four point guards and shooting guards with one guaranteed Gold-or-better pull.',
    odds:{GALAXY:2,DIAMOND:9,GOLD:24,SILVER:35,BRONZE:30},
    guarantee:{min:'GOLD',odds:{GALAXY:6,DIAMOND:24,GOLD:70,SILVER:0,BRONZE:0}},positions:['PG','SG','G'],
  },
  frontcourt: {
    id:'frontcourt',name:'FRONTCOURT PACK',subtitle:'Forwards and bigs only',
    cost:900,count:4,description:'Four forwards and centers with one guaranteed Gold-or-better pull.',
    odds:{GALAXY:2,DIAMOND:9,GOLD:24,SILVER:35,BRONZE:30},
    guarantee:{min:'GOLD',odds:{GALAXY:6,DIAMOND:24,GOLD:70,SILVER:0,BRONZE:0}},positions:['SF','PF','C','F'],
  },
  galaxy: {
    id:'galaxy',name:'GALAXY CHASE',subtitle:'The best odds in the market',
    cost:4000,count:3,description:'Three cards, no Bronze, and an even shot at a Galaxy on the guaranteed card.',
    odds:{GALAXY:12,DIAMOND:33,GOLD:35,SILVER:20,BRONZE:0},
    guarantee:{min:'DIAMOND',odds:{GALAXY:50,DIAMOND:50,GOLD:0,SILVER:0,BRONZE:0}},
  },
};

export function packCostFor(packType, access='public') {
  const config=PACK_TYPES[packType]||PACK_TYPES.pro;
  return access==='developer'||access==='tester'?0:config.cost;
}

export const RARITY_ORDER = ['BRONZE','SILVER','GOLD','DIAMOND','GALAXY'];
export function packTierForRoll(roll,packType='pro',guaranteedSlot=false) {
  const config=PACK_TYPES[packType]||PACK_TYPES.pro;
  const odds=guaranteedSlot?config.guarantee.odds:config.odds;
  let remaining=Math.max(0,Math.min(0.999999,Number(roll)||0))*100;
  for (const rarity of [...RARITY_ORDER].reverse()) {
    remaining-=Number(odds[rarity]||0);
    if (remaining<0) return rarity;
  }
  return RARITY_ORDER[0];
}

export function rarityBounds(rarity) {
  return ({
    BRONZE:[55,69],
    SILVER:[70,79],
    GOLD:[80,89],
    DIAMOND:[90,94],
    GALAXY:[95,99],
  })[rarity] || [55,99];
}

export function fitsPosition(player, slot) {
  const position = String(player?.position || '').toUpperCase();
  const eligible = {
    PG: ['PG','G'], SG: ['SG','G','PG'], SF: ['SF','F','SG'],
    PF: ['PF','F','C'], C: ['C','PF'],
  }[slot] || [slot];
  return eligible.includes(position);
}

export function assignCardToLineup(lineup, cardId, slot) {
  const next = { ...(lineup || {}) };
  for (const key of Object.keys(next)) {
    if (next[key] === cardId) next[key] = null;
  }
  next[slot] = cardId;
  return next;
}

export function canSellCard(cardId, lineup) {
  return !Object.values(lineup || {}).includes(cardId);
}

export function sellCardValue(rating) {
  return Math.max(60, Math.round(ratingOf({ overall: rating }) * 4));
}

// ---------------------------------------------------------------------------
// Card editions
// Live player ratings top out in the high 80s, so a card's tier cannot be read
// straight off the player: Diamond and Galaxy would be impossible to pull.
// A MyTeam card is an edition of a player. It keeps its own rating, and the
// player's real OVR (used by MyNBA and Fantasy) is never changed.
// ---------------------------------------------------------------------------
export const RARITY_EDITIONS = {
  BRONZE:'BASE', SILVER:'ROTATION', GOLD:'STARTER', DIAMOND:'ALL-STAR', GALAXY:'ICON',
};
// Share of the pool, best players first, that can appear in each boosted tier.
const EDITION_DEPTH = { BRONZE:1, SILVER:.7, GOLD:.4, DIAMOND:.2, GALAXY:.08 };

export function cardRating(card) {
  const own = Number(card?.ovr);
  return Number.isFinite(own) && own > 0 ? Math.max(55,Math.min(99,Math.round(own))) : ratingOf(card?.player);
}

export function buildEditionPool(players = []) {
  const ranked = players.map(player => ({ player, base:ratingOf(player) })).sort((a,b) => b.base-a.base);
  return Object.fromEntries(RARITY_ORDER.map(tier => {
    const [min,max] = rarityBounds(tier);
    const depth = Math.max(5,Math.ceil(ranked.length*EDITION_DEPTH[tier]));
    const eligible = ranked.filter((row,index) => row.base<=max && (row.base>=min || index<depth));
    return [tier,eligible.map((row,index) => ({
      player:row.player,
      ovr:row.base>=min ? row.base : max-Math.round((max-min)*index/Math.max(1,eligible.length-1)),
    }))];
  }));
}

// Matches by name: starter cards come from the bundled list and carry different
// player ids than the same players in the live pool.
export function cardKey(player, rarity) {
  const name = String(player?.name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  return (name || String(player?.id))+':'+rarity;
}

// Draws an entire pack. `owned` holds the cardKey of every card already collected.
export function drawPack(players, packType, { owned = new Set(), random = Math.random } = {}) {
  const config = PACK_TYPES[packType] || PACK_TYPES.pro;
  const inPack = config.positions
    ? players.filter(player => config.positions.includes(String(player.position||'').toUpperCase()))
    : players;
  const editions = buildEditionPool(inPack.length>=config.count ? inPack : players);
  const used = new Set(), seen = new Set(owned);
  return Array.from({ length:config.count },(_,index) => {
    const rolled = packTierForRoll(random(),packType,index===0);
    // If a tier is exhausted, move up before moving down so a guarantee is never broken.
    const from = RARITY_ORDER.indexOf(rolled);
    const order = [...RARITY_ORDER.slice(from),...RARITY_ORDER.slice(0,from).reverse()];
    for (const rarity of order) {
      const options = editions[rarity].filter(row => !used.has(String(row.player.id)));
      if (!options.length) continue;
      const pick = options[Math.min(options.length-1,Math.floor(random()*options.length))];
      const key = cardKey(pick.player,rarity);
      const isDuplicate = seen.has(key);
      used.add(String(pick.player.id)); seen.add(key);
      return { player:pick.player, ovr:pick.ovr, rarity, isDuplicate };
    }
    return null;
  }).filter(Boolean);
}
