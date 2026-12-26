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
};

export function packCostFor(packType, access='public') {
  const config=PACK_TYPES[packType]||PACK_TYPES.pro;
  return access==='developer'||access==='tester'?0:config.cost;
}

const RARITY_ORDER = ['BRONZE','SILVER','GOLD','DIAMOND','GALAXY'];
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
