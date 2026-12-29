import React,{useEffect,useMemo,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {isCalm,runJob} from '../lib/motion.js';
import {createShow} from '../lib/show3d.js';
import {FILM_LENGTH,startFilm,toneOf} from '../lib/openings.js';
import {bestFive,inOwn} from '../lib/cast.js';
import {introSound,unlockSound,waitingForTap} from '../lib/sound.js';
import {askForIntroSong} from '../lib/introSong.js';

const THEMES={
 boot:{word:['COURT','SIDE'],line:'The game is yours',mark:'COURTSIDE'},dev:{word:['COURT','SIDE'],line:'Developer build',mark:'COURTSIDE'},
 mynba:{word:['MY','FRANCHISE'],line:'Thirty teams. One of them is yours.',mark:'FRANCHISE',split:true},myteam:{word:['HARDWOOD','VAULT'],line:'Pull them. Play them. Run the floor.',mark:'HARDWOOD',split:true},
 mycareer:{word:['ROAD TO','THE RING'],line:'Walk out of the tunnel.',mark:'THE RING',split:true},fantasy:{word:['FANTASY','LEAGUE'],line:'You are on the clock.',mark:'FANTASY',split:true},wager:{word:['WAGER','MODE'],line:'Call it before it happens.',mark:'WAGER',split:true},
};
// The whole film plays the first time you open something each day. After that you get the last second of it.
const KEY='courtside-openings-seen',today=()=>new Date().toDateString();
const seen=theme=>{try{const all=JSON.parse(localStorage.getItem(KEY)||'{}');return all[theme]===today();}catch{return false;}};
const markSeen=theme=>{try{const all=JSON.parse(localStorage.getItem(KEY)||'{}');localStorage.setItem(KEY,JSON.stringify({...all,[theme]:today()}));}catch{/* private mode: you see the whole thing again */}};
export const openingsPref=()=>{try{const value=JSON.parse(localStorage.getItem('courtside-app-preferences')||'{}').openings;return ['full','short'].includes(value)?value:'auto';}catch{return 'auto';}};

// One stage for every opening. `cast` is who is in it. `ready` holds the last shot until loading is done.
export default function Intro({theme='boot',cast=null,colors=[],ready=true,progress=null,status='',replay=false,onDone}){
 const info=THEMES[theme]||THEMES.boot,tone=toneOf(theme),canvasRef=useRef(null),readyRef=useRef(ready),doneRef=useRef(onDone),leaving=useRef(false),stage=useRef(null),film=useRef(null);
 const people=useMemo(()=>cast?.length?cast.slice(0,5):inOwn(bestFive()),[]);
 const short=useMemo(()=>{const wish=openingsPref();return !replay&&(wish==='short'||wish==='auto'&&seen(theme));},[]);
 const [slam,setSlam]=useState(false),[out,setOut]=useState(false),[say,setSay]=useState(null),[flat,setFlat]=useState(false);
 // Browsers keep a page silent until it is tapped, so the first opening waits for that tap.
 const first=(theme==='boot'||theme==='dev')&&!replay,[gate,setGate]=useState(()=>first&&!isCalm()&&waitingForTap());
 const begin=()=>{unlockSound();setGate(false);};
 useEffect(()=>{if(!gate)return;const timer=window.setTimeout(()=>setGate(false),9000),key=event=>{if(['Enter',' '].includes(event.key)){event.preventDefault();begin();}};window.addEventListener('keydown',key);return()=>{window.clearTimeout(timer);window.removeEventListener('keydown',key);};},[gate]);
 readyRef.current=ready;doneRef.current=onDone;
 const leave=useRef(()=>{if(leaving.current)return;leaving.current=true;markSeen(theme);setOut(true);window.setTimeout(()=>doneRef.current?.(),380);}).current;
 // The arena is built while the "tap to start" screen is up, so the film starts on the first frame.
 useEffect(()=>{
  document.documentElement.classList.add('ui-locked');const show=createShow(canvasRef.current,{tone,mark:info.mark,cast:people.length?people:[{card:{player:{name:' ',position:'SF',team:'',season:0,headshotUrl:null}},kit:{main:'#c41a30',trim:'#ffffff',shorts:'#c41a30',ink:'#ffffff',edge:null,word:''}}]});
  if(show){stage.current=show;const fit=()=>show.size();window.addEventListener('resize',fit);return()=>{window.removeEventListener('resize',fit);stage.current=null;show.close();document.documentElement.classList.remove('ui-locked');};}
  setFlat(true);return()=>document.documentElement.classList.remove('ui-locked');
 },[]);
 useEffect(()=>{
  if(gate)return;
  const still=isCalm(),show=stage.current,[landing,end]=FILM_LENGTH[theme]||FILM_LENGTH.boot,from=still||flat||!show?landing:short?landing-.62:0,start=performance.now()-from*1000,stop=[];let landed=false,words='',t=from;
  const story=show?startFilm(theme,{show,cast:people.length?people:[null],colors,aspect:1}):null;film.current=story;
  const hush=still?()=>{}:introSound(theme,landing-from,{music:askForIntroSong(first),beats:from?[]:story?.beats||[]});
  stop.push(runJob({draw(now,dt){
   t=still?landing+1.2:(now-start)/1000;
   if(show&&story&&!show.arena.lost){if(!still||!landed){const frame=story.frame(t,dt||.016,{aspect:show.w/Math.max(1,show.h),dt,count:Math.max(1,people.length)});if(frame){show.frame(dt||.016,frame);const next=t<landing&&frame.say?frame.say.big+(frame.say.small||''):'';if(next!==words){words=next;setSay(next?frame.say:null);}}}}
   if(t>=landing&&!landed){landed=true;setSlam(true);}
   if(!still&&t>=(short?landing+1.5:end)&&readyRef.current)leave();
  }}));
  if(still){const timer=window.setInterval(()=>{if(performance.now()-start-landing*1000>1200&&readyRef.current)leave();},200);stop.push(()=>window.clearInterval(timer));}
  const onKey=event=>{if(['Escape','Enter',' '].includes(event.key)&&readyRef.current){event.preventDefault();leave();}};window.addEventListener('keydown',onKey);stop.push(()=>window.removeEventListener('keydown',onKey));
  return()=>{stop.forEach(done=>done());hush();};
 },[gate]);
 return createPortal(<div className={'in in-'+theme+(slam?' slam':'')+(out?' out':'')+(flat?' flat':'')+(info.split?' split':'')} style={{'--a':tone.you}} role="dialog" aria-label={info.word.join(' ')+' opening'} data-sfx="none" onClick={()=>{if(gate){begin();return;}if(readyRef.current)leave();}}>
  <canvas ref={canvasRef} aria-hidden="true"/><span className="in-shade" aria-hidden="true"/>
  {say&&<div className="in-say" key={say.big+say.small} style={say.color?{'--a':say.color}:undefined} aria-hidden="true">{say.small&&<em>{say.small}</em>}<b>{say.big}</b></div>}
  <div className="in-title"><h1><span>{info.word[0]}</span><em>{info.word[1]}</em></h1><p>{info.line}</p></div>
  {progress!==null&&<div className="in-load"><span>{status}</span><b>{progress}%</b><i><u style={{width:progress+'%'}}/></i></div>}
  {gate&&<button type="button" className="in-gate" onClick={event=>{event.stopPropagation();begin();}}><strong>COURT<em>SIDE</em></strong><b>Tap to start</b></button>}
  {ready&&!gate&&<button type="button" className="in-skip" onClick={leave}>{slam?'Continue':'Skip'}</button>}
 </div>,document.body);
}
