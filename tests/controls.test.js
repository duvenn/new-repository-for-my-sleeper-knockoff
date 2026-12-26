import test from 'node:test';import assert from 'node:assert/strict';
import {ACTION_NAMES,BUTTONS,LAYOUTS,buttonName,detectPad,keyFor,keyTable,nextFocus,readPad} from '../src/lib/controls.js';
import {createCourt,matesOf,stepCourt} from '../src/lib/court.js';

test('Xbox, PS5, PS4 and Switch pads are told apart in every browser’s wording',()=>{
 const is=(id,type,name)=>{const got=detectPad(id);assert.equal(got.type,type,id);if(name)assert.equal(got.name,name);};
 is('DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)','ps5','DualSense');is('054c-0ce6-Wireless Controller','ps5','DualSense');is('DualSense Edge Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0df2)','ps5','DualSense Edge');is('DUALSENSE Wireless Controller Extended Gamepad','ps5');
 is('Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 09cc)','ps4','DualShock 4');is('054c-05c4-Wireless Controller','ps4');
 is('Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 0b13)','xbox-series','Xbox Series controller');is('045e-02ea-Microsoft X-Box One S pad','xbox');is('Xbox 360 Controller (XInput STANDARD GAMEPAD)','xbox','Xbox controller');is('xinput','xbox');is('Xbox Wireless Controller Extended Gamepad','xbox');
 is('Pro Controller (STANDARD GAMEPAD Vendor: 057e Product: 2009)','switch','Switch Pro Controller');is('8BitDo SN30 (Vendor: 2dc8 Product: 6101)','other','Controller');is('','other');
 assert.equal(detectPad('8BitDo Wireless Controller (Vendor: 2dc8 Product: 3106)').family,'xbox','another maker’s "Wireless Controller" is not a PlayStation one');
});
test('buttons are named the way each controller prints them',()=>{
 assert.deepEqual(['south','east','west','north'].map(b=>buttonName('xbox',b)),['A','B','X','Y']);assert.deepEqual(['south','east','west','north'].map(b=>buttonName('playstation',b)),['✕','○','□','△']);assert.equal(buttonName('nintendo','south'),'B');assert.equal(buttonName('playstation','rt'),'R2');assert.equal(buttonName('xbox','rt'),'RT');
});
test('sticks ignore drift, triggers count as buttons, and a raw PlayStation pad is put in order',()=>{
 const blank=n=>Array.from({length:n},()=>({pressed:false,value:0})),pad={id:'x',mapping:'standard',axes:[.08,-1,0,.5],buttons:blank(17)};pad.buttons[7]={pressed:false,value:.6};const s=readPad(pad);
 assert.equal(s.lx,0);assert.equal(s.ly,-1);assert.ok(s.ry>.3&&s.ry<.5);assert.ok(s.down.rt&&!s.down.south);assert.equal(BUTTONS[0],'south');
 const raw={id:'054c-0ce6-Wireless Controller',mapping:'',axes:[0,0,.9,-1,-1,-.9,0,0,0,-1],buttons:blank(14)};raw.buttons[0]={pressed:true,value:1};const r=readPad(raw);assert.ok(r.down.west,'button 0 on a raw pad is square');assert.ok(r.rx>.8&&r.ry<-.8);assert.ok(r.down.up&&!r.down.down);
});
test('both keyboard layouts cover every action with no key doing two things',()=>{
 for(const [id,set] of Object.entries(LAYOUTS))for(const side of ['attack','defense']){
  const codes=[...Object.values(set[side]),...Object.values(set.always)].flat();assert.equal(new Set(codes).size,codes.length,id+' '+side);
  const have=new Set(Object.values(keyTable(id,side)));for(const a of ['up','down','left','right','sprint','pause',...(side==='attack'?['shoot','pass','mate1','mate2','mate3','mate4','crossLeft','crossRight','stepBack','burst']:['block','steal','swap'])])assert.ok(have.has(a),id+' '+a);}
 assert.equal(keyFor('practical','attack','shoot'),'E');assert.equal(keyFor('nba2k27','attack','shoot'),'Num 5');assert.equal(keyTable('practical','defense').Space,'block');assert.equal(keyTable('practical','attack').Digit3,'mate3');
 assert.ok(!Object.values(LAYOUTS.practical).flatMap(g=>Object.values(g)).flat().some(c=>/Numpad/.test(c)),'Practical needs no number pad');assert.ok(ACTION_NAMES.shoot);
});
test('moving around a menu goes to the button in that direction',()=>{
 const at=(name,x,y,w=80,h=40)=>({name,rect:{left:x,right:x+w,top:y,bottom:y+h,width:w,height:h}}),a=at('a',0,0),b=at('b',100,0),c=at('c',0,60),d=at('d',100,60),wide=at('wide',0,140,180),all=[a,b,c,d,wide];
 assert.equal(nextFocus(a,all,'right'),b);assert.equal(nextFocus(a,all,'down'),c);assert.equal(nextFocus(d,all,'left'),c);assert.equal(nextFocus(d,all,'down'),wide);assert.equal(nextFocus(wide,all,'up'),c);assert.equal(nextFocus(a,all,'up'),null);
});
const skills={finish:80,mid:80,three:80,handle:80,pass:80,steal:80,block:80,rebound:80,defense:80,speed:80},card=i=>({id:'c'+i,ovr:80,skills,player:{id:'c'+i,name:'P '+i,position:'SG',team:'BOS'}}),five=n=>Array.from({length:5},(_,i)=>card(n+i));
const live=()=>{const s=createCourt({you:five(0),cpu:five(5),first:'you',random:()=>.5});while(s.phase!=='live')stepCourt(s,1/60,{});for(const p of s.P)if(p.side==='cpu'){p.x=p.i*10+3;p.y=2;p.seen={x:p.x,y:p.y};}return s;};
test('sprinting is faster, costs energy, and stops when you are out of it',()=>{
 const run=sprint=>{const s=live(),p=s.P[s.ctrl];p.x=25;p.y=36;for(let i=0;i<40;i++)stepCourt(s,1/60,{x:0,y:1,sprint});return {v:Math.hypot(p.vx,p.vy),en:p.en};};
 const jog=run(false),fast=run(true);assert.ok(fast.v>jog.v*1.1,fast.v+' '+jog.v);assert.ok(fast.en<jog.en-3);
 const s=live(),p=s.P[s.ctrl];p.en=2;stepCourt(s,1/60,{x:1,y:0,sprint:true});assert.equal(p.sprint,false);
});
test('dribble moves go the way you press, and pass buttons pick that teammate',()=>{
 for(const [way,check] of [['left',p=>p.dx<-.5],['right',p=>p.dx>.5],['back',p=>p.dy>.5]]){const s=live(),p=s.P[s.ctrl];p.x=25;p.y=28;stepCourt(s,1/60,{x:0,y:0,move:way});assert.ok(p.dash>0&&check(p),way+' '+p.dx+' '+p.dy);}
 const s=live(),mates=matesOf(s);assert.equal(mates.length,4);assert.ok(!mates.includes(s.ctrl));stepCourt(s,1/60,{x:0,y:0,passTo:mates[2]+1});assert.equal(s.ball.s,'pass');assert.equal(s.ball.target,mates[2]);
 const t=live(),foe=t.P.find(p=>p.side==='cpu');stepCourt(t,1/60,{x:0,y:0,passTo:foe.id+1});assert.equal(t.ball.s,'held','you can never pass to the other team');
});
