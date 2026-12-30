// Puts players on the graphics card: one body everyone shares, one shape per player, his uniform, his face and his hair.
// arena.js owns the scene and calls this for the people in it.
import {HEAD_PIVOT,POINTS,headFor,man,shapeMan,spanOf} from './man.js';
import {strandsOf,weaveOf} from './strands.js';
import {BODY_F,BODY_V,COLORS,DEPTH_F,DEPTH_V,HAIR_F,HAIR_V,ROPE_F,ROPE_V} from './bodyShader.js';
import {BONE_FLOATS,middleOf} from './skeleton.js';
import {rgb} from './kitArt.js';
import {fetchTile,fiberTile,grainTile,hairSteps,inkTile,tileNow} from './tiles.js';
const {max,min,hypot}=Math,color=(list,i,c)=>{const [r,g,b]=rgb(c);list[i*3]=(r/255)**1;list[i*3+1]=(g/255)**1;list[i*3+2]=(b/255)**1;};
// The triangles hair and beards grow on, picked out of the head once. The same lines as in the shader, with room to spare.
const mix=(a,b,t)=>a+(b-a)*t,soft=(a,b,v)=>{const t=min(1,max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
export function hairLine(x,y,line=0){x=Math.abs(x);const front=line+6.6-1.15*x*x-.55*x*soft(.12,.24,x);let side=mix(6.40,front,soft(.34,.46,y));side=mix(side,6.44,soft(.26,.19,y)*soft(.06,.14,y));side=mix(side,6.10,soft(.10,0,y));return mix(side,6.27,soft(.20,.235,y)*soft(.315,.275,y)*soft(.19,.22,x));}
function growing(index,m){
 const scalp=[],jaw=[];for(let i=0;i<index.length;i+=3){const t=[index[i],index[i+1],index[i+2]];if(t.some(k=>m.mat[k]!==1))continue;const p=t.map(k=>[Math.abs(m.pos[k*3]),m.pos[k*3+1],m.pos[k*3+2]]),[x,y,z]=[0,1,2].map(c=>(p[0][c]+p[1][c]+p[2][c])/3);
  // Ears stick out past the side of the head and stay bare.
  const ear=y>.085&&y<.225&&z<6.41&&z>6.19&&x>.247;if(ear)continue;if(p.some(([a,b,c])=>c>hairLine(a,b,-.09)-.03))scalp.push(...t);if(z<6.44&&z>5.88&&y>.07&&!(x<.17&&z>6.21)&&!(y>.36&&z>6.24))jaw.push(...t);}
 return [scalp,jaw];
}
// What everybody shares is worked out once for the whole app, a piece at a time so the first game doesn't hold the page up.
const small={};
export function* warmPeople(){
 const m=man();yield 'body';if(!small.fiber){small.fiber=fiberTile();yield 'fiber';}if(!small.grain){const ink=inkTile(256);yield 'ink';small.grain=grainTile(256,ink);yield 'grain';}if(!small.hair)small.hair=yield* hairSteps();
 if(!small.rest){const rest=new ArrayBuffer(POINTS*24),rf=new Float32Array(rest),rb=new Uint8Array(rest);for(let i=0;i<POINTS;i++){for(let c=0;c<3;c++)rf[i*6+c]=m.pos[i*3+c];const at=i*24+12;rb[at]=m.ao[i];rb[at+1]=m.mat[i];rb[at+2]=min(255,m.limb[i]/75/3.4*255);rb[at+3]=255;for(let k=0;k<4;k++){rb[at+4+k]=m.bone[k*POINTS+i];rb[at+8+k]=m.weight[k*POINTS+i];}}small.rest=rest;yield 'points';}
 if(!small.grow){small.grow=[growing(m.index[0],m),growing(m.index[1],m)];yield 'grow';}
}
export function createPeople(gl,{make,texture,count,light=false}){
 for(const step of warmPeople())void step;const m=man(),body=make(BODY_V,BODY_F),fur=make(HAIR_V,HAIR_F),ropeP=make(ROPE_V,ROPE_F),dark=make(DEPTH_V,DEPTH_F);
 // The tiles: two painted here once for the whole app, two that come from the server when they come.
 const tile=(source,flat)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);if(source?.data)gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,source.size,source.size,0,gl.RGBA,gl.UNSIGNED_BYTE,source.data);else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(flat));if(source?.data){gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);}else gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);return t;};
 const fine=[tile(null,[128,128,188,255]),tile(null,[128,128,188,255]),tile(small.fiber),tile(small.grain),tile(small.hair)];
 // Ropes of hair, one set of triangles for each style somebody in this scene is wearing.
 const ropes=new Map(),ropeOf=id=>{if(!ropes.has(id)){const list=strandsOf(id);if(!list){ropes.set(id,null);return null;}const vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,list,gl.STATIC_DRAW);[[0,3,0],[1,3,12],[2,4,24]].forEach(([i,n,off])=>{gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,40,off);});gl.bindVertexArray(null);ropes.set(id,{vao,n:list.length/10,weave:weaveOf(id)});}return ropes.get(id);};
 const sharp=gl.getExtension('EXT_texture_filter_anisotropic');['cloth','shoe'].forEach((name,i)=>{const put=img=>{if(!img||gl.isContextLost())return;gl.bindTexture(gl.TEXTURE_2D,fine[i]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);if(sharp)gl.texParameterf(gl.TEXTURE_2D,sharp.TEXTURE_MAX_ANISOTROPY_EXT,light?2:4);},now=tileNow(name);if(now)put(now);else fetchTile(name).then(put);});
 const useFine=u=>{fine.forEach((t,i)=>{gl.activeTexture(gl.TEXTURE4+i);gl.bindTexture(gl.TEXTURE_2D,t);});gl.activeTexture(gl.TEXTURE0);if(u.clothT)gl.uniform1i(u.clothT,4);if(u.shoeT)gl.uniform1i(u.shoeT,5);if(u.fiberT)gl.uniform1i(u.fiberT,6);if(u.grainT)gl.uniform1i(u.grainT,7);if(u.hairT)gl.uniform1i(u.hairT,8);};
 const restB=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,restB);gl.bufferData(gl.ARRAY_BUFFER,small.rest,gl.STATIC_DRAW);
 // Every level of detail in one list, then the hair and beard triangles for the two that are close enough to need them.
 const lists=[...m.index],grow=small.grow,starts=[];let total=0;for(const l of lists){starts.push(total);total+=l.length;}const furAt=grow.map(pair=>pair.map(l=>{const at=[total,l.length];total+=l.length;return at;}));
 const all=new Uint16Array(total);lists.forEach((l,i)=>all.set(l,starts[i]));grow.forEach((pair,i)=>pair.forEach((l,j)=>all.set(l,furAt[i][j][0])));const indexB=gl.createBuffer();
 const people=Array.from({length:count},()=>{
  const vao=gl.createVertexArray(),own=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,own);gl.bufferData(gl.ARRAY_BUFFER,POINTS*16,gl.DYNAMIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,16,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.BYTE,true,16,12);
  gl.bindBuffer(gl.ARRAY_BUFFER,restB);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.UNSIGNED_BYTE,true,24,12);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.UNSIGNED_BYTE,true,24,16);gl.enableVertexAttribArray(5);gl.vertexAttribPointer(5,4,gl.UNSIGNED_BYTE,true,24,20);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexB);gl.bindVertexArray(null);
  return {vao,own,ready:false,key:'',face:texture(null),kit:texture(null,{repeat:true}),faceArt:null,kitArt:null,colors:new Float32Array(COLORS.length*3),gear:[0,0,0,0],wear:[0,0,0,1],style:[0,0,0,0],hair:[0,0,0,0],cutZ:[0,0,0,0],rope:'',headK:1,beard:[0,0],line:0,ink:[0,0,0,0],dress:'game'};});
 gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,indexB);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,all,gl.STATIC_DRAW);
 const upload=(p,{pos,nor})=>{const mix=new ArrayBuffer(POINTS*16),f=new Float32Array(mix),b=new Int8Array(mix);for(let i=0;i<POINTS;i++){f[i*4]=pos[i*3];f[i*4+1]=pos[i*3+1];f[i*4+2]=pos[i*3+2];const at=i*16+12;b[at]=nor[i*3]*127;b[at+1]=nor[i*3+1]*127;b[at+2]=nor[i*3+2]*127;}gl.bindVertexArray(null);gl.bindBuffer(gl.ARRAY_BUFFER,p.own);gl.bufferSubData(gl.ARRAY_BUFFER,0,mix);p.ready=true;};
 // How big somebody is on the screen decides how much of him is worth drawing.
 const levelOf=(cam,q,tall)=>{const [x,y,z]=middleOf(q),far=hypot(x-cam.eye[0],y-cam.eye[1],z-cam.eye[2]),px=6.7*cam.f*tall/2/max(1,far);return px>(light?900:520)?0:px>130?1:2;};
 const furOn=(p,level)=>level<2&&p.dress!=='none';
 return {
  // Puts a player's shape, colors, uniform, face and hair on. Called again when his face arrives or somebody checks in for him.
  dress(i,look){const p=people[i];if(!p)return;const key=JSON.stringify([look.face,look.body,look.size]);if(!p.ready||key!==p.key){p.key=key;upload(p,shapeMan(look.face,look.body,look.size));}
   if(look.faceArt!==p.faceArt){p.faceArt=look.faceArt;texture(look.faceArt,{into:p.face});}if(look.kitArt!==p.kitArt){p.kitArt=look.kitArt;texture(look.kitArt,{into:p.kit,repeat:true});}
   COLORS.forEach((k,n)=>color(p.colors,n,look.colors[k]||'#888888'));Object.assign(p,{gear:look.gear,wear:look.wear,style:look.style,hair:look.mane,cutZ:look.cutZ||[0,0,0,0],rope:look.rope||'',headK:headFor(look.size),beard:look.beard,line:look.line||0,ink:look.ink||[0,0,0,0],dress:look.dress||'game'});},
  bare(i){const p=people[i];if(p&&!p.ready)upload(p,shapeMan());},
  // mode 0 is the player himself, 1 a flat shadow, 2 his reflection in the floor.
  draw(cam,list,mode,{use,alpha=1,time=0,glow,shadow=null,tall}){
   if(!list.length)return;const none=[0,0,0],todo=[],lit=(u,who)=>{if(who.light&&u.sky)gl.uniform3f(u.sky,base[0]+who.light[0]*.62,base[1]+who.light[1]*.62,base[2]+who.light[2]*.62);};let u=use(body,cam);const base=u.sky?gl.getUniform(body.p,u.sky):none;gl.uniform1i(u.mode,mode);gl.uniform1f(u.alpha,alpha);gl.uniform1f(u.time,time);gl.uniform3f(u.glow,...glow);gl.uniform1i(u.face,0);gl.uniform1i(u.kit,1);useFine(u);if(u.shadowMap)gl.uniform1i(u.shadowMap,2);gl.uniform1f(u.shadowOn,shadow?1:0);if(shadow)gl.uniformMatrix4fv(u.shadowM,false,shadow);
   for(const who of list){const p=people[who.i];if(!p||!p.ready)continue;const level=mode?2:max(levelOf(cam,who.bones,tall),light?1:0,who.low||0),[from,n]=spanOf(p.dress,level);gl.bindVertexArray(p.vao);gl.uniform4fv(u.B,who.bones);gl.uniform4fv(u.gear,p.gear);gl.uniform4fv(u.wear,p.wear);if(u.ink)gl.uniform4fv(u.ink,p.ink);gl.uniform3f(u.sway,...(who.sway||none));
    if(mode!==1){lit(u,who);gl.uniform3fv(u.C,p.colors);gl.uniform4fv(u.style,p.style);gl.uniform4f(u.hair,...p.hair);gl.uniform4f(u.cutZ,...p.cutZ);gl.uniform4f(u.beard,p.beard[0],p.beard[1],0,0);gl.uniform1f(u.line,p.line);gl.uniform1f(u.fire,who.fire||0);gl.uniform1f(u.shade,who.shade||0);gl.uniform1f(u.wet,who.wet??.25);gl.uniform1f(u.blink,who.blink||0);gl.uniform2f(u.gaze,...(who.gaze||[0,0]));gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,p.kit);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,p.face);}
    gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_SHORT,(starts[level]+from)*2);if(!mode&&furOn(p,level)&&(p.hair[2]>0||p.beard[1]>0||p.rope))todo.push([who,p,level]);}
   if(!todo.length){gl.bindVertexArray(null);return;}
   // Hair is drawn in as many shades of there and not there as the screen has samples, so its edges stay soft.
   const soft=!mode&&gl.getParameter(gl.SAMPLES)>1;if(soft)gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);u=use(fur,cam);useFine(u);gl.uniform1i(u.mode,mode);gl.uniform1f(u.alpha,alpha);gl.uniform1f(u.time,time);gl.uniform3f(u.glow,...glow);if(u.shadowMap)gl.uniform1i(u.shadowMap,2);gl.uniform1f(u.shadowOn,shadow?1:0);if(shadow)gl.uniformMatrix4fv(u.shadowM,false,shadow);
   for(const [who,p,level] of todo){lit(u,who);gl.bindVertexArray(p.vao);gl.uniform4fv(u.B,who.bones);gl.uniform4fv(u.style,p.style);gl.uniform4f(u.hair,...p.hair);gl.uniform4f(u.cutZ,...p.cutZ);gl.uniform1f(u.headK,p.headK);gl.uniform1f(u.line,p.line);gl.uniform3fv(u.C,p.colors);gl.uniform3f(u.sway,...(who.sway||none));gl.uniform1f(u.fire,who.fire||0);gl.uniform1f(u.shade,who.shade||0);
    if(p.hair[2]>0){const long=max(p.hair[0],p.hair[1]),layers=level?long>.08?6:2:long>.14?22:long>.05?13:7;gl.uniform1f(u.layers,layers);gl.uniform4f(u.beard,0,0,0,0);const [at,n]=furAt[level?1:0][0];gl.drawElementsInstanced(gl.TRIANGLES,n,gl.UNSIGNED_SHORT,at*2,layers);}
    if(p.beard[1]>0&&!mode){const layers=level?2:p.beard[1]>.05?16:p.beard[1]>.02?9:5;gl.uniform1f(u.layers,layers);gl.uniform4f(u.beard,p.beard[0],p.beard[1],0,0);gl.uniform4f(u.hair,0,0,0,0);const [at,n]=furAt[level?1:0][1];gl.drawElementsInstanced(gl.TRIANGLES,n,gl.UNSIGNED_SHORT,at*2,layers);}}
   if(soft)gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
   const tied=todo.filter(([,p])=>p.rope&&ropeOf(p.rope));if(tied.length){u=use(ropeP,cam);useFine(u);gl.uniform1i(u.mode,mode);gl.uniform1f(u.alpha,alpha);gl.uniform3f(u.glow,...glow);gl.uniform3f(u.pivot,...HEAD_PIVOT);if(u.shadowMap)gl.uniform1i(u.shadowMap,2);gl.uniform1f(u.shadowOn,shadow?1:0);if(shadow)gl.uniformMatrix4fv(u.shadowM,false,shadow);
    for(const [who,p] of tied){const r=ropeOf(p.rope);lit(u,who);gl.uniform4fv(u.B,who.bones.subarray(48,60));gl.uniform3fv(u.C,p.colors);gl.uniform1f(u.headK,p.headK);gl.uniform1f(u.weave,r.weave);gl.uniform3f(u.sway,...(who.sway||none));gl.uniform1f(u.fire,who.fire||0);gl.uniform1f(u.shade,who.shade||0);gl.bindVertexArray(r.vao);gl.drawArrays(gl.TRIANGLES,0,r.n);}}
   gl.bindVertexArray(null);},
  // The same people as the lamp sees them.
  depth(matrix,list){gl.useProgram(dark.p);gl.uniformMatrix4fv(dark.u.m,false,matrix);for(const who of list){const p=people[who.i];if(!p||!p.ready)continue;const [from,n]=spanOf(p.dress,2);gl.bindVertexArray(p.vao);gl.uniform4fv(dark.u.B,who.bones);gl.drawElements(gl.TRIANGLES,n,gl.UNSIGNED_SHORT,(starts[2]+from)*2);}gl.bindVertexArray(null);},
 };
}
export {BONE_FLOATS};
