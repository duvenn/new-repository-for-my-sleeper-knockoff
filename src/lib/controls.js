// Keyboard layouts and controller buttons, in one place, so every hint on screen says what the key really is.
const KEY='courtside-controls';
// Each layout lists its keys per action. The first key is the one shown on screen.
export const LAYOUTS={
 practical:{name:'Practical',text:'Everything on the left hand. No number pad needed.',
  always:{up:['KeyW','ArrowUp'],down:['KeyS','ArrowDown'],left:['KeyA','ArrowLeft'],right:['KeyD','ArrowRight'],sprint:['ShiftLeft','ShiftRight'],heat:['KeyG'],pause:['KeyP']},
  attack:{shoot:['KeyE','Space'],pass:['KeyF'],mate1:['Digit1'],mate2:['Digit2'],mate3:['Digit3'],mate4:['Digit4'],crossLeft:['KeyZ'],stepBack:['KeyX'],crossRight:['KeyC'],burst:['KeyV'],screen:['KeyR'],post:['KeyQ']},
  defense:{block:['Space'],steal:['KeyF','KeyE'],swap:['KeyQ'],guard:['KeyR']}},
 nba2k27:{name:'2K27',text:'Move on the left, ball on the number pad. No number pad? Use the arrows and Enter.',
  always:{up:['KeyW'],down:['KeyS'],left:['KeyA'],right:['KeyD'],sprint:['NumpadEnter','ShiftLeft','ShiftRight'],heat:['Numpad9','KeyG'],pause:['PageDown','KeyP']},
  attack:{shoot:['Numpad5','Enter','KeyJ'],pass:['Space','Numpad1'],mate1:['Digit1'],mate2:['Digit2'],mate3:['Digit3'],mate4:['Digit4'],crossLeft:['Numpad4','ArrowLeft'],stepBack:['Numpad2','ArrowDown'],crossRight:['Numpad6','ArrowRight'],burst:['Numpad8','ArrowUp'],screen:['NumpadAdd','KeyK'],post:['Numpad0','KeyL']},
  defense:{block:['Numpad8','ArrowUp','Enter'],steal:['Numpad2','ArrowDown','KeyJ'],swap:['Space'],guard:['Numpad0','KeyK']}},
};
export const ACTION_NAMES={shoot:'Shoot',pass:'Pass where you aim',mates:'Pass to a teammate',crossLeft:'Cross left',stepBack:'Step back',crossRight:'Cross right',burst:'Burst to the rim',sprint:'Sprint',screen:'Call a screen',post:'Post up, hold',heat:'Heat up',guard:'Guard, hold',block:'Block',steal:'Steal',swap:'Switch player',pause:'Pause'};
const NAMES={Space:'Space',ShiftLeft:'Shift',ShiftRight:'Shift',Enter:'Enter',NumpadEnter:'Num Enter',ArrowUp:'↑',ArrowDown:'↓',ArrowLeft:'←',ArrowRight:'→',PageDown:'Page Down',NumpadAdd:'Num +'};
export const keyName=code=>NAMES[code]||String(code||'').replace(/^Key|^Digit/,'').replace(/^Numpad/,'Num ');

const tables={};
// code -> action, for the side of the ball you're on.
export function keyTable(layout,side){
 const id=layout+side;if(tables[id])return tables[id];const set=LAYOUTS[layout]||LAYOUTS.practical,out={};
 for(const group of [set[side],set.always])for(const [action,codes] of Object.entries(group))for(const code of codes)out[code]??=action;
 return tables[id]=out;
}
export const keyFor=(layout,side,action)=>{const set=LAYOUTS[layout]||LAYOUTS.practical;return keyName((set[side]?.[action]||set.always[action]||[])[0]);};
export const keysFor=(layout,side,action)=>{const set=LAYOUTS[layout]||LAYOUTS.practical;return [...new Set((set[side]?.[action]||set.always[action]||[]).map(keyName))];};

// ---- controllers ----
// Buttons in the browser's standard order, named by where they sit so the same code fits every pad.
export const BUTTONS=['south','east','west','north','lb','rb','lt','rt','select','start','ls','rs','up','down','left','right','home'];
const FACES={xbox:{south:'A',east:'B',west:'X',north:'Y'},playstation:{south:'✕',east:'○',west:'□',north:'△'},nintendo:{south:'B',east:'A',west:'Y',north:'X'}};
const REST={xbox:{lb:'LB',rb:'RB',lt:'LT',rt:'RT',start:'Menu',select:'View'},playstation:{lb:'L1',rb:'R1',lt:'L2',rt:'R2',start:'Options',select:'Create'},nintendo:{lb:'L',rb:'R',lt:'ZL',rt:'ZR',start:'+',select:'−'}};
export const buttonName=(family,button)=>FACES[family]?.[button]||REST[family]?.[button]||({lstick:'Left stick',rstick:'Right stick',rs:'Click right stick',ls:'Click left stick',dpad:'D-pad'})[button]||FACES.xbox[button]||REST.xbox[button]||button;
const PS5={'0ce6':'DualSense','0df2':'DualSense Edge'},PS4={'05c4':'DualShock 4','09cc':'DualShock 4','0ba0':'DualShock 4'};
const XBOX={'028e':'Xbox 360 controller','02d1':'Xbox One controller','02dd':'Xbox One controller','02e3':'Xbox Elite controller','02ea':'Xbox One controller','02fd':'Xbox One controller','0b00':'Xbox Elite Series 2','0b05':'Xbox Elite Series 2','0b12':'Xbox Series controller','0b13':'Xbox Series controller'};
// Browsers describe the same pad differently, so read the maker's number first and the name second.
export function detectPad(id=''){
 const text=String(id),found=text.match(/vendor:\s*([0-9a-f]{4}).*product:\s*([0-9a-f]{4})/i)||text.match(/^([0-9a-f]{4})-([0-9a-f]{4})-/i),vendor=found?.[1].toLowerCase(),product=found?.[2].toLowerCase();
 if(vendor==='054c'||(!vendor&&/dualsense|dualshock|playstation|\bps[345]\b/i.test(text))||(!vendor&&/^wireless controller/i.test(text))){
  if(PS5[product]||/dualsense|\bps5\b/i.test(text))return {family:'playstation',type:'ps5',name:PS5[product]||(/edge/i.test(text)?'DualSense Edge':'DualSense')};
  if(PS4[product]||/dualshock\s*4|\bps4\b/i.test(text))return {family:'playstation',type:'ps4',name:'DualShock 4'};
  return {family:'playstation',type:'playstation',name:'PlayStation controller'};
 }
 if(vendor==='045e'||/xbox|xinput/i.test(text)){const name=XBOX[product]||(/360/.test(text)&&!/xinput/i.test(text)?'Xbox 360 controller':'Xbox controller');return {family:'xbox',type:/^0b1/.test(product||'')?'xbox-series':'xbox',name};}
 if(vendor==='057e'||/pro controller|joy-?con|nintendo/i.test(text))return {family:'nintendo',type:'switch',name:/joy/i.test(text)?'Joy-Con':'Switch Pro Controller'};
 return {family:'xbox',type:'other',name:'Controller'};
}
const dead=v=>Math.abs(v)<.16?0:Math.sign(v)*Math.min(1,(Math.abs(v)-.16)/.8);
// Some browsers hand over a PlayStation pad in its raw order. Everything else already uses the standard one.
const RAW_SONY=['west','south','east','north','lb','rb','lt','rt','select','start','ls','rs','home'];
export function readPad(pad){
 const down={},axes=pad.axes||[],raw=pad.mapping!=='standard'&&detectPad(pad.id).family==='playstation'&&axes.length>=6,order=raw?RAW_SONY:BUTTONS;
 (pad.buttons||[]).forEach((b,i)=>{if(order[i])down[order[i]]=Boolean(b.pressed||b.value>.35);});
 if(raw&&axes.length>9){const hat=axes[9];if(hat>=-1.05&&hat<=1.05){const at=Math.round((hat+1)*3.5);down.up=[7,0,1].includes(at);down.right=[1,2,3].includes(at);down.down=[3,4,5].includes(at);down.left=[5,6,7].includes(at);}}
 return {down,lx:dead(axes[0]||0),ly:dead(axes[1]||0),rx:dead(axes[2]||0),ry:dead((raw?axes[5]:axes[3])||0)};
}

// Where a press takes you: the nearest thing that way, with a strong pull toward staying in line.
export function nextFocus(from,list,dir){
 const [dx,dy]={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]}[dir];let best=null;
 for(const item of list){const r=item.rect;if(item===from)continue;
  const ahead=dy?(dy>0?r.top-from.rect.bottom:from.rect.top-r.bottom):(dx>0?r.left-from.rect.right:from.rect.left-r.right),mid=dy?((r.top+r.bottom)-(from.rect.top+from.rect.bottom))/2*dy:((r.left+r.right)-(from.rect.left+from.rect.right))/2*dx;
  if(mid<=4||ahead<-Math.min(dy?r.height:r.width,dy?from.rect.height:from.rect.width)*.6)continue;
  const side=dy?Math.max(0,r.left-from.rect.right,from.rect.left-r.right):Math.max(0,r.top-from.rect.bottom,from.rect.top-r.bottom),off=dy?Math.abs((r.left+r.right)-(from.rect.left+from.rect.right))/2:Math.abs((r.top+r.bottom)-(from.rect.top+from.rect.bottom))/2;
  const cost=Math.max(0,ahead)+side*(dy?2.4:6)+off*.18;if(!best||cost<best.cost)best={item,cost};}
 return best?.item||null;
}

// ---- saved choices ----
// shot: hold and let go, or rhythm, where you push up and the speed of the push counts too. feedback: whose shots get a
// readout: yours, everybody's, or nobody's.
const BASE={layout:'practical',icons:'auto',rumble:true,shot:'button',feedback:'mine'};
let prefs=null;const watchers=new Set();
const clean=v=>({layout:LAYOUTS[v?.layout]?v.layout:BASE.layout,icons:['auto','xbox','playstation','nintendo'].includes(v?.icons)?v.icons:'auto',rumble:v?.rumble!==false,shot:v?.shot==='rhythm'?'rhythm':'button',feedback:['mine','all','off'].includes(v?.feedback)?v.feedback:'mine'});
export function controlPrefs(){if(prefs)return prefs;try{prefs=clean(JSON.parse(globalThis.localStorage?.getItem(KEY)||'{}'));}catch{prefs={...BASE};}return prefs;}
export function setControlPrefs(change){prefs=clean({...controlPrefs(),...change});try{globalThis.localStorage?.setItem(KEY,JSON.stringify(prefs));}catch{/* private mode: it still applies until the page closes */}for(const fn of watchers)fn();return prefs;}
export const watchControls=fn=>{watchers.add(fn);return()=>watchers.delete(fn);};
