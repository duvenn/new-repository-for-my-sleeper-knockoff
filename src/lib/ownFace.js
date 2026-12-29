// Your own face on your own player. The picture is cropped on this device and never leaves it: it is not uploaded and not
// part of the cloud save.
const keyFor=userId=>'courtside-road-face:'+(userId||'local');
export function readFace(userId){try{const value=localStorage.getItem(keyFor(userId));return value?.startsWith('data:image/')?value:null;}catch{return null;}}
export function writeFace(userId,data){try{if(data)localStorage.setItem(keyFor(userId),data);else localStorage.removeItem(keyFor(userId));return true;}catch{return false;}}
// Red over green over blue, not too gray and not too loud. True for every skin tone, false for walls, shirts and sky.
export const isSkin=(r,g,b)=>r>g&&g>=b*.92&&r-b>10&&r-b<150&&r>42&&(r-g)/r>.06&&(r-g)/r<.52;
// The part of the photo inside the oval, as a small picture. view: {x, y, k} is where the photo sits in a w by h frame.
export function cropFace(img,view,w,h){const c=document.createElement('canvas');c.width=256;c.height=320;const g=c.getContext('2d'),s=256/w;g.drawImage(img,view.x*s,view.y*s,img.naturalWidth*view.k*s,img.naturalHeight*view.k*s);
 // Skin color from the cheeks and nose, so his neck and arms match. Only pixels that could be skin count: if the photo
 // isn't lined up it would find a wall, and then he keeps the color he has.
 let r=0,gg=0,b=0,n=0,all=0;try{for(const [x,y] of [[84,186],[172,186],[128,170]]){const d=g.getImageData(x-14,y-14,28,28).data;for(let i=0;i<d.length;i+=4){all++;if(!isSkin(d[i],d[i+1],d[i+2]))continue;r+=d[i];gg+=d[i+1];b+=d[i+2];n++;}}}catch{/* the photo can't be read, keep the color he has */}
 if(n<all*.45)n=0;
 return {data:c.toDataURL('image/jpeg',.86),skin:n?'#'+[r,gg,b].map(v=>Math.round(v/n).toString(16).padStart(2,'0')).join(''):null};}
