import React from 'react';
import Guy from '../maker/MyGuy.jsx';
import LookMaker from '../maker/LookMaker.jsx';
import {lookOf} from '../../lib/road.js';
import {BRANDS} from '../../lib/roadLife.js';

// Your player from Road to the Ring, on the 3D stage and in the maker.
export const MyGuy=({build,shoe=null,face,...rest})=><Guy look={{...lookOf({build,shoe}),face}} name={build.name} position={build.position} number={build.number} {...rest}/>;
export function LookPicker({build,onChange,face,onFace,brands=null,shoe=null,onShoe,onMove,tab,setTab}){
 const look={...build.style2,skin:build.skin,hair:build.hair,sleeve:build.sleeve,shoe,hand:build.hand==='Left'?'left':'right'};
 const change=next=>{const {skin,hair,sleeve,shoe:pair,hand,...style}=next,out={};if(skin)out.skin=skin;if(hair)out.hair=hair;if(sleeve!==undefined)out.sleeve=sleeve;if(hand)out.hand=hand==='left'?'Left':'Right';if(Object.keys(style).length)out.style2={...build.style2,...style};if(Object.keys(out).length)onChange(out);if(pair!==undefined)onShoe?.(pair);};
 return <LookMaker look={look} onChange={change} face={face} onFace={onFace} name={build.name} brands={brands||[]} allBrands={brands?BRANDS:[]} onMove={onMove} tab={tab} setTab={setTab}/>;
}
