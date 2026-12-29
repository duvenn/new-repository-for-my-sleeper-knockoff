// The parts 2K doesn't have: rivalries that grow, a phone that rings, and an owner who remembers.
import {ALL_STAR_DAY,DEADLINE_DAY,capFor,confOf,money,nick,standings} from './league.js';
import {baseHeat} from './heat.js';
import {payroll,rosterOf,rosters} from './market.js';
import {teamRating} from './game.js';
import {playerMorale} from '../morale.js';

const {min,max,round}=Math,clamp=(v,a,b)=>max(a,min(b,v));

// ---- rivalries ------------------------------------------------------------------------------------------
export const heatWith=(state,code)=>Math.round(state.rivals?.[code]??baseHeat(state.franchise,code));
export const RIVALRY_AT=50;
export const heatLabel=heat=>heat>=80?'Blood feud':heat>=65?'Heated':heat>=RIVALRY_AT?'Rivals':heat>=30?'Familiar':'Quiet';
export const rivalsOf=state=>Object.keys(state.wins?standings(state).reduce((o,r)=>(o[r.team]=1,o),{}):{}).filter(code=>code!==state.franchise).map(code=>({code,heat:heatWith(state,code)})).sort((a,b)=>b.heat-a.heat);
export function heatUp(state,code,by){return {...state,rivals:{...(state.rivals||{}),[code]:clamp((state.rivals?.[code]??baseHeat(state.franchise,code))+by,0,100)}};}
// Between seasons, feuds cool toward what the two cities always feel about each other.
export function coolDown(state){const out={};for(const [code,heat] of Object.entries(state.rivals||{})){const base=baseHeat(state.franchise,code);out[code]=base+(heat-base)*.7;}return {...state,rivals:out};}

// ---- the owner ----------------------------------------------------------------------------------------------
export const trustLabel=trust=>trust>=85?'Full trust':trust>=65?'Happy':trust>=45?'Watching':trust>=25?'Worried':'Losing patience';
export function setGoals(state){
 const roster=rosterOf(state,state.franchise),rating=teamRating(roster).overall,all=Object.values(rosters(state)).map(list=>teamRating(list).overall).sort((a,b)=>b-a),rank=all.findIndex(v=>v<=rating)+1,cap=capFor(state.season),paid=payroll(state,state.franchise,roster);
 const wins=clamp(round((60-(rank-1)*1.3)/2)*2-1,20,60),kids=roster.filter(p=>p.age<=23&&p.potential-p.overall>=4).sort((a,b)=>b.potential-a.potential)[0],star=roster[0];
 const goals=[{id:'wins',text:'Win '+wins+' games',target:wins,worth:9},rank<=6?{id:'round',text:'Reach the conference finals',target:2,worth:11}:rank<=16?{id:'round',text:'Make the playoffs',target:0,worth:9}:kids?{id:'minutes',text:'Give '+kids.name+' 22 minutes a night',player:kids.id,target:22,worth:7}:{id:'round',text:'Reach the play-in',target:-1,worth:8}];
 goals.push(paid>cap.tax?{id:'tax',text:'Get payroll under '+money(cap.apron),target:cap.apron,worth:7}:star?{id:'happy',text:'Keep '+star.name+' happy',player:star.id,target:60,worth:6}:{id:'tax',text:'Stay under the tax',target:cap.tax,worth:6});
 return {...state,goals};
}
// Where a goal stands: 0 to 1, whether it is met right now, and the words for it.
export function goalStatus(state,goal){
 const me=state.franchise,wins=state.wins[me]||0;
 if(goal.id==='wins')return {part:min(1,wins/goal.target),met:wins>=goal.target,now:wins+' of '+goal.target};
 if(goal.id==='minutes'){const s=state.stats?.[goal.player],m=s?.gp?s.min/s.gp:0;return {part:min(1,m/goal.target),met:m>=goal.target&&s.gp>=20,now:m.toFixed(1)+' a night'};}
 if(goal.id==='happy'){const p=state.people[goal.player],m=p?.team===me?playerMorale(state,goal.player):0;return {part:min(1,m/goal.target),met:m>=goal.target,now:p?.team===me?Math.round(m)+' morale':'No longer here'};}
 if(goal.id==='tax'){const paid=payroll(state,me);return {part:min(1,goal.target/max(1,paid)),met:paid<=goal.target,now:money(paid)};}
 const reached=roundReached(state,me);return {part:clamp((reached+2)/(goal.target+2),0,1),met:reached>=goal.target,now:reached>=0?ROUND_WORDS[reached]:state.phase==='regular'?'Seed '+(standings(state,confOf(me)).find(r=>r.team===me)?.seed||'–')+' right now':alive(state,me)?'You’re in':reached===-1?'Out in the play-in':'Missed it'};
}
const ROUND_WORDS=['First round','Second round','Conference finals','The Finals','Champions'];
// Is this team still playing, or waiting for its next opponent?
export function alive(state,code){
 const p=state.playoffs;if(!p)return true;if(p.champion)return p.champion===code;
 if(p.status==='playin'){const seed=(p.seeds?.[confOf(code)]||[]).indexOf(code)+1,mine=p.playin.filter(g=>g.home===code||g.away===code);if(seed<=6)return true;if(seed>10)return false;if(mine.some(g=>g.slot==='C'))return mine.find(g=>g.slot==='C').winner===code;const b=mine.find(g=>g.slot==='B');return !b||b.winner===code;}
 const last=p.rounds?.[p.roundIndex]?.series.find(s=>s.homeTeam===code||s.awayTeam===code);return Boolean(last)&&(last.status!=='complete'||last.winner===code);
}
// -2 missed, -1 play-in, 0 first round, up to 4 for a title.
export function roundReached(state,code){const p=state.playoffs;if(!p)return -2;if(p.champion===code)return 4;let best=(p.playin||[]).some(g=>g.home===code||g.away===code)?-1:-2;(p.rounds||[]).forEach((r,i)=>{if(r.series.some(s=>s.homeTeam===code||s.awayTeam===code))best=i;});return best;}

// ---- the phone ------------------------------------------------------------------------------------------------------
// One call a week. Every answer costs something and gives something, and the hints say which.
const shiftAll=(state,ids,by)=>{const morale=state.morale||{},players={...(morale.players||{})};for(const id of ids)players[id]=clamp((players[id]??70)+by,5,99);return {...state,morale:{...morale,players}};};
const trust=(state,by)=>({...state,trust:clamp(state.trust+by,0,100)});
const cash=(state,by)=>({...state,fund:max(0,round((state.fund??12e6)+by))}),buzz=(state,by)=>({...state,hype:clamp((state.hype||0)+by,-.2,.2)}),tire=(state,list,by)=>list.reduce((n,x)=>touch(n,x.id,{fatigue:clamp(x.fatigue+by,0,100)}),state);
const touch=(state,id,change)=>({...state,people:{...state.people,[id]:{...state.people[id],...change}}});
const CALLS=[
 {id:'rest',who:'Head trainer',when:(s,r)=>r.slice(0,5).find(p=>p.fatigue>52&&!p.injury),text:(s,p)=>p.name+' is running on fumes. Can we sit him next game?',choices:[['Sit him','He rests, you play without him once',(s,p)=>touch(s,p.id,{fatigue:max(0,p.fatigue-38),injury:{type:'Rest',days:2}})],['He plays','No change, but he stays tired and at risk',(s,p)=>shiftAll(s,[p.id],2)]]},
 {id:'minutes',who:'Agent',when:(s,r)=>r.slice(7,12).find(p=>p.overall>=72&&p.age<=30),text:(s,p)=>'My guy '+p.name+' deserves a bigger role. What do I tell him?',choices:[['Promise more minutes','+8 morale for him, −2 for your starters',(s,p,r)=>shiftAll(shiftAll(s,[p.id],8),r.slice(0,5).map(x=>x.id),-2)],['He has to earn it','−6 morale for him, +1 for everyone else',(s,p,r)=>shiftAll(shiftAll(s,[p.id],-7),r.map(x=>x.id),1)]]},
 {id:'press',who:'Beat reporter',when:(s,r)=>r[0]&&(s.form?.[s.franchise]||[]).slice(0,5).filter(Boolean).length<=1&&(s.form?.[s.franchise]||[]).length>=5?r[0]:null,text:s=>'You’ve dropped four of five. Whose fault is it?',choices:[['Mine','+4 morale for the team, −4 owner trust',(s,p,r)=>trust(shiftAll(s,r.map(x=>x.id),4),-4)],['The players need to look in the mirror','+3 owner trust, −5 morale for the team',(s,p,r)=>trust(shiftAll(s,r.map(x=>x.id),-5),3)],['No comment','Nothing happens',s=>s]]},
 {id:'hot',who:'Beat reporter',when:(s,r)=>r[0]&&(s.form?.[s.franchise]||[]).slice(0,5).filter(Boolean).length===5?r[0]:null,text:s=>'Five straight wins. Are you the team to beat?',choices:[['Yes. Write it down','+5 morale, and rivals circle the date',(s,p,r)=>{let n=shiftAll(s,r.map(x=>x.id),5);for(const x of rivalsOf(s).slice(0,3))n=heatUp(n,x.code,7);return n;}],['One game at a time','+2 owner trust',s=>trust(s,2)]]},
 {id:'trash',who:'Social media',when:(s,r)=>{const next=s.nextRival;return next&&heatWith(s,next)>=RIVALRY_AT?{code:next}:null;},text:(s,x)=>'The '+nick(x.code)+' just posted a clip of you guys getting dunked on. The team wants to answer.',choices:[['Post something back','Rivalry heats up, +3 morale',(s,x,r)=>heatUp(shiftAll(s,r.map(p=>p.id),3),x.code,12)],['Let the game talk','+2 owner trust',s=>trust(s,2)]]},
 {id:'extra',who:'Assistant coach',when:(s,r)=>r.find(p=>p.age<=23&&p.potential-p.overall>=5&&!p.injury),text:(s,p)=>p.name+' wants to stay late every night this week. It’ll wear him down.',choices:[['Let him work','+1 to a skill, more tired',(s,p)=>{const i=p.skills.indexOf(min(...p.skills.slice(0,5))),skills=[...p.skills];skills[i]=min(99,skills[i]+2);return touch(s,p.id,{skills,fatigue:min(100,p.fatigue+26)});}],['Send him home','Fresh legs',(s,p)=>touch(s,p.id,{fatigue:max(0,p.fatigue-15)})]]},
 {id:'dinner',who:'Team captain',when:(s,r)=>r[1]&&r.length>8?r[1]:null,text:(s,p)=>'Road trip’s been long. Team dinner tonight? You’re paying.',choices:[['Order everything','+4 morale for the team, −1 owner trust',(s,p,r)=>trust(shiftAll(s,r.map(x=>x.id),4),-1)],['Early night instead','Everyone rests up a little',(s,p,r)=>r.reduce((n,x)=>touch(n,x.id,{fatigue:max(0,x.fatigue-9)}),s)]]},
 {id:'owner',who:'Owner',when:(s,r)=>s.trust<40?r[0]:null,text:s=>'I’m not seeing it. Tell me why I should be patient.',choices:[['We win now, I promise','+8 trust today, −14 if you lose the next two',s=>({...trust(s,8),vow:{games:2,wins:0}})],['This is a rebuild','−3 trust, +3 morale for players under 24',(s,p,r)=>trust(shiftAll(s,r.filter(x=>x.age<=24).map(x=>x.id),3),-3)]]},
 {id:'mentor',who:'Veteran',when:(s,r)=>{const old=r.find(p=>p.age>=32),kid=r.find(p=>p.age<=22&&p.potential>p.overall+3);return old&&kid?{old,kid,id:old.id}:null;},text:(s,x)=>'I see something in '+x.kid.name+'. Let me take him under my wing.',choices:[['Do it','The kid’s ceiling goes up 1',(s,x)=>touch(s,x.kid.id,{potential:min(99,s.people[x.kid.id].potential+1)})],['Focus on your own game','+5 morale for the veteran',(s,x)=>shiftAll(s,[x.old.id],5)]]},
 {id:'film',who:'Assistant coach',when:(s,r)=>r.length>8?r[2]:null,text:()=>'We gave up too many easy ones. Double film session tomorrow?',choices:[['Double session','+3 owner trust, −2 morale for the team',(s,p,r)=>trust(shiftAll(s,r.map(x=>x.id),-2),3)],['Keep it light','+3 morale for the team',(s,p,r)=>shiftAll(s,r.map(x=>x.id),3)]]},
 {id:'kids',who:'Community team',when:(s,r)=>r[0],text:(s,p)=>'A local school wants '+p.name+' to run a clinic on your day off.',choices:[['Send him','+3 owner trust, a little tired',(s,p)=>trust(touch(s,p.id,{fatigue:min(100,p.fatigue+12)}),3)],['Send the bench','+4 morale for your reserves',(s,p,r)=>shiftAll(s,r.slice(8).map(x=>x.id),4)]]},
 {id:'coach',who:'Head coach',when:(s,r)=>r[5]&&r[4]&&r[4].overall-r[5].overall<=3?r[5]:null,text:(s,p)=>p.name+' has been outplaying a starter in practice. Say something to the group?',choices:[['Praise him in front of everyone','+7 morale for him, −3 for your fifth starter',(s,p,r)=>shiftAll(shiftAll(s,[p.id],7),[r[4].id],-3)],['Keep it private','+3 morale for him',(s,p)=>shiftAll(s,[p.id],3)]]},
 {id:'patch',who:'A sponsor',when:(s,r)=>r[0],text:()=>'We’d like our logo on your practice shirts. It’s good money. It’s also a cartoon hot dog.',choices:[['Take the money','+$3M for the team fund, −3 morale for the team',(s,p,r)=>cash(shiftAll(s,r.map(x=>x.id),-3),3e6)],['No hot dogs','+3 morale for the team',(s,p,r)=>shiftAll(s,r.map(x=>x.id),3)]]},
 {id:'wantsout',who:'Agent',when:(s,r)=>r.find(p=>playerMorale(s,p.id)<44),text:(s,p)=>p.name+' isn’t happy. If nothing changes, he’ll want out.',choices:[['Tell him we’ll win','+13 morale for him, but lose the next two and the owner hears about it',(s,p)=>({...shiftAll(s,[p.id],13),vow:{games:2,wins:0}})],['He has a contract','+3 owner trust, −5 morale for him',(s,p)=>trust(shiftAll(s,[p.id],-5),3)]]},
 {id:'bus',who:'Travel manager',when:(s,r)=>r.length>8?r[0]:null,text:()=>'The bus broke down a mile from the hotel. What do we do?',choices:[['Walk with them','+5 morale for the team, everyone’s a little tired',(s,p,r)=>tire(shiftAll(s,r.map(x=>x.id),5),r,6)],['Send cars','−$400K from the team fund, everyone rests',(s,p,r)=>cash(tire(s,r,-8),-4e5)]]},
 {id:'mascot',who:'Arena manager',when:(s,r)=>r[0],text:()=>'The mascot wants a trampoline and a fire hoop. Legal says one or the other.',choices:[['Trampoline','−$500K, and more fans at your next games',s=>buzz(cash(s,-5e5),.07)],['Fire hoop','A lot more fans at your next games, −3 owner trust',s=>buzz(trust(s,-3),.13)],['Neither','+1 owner trust',s=>trust(s,1)]]},
 {id:'letter',who:'Mail room',when:(s,r)=>r[9]||r[7]||null,text:(s,p)=>'A nine-year-old wrote you a letter. It says: “Please play '+p.name+' more. He waved at me.”',choices:[['Read it to the team','+3 morale for the team, +6 for him',(s,p,r)=>shiftAll(shiftAll(s,r.map(x=>x.id),3),[p.id],3)],['Invite the kid to a game','More fans at your next games',s=>buzz(s,.05)]]},
 {id:'chef',who:'Team chef',when:(s,r)=>r.length>8?r[0]:null,text:()=>'Give me a real budget and I’ll have these guys feeling twenty again.',choices:[['Here’s a million','−$1M, everyone’s a lot fresher',(s,p,r)=>cash(tire(s,r,-20),-1e6)],['We have pizza','+3 morale for the team, a little more tired',(s,p,r)=>tire(shiftAll(s,r.map(x=>x.id),3),r,4)]]},
 {id:'podcast',who:'Agent',when:(s,r)=>r.slice(0,4).find(p=>p.overall>=80),text:(s,p)=>p.name+' wants to start a podcast. During the season.',choices:[['Go for it','+7 morale for him, more fans, a little tired',(s,p)=>buzz(touch(shiftAll(s,[p.id],7),p.id,{fatigue:min(100,p.fatigue+10)}),.05)],['After the season','+2 owner trust, −4 morale for him',(s,p)=>trust(shiftAll(s,[p.id],-4),2)]]},
 {id:'radio',who:'Radio host',when:(s,r)=>s.nextRival?{code:s.nextRival}:null,text:(s,x)=>'You’ve got the '+nick(x.code)+' coming up. Give us a prediction.',choices:[['We win by twenty','More fans, and they don’t forget it',(s,x)=>buzz(heatUp(s,x.code,9),.08)],['It’ll be a good game','+2 owner trust',s=>trust(s,2)]]},
 {id:'retire',who:'Old friend',when:(s,r)=>r.find(p=>p.age>=35),text:(s,p)=>p.name+' told me he’s tired. A day with his kids would do him a world of good.',choices:[['Give him the weekend','+9 morale for him, he misses one game and comes back fresh',(s,p)=>touch(shiftAll(s,[p.id],9),p.id,{fatigue:0,injury:{type:'Rest',days:2}})],['We need him','−4 morale for him',(s,p)=>shiftAll(s,[p.id],-4)]]},
];
export function ring(state,random){
 if(state.phase!=='regular'||state.rules?.calls===false||(state.calls||[]).some(call=>ringing(state,call)))return state;
 const roster=rosterOf(state,state.franchise),recent=(state.calls||[]).slice(0,3).map(call=>call.kind),ready=CALLS.map(call=>({call,about:recent.includes(call.id)?null:call.when(state,roster)})).filter(x=>x.about);
 if(!ready.length)return state;const {call,about}=ready[Math.floor(random()*ready.length)];
 return {...state,calls:[{id:call.id+'-'+state.season+'-'+state.day,kind:call.id,who:call.who,day:state.day,season:state.season,about:about.kid?{old:about.old.id,kid:about.kid.id}:about.code?{code:about.code}:{id:about.id},text:call.text(state,about),choices:call.choices.map(([label,hint])=>({label,hint}))},...(state.calls||[])].slice(0,24)};
}
export function answerCall(state,id,index){
 const row=(state.calls||[]).find(call=>call.id===id);if(!row||row.answer)return state;const call=CALLS.find(c=>c.id===row.kind),roster=rosterOf(state,state.franchise),p=x=>state.people[x];
 const about=row.about.kid?{old:p(row.about.old),kid:p(row.about.kid)}:row.about.code?row.about:p(row.about.id);let next=state;
 if(call&&about&&(!about.team||about.team===state.franchise))next=call.choices[index][2](state,about,roster);
 return {...next,calls:next.calls.map(c=>c.id===id?{...c,answer:row.choices[index].label}:c)};
}
// A call nobody picks up goes away after two weeks.
const ringing=(state,call)=>!call.answer&&call.season===state.season&&state.day-call.day<=14;
export const openCall=state=>state.rules?.calls===false?null:(state.calls||[]).find(call=>ringing(state,call))||null;
export {ALL_STAR_DAY,DEADLINE_DAY,baseHeat};
