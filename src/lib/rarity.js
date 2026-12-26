// Ten rarities. A card's rarity is simply where its rating falls, so it always means the same thing.
// Amethyst and up is for players who were stars. Career role players stop at Ruby, 89.
export const RARITIES={
 BRONZE:{name:'Bronze',min:55,max:69,sell:20},SILVER:{name:'Silver',min:70,max:74,sell:35},GOLD:{name:'Gold',min:75,max:79,sell:60},EMERALD:{name:'Emerald',min:80,max:83,sell:110},SAPPHIRE:{name:'Sapphire',min:84,max:86,sell:190},
 RUBY:{name:'Ruby',min:87,max:89,sell:330},AMETHYST:{name:'Amethyst',min:90,max:91,sell:560},DIAMOND:{name:'Diamond',min:92,max:94,sell:950},GALAXY:{name:'Galaxy',min:95,max:97,sell:1700},SUPERNOVA:{name:'Supernova',min:98,max:99,sell:4000},
};
export const RARITY_ORDER=Object.keys(RARITIES);
export const rarityRank=name=>RARITY_ORDER.indexOf(name);
export const rarityOf=rating=>{const value=Number(rating)||0;let found='BRONZE';for(const name of RARITY_ORDER)if(value>=RARITIES[name].min)found=name;return found;};
export const rarityBounds=name=>RARITIES[name]?[RARITIES[name].min,RARITIES[name].max]:[55,99];
export const sellCardValue=rating=>RARITIES[rarityOf(rating)].sell;
