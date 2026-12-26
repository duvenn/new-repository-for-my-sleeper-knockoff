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
// The floor never changes during a game, so it is drawn once.
export function paintFloor(view,tone,mark){
 const {s,sq}=view,w=Math.ceil(50*s),h=Math.ceil(47*s*sq),d=Math.min(2,globalThis.devicePixelRatio||1),out=sheet(Math.ceil(w*d),Math.ceil(h*d)),c=out.getContext('2d');c.scale(d,d);
 const wood=c.createLinearGradient(0,0,0,h);wood.addColorStop(0,'#b98650');wood.addColorStop(1,'#d9a768');c.fillStyle=wood;c.fillRect(0,0,w,h);
 const plank=s*1.25;for(let x=0,i=0;x<w;x+=plank,i++){for(let y=-(i%4)*h*.13,j=0;y<h;y+=h*.31,j++){c.fillStyle=['#00000010','#ffffff0c','#5a2f0e14','#00000006'][(i*7+j*3)%4];c.fillRect(x,y,plank-.5,h*.31-.6);}}
 const X=x=>x*s,Y=y=>y*s*sq;c.fillStyle=tone.paint;c.fillRect(X(17),0,X(16),Y(19));c.fillStyle=tone.paint+'55';c.beginPath();c.ellipse(X(25),Y(47),X(6),Y(6),0,Math.PI,Math.PI*2);c.fill();
 c.strokeStyle='#fffdf5';c.lineWidth=Math.max(1.6,s*.2);c.beginPath();c.rect(X(.3),Y(.3),X(49.4),Y(46.6));c.rect(X(17),0,X(16),Y(19));c.moveTo(X(31),Y(19));c.ellipse(X(25),Y(19),X(6),Y(6),0,0,Math.PI*2);c.moveTo(X(3),0);c.lineTo(X(3),Y(14));const a=Math.acos(22/23.75);c.ellipse(X(25),Y(5.3),X(23.75),Y(23.75),0,Math.PI-a,a,true);c.lineTo(X(47),0);c.moveTo(X(31),Y(47));c.ellipse(X(25),Y(47),X(6),Y(6),0,0,Math.PI,true);c.moveTo(X(29),Y(5.3));c.ellipse(X(25),Y(5.3),X(4),Y(4),0,0,Math.PI);c.stroke();
 c.save();c.translate(X(25),Y(35.5));c.scale(1,sq);c.globalAlpha=.2;c.fillStyle=tone.paint;c.textAlign='center';c.textBaseline='middle';c.font='italic 800 '+s*5.4+'px "Barlow Condensed","Arial Narrow",sans-serif';c.fillText(mark,0,0,X(40));c.restore();
 const shade=c.createRadialGradient(w/2,h*.42,h*.2,w/2,h*.5,h*1.05);shade.addColorStop(0,'#fff3d61f');shade.addColorStop(1,'#1a0b0466');c.fillStyle=shade;c.fillRect(0,0,w,h);return {img:out,w,h};
}
