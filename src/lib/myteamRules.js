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
  christmascheer: {
    id:'christmascheer',name:'CHRISTMAS CHEER',subtitle:'The big holiday box',
    cost:5000,count:7,description:'Seven cards with no Bronze. The guaranteed card is a Galaxy more often than not.',
    odds:{GALAXY:10,DIAMOND:30,GOLD:35,SILVER:25,BRONZE:0},perfect:.5,
    guarantee:{min:'DIAMOND',odds:{GALAXY:55,DIAMOND:45,GOLD:0,SILVER:0,BRONZE:0}},theme:'christmas',
  },
  newyearspecial: {
    id:'newyearspecial',name:'NEW YEARS SPECIAL',subtitle:'Ring it in with a Galaxy',
    cost:6500,count:7,description:'Seven cards with no Bronze and one guaranteed Galaxy.',
    odds:{GALAXY:14,DIAMOND:36,GOLD:35,SILVER:15,BRONZE:0},perfect:.5,
    guarantee:{min:'GALAXY',odds:{GALAXY:100,DIAMOND:0,GOLD:0,SILVER:0,BRONZE:0}},theme:'newyears',
  },
  startingfive: {
    id:'startingfive',name:'STARTING FIVE',subtitle:'One card for every position',
    cost:2500,count:5,description:'A point guard, shooting guard, small forward, power forward and center. No Bronze.',
    odds:{GALAXY:5,DIAMOND:15,GOLD:45,SILVER:35,BRONZE:0},
    guarantee:{min:'GOLD',odds:{GALAXY:15,DIAMOND:35,GOLD:50,SILVER:0,BRONZE:0}},slots:['PG','SG','SF','PF','C'],
  },
  primetime: {
    id:'primetime',name:'PRIME TIME',subtitle:'Gold or better, every card',
    cost:3000,count:4,description:'Four cards and all of them are Gold or better, with one guaranteed Diamond or better.',
    odds:{GALAXY:10,DIAMOND:35,GOLD:55,SILVER:0,BRONZE:0},
    guarantee:{min:'DIAMOND',odds:{GALAXY:35,DIAMOND:65,GOLD:0,SILVER:0,BRONZE:0}},
  },
  perfect99: {
    id:'perfect99',name:'PERFECT 99',subtitle:'One card. 99 overall.',
    cost:12000,count:1,description:'A single Galaxy card that is always 99 OVR.',
    odds:{GALAXY:100,DIAMOND:0,GOLD:0,SILVER:0,BRONZE:0},perfect:1,
    guarantee:{min:'GALAXY',odds:{GALAXY:100,DIAMOND:0,GOLD:0,SILVER:0,BRONZE:0}},
  },
};

// Chance that a Galaxy card comes out as a perfect 99, whoever the player is.
export const PERFECT_CHANCE = .35;
export const perfectChance = packType => PACK_TYPES[packType]?.perfect ?? PERFECT_CHANCE;

// Live event boost: Galaxy and Diamond odds are multiplied, and the extra comes
// out of the lowest tiers first, so the numbers always add up to 100.
export function boostOdds(odds, multiplier=1) {
  const boost=Math.max(1,Math.min(5,Number(multiplier)||1)),next={...odds};
  if(boost===1)return next;
  let room=(next.BRONZE||0)+(next.SILVER||0)+(next.GOLD||0);
  for(const tier of ['GALAXY','DIAMOND']){
    const extra=Math.min(room,Math.round((odds[tier]||0)*(boost-1)*10)/10);
    next[tier]=Math.round(((odds[tier]||0)+extra)*10)/10;room-=extra;
    let owed=extra;
    for(const low of ['BRONZE','SILVER','GOLD']){const take=Math.min(owed,next[low]||0);next[low]=Math.round(((next[low]||0)-take)*10)/10;owed-=take;}
  }
  return next;
}

export function packCostFor(packType, access='public') {
  const config=PACK_TYPES[packType]||PACK_TYPES.pro;
  return access==='developer'||access==='tester'?0:config.cost;
}

export const RARITY_ORDER = ['BRONZE','SILVER','GOLD','DIAMOND','GALAXY'];
export function packTierForRoll(roll,packType='pro',guaranteedSlot=false,boost=1) {
  const config=PACK_TYPES[packType]||PACK_TYPES.pro;
  const odds=boostOdds(guaranteedSlot?config.guarantee.odds:config.odds,boost);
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
export function drawPack(players, packType, { owned = new Set(), random = Math.random, boost = 1 } = {}) {
  const config = PACK_TYPES[packType] || PACK_TYPES.pro;
  const inPack = config.positions
    ? players.filter(player => config.positions.includes(String(player.position||'').toUpperCase()))
    : players;
  const editions = buildEditionPool(inPack.length>=config.count ? inPack : players);
  const used = new Set(), seen = new Set(owned);
  return Array.from({ length:config.count },(_,index) => {
    const rolled = packTierForRoll(random(),packType,index===0,boost);
    const slot = config.slots?.[index];
    // If a tier is exhausted, move up before moving down so a guarantee is never broken.
    const from = RARITY_ORDER.indexOf(rolled);
    const order = [...RARITY_ORDER.slice(from),...RARITY_ORDER.slice(0,from).reverse()];
    for (const rarity of order) {
      let options = editions[rarity].filter(row => !used.has(String(row.player.id)));
      if (slot) {
        const exact = options.filter(row => String(row.player.position).toUpperCase()===slot);
        options = exact.length ? exact : options.filter(row => fitsPosition(row.player,slot));
      }
      if (!options.length) continue;
      const pick = options[Math.min(options.length-1,Math.floor(random()*options.length))];
      const key = cardKey(pick.player,rarity);
      const isDuplicate = seen.has(key);
      used.add(String(pick.player.id)); seen.add(key);
      // The 99 chance shown to players is exact, so any other Galaxy tops out at 98.
      const ovr = rarity!=='GALAXY' ? pick.ovr : random()<perfectChance(config.id) ? 99 : Math.min(98,pick.ovr);
      return { player:pick.player, ovr, rarity, isDuplicate };
    }
    return null;
  }).filter(Boolean);
}
