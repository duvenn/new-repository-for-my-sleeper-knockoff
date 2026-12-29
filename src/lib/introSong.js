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
// The soundtrack steps aside while a game is on, in every mode, and picks up where it left off afterwards.
export const MUSIC_HOLD='courtside:music-hold';
let games=0,quiet=false,timer=0;
const tell=on=>{quiet=on;window.dispatchEvent(new CustomEvent(MUSIC_HOLD,{detail:on}));};
export const musicHeld=()=>games>0;
// One game often follows another right away, or draws its court again in the middle. That still counts as one long hold,
// so the player only ever hears "stop" once and "go on" once.
export function holdMusic(){
 let gone=false;games++;globalThis.clearTimeout(timer);if(!quiet)tell(true);
 return()=>{if(gone)return;gone=true;games--;if(!games){globalThis.clearTimeout(timer);timer=globalThis.setTimeout(()=>{if(!games&&quiet)tell(false);},400);}};
}
