import React,{useMemo,useState} from 'react';
import {Dices,RotateCcw,X} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import Stage3D from '../Stage3D.jsx';
import {Chips} from './LookMaker.jsx';
import {portraitShot} from '../../lib/sets.js';
import {toneOf} from '../../lib/openings.js';
import {COLLARS,LETTERS,PATTERNS,SIDES,apart,bright} from '../../lib/kitArt.js';
import {cleanDesign} from '../../lib/wear.js';

const INKS=['#f4f2ee','#17151c','#8a8f98','#7a2fa8','#c57bff','#1f3fae','#2f7dff','#1fa3a3','#7fd3ea','#1f5a42','#3fa35a','#b9f24f','#e8b84c','#ffd35c','#e8734a','#d9572b','#b3121d','#7a1522','#c2417c','#ff9ad5','#5a3a24','#c98f4e','#0f1a38','#3b3b46'];
const PARTS=[['main','Shirt'],['shorts','Shorts'],['trim','Trim'],['ink','Letters'],['accent','Pattern']];
export const FIRST_KIT={main:'#7a2fa8',trim:'#ffd35c',shorts:'#7a2fa8',ink:'#ffffff',accent:null,edge:null,collar:'vee',side:'wedge',pattern:'none',letters:'block',piping:true,word:'VAULT'};
const any=list=>list[Math.floor(Math.random()*list.length)];
function dice(word){const main=any(INKS),far=INKS.filter(c=>apart(c,main)>190),trim=any(far),ink=any(far.filter(c=>Math.abs(bright(c)-bright(main))>95))||(bright(main)>130?'#17151c':'#f4f2ee');return {main,trim,ink,shorts:Math.random()<.75?main:trim,accent:Math.random()<.5?trim:null,edge:null,collar:any(COLLARS)[0],side:any(SIDES)[0],pattern:any(PATTERNS)[0],letters:any(LETTERS)[0],piping:Math.random()<.4,word};}
// Your own uniform: colors, cut, pattern and what it says across the chest, on a real player who turns around for you.
export default function KitMaker({design,card,theme='myteam',word='VAULT',onSave,onClose}){
 const [kit,setKit]=useState(()=>cleanDesign(design)||cleanDesign({...FIRST_KIT,word})),[tab,setTab]=useState('colors'),[part,setPart]=useState('main'),[back,setBack]=useState(false),tone=toneOf(theme),clean=cleanDesign(kit),key=JSON.stringify(clean);
 const cast=useMemo(()=>[{card,kit:clean}],[card,key]),set=useMemo(()=>{const shot=portraitShot({glow:tone.you,pose:'hips',far:7.4,aim:4.5});return back?(t,view)=>{const f=shot(t,view);return {...f,people:f.people.map(p=>({...p,look:{x:2*p.x-f.eye[0],y:2*p.y-f.eye[1]},hoop:{x:2*p.x-f.eye[0],y:2*p.y-f.eye[1]}}))};}:shot;},[back]);
 const put=change=>setKit(old=>({...old,...change})),muddy=Math.abs(bright(clean.ink)-bright(clean.main))<46&&apart(clean.ink,clean.main)<150;
 return <Overlay className={'km ui-'+(theme==='myteam'?'purple':'lime')} onClose={onClose} label="Uniform designer"><header><h2>Your uniform</h2><button type="button" className="ui-close" onClick={onClose} aria-label="Close"><X size={18}/></button></header>
  <div className="km-stage"><Stage3D cast={cast} set={set} look={back?'back':'front'} tone={tone} mark="" label="Your uniform on a player" fallback={<div className="km-flat" style={{background:clean.main,color:clean.ink}}>{clean.word}</div>}/><button type="button" className="km-turn" onClick={()=>setBack(on=>!on)}><RotateCcw size={17}/> {back?'Front':'Back'}</button></div>
  <div className="km-side"><div className="ui-seg" role="group" aria-label="What to change">{[['colors','Colors'],['cut','Cut'],['letters','Letters']].map(([id,name])=><button type="button" key={id} className={tab===id?'active':''} aria-pressed={tab===id} onClick={()=>setTab(id)}>{name}</button>)}</div>
   <div className="km-body">
   {tab==='colors'&&<><div className="km-parts">{PARTS.map(([id,name])=><button type="button" key={id} className={part===id?'on':''} aria-pressed={part===id} onClick={()=>setPart(id)}><i style={{background:clean[id]||'repeating-linear-gradient(45deg,#666 0 5px,#999 5px 10px)'}}/>{name}</button>)}</div>
    <div className="km-inks">{INKS.map((color,i)=><button type="button" key={color} className={clean[part]===color?'on':''} style={{background:color}} aria-label={'Color '+(i+1)} aria-pressed={clean[part]===color} onClick={()=>put({[part]:color})}/>)}<label className="km-any" aria-label="Any color"><input type="color" value={clean[part]||'#888888'} onChange={event=>put({[part]:event.target.value})}/></label></div>
    {part==='accent'&&<button type="button" className="ui-btn ghost" onClick={()=>put({accent:null})}>Match the shirt</button>}{muddy&&<p className="km-warn">The letters are hard to read on that shirt.</p>}</>}
   {tab==='cut'&&<><Chips name="Collar" list={COLLARS} value={clean.collar} onPick={collar=>put({collar})}/><Chips name="Sides" list={SIDES} value={clean.side} onPick={side=>put({side})}/><Chips name="Pattern" list={PATTERNS} value={clean.pattern} onPick={pattern=>put({pattern})}/><Chips name="Piping" list={[[false,'Off'],[true,'On']]} value={clean.piping} onPick={piping=>put({piping})}/></>}
   {tab==='letters'&&<><label className="km-word">Across the chest<input value={kit.word} maxLength={12} onChange={event=>put({word:event.target.value.toUpperCase()})} placeholder="VAULT"/></label><Chips name="Style" list={LETTERS.map(([id,name])=>[id,name])} value={clean.letters} onPick={letters=>put({letters})}/><Chips name="Outline" list={[[null,'None'],['trim','Trim color'],['#17151c','Black'],['#f4f2ee','White']]} value={clean.edge===clean.trim&&clean.edge?'trim':clean.edge} onPick={edge=>put({edge:edge==='trim'?clean.trim:edge})}/></>}
   </div>
   <div className="km-end"><button type="button" className="ui-btn ghost" onClick={()=>setKit(dice(kit.word))}><Dices size={18}/> Surprise me</button><button type="button" className="ui-btn" onClick={()=>onSave(clean)}>Wear it</button></div></div>
 </Overlay>;
}
