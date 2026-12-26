import React,{useEffect,useMemo,useState} from 'react';
import {createPortal} from 'react-dom';
import Intro from './Intro.jsx';
import {Check,ChevronRight,Dumbbell,Home,Lock,Minus,Plus,RotateCcw,Save,Sparkles,UserRound,Zap} from 'lucide-react';
import {
  MYCAREER_ARCHETYPES,MYCAREER_ATTRIBUTE_BUDGET,MYCAREER_ATTRIBUTE_MAX,
  MYCAREER_ATTRIBUTE_MIN,MYCAREER_HEIGHTS,MYCAREER_HAIR_STYLES,
  MYCAREER_HANDS,MYCAREER_SKILL_GROUPS,MYCAREER_SKIN_TONES,
  createDefaultMyCareerBuild,getMyCareerBuildStorageKey,getMyCareerOverall,
  getMyCareerPointsSpent,normalizeMyCareerBuild,updateMyCareerAttribute
} from '../lib/mycareerBuild.js';

const POSITIONS=['PG','SG','SF','PF','C'];
const WEIGHTS=[150,155,160,165,170,175,180,185,190,195,200,205,210,215,220,225,230,235,240,245,250,255,260,265,270,275,280,285,290,295,300];

function loadBuild(userId){
  const key=getMyCareerBuildStorageKey(userId);
  try{
    const current=JSON.parse(localStorage.getItem(key)||'null');
    if(current)return normalizeMyCareerBuild(current);
    const legacy=JSON.parse(localStorage.getItem('courtside-mycareer-player')||'null');
    return legacy?normalizeMyCareerBuild({...createDefaultMyCareerBuild(),...legacy}):createDefaultMyCareerBuild();
  }catch(error){
    console.warn('MyCareer build could not be read; starting from a safe draft.',error);
    return createDefaultMyCareerBuild();
  }
}

function groupAverage(build,group){
  const values=group.skills.map(skill=>Number(build.attributes[skill.id])||MYCAREER_ATTRIBUTE_MIN);
  return Math.round(values.reduce((sum,value)=>sum+value,0)/values.length);
}

const HAIR={
 'Short Fade':<path d="M133 104C129 58 158 38 200 38s71 20 67 66c-5-20-13-30-22-33-29-7-61-7-90 0-9 3-17 13-22 33Z"/>,
 'Buzz Cut':<path opacity=".72" d="M134 100C131 60 160 43 200 43s69 17 66 57c-6-16-13-23-21-25-29-6-61-6-90 0-8 2-15 9-21 25Z"/>,
 'Waves':<g><path d="M132 106C127 56 157 35 200 35s73 21 68 71c-5-22-13-32-23-35-29-7-61-7-90 0-10 3-18 13-23 35Z"/><path fill="none" stroke="#fff" strokeOpacity=".16" strokeWidth="3" d="M152 62q12-9 24 0t24 0 24 0 24 0M160 50q10-7 20 0t20 0 20 0 20 0"/></g>,
 'Twists':<g>{[136,152,168,184,200,216,232,248,264].map((x,i)=><rect key={x} x={x-9} y={[58,42,33,28,26,28,33,42,58][i]} width="18" height={[52,46,42,40,40,40,42,46,52][i]} rx="9"/>)}</g>,
 'Braids':<g><path d="M132 104C127 56 157 36 200 36s73 20 68 68c-5-20-13-30-23-33-29-7-61-7-90 0-10 3-18 13-23 33Z"/><path d="M126 92h13v92q-7 9-13 0ZM261 92h13v92q-7 9-13 0Z"/><path fill="none" stroke="#fff" strokeOpacity=".18" strokeWidth="3" d="M168 40v28M184 37v30M200 36v31M216 37v30M232 40v28"/></g>,
 'Afro':<path d="M200 6c62 0 96 40 92 84-2 24-14 38-26 44 2-34-8-54-21-60-29-7-61-7-90 0-13 6-23 26-21 60-12-6-24-20-26-44-4-44 30-84 92-84Z"/>,
};
function PlayerArt({build}){
 const {skinTone,hairStyle}=build.appearance,number=String(build.number),left=build.handedness==='Left';
 return <svg className="mc-art" viewBox="0 0 400 430" role="img" aria-label={build.name+' in a number '+number+' jersey'}>
  <defs>
   <linearGradient id="mcJersey" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f3ffe0"/><stop offset=".55" stopColor="#c7fb62"/><stop offset="1" stopColor="#7fb02e"/></linearGradient>
   <linearGradient id="mcShade" x1="0" x2="1"><stop offset="0" stopOpacity=".34"/><stop offset=".42" stopOpacity="0"/><stop offset=".62" stopOpacity="0"/><stop offset="1" stopOpacity=".42"/></linearGradient>
   <clipPath id="mcBody"><path d="M60 430C58 340 74 282 128 262l44-16h56l44 16c54 20 70 78 68 168Z"/></clipPath>
   <clipPath id="mcHead"><path d="M140 92c0-34 26-50 60-50s60 16 60 50v44c0 40-30 74-60 74s-60-34-60-74Z"/></clipPath>
  </defs>
  <g transform={left?'translate(400 0) scale(-1 1)':undefined}><circle cx="338" cy="356" r="54" fill="#c4672b"/><path d="M338 302v108M284 356h108M300 318q38 38 0 76M376 318q-38 38 0 76" fill="none" stroke="#5a2a10" strokeWidth="3"/></g>
  <path fill={skinTone} d="M168 184h64v62c0 24-64 24-64 0Z"/><path fillOpacity=".28" d="M168 196c18 20 46 20 64 0v22c-18 16-46 16-64 0Z"/>
  <path fill={skinTone} d="M60 430C58 340 74 282 128 262l44-16h56l44 16c54 20 70 78 68 168Z"/>
  <g clipPath="url(#mcBody)"><path fill="url(#mcShade)" d="M50 240h300v190H50Z"/>
   <path fill="url(#mcJersey)" d="M112 430V330c2-30 24-44 30-76l24-8c4 46 64 46 68 0l24 8c6 32 28 46 30 76v100Z"/>
   <path fill="none" stroke="#17200c" strokeWidth="7" d="M112 430V330c2-30 24-44 30-76M288 430V330c-2-30-24-44-30-76M166 247c4 46 64 46 68 0"/>
   <path fill="url(#mcShade)" fillOpacity=".5" d="M112 246h176v184H112Z"/>
  </g>
  <text className="mc-art-number" x="200" y="402" textAnchor="middle">{number}</text>
  <g fill={skinTone}><ellipse cx="138" cy="126" rx="11" ry="18"/><ellipse cx="262" cy="126" rx="11" ry="18"/><path d="M140 92c0-34 26-50 60-50s60 16 60 50v44c0 40-30 74-60 74s-60-34-60-74Z"/></g>
  <path clipPath="url(#mcHead)" fill="url(#mcShade)" d="M136 40h128v174H136Z"/>
  <g fill="none" stroke="#1a100b" strokeLinecap="round"><path strokeWidth="6" d="M160 106q14-8 28-2M212 104q14-6 28 2"/><path strokeWidth="3.5" strokeOpacity=".55" d="M200 122v26q-8 6-2 9h8"/><path strokeWidth="4" d="M180 177q20 8 40 0"/></g>
  <g><path fill="#f4efe9" d="M163 122q11-9 23 0-12 7-23 0M214 122q11-9 23 0-12 7-23 0"/><circle cx="175" cy="121" r="4.5" fill="#1a100b"/><circle cx="225" cy="121" r="4.5" fill="#1a100b"/></g>
  <g fill="#15100e">{HAIR[hairStyle]||HAIR['Short Fade']}</g>
  <path fill="none" stroke="#c7fb62" strokeOpacity=".55" strokeWidth="3" d="M340 428c2-88-14-146-68-166l-34-12M260 100v36c0 26-13 50-30 63"/>
 </svg>;
}

export default function MyCareerPreview({onBack,userId}){
  const storageKey=getMyCareerBuildStorageKey(userId);
  const [build,setBuild]=useState(()=>loadBuild(userId));
  const [tab,setTab]=useState('menu'),[showIntro,setShowIntro]=useState(true);
  const [saved,setSaved]=useState(false);
  const [notice,setNotice]=useState('');
  const [lastSavedAt,setLastSavedAt]=useState('');
  const overall=useMemo(()=>getMyCareerOverall(build),[build]);
  const spent=useMemo(()=>getMyCareerPointsSpent(build.attributes),[build.attributes]);
  const remaining=Math.max(0,MYCAREER_ATTRIBUTE_BUDGET-spent);

  useEffect(()=>{
    try{localStorage.setItem(storageKey,JSON.stringify(build));}
    catch(error){console.warn('MyCareer draft could not be cached.',error);}
  },[build,storageKey]);

  const change=(key,value)=>{setBuild(current=>({...current,[key]:value}));setSaved(false);};
  const changeAppearance=(key,value)=>{setBuild(current=>({...current,appearance:{...current.appearance,[key]:value}}));setSaved(false);};
  const changeAttribute=(id,value)=>{
    const updated=updateMyCareerAttribute(build,id,Number(value));
    if(updated.attributes[id]===build.attributes[id]&&Number(value)!==build.attributes[id]){
      setNotice('No upgrade points left. Lower another attribute to free points.');
      window.setTimeout(()=>setNotice(''),2600);
      return;
    }
    setBuild(updated);
    setSaved(false);
  };
  const save=()=>{
    try{
      const payload={...normalizeMyCareerBuild(build),savedAt:new Date().toISOString()};
      localStorage.setItem(storageKey,JSON.stringify(payload));
      setBuild(payload);setSaved(true);setLastSavedAt(new Date().toLocaleTimeString());
      setNotice('Player build saved on this device.');
      window.setTimeout(()=>setNotice(''),2600);
    }catch(error){
      console.error('MyCareer save failed:',error);
      setNotice('Could not save this build. Check device storage.');
    }
  };
  const reset=()=>{
    if(!window.confirm('Reset this Player build to the starter template?'))return;
    setBuild(createDefaultMyCareerBuild());setSaved(false);setNotice('Starter build restored.');
  };

  const pointsPercent=remaining/MYCAREER_ATTRIBUTE_BUDGET*100;
  const go=id=>{setTab(id);window.scrollTo({top:0});};
  const TABS=[['menu','Menu',Home],['body','Player',UserRound],['style','Play style',Zap],['attributes','Attributes',Dumbbell],['look','Look',Sparkles]];
  const points=<div className="mc-points"><span><b>{remaining}</b> upgrade points left</span><span className="ui-bar"><i style={{width:pointsPercent+'%'}}/></span></div>;
  const mini=<aside className="mc-mini"><PlayerArt build={build}/><div><b>{build.name||'My player'}</b><small>{build.position} · {build.height} · {build.weight} lbs</small></div><strong>{overall}<small>OVR</small></strong></aside>;

  return <main className="mc-screen ui-mode ui-lime">
    {showIntro&&<Intro theme="mycareer" meta={build.number} onDone={()=>setShowIntro(false)}/>}
    <header className="ui-modebar"><h1 className="ui-wordmark">Road to <em>the Ring</em></h1><button type="button" className={'ui-btn mc-save'+(saved?' saved':'')} onClick={save}>{saved?<Check size={17}/>:<Save size={17}/>}{saved?'Saved':'Save build'}</button></header>
    <nav className="ui-tabs" aria-label="Road to the Ring">{TABS.map(([id,label,Icon])=><button key={id} type="button" className={tab===id?'active':''} aria-current={tab===id?'page':undefined} onClick={()=>setTab(id)}><i><Icon size={17}/></i>{label}</button>)}</nav>

    {tab==='menu'&&<div className="mc-menu">
      <button type="button" className="mc-hero" onClick={()=>go('body')}>
        <span className="mc-hero-number" aria-hidden="true">{build.number}</span>
        <PlayerArt build={build}/>
        <span className="mc-hero-copy"><small>{build.archetype}</small><b>{build.name||'My player'}</b><span>{build.position} · {build.height} · {build.weight} lbs · {build.handedness} hand</span></span>
        <span className="mc-hero-ovr"><b>{overall}</b><small>OVR</small></span>
      </button>
      <button type="button" className="ui-tile mc-tile-points" onClick={()=>go('attributes')}><Dumbbell size={30}/><span className="ui-tile-copy"><b>Attributes</b><small>{remaining} upgrade points left</small><span className="ui-bar"><i style={{width:pointsPercent+'%'}}/></span></span></button>
      <button type="button" className="ui-tile" onClick={()=>go('style')}><Zap size={30}/><span className="ui-tile-copy"><b>Play style</b><small>{build.archetype}</small></span></button>
      <button type="button" className="ui-tile" onClick={()=>go('look')}><Sparkles size={30}/><span className="ui-tile-copy"><b>Look</b><small>{build.appearance.hairStyle}</small></span></button>
      <div className="ui-tile locked"><Lock size={30}/><span className="ui-tile-copy"><b>Season</b><small>Story mode isn’t open yet</small></span></div>
      <section className="ui-panel mc-breakdown"><header className="ui-head"><h2>Skill breakdown</h2><button type="button" onClick={()=>go('attributes')}>Upgrade <ChevronRight size={16}/></button></header>{MYCAREER_SKILL_GROUPS.map(group=>{const value=groupAverage(build,group);return <div key={group.id}><span>{group.label.toLowerCase()}</span><span className="ui-bar"><i style={{width:value+'%'}}/></span><b>{value}</b></div>;})}</section>
    </div>}

    {tab==='body'&&<div className="mc-edit">{mini}<section className="ui-panel mc-form"><h2>Your player</h2>
      <label className="wide">Name<input value={build.name} maxLength={24} onChange={e=>change('name',e.target.value)} placeholder="Player name"/></label>
      <fieldset className="wide"><legend>Position</legend><div className="ui-seg">{POSITIONS.map(p=><button type="button" key={p} className={build.position===p?'active':''} aria-pressed={build.position===p} onClick={()=>change('position',p)}>{p}</button>)}</div></fieldset>
      <label>Height<select value={build.height} onChange={e=>change('height',e.target.value)}>{MYCAREER_HEIGHTS.map(height=><option key={height}>{height}</option>)}</select></label>
      <label>Weight<select value={build.weight} onChange={e=>change('weight',Number(e.target.value))}>{WEIGHTS.map(weight=><option key={weight} value={weight}>{weight} lbs</option>)}</select></label>
      <label>Wingspan<select value={build.wingspan} onChange={e=>change('wingspan',e.target.value)}>{MYCAREER_HEIGHTS.map(height=><option key={height}>{height}</option>)}</select></label>
      <label>Jersey number<input type="number" inputMode="numeric" min="0" max="99" value={build.number} onChange={e=>change('number',Math.max(0,Math.min(99,Number(e.target.value)||0)))}/></label>
      <fieldset className="wide"><legend>Shooting hand</legend><div className="ui-seg">{MYCAREER_HANDS.map(hand=><button type="button" key={hand} className={build.handedness===hand?'active':''} aria-pressed={build.handedness===hand} onClick={()=>change('handedness',hand)}>{hand}</button>)}</div></fieldset>
    </section></div>}

    {tab==='style'&&<div className="mc-edit">{mini}<section className="ui-panel"><h2>Play style</h2><div className="mc-styles">{MYCAREER_ARCHETYPES.map(archetype=><button type="button" key={archetype} className={build.archetype===archetype?'active':''} aria-pressed={build.archetype===archetype} onClick={()=>change('archetype',archetype)}><b>{archetype}</b>{build.archetype===archetype&&<Check size={18}/>}</button>)}</div></section></div>}

    {tab==='attributes'&&<div className="mc-attributes"><section className="mc-attr-bar"><strong>{overall}<small>OVR</small></strong>{points}<button type="button" onClick={reset} aria-label="Reset build"><RotateCcw size={18}/></button></section>
      <div className="mc-groups">{MYCAREER_SKILL_GROUPS.map(group=><section className="ui-panel" key={group.id}><header className="ui-head"><h2>{group.label.toLowerCase()}</h2><b>{groupAverage(build,group)}</b></header>
        {group.skills.map(skill=>{const value=build.attributes[skill.id];return <div className="mc-skill" key={skill.id}><span id={'mc-'+skill.id}>{skill.label}</span><b>{value}</b><button type="button" aria-label={'Lower '+skill.label} disabled={value<=MYCAREER_ATTRIBUTE_MIN} onClick={()=>changeAttribute(skill.id,value-1)}><Minus size={16}/></button><input type="range" aria-labelledby={'mc-'+skill.id} min={MYCAREER_ATTRIBUTE_MIN} max={MYCAREER_ATTRIBUTE_MAX} value={value} onChange={e=>changeAttribute(skill.id,e.target.value)} style={{'--fill':((value-MYCAREER_ATTRIBUTE_MIN)/(MYCAREER_ATTRIBUTE_MAX-MYCAREER_ATTRIBUTE_MIN)*100)+'%'}}/><button type="button" aria-label={'Raise '+skill.label} disabled={value>=MYCAREER_ATTRIBUTE_MAX||remaining<=0} onClick={()=>changeAttribute(skill.id,value+1)}><Plus size={16}/></button></div>;})}
      </section>)}</div></div>}

    {tab==='look'&&<div className="mc-edit">{mini}<section className="ui-panel mc-look"><h2>Look</h2>
      <h3>Skin tone</h3><div className="mc-tones">{MYCAREER_SKIN_TONES.map((tone,i)=><button type="button" key={tone} className={build.appearance.skinTone===tone?'active':''} style={{background:tone}} onClick={()=>changeAppearance('skinTone',tone)} aria-label={'Skin tone '+(i+1)} aria-pressed={build.appearance.skinTone===tone}/>)}</div>
      <h3>Hair</h3><div className="mc-hairs">{MYCAREER_HAIR_STYLES.map(hair=><button type="button" key={hair} className={build.appearance.hairStyle===hair?'active':''} aria-pressed={build.appearance.hairStyle===hair} onClick={()=>changeAppearance('hairStyle',hair)}><svg viewBox="100 0 200 220" aria-hidden="true"><path fill={build.appearance.skinTone} d="M140 92c0-34 26-50 60-50s60 16 60 50v44c0 40-30 74-60 74s-60-34-60-74Z"/><g fill="#15100e">{HAIR[hair]}</g></svg>{hair}</button>)}</div>
    </section></div>}

    {notice&&createPortal(<div className="ui-toast lime" role="status">{notice}</div>,document.body)}
    <p className="ui-savestate">{lastSavedAt?'Saved on this device at '+lastSavedAt:'Your build is kept on this device.'}</p>
  </main>;
}
