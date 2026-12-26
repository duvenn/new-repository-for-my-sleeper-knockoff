// Lets an opening start one of the listener's own songs. The music player answers if it has one.
import {soundPrefs} from './sound.js';
export const INTRO_SONG='courtside:intro-song';
let count=0,playing=false;
export const reportMusic=(songs,on)=>{count=songs;playing=on;};
// True when the title will have the listener's own music under it.
export function askForIntroSong(opening){
 if(!soundPrefs().intro)return false;if(playing)return true;if(!opening||!count)return false;
 window.dispatchEvent(new Event(INTRO_SONG));return true;
}
