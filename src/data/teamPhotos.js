// In-game photos for a player's cards with one team. Key: the player, then the franchise he's wearing in the photo.
// Files are 640 by 896 JPGs in public/assets/card-photos, cropped so his face is in the upper middle.
// The photographer has to be credited wherever a photo is used, so every entry needs all four parts.
const BY='https://creativecommons.org/licenses/by/2.0/',COMMONS='https://commons.wikimedia.org/wiki/File:';
export const TEAM_PHOTOS={
 'giannisantetokounmpo-MIL':{by:'Erik Drost',license:'CC BY 2.0',licenseUrl:BY,source:COMMONS+'Giannis_Antetokoummpo_(31669417562).jpg'},
 'lukadoncic-DAL':{by:'Erik Drost, crop by Shakeydeal33',license:'CC BY 2.0',licenseUrl:BY,source:COMMONS+'Luka_Doncic_2021_(cropped).jpg'},
};
