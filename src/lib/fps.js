// A small frame counter for developers. It measures real frames and stays on top of every screen until it is switched off.
import {fxLevel,LEVELS} from './motion.js';
let box=null,frame=0;
export const fpsOn=()=>Boolean(box);
export function toggleFps(){
 if(box){cancelAnimationFrame(frame);box.remove();box=null;return false;}
 box=document.createElement('div');box.className='dev-fps';box.setAttribute('aria-hidden','true');document.body.append(box);let last=performance.now(),since=last,count=0,worst=0;
 const loop=now=>{frame=requestAnimationFrame(loop);const gap=now-last;last=now;count++;worst=Math.max(worst,gap);if(now-since<500)return;box.textContent=Math.round(count*1000/(now-since))+' fps, slowest '+Math.round(worst)+' ms, effects '+LEVELS[fxLevel()];since=now;count=0;worst=0;};
 frame=requestAnimationFrame(loop);return true;
}
