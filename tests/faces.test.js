// Scanning a face: points in, a head out, and nothing but numbers kept.
import test from 'node:test';import assert from 'node:assert/strict';
import {fitAgain,fitPoints,lookAt,marks,middleOf,openPoints,packPoints,recipeFrom,shapeOf,standUp} from '../src/lib/faceFit.js';
import {CUTS,buildFace,cleanRecipe,faceKey,fillBook,gymSkin,recipeFor} from '../src/lib/faceRecipe.js';
import {FACE_SHAPES} from '../src/lib/man.js';
const {avg,fields,names,n,twin}=marks(),roll=(seed=>()=>(seed=seed*16807%2147483647)/2147483647)(77);
// A head with these shapes, turned a little, as the points a camera would see.
const seen=(shape,{turn=0,noise=0}={})=>{const p=new Float32Array(n*3),c=Math.cos(turn),s=Math.sin(turn);for(let i=0;i<n;i++){const q=[0,1,2].map(k=>{let v=avg[i*3+k];for(const [id,x] of Object.entries(shape))v+=fields[names.indexOf(id)][i*3+k]*x;return v;});p[i*3]=(c*q[0]-s*q[1])*260+(roll()-.5)*noise;p[i*3+1]=(s*q[0]+c*q[1])*260+(roll()-.5)*noise;p[i*3+2]=q[2]*260+(roll()-.5)*noise;}return p;};
const field=shape=>{const v=new Float32Array(n*3);for(const [id,x] of Object.entries(shape)){const j=names.indexOf(id);if(j>=0)for(let i=0;i<v.length;i++)v[i]+=fields[j][i]*x;}return v;},far=(a,b)=>{let s=0;for(let i=0;i<a.length;i++)if(i%3!==1)s+=(a[i]-b[i])**2;return Math.sqrt(s/n);};
test('the map of the face is even on both sides and sits on the head',()=>{assert.equal(n,468);for(let i=0;i<n;i++){assert.equal(twin[twin[i]],i);assert.ok(Math.abs(avg[i*3]+avg[twin[i]*3])<.004);assert.ok(avg[i*3+2]>5.9&&avg[i*3+2]<6.7);}});
test('it finds the shapes a face was made with, even turned to the side',()=>{
 for(const turn of [0,.2,-.25]){const shape={noseW:.8,jawW:-.6,wide:.5,mouthW:.5,browZ:-.5},got=fitPoints(seen(shape,{turn,noise:.6}));assert.ok(Math.abs(got.turn-(-turn*180/Math.PI))<4||Math.abs(got.turn-turn*180/Math.PI)<4,'knows which way he faces, '+got.turn);const none=far(field(shape),field({})),left=far(field(shape),field(got.shape));assert.ok(left<none*.62,'most of it is explained: '+left.toFixed(4)+' of '+none.toFixed(4));assert.ok(got.shape.noseW>.25&&got.shape.jawW<-.15);}
 assert.ok(Object.keys(fitPoints(seen({},{noise:.2})).shape).every(id=>FACE_SHAPES.includes(id)));assert.ok(fitPoints(seen({})).miss<.0015);
});
test('smiling is not a face shape',()=>{const j=names.indexOf('open'),p=seen({noseW:.4});for(let i=0;i<p.length;i++)p[i]+=fields[j][i]*260;const got=fitPoints(p);assert.ok(got.mood.open>.5);assert.equal(got.shape.open,undefined);assert.equal(got.shape.smile,undefined);});
test('the scan packs small and builds the same face again later',()=>{const f=fitPoints(seen({noseL:.7,chinW:.6},{noise:.4})),text=packPoints(f.off);assert.equal(text.length,1872);const back=openPoints(text),again=fitAgain(back);assert.ok(far(field(f.shape),field(again.shape))<.0016);assert.equal(openPoints('AAAA'),null);assert.ok(Object.keys(shapeOf(back)).length>0);const mid=middleOf([f.off,f.off,back]);assert.ok(Math.abs(mid[10]-f.off[10])<.002);});
test('colors, beard and hair come off the picture, and the result is always a face that can be built',()=>{
 // A drawn headshot: skin, a dark beard, black hair above, and nothing behind him.
 const W=300,H=320,d=new Uint8ClampedArray(W*H*4),pts=seen({}),list=[];let x0=1e9,z1=-1e9;for(let i=0;i<n;i++){x0=Math.min(x0,-pts[i*3]);z1=Math.max(z1,pts[i*3+2]);}for(let i=0;i<n;i++)list.push({x:(-pts[i*3]-x0+75)/W,y:(z1-pts[i*3+2]+90)/H,z:-pts[i*3+1]/W});const at=i=>[list[i].x*W,list[i].y*H],[cx,cy]=[at(4)[0],(at(10)[1]+at(152)[1])/2],lip=at(0)[1],hair=at(10)[1]-4;
 for(let y=0;y<H;y++)for(let x=0;x<W;x++){const k=(y*W+x)*4,inside=((x-cx)/72)**2+((y-cy)/106)**2<1&&y>40;if(!inside)continue;const c=y<hair?[22,18,16]:y>lip+16||Math.abs(x-cx)>40&&y>lip-34?[40,28,22]:[120,82,58];d[k]=c[0];d[k+1]=c[1];d[k+2]=c[2];d[k+3]=255;}
 const look=lookAt({list,pixels:d,w:W,h:H}),r=recipeFrom(look);assert.equal(r.from,'scan');assert.equal(r.beard,3);assert.ok(parseInt(r.skin.slice(1,3),16)>90&&parseInt(r.skin.slice(1,3),16)<130);assert.ok(parseInt(r.hair.slice(1,3),16)<50);assert.ok(CUTS.some(([id])=>id===r.cut)&&r.cut!=='bald');const b=buildFace(r);assert.ok(b.mane.every(Number.isFinite)&&b.beard.every(Number.isFinite));
 const empty=lookAt({list,pixels:new Uint8ClampedArray(W*H*4),w:W,h:H});assert.ok(cleanRecipe(recipeFrom(empty)));
});
test('a father and his son keep their own faces',()=>{assert.notEqual(faceKey('Tim Hardaway Jr.'),faceKey('Tim Hardaway'));assert.equal(faceKey('Nikola Jokić'),'nikolajokic');fillBook([{key:'timhardaway',recipe:{skin:'#5a3422'}},{key:'bad'},{key:'x',recipe:null}]);assert.equal(recipeFor('Tim Hardaway').skin,'#5a3422');assert.equal(recipeFor('Tim Hardaway Jr.'),null);});
test('skin from a headshot gets its gym color back, and a color you picked stays',()=>{
 const parts=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)),spread=c=>c[0]-c[2],l=c=>c[0]*.3+c[1]*.59+c[2]*.11;
 for(const hex of ['#ddae99','#f1cbbe','#f1b8ad']){const was=parts(hex),now=parts(gymSkin(hex));assert.ok(spread(now)>spread(was)*1.2&&l(now)<l(was),hex+' was washed out');assert.ok(now[0]>now[1]&&now[1]>now[2]);assert.ok(now[1]-now[2]>(now[0]-now[1])*.55,hex+' isn’t pink');}
 const orange=parts(gymSkin('#c66b40'));assert.ok(spread(orange)<110);assert.equal(gymSkin('#a1614e'),'#a1614e');
 const recipe={skin:'#f1cbbe',cut:'fade'};assert.notEqual(buildFace(cleanRecipe({...recipe,from:'scan'})).skin,'#f1cbbe');assert.equal(buildFace(cleanRecipe({...recipe,from:'made'})).skin,'#f1cbbe');
});
