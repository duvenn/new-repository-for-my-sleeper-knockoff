// Controllers in the live app: who is plugged in, which device you touched last, and moving around menus with a pad.
// Nothing here runs until a controller is connected, so it costs nothing on a phone without one.
import {useSyncExternalStore} from 'react';
import {controlPrefs,detectPad,nextFocus,readPad,watchControls} from './controls.js';
import {sfx} from './sound.js';

const doc=()=>globalThis.document;
let pads=new Map(),active=null,device='touch',raf=0,claim=null,news=null,snap=null;
const watchers=new Set();
const tell=()=>{const pad=active!==null?pads.get(active):null,prefs=controlPrefs(),icons=prefs.icons==='auto'?pad?.family||'xbox':prefs.icons;snap={device,pad:pad||null,icons,layout:prefs.layout,news};if(doc()?.documentElement)doc().documentElement.dataset.input=device;for(const fn of watchers)fn();};
const setDevice=next=>{if(device===next)return;device=next;tell();};
export const inputState=()=>snap||(tell(),snap);
const watch=fn=>{watchers.add(fn);return()=>watchers.delete(fn);};
export const useInput=()=>useSyncExternalStore(watch,inputState,inputState);
const live=()=>[...(globalThis.navigator?.getGamepads?.()||[])].filter(p=>p&&p.connected!==false);
// The pad you last pressed something on.
export function padNow(){if(active===null)return null;const pad=live().find(p=>p.index===active);return pad?readPad(pad):null;}
// A live game takes the pad for itself while it's being played. Menus get it back on pause.
export function claimPad(isPlaying){claim=isPlaying;return()=>{if(claim===isPlaying)claim=null;};}
export function rumble(strong,weak=strong,ms=140){
 if(device!=='pad'||!controlPrefs().rumble||active===null)return;const pad=live().find(p=>p.index===active),motor=pad?.vibrationActuator;
 try{if(motor?.playEffect)motor.playEffect('dual-rumble',{startDelay:0,duration:ms,strongMagnitude:strong,weakMagnitude:weak})?.catch?.(()=>{});else pad?.hapticActuators?.[0]?.pulse?.(strong,ms);}catch{/* no motors in this one */}
}

// ---- menus ----
const PICK='button:not([disabled]),a[href],input:not([disabled]):not([type=hidden]),select:not([disabled]),textarea:not([disabled]),summary,[tabindex]:not([tabindex="-1"])';
const seen=el=>{const r=el.getBoundingClientRect();return r.width>1&&r.height>1&&(el.checkVisibility?.({visibilityProperty:true})??true);};
function scope(){const intro=doc().querySelector('body>.in');if(intro)return intro;const layers=doc().querySelectorAll('.ui-overlay,.modal-scrim');return layers[layers.length-1]||doc().body;}
const choices=root=>[...root.querySelectorAll(PICK)].filter(el=>!el.closest('[inert],[aria-hidden="true"]')&&seen(el));
function focus(el,quiet){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:'nearest'});if(!quiet)sfx('tap');}
function step(dir){
 const root=scope(),at=doc().activeElement,list=choices(root);if(!list.length)return;
 if(!root.contains(at)||!list.includes(at)){const page=root===doc().body?doc().querySelector('.page-content'):null,inPage=page?list.filter(el=>page.contains(el)):[],first=root.querySelector('[data-pad="first"]');focus(first&&list.includes(first)?first:(inPage.length?inPage:list).find(el=>el.getBoundingClientRect().top>=0&&!el.classList.contains('ui-close'))||list[0]);return;}
 if((dir==='left'||dir==='right')&&at.matches('input[type=range]')){dir==='right'?at.stepUp():at.stepDown();at.dispatchEvent(new Event('input',{bubbles:true}));at.dispatchEvent(new Event('change',{bubbles:true}));return;}
 if((dir==='left'||dir==='right')&&at.matches('select')){const n=at.selectedIndex+(dir==='right'?1:-1);if(n>=0&&n<at.options.length){at.selectedIndex=n;at.dispatchEvent(new Event('change',{bubbles:true}));sfx('tap');}return;}
 const rows=list.map(el=>({el,rect:el.getBoundingClientRect()})),next=nextFocus(rows.find(r=>r.el===at),rows,dir);if(next)focus(next.el);else scroll(dir==='down'?160:dir==='up'?-160:0);
}
function scroller(){let el=scope().contains(doc().activeElement)?doc().activeElement:scope();for(;el&&el!==doc().body;el=el.parentElement)if(el.scrollHeight>el.clientHeight+4&&/auto|scroll/.test(getComputedStyle(el).overflowY))return el;const root=scope();return root===doc().body?doc().scrollingElement:[root,...root.querySelectorAll('.ui-sheet,.mg-final,.lg-body')].find(x=>x.scrollHeight>x.clientHeight+4)||root;}
const scroll=by=>{if(by)scroller()?.scrollBy({top:by});};
// Bumpers flip the main tabs, triggers flip the row under them.
function flip(where,by){const root=scope();for(const bar of root.querySelectorAll(where)){if(!seen(bar)||(root===doc().body&&bar.closest('.ui-overlay')))continue;const list=[...bar.querySelectorAll('button:not([disabled])')].filter(seen),at=list.findIndex(el=>el.classList.contains('active')||el.getAttribute('aria-current')||el.getAttribute('aria-pressed')==='true'||el.getAttribute('aria-selected')==='true');if(at<0||list.length<2)continue;const el=list[(at+by+list.length)%list.length];el.click();el.scrollIntoView({block:'nearest',inline:'center'});focus(el,true);return true;}return false;}
const tabs=by=>flip('.ui-tabs,[role=tablist]',by)||flip('.sidebar nav,.mobile-bottom-nav',by);
const press=key=>globalThis.dispatchEvent(new KeyboardEvent('keydown',{key,code:key,bubbles:true}));
function back(){
 const root=scope();if(root.matches('.modal-scrim')){(root.querySelector('.ui-close,[aria-label^=Close],[aria-label^=close],.modal-close')||root.querySelector('button'))?.click();return;}if(root.matches('.ui-overlay')){const n=doc().querySelectorAll('.ui-overlay').length;press('Escape');queueMicrotask(()=>setTimeout(()=>{if(doc().querySelectorAll('.ui-overlay').length>=n&&scope()===root&&!root.querySelector('.cg-pause,.cg-pad'))root.querySelector('.ui-close')?.click();},60));sfx('back');return;}
 const el=[...root.querySelectorAll('[data-pad="back"],.myleague-back-button')].find(seen);el?.click();
}
function accept(){const root=scope(),at=doc().activeElement;if(root.contains(at)&&at!==root&&at!==doc().body&&seen(at)&&at.matches(PICK)){if(at.matches('input:not([type=range]),textarea'))at.focus();else at.click();return;}if(root.matches('.in')){root.click();return;}const main=root.querySelector('[data-pad="main"]');if(main&&seen(main)){main.click();return;}const list=choices(root);if(!list.length)root.click();else step('down');}

let was={},held=null,at=0,last=0,owned=false;
function tick(now){
 raf=0;const list=live();if(!list.length){stop();return;}raf=requestAnimationFrame(tick);
 for(const pad of list)if(pad.index!==active&&pad.buttons.some(b=>b.pressed)){active=pad.index;if(!pads.has(active))pads.set(active,detectPad(pad.id));was={};tell();}
 const s=padNow();if(!s)return;const busy=Object.values(s.down).some(Boolean)||Math.hypot(s.lx,s.ly)>.4||Math.hypot(s.rx,s.ry)>.4;if(busy)setDevice('pad');
 const dt=Math.min(.05,(now-last)/1000);last=now;if(doc().hidden)return;
 // The game's last press must not also count in the menu that press just opened.
 if(claim?.()){owned=true;was=s.down;held=null;return;}if(owned){owned=false;was=s.down;return;}
 const hit=name=>s.down[name]&&!was[name],dir=s.down.up||s.ly<-.6?'up':s.down.down||s.ly>.6?'down':s.down.left||s.lx<-.6?'left':s.down.right||s.lx>.6?'right':null;
 if(dir!==held){held=dir;at=now+360;if(dir)step(dir);}else if(dir&&now>at){at=now+95;step(dir);}
 if(hit('south'))accept();if(hit('west'))scope().querySelector('[data-pad="main"]')?.click();if(hit('east'))back();if(hit('lb'))tabs(-1);if(hit('rb'))tabs(1);if(hit('lt'))flip('.ui-seg',-1);if(hit('rt'))flip('.ui-seg',1);
 if(hit('start')){const go=scope().querySelector('[data-pad="start"]');if(go)go.click();}
 if(Math.abs(s.ry)>.2)scroll(s.ry*Math.abs(s.ry)*1500*dt);
 was=s.down;
}
const start=()=>{if(!raf&&live().length){last=performance.now();raf=requestAnimationFrame(tick);}};
const stop=()=>{if(raf)cancelAnimationFrame(raf);raf=0;};
export function initControls(){
 device=globalThis.matchMedia?.('(hover:hover) and (pointer:fine)').matches?'keys':'touch';tell();watchControls(tell);
 globalThis.addEventListener('gamepadconnected',event=>{const pad=event.gamepad,info=detectPad(pad.id);pads.set(pad.index,info);active=pad.index;device='pad';news={id:Date.now(),on:true,...info};tell();start();});
 globalThis.addEventListener('gamepaddisconnected',event=>{const info=pads.get(event.gamepad.index)||detectPad(event.gamepad.id);pads.delete(event.gamepad.index);if(active===event.gamepad.index)active=live()[0]?.index??null;if(active===null)device=globalThis.matchMedia?.('(hover:hover) and (pointer:fine)').matches?'keys':'touch';news={id:Date.now(),on:false,...info};tell();if(!live().length)stop();});
 const mouse=()=>globalThis.matchMedia?.('(pointer:fine)').matches;
 globalThis.addEventListener('pointerdown',event=>{if(event.pointerType==='touch'||event.pointerType==='pen')setDevice('touch');else if(event.pointerType==='mouse'&&mouse())setDevice('keys');},{capture:true,passive:true});
 globalThis.addEventListener('keydown',event=>{if(event.isTrusted&&!/INPUT|TEXTAREA|SELECT/.test(event.target?.tagName||'')&&!['Shift','Control','Alt','Meta'].includes(event.key))setDevice('keys');},{capture:true,passive:true});
 for(const pad of live()){pads.set(pad.index,detectPad(pad.id));active=pad.index;}if(active!==null)tell();start();
}
