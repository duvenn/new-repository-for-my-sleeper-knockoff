import {TEAM_PHOTOS} from '../data/teamPhotos.js';
import {franchiseOf} from './cardLibrary.js';
const keyFor=player=>String(player.id).replace(/^p-/,'')+'-'+franchiseOf(player.team);
export const teamPhoto=player=>{const key=keyFor(player);return TEAM_PHOTOS[key]?'/assets/card-photos/'+key+'.jpg':null;};
export const teamPhotoCredit=player=>TEAM_PHOTOS[keyFor(player)]||null;
