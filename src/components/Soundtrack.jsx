import React,{useEffect,useRef} from 'react';
import {loadPlayer,playerSrc} from '../lib/soundcloud.js';
// SoundCloud's player, kept alive off screen so music carries on between pages, and shown at the bottom of the Music
// sheet. `remote` gets play, pause, next, prev, volume and seek. `onChange` hears what is playing.
export default function Soundtrack({url,show,remote,onChange,options}){
 const frame=useRef(null),live=useRef(options),tell=useRef(onChange);live.current=options;tell.current=onChange;
 useEffect(()=>{
  let gone=false,widget=null,count=0,index=0,length=0;const say=change=>{if(!gone)tell.current(change);};
  loadPlayer().then(SC=>{
   if(gone||!frame.current)return;widget=SC.Widget(frame.current);const E=SC.Widget.Events;
   const now=()=>{widget.getCurrentSound(sound=>{if(sound)say({title:sound.title||'Soundtrack',artist:sound.user?.username||'',link:sound.permalink_url||''});});widget.getCurrentSoundIndex(value=>{index=value||0;});widget.getDuration(value=>{length=(value||0)/1000;say({length});});};
   const jump=way=>{if(way>0&&live.current.shuffle&&count>2){let next=index;while(next===index)next=Math.floor(Math.random()*count);widget.skip(next);}else if(count>1&&way>0&&index>=count-1)widget.skip(0);else if(way>0)widget.next();else widget.prev();};
   widget.bind(E.READY,()=>{widget.setVolume(Math.round(live.current.volume*100));widget.getSounds(list=>{count=list?.length||0;say({ready:true,count});now();});});
   widget.bind(E.PLAY,()=>{say({playing:true});now();});widget.bind(E.PAUSE,()=>say({playing:false}));
   widget.bind(E.PLAY_PROGRESS,event=>say({at:(event.currentPosition||0)/1000}));
   widget.bind(E.FINISH,()=>{if(live.current.repeat==='one')widget.skip(index);else if(live.current.shuffle)jump(1);else if(index>=count-1&&live.current.repeat==='all'&&count>1)widget.skip(0);});
   widget.bind(E.ERROR,()=>say({playing:false,trouble:true}));
   remote.current={play:()=>widget.play(),pause:()=>widget.pause(),step:jump,seek:seconds=>widget.seekTo(seconds*1000),volume:value=>widget.setVolume(Math.round(value*100))};
  }).catch(()=>say({trouble:true}));
  return()=>{gone=true;remote.current=null;};
 },[url]);
 return <div className={'mu-sc'+(show?' show':'')} aria-hidden={!show}><iframe ref={frame} title="Courtside soundtrack on SoundCloud" src={playerSrc(url)} allow="autoplay" tabIndex={show?0:-1}/></div>;
}
