import React,{useMemo,useState} from 'react';
import {Camera,Check,Lock} from 'lucide-react';
import Stage3D from '../Stage3D.jsx';
import FaceSheet from './FaceSheet.jsx';
import {HAIRS,SKINS,lookOf} from '../../lib/road.js';
import {BRANDS} from '../../lib/roadLife.js';
import {portraitShot} from '../../lib/sets.js';
import {teamKit} from '../../lib/cast.js';
import {toneOf} from '../../lib/openings.js';

const tone=toneOf('mycareer');
// Your player, turning in front of you. Everything you change shows up on him right away.
export function MyGuy({build,team,shoe,face,pose='hips',className='',children,far,cover}){
 const cast=useMemo(()=>[{card:{v:'me',look:{...lookOf({build,shoe}),face},player:{id:'me',name:build.name||'You',position:build.position,team,number:build.number}},kit:teamKit(team)}],[build.name,build.position,build.number,build.skin,build.hair,build.sleeve,shoe,face,team]),set=useMemo(()=>portraitShot({glow:tone.you,pose,far,cover}),[pose,far,cover]);
 return <Stage3D className={'rl-stage '+className} cast={cast} set={set} look={team||'none'} tone={tone} mark={team?'':'PROSPECT'} label="Your player. Drag to turn him around." fallback={<div className={'rl-stage rl-flat '+className}><b>{build.number}</b><span>{build.name}</span></div>}>{children}</Stage3D>;
}
const Swatches=({name,list,value,onPick})=><fieldset className="rl-row"><legend>{name}</legend><div>{list.map(color=><button type="button" key={color} className={value===color?'on':''} style={{'--c':color}} aria-pressed={value===color} aria-label={name+' '+(list.indexOf(color)+1)} onClick={()=>onPick(color)}>{value===color&&<Check size={17}/>}</button>)}</div></fieldset>;
export function LookPicker({build,onChange,face,onFace,brands=null,shoe=null,onShoe}){
 const [open,setOpen]=useState(false),skins=SKINS.includes(build.skin)?SKINS:[build.skin,...SKINS];
 return <><button type="button" className="rl-face" onClick={()=>setOpen(true)}>{face?<img src={face} alt=""/>:<i><Camera size={24}/></i>}<span><b>{face?'That’s you out there':'Put your own face on him'}</b><small>{face?'Tap to change it or take it off':'Use a photo. It stays on this device'}</small></span></button>
  <Swatches name="Skin" list={skins} value={build.skin} onPick={skin=>onChange({skin})}/><Swatches name="Hair" list={HAIRS} value={build.hair} onPick={hair=>onChange({hair})}/>
  <fieldset className="rl-row"><legend>Arm sleeve</legend><div className="ui-seg">{[[false,'No'],[true,'Yes']].map(([id,name])=><button type="button" key={name} className={build.sleeve===id?'active':''} aria-pressed={build.sleeve===id} onClick={()=>onChange({sleeve:id})}>{name}</button>)}</div></fieldset>
  {brands&&<fieldset className="rl-row"><legend>Shoes</legend><div className="rl-shoes">{[{id:null,name:'Team issue',color:'#f4f2ee'},...BRANDS].map(brand=>{const mine=brand.id===null||brands.includes(brand.id),on=(shoe||null)===(brand.id?brand.color:null);return <button type="button" key={brand.name} disabled={!mine} className={on?'on':''} aria-pressed={on} onClick={()=>onShoe(brand.id?brand.color:null)}><i style={{'--c':brand.color}}/>{brand.name}{!mine&&<Lock size={13}/>}</button>;})}</div></fieldset>}
  {open&&<FaceSheet has={Boolean(face)} onClose={()=>setOpen(false)} onRemove={()=>{onFace(null);setOpen(false);}} onSave={({data,skin})=>{onFace(data);if(skin)onChange({skin});setOpen(false);}}/>}</>;
}
