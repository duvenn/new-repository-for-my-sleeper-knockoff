import React,{useEffect,useState} from 'react';
import {Camera,ChevronRight,Clapperboard,Eye,Film,Gamepad2,Gauge,GraduationCap,Hand,Megaphone,Mic,MousePointerClick,Music,Snowflake,Sparkles,Target,UserPlus,Vibrate,Volume2,Zap} from 'lucide-react';
import {readPrefs,writePrefs} from '../lib/season.js';
import {initMotion} from '../lib/motion.js';
import {openMusic} from './MusicPlayer.jsx';
import {ControlsSheet} from './Controls.jsx';
import {useInput} from '../lib/gamepad.js';
import {LAYOUTS,controlPrefs,setControlPrefs} from '../lib/controls.js';
import CreatePlayer from './CreatePlayer.jsx';
import {resetGuides} from './Guide.jsx';
import {CAMERAS,cameraPref,replaysOn,setCameraPref,setReplays} from '../lib/courtView.js';
import {setSoundPrefs,sfx,soundPrefs} from '../lib/sound.js';
import {APP_VERSION} from '../lib/release.js';
import {directOn,setDirect} from '../lib/rtc.js';
import {COMMENTARY,commentaryPref,setCommentary} from '../lib/commentary.js';

const Row=({icon:Icon,name,text,children,onClick,on})=>onClick?<button type="button" className="as-row" role={on===undefined?undefined:'switch'} aria-checked={on} onClick={onClick}><Icon size={20}/><span><b>{name}</b>{text&&<small>{text}</small>}</span>{on===undefined?children||<ChevronRight size={20}/>:<i className={'as-switch'+(on?' on':'')}/>}</button>:<div className="as-row"><Icon size={20}/><span><b>{name}</b>{text&&<small>{text}</small>}</span>{children}</div>;
const Pick=({icon,name,text,value,items,onPick})=><div className="as-pick"><Row icon={icon} name={name} text={text}/><div className="ui-seg" role="group" aria-label={name}>{items.map(([id,label])=><button type="button" key={id} className={value===id?'active':''} aria-pressed={value===id} onClick={()=>onPick(id)}>{label}</button>)}</div></div>;
export default function AppSettings({onUpdates}){
 const [prefs,setPrefs]=useState(()=>({reducedMotion:false,winter:'auto',effects:'auto',openings:'auto',...readPrefs()})),[sound,setSound]=useState(soundPrefs),[camera,setCamera]=useState(cameraPref),[replays,setReplay]=useState(replaysOn),[rumble,setRumble]=useState(()=>controlPrefs().rumble),[creating,setCreating]=useState(false),[play,setPlay]=useState(controlPrefs),[talk,setTalk]=useState(commentaryPref),tune=change=>{setControlPrefs(change);setPlay(controlPrefs());},[controls,setControls]=useState(false),[again,setAgain]=useState(false),input=useInput(),[direct,setStraight]=useState(directOn);
 const change=value=>setSound({...setSoundPrefs(value)}),put=(key,value)=>setPrefs(old=>({...old,[key]:value}));
 useEffect(()=>{writePrefs(prefs);initMotion();},[prefs]);
 return <main className="as ui-mode">
  <section><h2>Games</h2>
   <Pick icon={Camera} name="Camera" text="How close the camera stays to the play" value={camera} items={Object.entries(CAMERAS).map(([id,[name]])=>[id,name])} onPick={id=>{setCameraPref(id);setCamera(id);}}/>
   <Row icon={Film} name="Replays" text="Big plays get another look. Tap to skip one" on={replays} onClick={()=>{setReplays(!replays);setReplay(!replays);}}/>
   <Pick icon={Target} name="Shot feedback" text="How open you were, how far out, and your timing" value={play.feedback} items={[['mine','My shots'],['all','Everybody'],['off','Off']]} onPick={feedback=>tune({feedback})}/>
   <Pick icon={Hand} name="Shooting" text={play.shot==='rhythm'?'Pull down to load, push up to let it go. The speed of the push counts too':'Hold to load, let go at the top'} value={play.shot} items={[['button','Button'],['rhythm','Rhythm']]} onPick={shot=>tune({shot})}/>
   <Row icon={Vibrate} name="Vibration" text="On dunks, blocks and steals" on={rumble} onClick={()=>{setControlPrefs({rumble:!rumble});setRumble(!rumble);}}/>
   <Row icon={Zap} name="Connect straight to other players" text="Less lag online. While you play, their devices can see your internet address" on={direct} onClick={()=>{setDirect(!direct);setStraight(!direct);}}/>
   <Row icon={Gamepad2} name="Controls" text={input.pad?input.pad.name+' connected':'Keyboard: '+LAYOUTS[input.layout].name+'. Controllers work too'} onClick={()=>setControls(true)}/></section>
  <section><h2>Sound</h2>
   <Row icon={Volume2} name="Sound effects" text="Games, packs and openings" on={sound.on} onClick={()=>change({on:!sound.on})}/>
   {sound.on&&<label className="as-row as-volume"><span><b>Volume</b></span><input type="range" min="0" max="1" step="0.05" value={sound.volume} onChange={event=>change({volume:Number(event.target.value)})} onPointerUp={()=>sfx('swish')} aria-label="Sound volume"/></label>}
   <Pick icon={Mic} name="Commentary" text={{voice:'Recorded voices once they’re in. Captions until then',device:'Read out by the voice on your device',text:'Words on screen, no voice',off:'Just the game'}[talk]} value={talk} items={COMMENTARY} onPick={id=>{setCommentary(id);setTalk(id);}}/>
   {sound.on&&<Row icon={MousePointerClick} name="Button sounds" text="A light tap when you press something" on={sound.ui} onClick={()=>change({ui:!sound.ui})}/>}
   <Row icon={Clapperboard} name="Song in the opening" text="Starts the soundtrack when Courtside opens" on={sound.intro} onClick={()=>change({intro:!sound.intro})}/>
   <Row icon={Music} name="Soundtrack" text="Pick what plays. It pauses by itself during games" onClick={openMusic}/></section>
  <section><h2>Look</h2>
   <Pick icon={Sparkles} name="Openings" text="Auto plays the full one once a day, then a short one" value={prefs.openings} items={[['auto','Auto'],['full','Full'],['short','Short']]} onPick={id=>put('openings',id)}/>
   <Pick icon={Gauge} name="Effects" text="Auto turns them down only if this device starts to lag" value={prefs.effects} items={[['auto','Auto'],['full','Full'],['medium','Medium'],['light','Light']]} onPick={id=>put('effects',id)}/>
   <Pick icon={Snowflake} name="Winter theme" text="Auto ends on January 16" value={prefs.winter} items={[['auto','Auto'],['on','On'],['off','Off']]} onPick={id=>put('winter',id)}/>
   <Row icon={Eye} name="Reduce motion" text="Less movement everywhere" on={Boolean(prefs.reducedMotion)} onClick={()=>put('reducedMotion',!prefs.reducedMotion)}/></section>
  <section><h2>More</h2>
   <Row icon={UserPlus} name="Create a player" text="Make somebody new, then sign him in MyFranchise" onClick={()=>setCreating(true)}/>
   <Row icon={GraduationCap} name="Show the tours again" text={again?'Done. Each mode will walk you through it again':'For every mode'} onClick={()=>{resetGuides();setAgain(true);}}>{again?<em>Done</em>:null}</Row>
   <Row icon={Megaphone} name="What’s new" text="Every update, newest first" onClick={onUpdates}><em>{APP_VERSION}</em></Row></section>
  {controls&&<ControlsSheet onClose={()=>setControls(false)}/>}{creating&&<CreatePlayer onClose={()=>setCreating(false)}/>}
 </main>;
}
