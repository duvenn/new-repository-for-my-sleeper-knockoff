// Player morale for the user's MyNBA franchise. 70 is neutral.
// Pure functions: each returns a new universe and never touches the one passed in.
export const MORALE_BASE=70;
const clamp=value=>Math.max(5,Math.min(99,Math.round(value*10)/10));
const read=state=>state.morale&&typeof state.morale==='object'?state.morale:{};
const news=(state,items)=>items.length?{...state,news:[...items,...(state.news||[])].slice(0,80)}:state;
export const moraleDate=state=>Number(state.season||0)*400+Number(state.day||1);

export const playerMorale=(state,id)=>{const value=Number(read(state).players?.[id]);return Number.isFinite(value)?value:MORALE_BASE;};
export function teamMorale(state,roster=[]){
 const top=roster.slice(0,10);
 if(!top.length)return MORALE_BASE;
 let total=0,weight=0;
 top.forEach((player,index)=>{const share=index<5?2:1;total+=playerMorale(state,player.id)*share;weight+=share;});
 return Math.round(total/weight);
}
// Up to about 5 points per game either way: enough to matter, not enough to decide a season.
export const moraleEdge=(state,roster)=>Math.max(-.025,Math.min(.025,(teamMorale(state,roster)-MORALE_BASE)/29*.025));
export function moraleMood(value){
 if(value>=88)return {label:'Locked in',tone:'high'};
 if(value>=76)return {label:'Happy',tone:'high'};
 if(value>=60)return {label:'Steady',tone:'mid'};
 if(value>=42)return {label:'Frustrated',tone:'low'};
 if(value>=26)return {label:'Unhappy',tone:'low'};
 return {label:'Wants out',tone:'bad'};
}
function shift(state,changes,extra={}){
 const morale=read(state),players={...(morale.players||{})};
 for(const [id,change] of Object.entries(changes))players[id]=clamp((Number.isFinite(players[id])?players[id]:MORALE_BASE)+change);
 return {...state,morale:{...morale,...extra,players}};
}

// Personalities change how much a night moves someone. Players without any are average.
const is=(player,trait)=>Boolean(player.traits?.includes(trait));
export function moraleAfterGame(state,game,roster){
 const calmer=roster.some(player=>is(player,'leader'));
 const morale=read(state),home=game.home===state.franchise,won=home===(game.homeScore>game.awayScore);
 const streak=won?Math.max(1,(morale.streak||0)+1):Math.min(-1,(morale.streak||0)-1);
 const lines=new Map((home?game.homePlayers:game.awayPlayers).map(line=>[line.id,line])),changes={},stories=[];
 roster.forEach((player,index)=>{
  const now=playerMorale(state,player.id),line=lines.get(player.id);
  let change=(won?1.6:-1.6)+(Math.abs(streak)>=3?(won?.8:-.8):0)+(MORALE_BASE-now)*.035;
  if(line&&index<3){if(line.pts>=30)change+=1.5;else if(line.pts<10)change-=1.2;}
  if(!line)change-=.6;
  if(!won&&is(player,'winner'))change-=.9;if(!won&&calmer)change+=.5;if(is(player,'spotlight'))change+=!line||line.minutes<26?-1.1:.5;
  change*=is(player,'fiery')?1.6:is(player,'easygoing')?.55:1;
  const promise=morale.promises?.[player.id];
  if(promise){
   const wins=promise.wins+(won?1:0),played=promise.played+1;
   if(wins>=2)change+=4;
   else if(played-wins>=2)change-=13;
  }
  changes[player.id]=change;
  if(now>=26&&now+change<26)stories.push({id:'morale-out-'+player.id+'-'+game.id,type:'morale',text:player.name+' is unhappy and wants a new team.'});
 });
 const promises={};
 for(const [id,promise] of Object.entries(morale.promises||{})){
  const wins=promise.wins+(won?1:0),played=promise.played+1;
  if(wins>=2)stories.push({id:'promise-kept-'+id+'-'+game.id,type:'morale',text:promise.name+' says the front office kept its word.'});
  else if(played-wins>=2)stories.push({id:'promise-broken-'+id+'-'+game.id,type:'morale',text:promise.name+' feels let down after a broken promise.'});
  else promises[id]={...promise,wins,played};
 }
 if(streak===5||streak===10)stories.push({id:'streak-'+game.id,type:'morale',text:'The locker room is buzzing after '+streak+' straight wins.'});
 if(streak===-5||streak===-10)stories.push({id:'streak-'+game.id,type:'morale',text:'Tension is building after '+-streak+' straight losses.'});
 return news(shift(state,changes,{streak,promises}),stories);
}
export function moraleAfterTrade(state,source,target,sourceRoster,targetRoster,sent,received){
 const mine=source===state.franchise?'source':target===state.franchise?'target':null;
 if(!mine)return state;
 const roster=mine==='source'?sourceRoster:targetRoster,leaving=mine==='source'?sent:received,arriving=mine==='source'?received:sent;
 const gone=new Set(leaving.map(player=>player.id)),star=leaving.some(player=>roster.slice(0,2).some(top=>top.id===player.id));
 const changes={};
 roster.forEach(player=>{if(!gone.has(player.id))changes[player.id]=star?-6:-1;});
 const next=shift(state,changes),players={...next.morale.players};
 leaving.forEach(player=>{delete players[player.id];});
 arriving.forEach(player=>{players[player.id]=74;});
 return {...next,morale:{...next.morale,players}};
}
export function moraleForNewSeason(state){
 const morale=read(state),players={};
 for(const [id,value] of Object.entries(morale.players||{}))players[id]=clamp(MORALE_BASE+(value-MORALE_BASE)*.4);
 return {...state,morale:{...morale,players,streak:0,promises:{}}};
}

export const MEETING_EVERY=7,TALK_EVERY=5;
export const daysUntil=(state,last,every)=>last===undefined||last===null?0:Math.max(0,every-(moraleDate(state)-last));
export function teamMeeting(state,roster,random=Math.random){
 if(daysUntil(state,read(state).lastMeeting,MEETING_EVERY))return {state,text:'The team already met this week.'};
 const good=random()<(teamMorale(state,roster)<45?.6:.78),change=good?6:-3;
 const text=good?'The meeting cleared the air. The whole team is up '+change+'.':'The meeting turned into an argument. The whole team is down 3.';
 return {state:shift(state,Object.fromEntries(roster.map(player=>[player.id,change])),{lastMeeting:moraleDate(state)}),text,good};
}
export function talkToPlayer(state,player,approach,random=Math.random){
 const morale=read(state),now=playerMorale(state,player.id);
 if(daysUntil(state,morale.talks?.[player.id],TALK_EVERY))return {state,text:'Give '+player.name+' a few days.'};
 const talks={...(morale.talks||{}),[player.id]:moraleDate(state)};
 if(approach==='praise')return {state:shift(state,{[player.id]:5},{talks}),text:player.name+' appreciated it. Up 5.',good:true};
 if(approach==='challenge'){
  const good=random()<(now>=60?.75:.35);
  return {state:shift(state,{[player.id]:good?10:-7},{talks}),text:good?player.name+' took the challenge. Up 10.':player.name+' took it personally. Down 7.',good};
 }
 if(approach==='promise')return {state:shift(state,{[player.id]:8},{talks,promises:{...(morale.promises||{}),[player.id]:{name:player.name,wins:0,played:0}}}),text:'You promised '+player.name+' 2 wins in the next 3 games. Up 8 for now.',good:true};
 return {state,text:''};
}
export const promiseFor=(state,id)=>read(state).promises?.[id]||null;
export const moraleStreak=state=>read(state).streak||0;
export const lastTalk=(state,id)=>read(state).talks?.[id];
export const lastMeeting=state=>read(state).lastMeeting;
