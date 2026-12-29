// Sixteen rarities. A card's rarity is simply where its rating falls, so it always means the same thing.
// Midnight and up is for players who were stars: career role players stop at 89. The last three only exist as
// One Night cards (see data/nights.js), one real game each.
export const RARITIES={
 BLACKTOP:{name:'Blacktop',min:55,max:67,sell:15,color:'#b98d6d'},STEEL:{name:'Steel',min:68,max:71,sell:25,color:'#c5cedb'},BRASS:{name:'Brass',min:72,max:75,sell:40,color:'#e8b84c'},JADE:{name:'Jade',min:76,max:79,sell:65,color:'#3fdc8d'},
 COBALT:{name:'Cobalt',min:80,max:82,sell:105,color:'#5a97ff'},CRIMSON:{name:'Crimson',min:83,max:85,sell:170,color:'#ff4d6a'},VIOLET:{name:'Violet',min:86,max:88,sell:280,color:'#b48cff'},MIDNIGHT:{name:'Midnight',min:89,max:90,sell:450,color:'#8ea6ff'},
 GLACIER:{name:'Glacier',min:91,max:92,sell:720,color:'#62dfe8'},ROSE:{name:'Rose',min:93,max:94,sell:1150,color:'#ff8fb9'},AURORA:{name:'Aurora',min:95,max:96,sell:1900,color:'#7dffc8'},ECLIPSE:{name:'Eclipse',min:97,max:98,sell:3400,color:'#ffa53a'},
 LASTSHOT:{name:'Last Shot',min:99,max:99,sell:6500,color:'#ff4a3d'},CENTURY:{name:'Century',min:100,max:100,sell:11000,color:'#fff1c9'},UNTOUCHABLE:{name:'Untouchable',min:101,max:101,sell:20000,color:'#ff6be8'},IMMORTAL:{name:'Immortal',min:102,max:102,sell:40000,color:'#ffd54a'},
};
export const RARITY_ORDER=Object.keys(RARITIES);
export const TOP_RATING=102;
export const rarityRank=name=>RARITY_ORDER.indexOf(name);
export const rarityOf=rating=>{const value=Number(rating)||0;let found='BLACKTOP';for(const name of RARITY_ORDER)if(value>=RARITIES[name].min)found=name;return found;};
export const rarityBounds=name=>RARITIES[name]?[RARITIES[name].min,RARITIES[name].max]:[55,TOP_RATING];
export const sellCardValue=rating=>RARITIES[rarityOf(rating)].sell;
