// The building around the court: a real 3D floor, stands and lights, drawn with WebGL. Players, the ball and the
// hoops are drawn over it on a second canvas using the same camera, so both layers always line up.
// Feet everywhere: x 0-50 left to right, y 0 at the far baseline to 94 at the near one, z up.
export const COURT_LEN=94;
const {PI,cos,sin,tan,hypot,max,min}=Math,TAU=PI*2;
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=hypot(...a)||1;return a.map(v=>v/l);};
// eye and look are [x,y,z] in feet.
export function makeCamera(eye,look,fov,w,h){
 const d=unit(sub(look,eye)),r=unit(cross([0,0,1],d)),u=cross(d,r),f=1/tan(fov/2);
 return {eye,d,r,u,f,w,h,to(x,y,z=0){const v=[x-eye[0],y-eye[1],z-eye[2]],zc=max(.5,dot(v,d)),k=f*h/2/zc;return {x:w/2+dot(v,r)*k,y:h/2-dot(v,u)*k,k,far:zc};},
  // How squashed a circle on the floor looks from here.
  flat(x,y){const v=[x-eye[0],y-eye[1],-eye[2]];return min(1,eye[2]/hypot(...v)*1.04);}};
}
const canvasOf=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
// The whole floor, lines and all, painted once. Covers x -12..62 and y -14..108.
export const FLOOR=[-12,-14,74,122];
export function paintCourt(tone,mark,k=14,tv=false){
 const c=canvasOf(FLOOR[2]*k,FLOOR[3]*k),g=c.getContext('2d');g.scale(k,k);g.translate(-FLOOR[0],-FLOOR[1]);
 g.fillStyle='#14111b';g.fillRect(FLOOR[0],FLOOR[1],FLOOR[2],FLOOR[3]);g.fillStyle=tone.paint;g.fillRect(-4.5,-5.5,59,105);
 const wood=g.createLinearGradient(0,0,0,94);wood.addColorStop(0,'#cf9a5b');wood.addColorStop(.5,'#dcaa6b');wood.addColorStop(1,'#cf9a5b');g.fillStyle=wood;g.fillRect(0,0,50,94);
 for(let x=0,i=0;x<50;x+=1.04,i++)for(let y=-(i%5)*4.4,j=0;y<94;y+=11.5,j++){g.fillStyle=['#00000012','#ffffff10','#5a2f0e17','#00000007','#ffffff08'][(i*7+j*3)%5];g.fillRect(x,max(0,y),1.0,min(11.4,94-y));}
 g.lineWidth=.24;g.strokeStyle='#fffdf5';
 for(const end of [0,1]){g.save();if(end){g.translate(50,94);g.rotate(PI);}g.fillStyle=tone.paint;g.fillRect(17,0,16,19);g.strokeRect(17,0,16,19);g.beginPath();g.arc(25,19,6,0,PI);g.stroke();g.save();g.setLineDash([1.1,1.1]);g.beginPath();g.arc(25,19,6,PI,TAU);g.stroke();g.restore();g.beginPath();g.arc(25,5.25,4,0,PI);g.stroke();
  const a=Math.acos(22/23.75);g.beginPath();g.moveTo(3,0);g.lineTo(3,5.25+sin(a)*23.75);g.arc(25,5.25,23.75,PI-a,a,true);g.lineTo(47,0);g.stroke();
  g.fillStyle='#ffffffe0';g.textAlign='center';g.textBaseline='middle';g.font='italic 800 3.6px "Barlow Condensed","Arial Narrow",sans-serif';g.save();g.translate(25,-2.8);if(end)g.rotate(PI);g.fillText(mark,0,0,44);g.restore();g.restore();}
 g.strokeRect(.12,.12,49.76,93.76);g.beginPath();g.moveTo(0,47);g.lineTo(50,47);g.stroke();g.fillStyle=tone.paint;g.beginPath();g.arc(25,47,6,0,TAU);g.fill();g.stroke();g.beginPath();g.arc(25,47,2,0,TAU);g.stroke();
 g.save();g.translate(25,47);if(tv)g.rotate(-PI/2);g.fillStyle='#ffffffd9';g.textAlign='center';g.textBaseline='middle';g.font='italic 800 3.4px "Barlow Condensed","Arial Narrow",sans-serif';g.fillText('COURTSIDE',0,.2,10.6);g.restore();
 return c;
}
const hex=(h,a=1)=>{const n=parseInt(String(h).slice(1,7),16);return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255,a];};
const FLAT_V=`#version 300 es
layout(location=0) in vec3 p;layout(location=1) in vec2 t;uniform mat4 m;out vec2 uv;out float far;out vec3 w;void main(){gl_Position=m*vec4(p,1.);uv=t;far=gl_Position.w;w=p;}`;
const FLOOR_F=`#version 300 es
precision mediump float;in vec2 uv;in float far;in vec3 w;uniform sampler2D s;uniform vec3 glow,eye;uniform float flash,time;out vec4 o;
void main(){vec3 c=texture(s,uv).rgb;vec3 v=normalize(eye-w);float shine=pow(1.-max(v.z,0.),2.6);
 float lamps=0.;for(int i=0;i<4;i++){vec2 a=vec2(i<2?12.:38.,(i==0||i==2)?24.:70.);vec2 r=w.xy+reflect(-v,vec3(0,0,1)).xy/max(.12,v.z)*30.*v.z;lamps+=exp(-dot(r-a,r-a)*.012);}
 float edge=smoothstep(66.,18.,distance(w.xy,vec2(25.,eye.y-38.)));c*=.62+.5*edge;c+=glow*shine*.42+vec3(1.,.96,.88)*lamps*.13;c+=flash*.35;c=mix(c,vec3(.03,.026,.045),smoothstep(70.,150.,far));o=vec4(c,1.);}`;
const PLAIN_F=`#version 300 es
precision mediump float;in vec2 uv;in float far;in vec3 w;uniform vec4 color;uniform sampler2D s;uniform float use;uniform float slide;out vec4 o;void main(){vec4 c=use>.5?texture(s,vec2(uv.x+slide,uv.y))*color:color;c.rgb=mix(c.rgb,vec3(.03,.026,.045),smoothstep(60.,150.,far));o=c;}`;
const CROWD_V=`#version 300 es
layout(location=0) in vec2 q;layout(location=1) in vec3 at;layout(location=2) in vec4 look;uniform mat4 m;uniform vec3 right;uniform float time,cheer;uniform vec3 pal[8];out vec2 uv;out vec3 col;out float far;
void main(){float j=abs(sin(time*(5.+look.y*3.)+look.x*30.))*cheer*(.4+look.y)*1.5;vec3 p=at+right*q.x*1.05+vec3(0.,0.,q.y*2.7+j);gl_Position=m*vec4(p,1.);far=gl_Position.w;uv=vec2((q.x+.5+floor(look.w))/4.,1.-q.y);col=pal[int(look.z)];}`;
const CROWD_F=`#version 300 es
precision mediump float;in vec2 uv;in vec3 col;in float far;uniform sampler2D s;uniform float lit;out vec4 o;void main(){vec4 t=texture(s,uv);if(t.a<.5)discard;vec3 c=mix(col,t.rgb,t.r>.9?0.:.75)*(.5+lit*.42);c=mix(c,vec3(.03,.026,.045),smoothstep(60.,170.,far)*.85);o=vec4(c,1.);}`;
// Four people-shaped stamps. White areas take the shirt color, the rest is skin and hair.
function stampSheet(){const c=canvasOf(256,128),g=c.getContext('2d');[['#6b4630','#1c1512'],['#c99b75','#3a2417'],['#8d5b3c','#0f0c0b'],['#e0b793','#6b4a2a']].forEach(([skin,hair],i)=>{g.save();g.translate(i*64,0);g.fillStyle='#ffffff';g.beginPath();g.roundRect(8,62,48,70,[20,20,0,0]);g.fill();g.fillStyle=skin;g.beginPath();g.ellipse(32,38,14,17,0,0,TAU);g.fill();g.fillRect(26,50,12,14);if(i%2){g.save();g.lineWidth=9;g.lineCap='round';g.strokeStyle=skin;g.beginPath();g.moveTo(11,70);g.lineTo(5,34);g.moveTo(53,70);g.lineTo(59,34);g.stroke();g.restore();}g.fillStyle=hair;g.beginPath();g.ellipse(32,29,15,12,0,PI,TAU);g.fill();g.restore();});return c;}
function ribbon(tone,mark){const c=canvasOf(1024,64),g=c.getContext('2d');g.fillStyle='#07060b';g.fillRect(0,0,1024,64);g.font='italic 800 46px "Barlow Condensed","Arial Narrow",sans-serif';g.textBaseline='middle';g.textAlign='center';[['COURTSIDE','#ffffff'],[mark,tone.you],['MAKE SOME NOISE','#ffffff'],[mark,tone.you]].forEach(([text,color],i)=>{g.fillStyle=color;g.fillText(text,128+i*256,34,236);});return c;}

export function createArena(canvas,tone,mark,{calm=false,light=false,tv=false}={}){
 let gl=null;try{gl=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});}catch{/* older device */}if(!gl)return null;
 const make=(v,f)=>{const p=gl.createProgram();for(const [type,src] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s)||'shader');gl.attachShader(p,s);}gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(p)||'link');const u={};for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){const n=gl.getActiveUniform(p,i).name.replace('[0]','');u[n]=gl.getUniformLocation(p,n);}return {p,u};};
 const texture=(source,repeat)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,repeat?gl.REPEAT:gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);const more=gl.getExtension('EXT_texture_filter_anisotropic');if(more)gl.texParameterf(gl.TEXTURE_2D,more.TEXTURE_MAX_ANISOTROPY_EXT,min(8,gl.getParameter(more.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));return t;};
 const mesh=quads=>{const data=[];for(const q of quads){const [a,b,c,d,u=1,v=1]=q;for(const [p,t] of [[a,[0,0]],[b,[u,0]],[c,[u,v]],[a,[0,0]],[c,[u,v]],[d,[0,v]]])data.push(...p,...t);}const vao=gl.createVertexArray(),buf=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,3,gl.FLOAT,false,20,0);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,2,gl.FLOAT,false,20,12);gl.bindVertexArray(null);return {vao,n:data.length/5};};
 try{
  const floorP=make(FLAT_V,FLOOR_F),plain=make(FLAT_V,PLAIN_F),crowdP=make(CROWD_V,CROWD_F),[fx,fy,fw,fh]=FLOOR;
  const floorT=texture(paintCourt(tone,mark,light?9:14,tv)),crowdT=texture(stampSheet()),adT=texture(ribbon(tone,mark),true);
  const floor=mesh([[[fx,fy,0],[fx+fw,fy,0],[fx+fw,fy+fh,0],[fx,fy+fh,0]]]);
  // Stands on both sides and behind the far basket. The near end is where the camera lives. On TV the camera lives on
  // the near sideline instead, so that side is open and both ends have fans.
  const ROWS=light?7:12,rise=1.75,run=2.7,side=11,back=13,NY=94+13,top=ROWS*rise,deep=ROWS*run,steps=[];
  for(let i=0;i<ROWS;i++){const z=i*rise+1.6,x0=-side-i*run,x1=50+side+i*run,y0=-back-i*run;const y2=NY+i*run;steps.push([[x0-run,-back,z],[x0,-back,z],[x0,tv?NY:112,z],[x0-run,tv?NY:112,z]],...(tv?[[[-side,y2,z],[50+side,y2,z],[50+side,y2+run,z],[-side,y2+run,z]]]:[[[x1,-back,z],[x1+run,-back,z],[x1+run,112,z],[x1,112,z]]]),[[-side,y0-run,z],[50+side,y0-run,z],[50+side,y0,z],[-side,y0,z]]);}
  const stands=mesh(steps),ads=mesh([[[-side+.2,tv?NY:112,2.6],[-side+.2,-back,2.6],[-side+.2,-back,0],[-side+.2,tv?NY:112,0],6,1],tv?[[50+side,NY-.2,2.6],[-side,NY-.2,2.6],[-side,NY-.2,0],[50+side,NY-.2,0],3,1]:[[50+side-.2,-back,2.6],[50+side-.2,112,2.6],[50+side-.2,112,0],[50+side-.2,-back,0],6,1],[[-side,-back+.2,2.6],[50+side,-back+.2,2.6],[50+side,-back+.2,0],[-side,-back+.2,0],3,1]]);
  const seats=[],pal=[tone.you,'#e8e2d6','#3a3345','#4a4159','#2f2939','#574c69','#6e2230','#20405e'].flatMap(h=>hex(h).slice(0,3)),shirt=()=>{const r=Math.random();return r<.2?0:r<.32?1:2+Math.floor(Math.random()*6);};
  const seat=(x,y,z)=>{if(Math.random()<.04)return;seats.push(x,y,z,Math.random(),Math.random(),shirt(),Math.floor(Math.random()*4)+.01);};
  for(let i=0;i<ROWS;i++){const z=i*rise+1.6;for(let y=-back;y<(tv?NY:112);y+=light?2.6:1.55){seat(-side-i*run-run*.5,y+(i%2)*.7,z);if(!tv)seat(50+side+i*run+run*.5,y+(i%2)*.7,z);}for(let x=-side;x<50+side;x+=light?2.6:1.55){seat(x+(i%2)*.7,-back-i*run-run*.5,z);if(tv)seat(x+(i%2)*.7,NY+i*run+run*.5,z);}}
  const crowd=gl.createVertexArray(),n=seats.length/7;gl.bindVertexArray(crowd);let b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-.5,0,.5,0,.5,1,-.5,0,.5,1,-.5,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(seats),gl.STATIC_DRAW);gl.enableVertexAttribArray(1);gl.vertexAttribPointer(1,3,gl.FLOAT,false,28,0);gl.vertexAttribDivisor(1,1);gl.enableVertexAttribArray(2);gl.vertexAttribPointer(2,4,gl.FLOAT,false,28,12);gl.vertexAttribDivisor(2,1);gl.bindVertexArray(null);void top;void deep;
  const glow=hex(tone.glow),m=new Float32Array(16);let lost=false;canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();lost=true;});
  return {
   get lost(){return lost;},
   draw(cam,{time,cheer=0,flash=0}){
    if(lost)return;const {eye,d,r,u,f}=cam,a=cam.w/cam.h,near=1,far=260,A=(far+near)/(far-near),B=-2*far*near/(far-near);
    const ex=-dot(eye,r),ey=-dot(eye,u),ez=-dot(eye,d);
    for(let i=0;i<3;i++){m[i*4]=r[i]*f/a;m[i*4+1]=u[i]*f;m[i*4+2]=d[i]*A;m[i*4+3]=d[i];}m[12]=ex*f/a;m[13]=ey*f;m[14]=ez*A+B;m[15]=ez;
    gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(.03,.026,.045,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.DEPTH_TEST);gl.disable(gl.BLEND);
    gl.useProgram(plain.p);gl.uniformMatrix4fv(plain.u.m,false,m);gl.uniform1f(plain.u.use,0);gl.uniform1f(plain.u.slide,0);gl.uniform4f(plain.u.color,glow[0]*.2+.035,glow[1]*.2+.03,glow[2]*.2+.05,1);gl.bindVertexArray(stands.vao);gl.drawArrays(gl.TRIANGLES,0,stands.n);
    gl.useProgram(floorP.p);gl.uniformMatrix4fv(floorP.u.m,false,m);gl.bindTexture(gl.TEXTURE_2D,floorT);gl.uniform3f(floorP.u.glow,glow[0],glow[1],glow[2]);gl.uniform3f(floorP.u.eye,...eye);gl.uniform1f(floorP.u.flash,flash);if(floorP.u.time)gl.uniform1f(floorP.u.time,time);gl.bindVertexArray(floor.vao);gl.drawArrays(gl.TRIANGLES,0,floor.n);
    gl.useProgram(plain.p);gl.uniform1f(plain.u.use,1);gl.uniform4f(plain.u.color,1,1,1,1);gl.uniform1f(plain.u.slide,calm?0:time*.02);gl.bindTexture(gl.TEXTURE_2D,adT);gl.bindVertexArray(ads.vao);gl.drawArrays(gl.TRIANGLES,0,ads.n);
    gl.useProgram(crowdP.p);gl.uniformMatrix4fv(crowdP.u.m,false,m);gl.uniform3f(crowdP.u.right,...r);gl.uniform1f(crowdP.u.time,time);gl.uniform1f(crowdP.u.cheer,calm?0:cheer);gl.uniform1f(crowdP.u.lit,min(1,cheer+flash));gl.uniform3fv(crowdP.u.pal,pal);gl.bindTexture(gl.TEXTURE_2D,crowdT);gl.bindVertexArray(crowd);gl.drawArraysInstanced(gl.TRIANGLES,0,6,n);
    gl.bindVertexArray(null);
   },
   // Hands the graphics memory straight back once the screen is gone.
   close(){setTimeout(()=>{if(!canvas.isConnected)gl.getExtension('WEBGL_lose_context')?.loseContext();},0);},
  };
 }catch(error){console.warn('3D arena is not available on this device, using the flat court.',error.message||error);return null;}
}
// Without WebGL the same floor is drawn with plain lines, so the game still plays the same.
export function flatFloor(c,cam,tone){
 const path=points=>{c.beginPath();points.forEach(([x,y],i)=>{const p=cam.to(x,y);if(i)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);});},box=(x,y,w,h)=>[[x,y],[x+w,y],[x+w,y+h],[x,y+h],[x,y]],arc=(x,y,r,a,b)=>Array.from({length:25},(_,i)=>[x+cos(a+(b-a)*i/24)*r,y+sin(a+(b-a)*i/24)*r]);
 c.fillStyle='#08070b';c.fillRect(0,0,cam.w,cam.h);c.fillStyle=tone.paint;path(box(-4,-5,58,104));c.fill();c.fillStyle='#d3a062';path(box(0,0,50,94));c.fill();c.strokeStyle='#fffdf5';c.lineWidth=2;
 for(const e of [0,1]){const t=l=>e?l.map(([x,y])=>[50-x,94-y]):l;c.fillStyle=tone.paint;path(t(box(17,0,16,19)));c.fill();c.stroke();path(t(arc(25,19,6,0,PI)));c.stroke();const a=Math.acos(22/23.75);path(t([[3,0],...arc(25,5.25,23.75,PI-a,a),[47,0]]));c.stroke();}
 path(box(0,0,50,94));c.stroke();path([[0,47],[50,47]]);c.stroke();path(arc(25,47,6,0,TAU));c.stroke();
}
