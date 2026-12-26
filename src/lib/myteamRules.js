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

// Special card series. The boost only counts in HardwoodVault games.
export const SERIES = {
  frostbite:{id:'frostbite',name:'FROSTBITE',boost:{drive:3,mid:3,three:3},defense:2,text:'+3 on every shot and +2 on defense'},
  deeprange:{id:'deeprange',name:'DEEP RANGE',boost:{three:7},defense:0,text:'+7 from three'},
  rimrattler:{id:'rimrattler',name:'RIM RATTLER',boost:{drive:7},defense:0,text:'+7 on drives'},
  clamps:{id:'clamps',name:'CLAMPS',boost:{},defense:6,text:'+6 on defense'},
  legend:{id:'legend',name:'LEGEND',boost:{mid:4},defense:2,text:'+4 from mid-range and +2 on defense'},
};
// Chance that a Gold or better card comes out as a special series.
export const SERIES_CHANCE = .12;
export const PACK_GROUPS = [['winter','Winter drop'],['special','Specials'],['store','Everyday'],['premium','Premium']];

const odds=(GALAXY,DIAMOND,GOLD,SILVER,BRONZE)=>({GALAXY,DIAMOND,GOLD,SILVER,BRONZE});
export const PACK_TYPES = {
  frostbite:{id:'frostbite',name:'FROSTBITE PACK',group:'winter',cost:3500,count:5,series:{ids:['frostbite'],chance:.5,first:true},theme:'winter',description:'Five cards, no Bronze. The guaranteed card is always a Frostbite.',odds:odds(6,20,44,30,0),guarantee:{min:'GOLD',odds:odds(20,40,40,0,0)}},
  christmascheer:{id:'christmascheer',name:'CHRISTMAS CHEER',group:'winter',cost:5000,count:7,series:{ids:['frostbite'],chance:.25},theme:'christmas',description:'Seven cards, no Bronze. The guaranteed card is a Galaxy more often than not.',odds:odds(10,30,35,25,0),perfect:.5,guarantee:{min:'DIAMOND',odds:odds(55,45,0,0,0)}},
  newyearspecial:{id:'newyearspecial',name:'NEW YEARS SPECIAL',group:'winter',cost:6500,count:7,theme:'newyears',description:'Seven cards, no Bronze, and one guaranteed Galaxy.',odds:odds(14,36,35,15,0),perfect:.5,guarantee:{min:'GALAXY',odds:odds(100,0,0,0,0)}},
  christmas:{id:'christmas',name:'CHRISTMAS PACK',group:'winter',cost:1800,count:5,theme:'christmas',description:'Five holiday cards with a guaranteed Gold or better.',odds:odds(2,10,25,33,30),guarantee:{min:'GOLD',odds:odds(10,30,60,0,0)}},
  newyears:{id:'newyears',name:'NEW YEAR PACK',group:'winter',cost:2200,count:6,theme:'newyears',description:'Six cards with a guaranteed Diamond or better.',odds:odds(4,16,30,30,20),guarantee:{min:'DIAMOND',odds:odds(30,70,0,0,0)}},
  legends:{id:'legends',name:'LEGENDS PACK',group:'special',cost:7500,count:3,pool:'legends',description:'Three retired greats, all Diamond or Galaxy.',odds:odds(35,65,0,0,0),guarantee:{min:'GALAXY',odds:odds(100,0,0,0,0)}},
  legendchance:{id:'legendchance',name:'LEGEND CHANCE',group:'special',cost:2800,count:4,legendChance:.3,description:'Four cards, no Bronze. The guaranteed card has a 30% chance to be a legend.',odds:odds(5,20,45,30,0),guarantee:{min:'DIAMOND',odds:odds(35,65,0,0,0)}},
  sharpshooter:{id:'sharpshooter',name:'SHARP SHOOTER',group:'special',cost:2600,count:4,series:{ids:['deeprange'],chance:.4,first:true},positions:['PG','SG','SF','G'],description:'Guards and wings only. The guaranteed card is always a Deep Range.',odds:odds(5,18,42,35,0),guarantee:{min:'GOLD',odds:odds(15,40,45,0,0)}},
  rimrattlers:{id:'rimrattlers',name:'RIM RATTLERS',group:'special',cost:2600,count:4,series:{ids:['rimrattler','clamps'],chance:.4,first:true},positions:['SF','PF','C','F'],description:'Forwards and bigs only. The guaranteed card is a Rim Rattler or a Clamps.',odds:odds(5,18,42,35,0),guarantee:{min:'GOLD',odds:odds(15,40,45,0,0)}},
  scouting:{id:'scouting',name:'SCOUTING PACK',group:'store',cost:250,count:3,description:'Three cards and a low price.',odds:odds(1,4,15,35,45),guarantee:{min:'SILVER',odds:odds(1,7,22,70,0)}},
  pro:{id:'pro',name:'PRO PACK',group:'store',cost:750,count:5,description:'Five cards with a guaranteed Gold or better.',odds:odds(2,8,20,35,35),guarantee:{min:'GOLD',odds:odds(5,20,75,0,0)}},
  backcourt:{id:'backcourt',name:'BACKCOURT PACK',group:'store',cost:900,count:4,positions:['PG','SG','G'],description:'Four guards with a guaranteed Gold or better.',odds:odds(2,9,24,35,30),guarantee:{min:'GOLD',odds:odds(6,24,70,0,0)}},
  frontcourt:{id:'frontcourt',name:'FRONTCOURT PACK',group:'store',cost:900,count:4,positions:['SF','PF','C','F'],description:'Four forwards and centers with a guaranteed Gold or better.',odds:odds(2,9,24,35,30),guarantee:{min:'GOLD',odds:odds(6,24,70,0,0)}},
  startingfive:{id:'startingfive',name:'STARTING FIVE',group:'store',cost:2500,count:5,slots:['PG','SG','SF','PF','C'],description:'One card for every position. No Bronze.',odds:odds(5,15,45,35,0),guarantee:{min:'GOLD',odds:odds(15,35,50,0,0)}},
  elite:{id:'elite',name:'ELITE PACK',group:'premium',cost:1500,count:5,description:'Five cards with a guaranteed Diamond or better.',odds:odds(6,18,36,30,10),guarantee:{min:'DIAMOND',odds:odds(25,75,0,0,0)}},
  primetime:{id:'primetime',name:'PRIME TIME',group:'premium',cost:3000,count:4,description:'Four cards, all Gold or better, with a guaranteed Diamond or better.',odds:odds(10,35,55,0,0),guarantee:{min:'DIAMOND',odds:odds(35,65,0,0,0)}},
  galaxy:{id:'galaxy',name:'GALAXY CHASE',group:'premium',cost:4000,count:3,description:'Three cards, no Bronze, and an even shot at a Galaxy on the guaranteed card.',odds:odds(12,33,35,20,0),guarantee:{min:'DIAMOND',odds:odds(50,50,0,0,0)}},
  perfect99:{id:'perfect99',name:'PERFECT 99',group:'premium',cost:12000,count:1,description:'One Galaxy card that is always a 99 OVR.',odds:odds(100,0,0,0,0),perfect:1,guarantee:{min:'GALAXY',odds:odds(100,0,0,0,0)}},
};
// Every tenth pack you open earns a free Galaxy Chase.
export const METER_SIZE = 10, METER_REWARD = 'galaxy';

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
export function cardKey(player, rarity, series) {
  const name = String(player?.name||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  return (name || String(player?.id))+':'+rarity+(series && series!=='legend' ? ':'+series : '');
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

// A whole pack, with legends and special series applied on top of the published odds.
export function openVaultPack(players, legends, packType, { owned = new Set(), random = Math.random, boost = 1 } = {}) {
  const config = PACK_TYPES[packType] || PACK_TYPES.pro;
  const pulls = drawPack(config.pool==='legends' ? legends : players,packType,{ random,boost });
  if (config.legendChance && pulls.length && random()<config.legendChance) {
    const [pull] = drawPack(legends,packType,{ random,boost });
    if (pull) pulls[0] = pull;
  }
  const seen = new Set(owned);
  return pulls.map((pull,index) => {
    const legend = String(pull.player.id).startsWith('legend-');
    let series = legend ? 'legend' : null;
    if (!legend && RARITY_ORDER.indexOf(pull.rarity)>=2) {
      const rule = config.series, certain = index===0 && rule?.first;
      if (certain || random()<(rule?.chance ?? SERIES_CHANCE)) {
        const ids = rule?.ids || ['deeprange','rimrattler','clamps'];
        series = ids[Math.min(ids.length-1,Math.floor(random()*ids.length))];
      }
    }
    const key = cardKey(pull.player,pull.rarity,series), isDuplicate = seen.has(key);
    seen.add(key);
    return { ...pull,series,isDuplicate };
  });
}

// Every card that can be pulled in its standard version, plus the legends.
export function buildGallery(players, legends = []) {
  const editions = buildEditionPool(players), rows = [];
  for (const rarity of RARITY_ORDER) for (const row of editions[rarity]) rows.push({ id:cardKey(row.player,rarity),player:row.player,ovr:row.ovr,rarity,series:null });
  for (const player of legends) { const ovr=ratingOf(player),rarity=rarityOf(ovr); rows.push({ id:cardKey(player,rarity),player,ovr,rarity,series:'legend' }); }
  return rows.sort((a,b) => b.ovr-a.ovr || a.player.name.localeCompare(b.player.name));
}

// The best lineup these cards can make. Never uses the same player twice.
export function bestLineup(cards) {
  const personOf = card => cardKey(card.player,'');
  const options = POSITIONS.map(slot => {
    const seen = new Set();
    return cards.filter(card => fitsPosition(card.player,slot)).sort((a,b) => cardRating(b)-cardRating(a)).filter(card => !seen.has(personOf(card)) && seen.add(personOf(card))).slice(0,6);
  });
  let best = { score:-1,cards:[] };
  const search = (index,picked,used,score) => {
    if (index===POSITIONS.length) { if (score>best.score) best={ score,cards:picked }; return; }
    for (const card of options[index]) if (!used.has(personOf(card))) search(index+1,[...picked,card],new Set(used).add(personOf(card)),score+cardRating(card)+1000);
    search(index+1,[...picked,null],used,score);
  };
  search(0,[],new Set(),0);
  return Object.fromEntries(POSITIONS.map((slot,index) => [slot,best.cards[index]?.id||null]).filter(([,id]) => id));
}

// Cards an auto-sell would take. Lineup, locked, special and Gold-or-better cards are never included.
export const AUTO_SELL_TIERS = ['BRONZE','SILVER'];
export function autoSellList(cards, lineup, locked = [], { tiers = AUTO_SELL_TIERS, duplicatesOnly = false } = {}) {
  const kept = new Set(locked), allowed = tiers.filter(tier => AUTO_SELL_TIERS.includes(tier)), counts = new Map();
  const free = card => allowed.includes(card.rarity) && !card.series && !kept.has(card.id) && canSellCard(card.id,lineup);
  if (!duplicatesOnly) return cards.filter(free);
  for (const card of cards) { const key=cardKey(card.player,card.rarity); counts.set(key,(counts.get(key)||0)+1); }
  return cards.filter(card => { const key=cardKey(card.player,card.rarity); if (!free(card) || counts.get(key)<2) return false; counts.set(key,counts.get(key)-1); return true; });
}
