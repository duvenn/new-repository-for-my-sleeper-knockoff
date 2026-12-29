import React,{useEffect} from 'react';
import {COVERAGE,TEMPOS,TIMINGS} from '../lib/court.js';

// What just happened with that shot: when you let go, how well it was guarded and from how far. Shown under the
// scoreboard for a moment. Settings has whose shots get one.
const WHEN=['bad','late','near','green','near','late','bad'],TEMPO=['bad','near','green','near','bad'],COVER=['green','green','near','near','late','late','bad','bad'];
export default function ShotRead({read,onDone}){
 useEffect(()=>{const timer=window.setTimeout(onDone,2300);return()=>window.clearTimeout(timer);},[]);
 const cells=[];if(read.when!==undefined)cells.push(['Timing',TIMINGS[read.when],WHEN[read.when]]);if(read.tempo!==undefined)cells.push(['Tempo',TEMPOS[read.tempo],TEMPO[read.tempo]]);
 if(read.free)cells.push(['Free throws',read.pct+'%','']);else{cells.push(['Coverage',COVERAGE[read.cover]?.[1]||'Open',COVER[read.cover]||'']);cells.push(['Distance',read.far+' ft','']);}
 return <div className="sr" role="status">{read.name&&<b className="sr-who">{read.name}</b>}<dl>{cells.map(([name,value,tone])=><div key={name} className={tone}><dt>{name}</dt><dd>{value}</dd></div>)}</dl></div>;
}
