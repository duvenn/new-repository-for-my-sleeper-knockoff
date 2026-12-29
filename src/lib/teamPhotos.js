import {TEAM_PHOTOS} from '../data/teamPhotos.js';
// The exact team, not the franchise: a Sonics card can't wear a Thunder jersey.
const keyFor=player=>String(player.id).replace(/^p-/,'')+'-'+player.team;
export const teamPhoto=player=>{const key=keyFor(player);return TEAM_PHOTOS[key]?'/assets/card-photos/'+key+'.jpg':null;};
export const teamPhotoCredit=player=>TEAM_PHOTOS[keyFor(player)]||null;
