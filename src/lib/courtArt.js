// Pictures for the live court. Each player is painted once into a small sprite and reused every frame.
import {faceUrl} from './faces.js';
const W=176,H=196;
const sheet=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
const surname=name=>String(name||'').split(' ').slice(1).join(' ')||String(name||'');
const light=hex=>{const n=parseInt(String(hex).slice(1,7),16)||0;return ((n>>16)*299+(n>>8&255)*587+(n&255)*114)/1000>150;};
function outline(source,color,size){
 const flat=sheet(source.width,source.height),f=flat.getContext('2d');f.drawImage(source,0,0);f.globalCompositeOperation='source-in';f.fillStyle=color;f.fillRect(0,0,flat.width,flat.height);
 const out=sheet(source.width,source.height),c=out.getContext('2d');for(let i=0;i<12;i++){const a=i/12*Math.PI*2;c.drawImage(flat,Math.cos(a)*size,Math.sin(a)*size);}c.drawImage(source,0,0);return out;
}
// No photo: a jersey with the number on it.
export function jersey(card,[main,trim]){
 const s=sheet(),c=s.getContext('2d'),p=card.player||{};c.lineJoin='round';c.fillStyle=main;c.beginPath();c.moveTo(52,22);c.quadraticCurveTo(60,64,88,66);c.quadraticCurveTo(116,64,124,22);c.lineTo(146,30);c.quadraticCurveTo(140,78,160,96);c.lineTo(156,184);c.quadraticCurveTo(88,196,20,184);c.lineTo(16,96);c.quadraticCurveTo(36,78,30,30);c.closePath();c.fill();
 c.strokeStyle=trim;c.lineWidth=7;c.beginPath();c.moveTo(52,22);c.quadraticCurveTo(60,64,88,66);c.quadraticCurveTo(116,64,124,22);c.moveTo(30,30);c.quadraticCurveTo(36,78,16,96);c.moveTo(146,30);c.quadraticCurveTo(140,78,160,96);c.stroke();
 c.fillStyle=trim;c.textAlign='center';c.font='800 26px "Barlow Condensed","Arial Narrow",sans-serif';c.fillText(surname(p.name).toUpperCase().slice(0,11),88,98,112);c.font='800 84px "Barlow Condensed","Arial Narrow",sans-serif';c.fillText(String(p.number??''),88,172);return s;
}
export function makeSprite(card,colors,rim,onReady){
 const pair=light(colors[0])&&light(colors[1])?[colors[0],'#16161d']:!light(colors[0])&&!light(colors[1])?[colors[0],'#ffffff']:colors,sprite={img:outline(jersey(card,pair),rim,4),face:false};
 const url=card.photo;if(!url)return sprite;
 const img=new Image();let tried=false;img.decoding='async';
 img.onload=()=>{const s=sheet(),c=s.getContext('2d'),k=(H-14)/img.naturalHeight,w=img.naturalWidth*k;c.beginPath();c.moveTo(8,0);c.lineTo(W-8,0);c.lineTo(W-8,H-52);c.quadraticCurveTo(W-10,H-8,W/2,H-6);c.quadraticCurveTo(10,H-8,8,H-52);c.closePath();c.clip();c.drawImage(img,W/2-w/2,8,w,H-14);sprite.img=outline(s,rim,4);sprite.face=true;onReady?.();};
 img.onerror=()=>{if(!tried&&faceUrl(url)!==url){tried=true;img.src=url;}};
 img.src=faceUrl(url,260);return sprite;
}
export const SPRITE=[W,H];
