import React,{useEffect,useRef,useState} from 'react';
import {Dumbbell} from 'lucide-react';
import Overlay from '../Overlay.jsx';
import CourtStage from '../CourtStage.jsx';
import {PauseMenu} from '../VaultGame.jsx';
import {HowTo} from '../Controls.jsx';
import {createCourt,giveBall} from '../../lib/court.js';
import {DRILL_ENERGY} from '../../lib/road.js';
import {sfx} from '../../lib/sound.js';

const TIME=45,SPOTS=[[9,9],[41,9],[13,24],[37,24],[25,30],[18,14],[32,14],[25,19]];
// Alone in the gym. Every make is a point, and a make from the ring is two.
export default function RoadDrill({me,team,onDone,onClose}){
 const court=useRef(null);if(!court.current){const s=court.current=createCourt({you:[me],cpu:[{id:'none',ovr:60,photo:null,player:{id:'none',name:'Rebounder',position:'C',team:null,number:0}}],target:9999,sharp:.05,full:true,first:'you'});s.human={you:true};giveBall(s,'you','open');}
 const s=court.current,[stage,setStage]=useState('ready'),[left,setLeft]=useState(TIME),[points,setPoints]=useState(0),[paused,setPaused]=useState(false),[word,setWord]=useState(null),shot=useRef(false),score=useRef(0),spot=useRef(4);
 const place=()=>{let next=spot.current;while(next===spot.current)next=Math.floor(Math.random()*SPOTS.length);spot.current=next;const [x,y]=SPOTS[next];s.spot={x,y};};
 useEffect(()=>{if(stage!=='live'||paused)return;const timer=window.setInterval(()=>setLeft(n=>Math.max(0,n-.1)),100);return()=>window.clearInterval(timer);},[stage,paused]);
 useEffect(()=>{if(stage==='live'&&left<=0&&s.ball.s!=='shot'){setStage('over');sfx('buzzer');onDone(score.current);}},[left,stage]);
 const hear=event=>{if(event.kind==='shot'){const p=s.P[event.p];shot.current=s.spot&&Math.hypot(p.x-s.spot.x,p.y-s.spot.y)<3.4;}
  if(event.kind==='make'){const got=shot.current?2:1;score.current+=got;setPoints(score.current);setWord({id:event.id,text:'+'+got});if(shot.current)place();}
  if(['make','rebound','turnover','inbound'].includes(event.kind))window.setTimeout(()=>{if(stage!=='over'){const p=s.P[0],x=p.x,y=p.y;giveBall(s,'you','open');if(s.spot){p.x=x;p.y=Math.min(40,y);p.goal={x:Math.max(6,Math.min(44,x)),y:Math.min(32,Math.max(8,y))};}}},event.kind==='make'?420:80);};
 return <Overlay className="cg ui-lime rr-game" onClose={()=>stage==='live'?setPaused(on=>!on):onClose()} label="Shootaround">
  {stage==='ready'&&<div className="cg-ready"><h2>Shootaround</h2><p>{TIME} seconds. A make is a point, a make from the ring is two. More makes, more XP. It costs {DRILL_ENERGY} energy.</p><button type="button" className="ui-btn" data-sfx="whistle" onClick={()=>{place();setStage('live');}}>Start</button><button type="button" className="ui-btn ghost" onClick={onClose}>Not now</button><HowTo half/></div>}
  {stage==='live'&&<><header className="rd-top"><span><small>Points</small><b key={points}>{points}</b></span><strong className={left<=10?'last':''}>{Math.ceil(left)}</strong><button type="button" onClick={()=>setPaused(true)}>Pause</button></header>{word&&<b className="rd-word" key={word.id}>{word.text}</b>}
   <CourtStage game={s} tone="lime" home={team} mark={team||'PRACTICE'} paused={paused} teams={{you:team?{code:team}:{colors:['#4f7a1a','#ffffff'],word:'PRACTICE'},cpu:{colors:['#3b3b46','#ffffff'],word:'STAFF'}}} onEvent={hear} onOver={()=>{}}/>{paused&&<PauseMenu onResume={()=>setPaused(false)}><button type="button" className="ui-btn ghost" onClick={()=>{setLeft(0);setPaused(false);}}>Finish early</button></PauseMenu>}</>}
  {stage==='over'&&<div className="mg-final"><div className="won"><Dumbbell size={34}/><h2>{points>=18?'Automatic':points>=10?'Good work':'Rust is off'}</h2><strong>{points}</strong><p>{points===1?'point':'points'}</p></div><button type="button" className="ui-btn" onClick={onClose}>Done</button></div>}
 </Overlay>;
}
