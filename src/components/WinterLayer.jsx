import React,{useEffect,useState} from 'react';
import {isHoliday,PREFS_CHANGED,winterOn} from '../lib/season.js';

const Tree=({x,s,lit})=><g transform={`translate(${x} 120) scale(${s})`}><path fill="#3a2417" d="M-4-8h8V2h-8z"/><path fill="#0f3b2a" d="M0-96 24-58H12L32-32H16L40-6H-40L-16-32h-16L-12-58h-12z"/><path fill="#e9f4ff" d="M0-96 13-75Q6-79 0-73-6-79-13-75zM-24-58h12l-5 7q-5-4-11 0zM24-58H12l5 7q5-4 11 0zM-32-32h16l-7 9q-7-5-14 0zM32-32H16l7 9q7-5 14 0z"/>{lit&&<><path fill="#ffd66b" d="m0-108 3.500 8 8.500.6-6.500 5.600 2.200 8.300L0-90l-7.700 4.500 2.200-8.300-6.500-5.600 8.500-.6z"/>{[[-8,-66,'#ff4b62'],[9,-60,'#ffd66b'],[-16,-40,'#6fe3ff'],[3,-44,'#ff4b62'],[17,-38,'#c7fb62'],[-26,-14,'#ffd66b'],[-8,-18,'#c58bff'],[11,-14,'#6fe3ff'],[27,-12,'#ff4b62']].map(([cx,cy,fill],i)=><circle key={i} cx={cx} cy={cy} r="3.200" fill={fill}/>)}</>}</g>;
export const Treeline=()=><svg className="wn-trees" viewBox="0 0 800 130" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><Tree x={40} s={.8} lit={isHoliday()}/><Tree x={118} s={.55}/><Tree x={205} s={.42}/><Tree x={600} s={.45}/><Tree x={690} s={.62}/><Tree x={762} s={.95} lit={isHoliday()}/><path fill="#e9f4ff" d="M0 122Q90 104 190 116T410 114 620 112 800 116V130H0Z"/></svg>;
export const Lights=()=><svg className="wn-lights" viewBox="0 0 600 26" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><path fill="none" stroke="#2c4a3a" strokeWidth="2" d="M0 2Q50 20 100 4T200 4 300 4 400 4 500 4 600 4"/>{[0,1,2,3,4,5,6,7,8,9,10,11].map(i=>{const x=25+i*50,c=['#ff4b62','#ffd66b','#c7fb62','#6fe3ff'][i%4];return <g key={i} className={'b'+i%4}><circle cx={x} cy={i%2?9:14} r="9" fill={c} opacity=".22"/><circle cx={x} cy={i%2?9:14} r="4" fill={c}/></g>;})}</svg>;
export const useWinter=()=>{
 const [on,setOn]=useState(()=>winterOn());
 useEffect(()=>{const sync=()=>setOn(winterOn());window.addEventListener(PREFS_CHANGED,sync);return()=>window.removeEventListener(PREFS_CHANGED,sync);},[]);
 useEffect(()=>{if(on)document.documentElement.dataset.season='winter';else delete document.documentElement.dataset.season;},[on]);
 return on;
};
// Snow is three tiled pictures that slide down. The browser moves them without any script running.
export default function WinterLayer(){
 const on=useWinter();
 if(!on)return null;
 return <div className="wn-snow" aria-hidden="true"><i/><i/><i/></div>;
}
