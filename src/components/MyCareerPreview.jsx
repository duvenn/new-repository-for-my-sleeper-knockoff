import React,{useEffect,useMemo,useState} from 'react';
import {ArrowLeft,Check,ChevronRight,Dumbbell,RotateCcw,Save,Shield,UserRound,Zap} from 'lucide-react';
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

function PlayerPreview({build,overall}){
  const initials=String(build.name||'PLAYER').trim().split(/\s+/).filter(Boolean).map(part=>part[0]).slice(0,2).join('').toUpperCase();
  return <div className="mc-player-stage">
    <div className="mc-stage-kicker"><span/><b>MYPLAYER PREVIEW</b><span>COURTSIDE BUILDER</span></div>
    <div className="mc-court-halo"/>
    <div className="mc-athlete" style={{'--mc-skin':build.appearance.skinTone}}>
      <div className={'mc-athlete-hair mc-athlete-hair-'+build.appearance.hairStyle.toLowerCase().replace(/\s+/g,'-')}/>
      <div className="mc-athlete-head"><span className="mc-athlete-eyes"/><span className="mc-athlete-mouth"/></div>
      <div className="mc-athlete-neck"/>
      <div className="mc-athlete-arm mc-athlete-arm-left"><i/></div>
      <div className="mc-athlete-arm mc-athlete-arm-right"><i/></div>
      <div className="mc-athlete-jersey">
        <span className="mc-athlete-jersey-collar"/>
        <b>{String(build.number).padStart(2,'0')}</b>
        <small>{initials}</small>
      </div>
      <div className="mc-athlete-shorts"><i/><b/></div>
      <div className="mc-athlete-leg mc-athlete-leg-left"><i/></div>
      <div className="mc-athlete-leg mc-athlete-leg-right"><i/></div>
      <div className="mc-athlete-shoe mc-athlete-shoe-left"/>
      <div className="mc-athlete-shoe mc-athlete-shoe-right"/>
    </div>
    <div className="mc-player-stage-foot">
      <span>{build.height} · {build.weight} LBS</span>
      <b>{build.position}</b>
      <span>{build.handedness.toUpperCase()} HAND</span>
    </div>
    <div className="mc-rating-disc"><b>{overall}</b><small>OVR</small></div>
  </div>;
}

export default function MyCareerPreview({onBack,userId}){
  const storageKey=getMyCareerBuildStorageKey(userId);
  const [build,setBuild]=useState(()=>loadBuild(userId));
  const [tab,setTab]=useState('overview');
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
      setNotice('MyPlayer build saved on this device.');
      window.setTimeout(()=>setNotice(''),2600);
    }catch(error){
      console.error('MyCareer save failed:',error);
      setNotice('Could not save this build. Check device storage.');
    }
  };
  const reset=()=>{
    if(!window.confirm('Reset this MyPlayer build to the starter template?'))return;
    setBuild(createDefaultMyCareerBuild());setSaved(false);setNotice('Starter build restored.');
  };

  return <main className="mc-screen">
    <header className="mc-header">
      <button type="button" onClick={onBack}><ArrowLeft size={16}/> MYLEAGUE</button>
      <div className="mc-header-title"><small>COURTSIDE · PLAYER BUILDER</small><b>MYCAREER <span>/ BUILD STUDIO</span></b></div>
      <div className="mc-header-actions"><span><Shield size={13}/> DEVELOPER BUILD</span><button className="mc-save-button" type="button" onClick={save}><Save size={15}/> {saved?'SAVED':'SAVE BUILD'}</button></div>
    </header>

    <section className="mc-hero">
      <PlayerPreview build={build} overall={overall}/>
      <div className="mc-hero-copy">
        <small>CREATE YOUR PLAYER · BUILD ONLY</small>
        <h1>YOUR GAME.<br/><em>YOUR BUILD.</em></h1>
        <p>Design a MyPlayer, distribute attribute points and shape a play style. Storyline and on-court career progression are intentionally not included yet.</p>
        <div className="mc-hero-tags"><span>{build.position}</span><span>{build.archetype}</span><span>#{build.number}</span></div>
        <div className="mc-hero-actions"><button type="button" onClick={()=>setTab('attributes')}><Dumbbell size={15}/> EDIT ATTRIBUTES <ChevronRight size={14}/></button><button type="button" onClick={()=>setTab('appearance')}>CUSTOMIZE LOOK</button></div>
      </div>
      <div className="mc-overall-panel"><small>PLAYER OVERALL</small><b>{overall}</b><span>BUILD RATING</span><div><i style={{width:overall+'%'}}/></div><small>{remaining} ATTRIBUTE POINTS LEFT</small></div>
    </section>

    <nav className="mc-tabs">
      {[['overview','Build Setup'],['attributes','Attributes'],['appearance','Appearance']].map(([id,label])=><button key={id} type="button" className={tab===id?'active':''} onClick={()=>setTab(id)}>{label}</button>)}
      <span><i/> STORYLINE NOT ACTIVE</span>
    </nav>

    {tab==='overview'&&<section className="mc-overview-grid">
      <div className="mc-panel mc-identity-panel">
        <div className="mc-panel-heading"><div><small>01 · PLAYER IDENTITY</small><h2>Build your MyPlayer</h2></div><UserRound size={18}/></div>
        <label>PLAYER NAME<input value={build.name} maxLength={24} onChange={e=>change('name',e.target.value)} placeholder="Enter player name"/></label>
        <div className="mc-form-two">
          <label>POSITION<select value={build.position} onChange={e=>change('position',e.target.value)}>{POSITIONS.map(p=><option key={p}>{p}</option>)}</select></label>
          <label>JERSEY NUMBER<input type="number" min="0" max="99" value={build.number} onChange={e=>change('number',Math.max(0,Math.min(99,Number(e.target.value)||0)))}/></label>
        </div>
        <div className="mc-form-two">
          <label>HEIGHT<select value={build.height} onChange={e=>change('height',e.target.value)}>{MYCAREER_HEIGHTS.map(height=><option key={height}>{height}</option>)}</select></label>
          <label>WEIGHT<select value={build.weight} onChange={e=>change('weight',Number(e.target.value))}>{WEIGHTS.map(weight=><option key={weight} value={weight}>{weight} lbs</option>)}</select></label>
        </div>
        <div className="mc-form-two">
          <label>WINGSPAN<select value={build.wingspan} onChange={e=>change('wingspan',e.target.value)}>{MYCAREER_HEIGHTS.map(height=><option key={height}>{height}</option>)}</select></label>
          <label>SHOOTING HAND<select value={build.handedness} onChange={e=>change('handedness',e.target.value)}>{MYCAREER_HANDS.map(hand=><option key={hand}>{hand}</option>)}</select></label>
        </div>
      </div>
      <div className="mc-panel mc-archetype-panel">
        <div className="mc-panel-heading"><div><small>02 · PLAY STYLE</small><h2>Choose an archetype</h2></div><Zap size={18}/></div>
        <div className="mc-archetype-grid">{MYCAREER_ARCHETYPES.map((archetype,index)=><button type="button" key={archetype} className={build.archetype===archetype?'active':''} onClick={()=>change('archetype',archetype)}><span>{String(index+1).padStart(2,'0')}</span><b>{archetype}</b>{build.archetype===archetype&&<Check size={15}/>}</button>)}</div>
      </div>
      <div className="mc-panel mc-attribute-summary">
        <div className="mc-panel-heading"><div><small>03 · PLAYER PROFILE</small><h2>Build breakdown</h2></div><b>{overall} OVR</b></div>
        {MYCAREER_SKILL_GROUPS.map(group=><div className="mc-summary-row" key={group.id}><span>{group.label}</span><div><i style={{width:groupAverage(build,group)+'%'}}/></div><b>{groupAverage(build,group)}</b></div>)}
        <div className="mc-budget-row"><span>ATTRIBUTE POINTS</span><b>{remaining} / {MYCAREER_ATTRIBUTE_BUDGET}</b></div><div className="mc-budget-track"><i style={{width:(remaining/MYCAREER_ATTRIBUTE_BUDGET*100)+'%'}}/></div>
        <button type="button" onClick={()=>setTab('attributes')}>OPEN ATTRIBUTE BUILDER <ChevronRight size={14}/></button>
      </div>
    </section>}

    {tab==='attributes'&&<section className="mc-attributes-screen">
      <div className="mc-panel mc-attribute-budget">
        <div><small>ATTRIBUTE POINTS REMAINING</small><b>{remaining}</b><span>Spend points to shape your MyPlayer. Every upgrade uses one point.</span></div>
        <div className="mc-budget-track"><i style={{width:(remaining/MYCAREER_ATTRIBUTE_BUDGET*100)+'%'}}/></div>
        <button type="button" onClick={reset}>RESET BUILD <RotateCcw size={13}/></button>
      </div>
      <div className="mc-attribute-groups">{MYCAREER_SKILL_GROUPS.map(group=><section className="mc-panel" key={group.id}>
        <div className="mc-panel-heading"><div><small>PLAYER ATTRIBUTES</small><h2>{group.label}</h2></div><b>{groupAverage(build,group)}</b></div>
        {group.skills.map(skill=><div className="mc-slider-row" key={skill.id}><div><span>{skill.label}</span><b>{build.attributes[skill.id]}</b></div><input type="range" min={MYCAREER_ATTRIBUTE_MIN} max={MYCAREER_ATTRIBUTE_MAX} value={build.attributes[skill.id]} onChange={e=>changeAttribute(skill.id,e.target.value)} style={{'--mc-range':((build.attributes[skill.id]-MYCAREER_ATTRIBUTE_MIN)/(MYCAREER_ATTRIBUTE_MAX-MYCAREER_ATTRIBUTE_MIN)*100)+'%'}}/></div>)}
      </section>)}</div>
    </section>}

    {tab==='appearance'&&<section className="mc-appearance-grid">
      <div className="mc-panel">
        <div className="mc-panel-heading"><div><small>04 · PLAYER APPEARANCE</small><h2>Customize your look</h2></div><UserRound size={18}/></div>
        <div className="mc-appearance-section"><b>COMPLEXION</b><div className="mc-tone-options">{MYCAREER_SKIN_TONES.map(tone=><button type="button" key={tone} className={build.appearance.skinTone===tone?'active':''} style={{background: tone}} onClick={()=>changeAppearance('skinTone',tone)} aria-label="Choose player complexion"/>)}</div></div>
        <div className="mc-appearance-section"><b>HAIR STYLE</b><div className="mc-hair-options">{MYCAREER_HAIR_STYLES.map(hair=><button type="button" key={hair} className={build.appearance.hairStyle===hair?'active':''} onClick={()=>changeAppearance('hairStyle',hair)}>{hair}</button>)}</div></div>
        <div className="mc-appearance-section"><b>JERSEY NUMBER</b><div className="mc-number-preview">#{String(build.number).padStart(2,'0')} <span>{(build.name||'MYPLAYER').toUpperCase()}</span></div></div>
      </div>
      <div className="mc-panel mc-appearance-preview"><PlayerPreview build={build} overall={overall}/><p>Appearance settings are saved with your player build. Additional face, body, equipment and animation customization can be added in a later creator update.</p></div>
    </section>}

    {notice&&<div className="mc-toast">{notice}</div>}
    <footer className="mc-footer"><span><Shield size={13}/> DEVELOPER TEST BUILD</span><span>LOCAL BUILD SAVE · {lastSavedAt||'NOT SAVED THIS SESSION'}</span><button type="button" onClick={save}><Save size={14}/> SAVE PLAYER BUILD</button></footer>
  </main>;
}
