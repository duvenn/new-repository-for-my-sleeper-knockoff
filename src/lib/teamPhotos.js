import {TEAM_PHOTOS} from '../data/teamPhotos.js';
import {PHOTO_FOCUS} from '../data/photoFocus.js';
// The exact team, not the franchise: a Sonics card can't wear a Thunder jersey.
const keyFor=player=>String(player.id).replace(/^p-/,'')+'-'+player.team;
export const teamPhoto=player=>{const key=keyFor(player);return TEAM_PHOTOS[key]?'/assets/card-photos/'+key+'.jpg':null;};
export const teamPhotoCredit=player=>TEAM_PHOTOS[keyFor(player)]||null;
// How a card frames it, as style values. The picture itself never changes.
export const photoFrame=player=>{const [size,left,top]=PHOTO_FOCUS[keyFor(player)]||[1,0,0];return {'--s':size,'--l':left,'--t':top};};
