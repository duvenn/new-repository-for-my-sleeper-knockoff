// The story between games in Road to the Ring. A scene is a room, who is in it, and a few shots with a line under each.
// Some end with a question, and what you answer changes your save. Real players can be in a scene, but they never talk.
import {inTeam,teamKit} from './cast.js';
import {TEAM_COLORS} from './teamColors.js';
import {teamInfo} from './mynba.js';
import {lookOf} from './road.js';
import {bigStage,greenRoom,lockerRoom,pressRoom,trophy,tunnel} from './sceneSets.js';
import {clamp,lerp,smooth} from './show3d.js';
const {sin,cos,min,max,PI}=Math,X=25,Y=47,LIME='#c7fb62',NONE=['#3f5a1c','#c7fb62'];
const last=name=>String(name||'').split(' ').slice(1).join(' ')||name,colors=team=>TEAM_COLORS[team]||NONE;
// need: how many feet to each side have to fit, so a phone held upright sees both people too.
const cam=(eye,look,need=3,drift=[0,0,0],tall=.62)=>t=>({eye:eye.map((v,i)=>v+drift[i]*t),look,need,tall});
const SUIT={kind:'suit',top:'#1d2230',bottom:'#1a1e2a',shirt:'#f2f0ea',tie:'#7a1522'};
const hash=n=>{let h=n>>>0;h=Math.imul(h^h>>>15,2246822507);h^=h>>>13;return (h>>>0)/4294967296;};
// People who aren't players. Made up, dressed for the job.
const person=(id,name,look)=>({card:{v:'x'+id,look:{cut:'short',beard:0,brows:1,tall:.93,...look},player:{id:'x'+id,name,position:'SG',team:null,number:0}},kit:teamKit(null)});
const COACH=person('coach','Coach',{skin:'#8a5636',hair:'#6d6d74',cut:'buzz',beard:2,tall:.95,wide:.03,shoe:'#17151c',outfit:{...SUIT,top:'#2a2c33',bottom:'#24262c',tie:'#3a4658'}}),BOSS=person('boss','Commissioner',{skin:'#dca77d',hair:'#6d6d74',tall:.9,shoe:'#17151c',outfit:{...SUIT,tie:'#2c5f8a'}});
const PRESS=[person('r1','Reporter',{skin:'#f0c8a6',hair:'#6b4528',tall:.88,outfit:{kind:'suit',top:'#4a4238',bottom:'#2b2b30',shirt:'#dfe6ee',tie:'#4a4238'}}),person('r2','Reporter',{skin:'#6a3f27',hair:'#17110e',cut:'curls',tall:.86,outfit:{kind:'street',top:'#6d2f45',bottom:'#22242b'}}),person('r3','Reporter',{skin:'#a86f48',hair:'#17110e',cut:'fade',tall:.9,outfit:{kind:'street',top:'#2f4a42',bottom:'#22242b'}})];
const HOODIE=team=>({kind:'street',top:team?colors(team)[0]:'#3c4048',bottom:'#1f2229'});
const meIn=(c,outfit)=>({card:{v:'me'+(outfit?outfit.kind+outfit.top:''),look:{...lookOf(c.save),face:c.face||undefined,...(outfit?{outfit}:{})},player:{id:'me',name:c.save.build.name,position:c.save.build.position,team:c.save.team,number:c.save.build.number}},kit:teamKit(c.save.team)});
const matesOf=(c,n)=>{const list=(c.pool||[]).filter(p=>p.team===c.save.team).sort((a,b)=>(b.overall||0)-(a.overall||0)).slice(0,n);return inTeam(list,c.save.team);};
const at=(x,y,pose,to,more={})=>({x:X+x,y:Y+y,pose,look:{x:X+to[0],y:Y+to[1]},...more});
const lights=(color,power=.3)=>[-1,1].map(s=>({from:[X+s*17,Y-20,33],to:[X+s*5,Y+1,0],top:.5,wide:6,color,power}));

const SCENES={
 // Before the first showcase. A park, nobody else.
 dawn:c=>({venue:'park',time:{night:true,dusk:false,snow:1,fall:false},cast:[meIn(c,HOODIE(null))],
  view:(t,b,k)=>{const n=Math.floor(t/2.9),q=t-n*2.9,shot=q>1&&q<1.67?{kind:'jump',t:q-1,dur:.67}:null,fly=clamp((q-1.55)/.95),me={x:25,y:23,ball:q<1.55,shot,hoop:{x:25,y:5.3},look:{x:25,y:5},...(q>=1.67?{cue:{id:'s'+n,kind:'follow',time:.9}}:{})};
   if(b===2)return {people:[{x:25,y:23,pose:'hip',ball:true,look:{x:25,y:60}}],show:.1};return {people:[me],balls:q>=1.55&&q<2.75?[{x:25,y:lerp(22.2,5.4,fly),z:q<2.5?lerp(7.7,10,fly)+sin(fly*PI)*6.4:max(.4,10-(q-2.5)*30)}]:[],nets:{far:{flick:q>2.5?max(0,.6-(q-2.5)*2):0,pull:0,lit:0}}};},
  beats:[{text:'Five in the morning. Same court as yesterday.',cam:cam([44,52,6],[25,12,6],9,[-.5,-.3,0])},{text:'Three games in front of the scouts. That’s all anybody gets.',cam:cam([31,33,4.2],[25,20,5.4],3.4,[-.35,0,0])},{text:'What are you telling yourself?',cam:cam([24,31.5,5.6],[25,23,5.4],2.2,[.1,-.12,0])}],
  ask:[['I belong here',{stock:4},'You say it out loud. It sounds true.'],['They have no idea who I am',{xp:70},'They will.'],['Get some sleep after this one',{energy:20},'You don’t. But you think about it.']]}),
 // Draft night. The screens don't know where you're going until he says it.
 draft:c=>{const [,name]=teamInfo(c.team),[main,trim]=colors(c.team);return {venue:'arena',cast:[meIn({...c,save:{...c.save,team:null}},{...SUIT,tie:'#c7a13a'}),BOSS,...[['#6a3f27','rows','#27313d'],['#c68a5e','short','#3a2530']].map(([skin,cut,top],i)=>person('d'+i,'Prospect',{skin,cut,tall:1,outfit:{...SUIT,top,bottom:top}}))],
  props:{dark:bigStage('#4b5a78','#c9d2e6'),lit:bigStage(main,trim),green:greenRoom()},
  view:(t,b,k)=>{const said=b>=2,wave=b===3?smooth(k/2.4):b>3?1:0,mine=b<2?at(0,20,'sit',[0,60]):b===2?at(0,21.5,'easy',[1,60],{cue:{id:'got',kind:'cheer',time:1.8,extra:{own:true}}}):b===3?{x:X+lerp(1,1.4,wave),y:Y+lerp(9.5,0,wave),vx:0,vy:k<2.4?-4.4:0,look:{x:X-1.4,y:Y-1}}:at(1.35,0,b===4?'shake':'easy',b===4?[-1.4,0]:[0,40],b===5?{cue:{id:'arms',kind:'cheer',time:2,extra:{n:1}}}:{});
   const boss=b<4?at(-6.4,-4.4,'easy',[0,30]):at(-1.35,0,b===4?'shake':'easy',b===4?[1.4,0]:[0,40]);return {people:[mine,boss,b<3?at(-3.4,20,'sit',[-3,60]):null,b<3?at(3.4,20,'sit',[3,60]):null],props:[{name:said?'lit':'dark'},...(b<3?[{name:'green'}]:[])],show:.86,cheer:said?1:.2,flash:b===2?max(0,.7-k*.9):0,beams:lights(said?main:'#8fa3cc',.26)};},
  beats:[{who:'Commissioner',text:'With the number '+c.pick+' pick in the draft…',cam:cam([X+7,Y+9,5.2],[X-4,Y-4,5.6],5,[-.5,-.2,0])},{text:'You stop hearing the room.',cam:cam([X+1.6,Y+28,4.6],[X,Y+20,4.3],2.4,[-.12,-.35,0])},{who:'Commissioner',text:'…the '+name+' select '+c.save.build.name+'.',sound:'cheer',cam:cam([X+2.6,Y+30,4.6],[X,Y+21.5,5.3],2.6,[-.25,-.1,.05])},{text:'It’s about thirty steps. You won’t remember any of them.',cam:cam([X+7,Y+11,6.4],[X+.6,Y+4,4.8],3.6,[-.4,-.3,0])},{who:'Commissioner',text:'Congratulations. Go get to work.',cam:cam([X,Y+9.5,5.4],[X,Y,5.1],3.1,[.25,0,0])},{text:'Somebody hands you a microphone.',cam:cam([X+.4,Y+8.4,4.2],[X+1.2,Y,5.3],2.5,[0,.1,0])}],
  ask:[['This one’s for my family',{trust:4,fans:.1},'They’re crying. You’re fine. You’re completely fine.'],[(c.pick>1?(c.pick-1)+' teams passed on me':'They got it right'),{fans:.35,trust:-3},'That one’s going on a shirt.'],['I’m ready to learn',{trust:9},'Your new coach is watching at home. He nods.']]};},
 // The first real game: down the tunnel and out into it.
 debut:c=>{const mates=matesOf(c,3),n=1+mates.length,spots=[[0,0],[-2.4,3.4],[3.1,4.2],[-.4,7.6]];return {venue:'arena',cast:[meIn(c),...mates],props:{tunnel:tunnel(...colors(c.save.team))},
  view:(t,b,k)=>{const y=b===0?lerp(131,121,k/5):b===1?lerp(118,107,k/5.2):lerp(92,64,min(1,k/4.2)),v=b===2&&k>4.2?0:b===2?-6.6:-2.1;return {people:spots.slice(0,n).map(([x,d])=>({x:X+x,y:y+d,vx:0,vy:v,look:{x:X+x,y:0}})),props:[{name:'tunnel'}],cheer:b===2?1:.55,show:b===2?.12:.3,flash:b===2?max(0,.5-k*.5):0};},
  beats:[{text:'Your first real game. You can hear it before you see it.',secs:5,cam:(t,k)=>({eye:[X+1.6,lerp(131,121,k/5)+9.5,5.6],look:[X-.2,lerp(131,121,k/5)-8,5.4],need:3.4})},{who:'Coach',text:'Don’t look up. Find your man and stay with him.',secs:5.2,cam:(t,k)=>({eye:[X+.6,lerp(118,107,k/5.2)-7.6,4.5],look:[X,lerp(118,107,k/5.2)+1,5.2],need:2.6})},{text:'You look up anyway.',secs:5,sound:'cheer',cam:(t,k)=>({eye:[X+14-k*1.4,72+k*2,4+k*2.6],look:[X,lerp(90,62,min(1,k/4.2)),6+k*.5],need:7})}]};},
 // You and the man who had your number last time.
 faceoff:c=>{const r=c.save.rival,him=inTeam([{id:r.id,name:r.name,position:'SF',headshotUrl:r.photo}],r.team),lead=r.you-r.him;return {venue:'arena',cast:[meIn(c),...him],
  view:(t,b,k)=>({people:[at(-1.5,0,b===2?'hips':'easy',[1.5,0]),at(1.5,0,'hips',[-1.5,0])],cheer:.6,show:.42,beams:lights('#ff5a3c',.22),marks:[{x:X,y:Y,r:5,kind:5,color:'#ff5a3c',amount:.35}]}),
  beats:[{text:r.name+' again. '+(lead===0?'You’re '+r.you+'–'+r.him+' against each other.':lead>0?'You’re up '+r.you+'–'+r.him+' on him. He knows it.':'He’s up '+r.him+'–'+r.you+' on you. So does everybody else.'),cam:cam([X,Y+11,4.6],[X,Y,5],3.6,[.5,-.35,0])},{text:'He doesn’t say a word.',cam:cam([X-3.6,Y+3.4,6.1],[X+1.4,Y,5.9],1.9,[.1,-.05,0])},{text:'What do you do?',cam:cam([X+3.7,Y+3.2,6],[X-1.4,Y,5.8],1.9,[-.1,-.05,0])}],
  ask:[['Look right back at him',{xp:60},'Nobody blinks. The referee has to walk between you.'],['Smile',{fans:.06},'The camera catches it. That’s everywhere tonight.'],['Go find your coach',{trust:4,energy:6},'He already has the first play drawn up.']]};},
 // Somebody always has a question.
 press:c=>{const q=pressQuestion(c);return {venue:'arena',cast:[meIn(c,c.outfit),...PRESS],props:{room:pressRoom(...colors(c.save.team))},
  view:(t,b,k)=>({people:[at(0,-10.9,'desk',b===1?[-5,4]:[0,10]),at(-5.6,3.4,'sit',[0,-10]),at(-.4,4.6,'sit',[0,-10]),at(5.2,3.2,'sit',[0,-10])],props:[{name:'room'}],hoops:false,flash:b===0&&(k%1.1<.06)?.5:0,show:0}),
  beats:[{text:q.open,cam:cam([X-4.6,Y+9.6,6.2],[X+.4,Y-9,4.6],4.4,[.7,-.2,0])},{who:'Reporter',text:q.text,cam:cam([X+2.6,Y-7.4+3.4,4.9],[X-.1,Y-10.4,4.75],1.9,[-.25,0,0])}],ask:q.answers};},
 // Before the playoffs, or with one loss left.
 huddle:c=>{const mates=matesOf(c,4),n=mates.length,p=c.save.playoffs||{},edge=p.losses===1,ring=[[-3.8,-3],[3.6,-3.2],[-5.6,1.6],[5.4,1.4]];return {venue:'arena',cast:[meIn(c),COACH,...mates],props:{room:lockerRoom(...colors(c.save.team))},
  view:(t,b,k)=>({people:[at(0,-6.2,b===2?'hips':'easy',[0,3]),at(0,2.4,b===1?'palms':'hips',[0,-6],{lean:0}),...ring.slice(0,n).map(([x,y],i)=>at(x,y,['crossed','hips','easy','crossed'][i],[0,b===2?-6:2]))],props:[{name:'room'}],hoops:false,show:0}),
  beats:[{text:edge?'One more loss and it’s summer.':'The playoffs. Same gym, same rims. Nothing else is the same.',cam:cam([X+9,Y+10,8],[X-1,Y-3,4.4],7,[-.7,-.2,-.1])},{who:'Coach',text:edge?'I’m not going to yell. You know what this is.':'Nobody outside this room picked us. Good. They’re not invited.',cam:cam([X-2.6,Y-6.4,5.9],[X+.2,Y+2.4,5.5],2.1,[.18,0,0])},{who:'Coach',text:'Anybody want to say something?',cam:cam([X+2.2,Y+1.6,5.6],[X-.1,Y-6.2,5.4],2.2,[-.15,0,0])}],
  ask:[['Follow me',{fans:.08,trust:2},'Then you’d better be right.'],['Play for the guy next to you',{trust:10},'Every hand goes in.'],['Say nothing. Tie your shoes',{energy:16},'It’s the loudest thing anybody’s done all year.']]};},
 // The ring.
 ring:c=>{const mates=matesOf(c,4),n=mates.length,ring=[[-3.2,-1.6],[3.2,-1.6],[-5.8,-3.4],[5.8,-3.4]],[main]=colors(c.save.team);return {venue:'arena',confetti:[main,'#ffd54a','#ffffff'],cast:[meIn(c),...mates],props:{trophy:trophy()},
  view:(t,b,k)=>({people:[at(0,0,'trophy',[sin(t*.2)*8,40]),...ring.slice(0,n).map(([x,y],i)=>at(x,y,'easy',[x*.4,40],{cue:{id:'c'+i+Math.floor((t+i*.7)/2.4),kind:'cheer',time:2,extra:{n:(i*3+Math.floor(t/2.4))%12}}}))],trophy:0,cheer:1,show:.22,flash:t<.8?.8-t:0,beams:[...lights('#ffd54a',.34),{from:[X,Y-9,34],to:[X,Y,0],top:.5,wide:5,color:'#ffd54a',power:.4}],marks:[4,6.5,9].map((r,i)=>({x:X,y:Y,r:r+sin(t*2+i)*.2,kind:6,color:'#ffd54a',amount:1-i*.25}))}),
  beats:[{text:'Champions.',sound:'cheer',secs:4.6,cam:(t,k)=>({eye:[X+sin(-.9+k*.22)*lerp(30,17,smooth(k/4)),Y+cos(-.9+k*.22)*lerp(30,17,smooth(k/4)),lerp(16,5,smooth(k/4))],look:[X,Y-1,6],need:5})},{text:'It’s heavier than it looks. Everybody says that. Everybody’s right.',cam:cam([X-2.6,Y+8.6,4.2],[X,Y,6.6],2.4,[.3,0,.05])},{text:'You look for your people in the crowd. They’re already on the floor.',cam:cam([X+4.4,Y+9.4,5.6],[X,Y,5.6],3.4,[-.35,.1,0])}],
  ask:[['Run it back',{trust:12},'Nobody on this team wants to be anywhere else.'],['Tonight we celebrate',{fans:.25,energy:-10},'The parade has a truck with your face on it.'],['I’m back in the gym Monday',{xp:220},'It’s Monday. You’re in the gym.']]};},
 // A trophy with your name on it.
 award:c=>({venue:'arena',confetti:['#ffd54a','#ffffff'],cast:[meIn(c,{...SUIT,top:'#14161c',bottom:'#14161c',tie:'#14161c'}),BOSS],props:{lit:bigStage('#7a5a1c','#ffd54a'),trophy:trophy()},
  view:(t,b,k)=>({people:[b===0?{x:X+lerp(9,1.2,min(1,k/2.6)),y:Y+1,vx:k<2.6?-3:0,vy:0,look:{x:X-3,y:Y+1}}:at(1.2,1,b===1?'shake':'trophy',b===1?[-1.4,1]:[0,40]),at(-1.4,1,b===1?'shake':'hips',b===1?[1.2,1]:[b===0?6:1,b===0?2:9])],trophy:b===2?0:null,props:[{name:'lit'}],show:.86,cheer:.8,flash:b===1?max(0,.4-k*.6):0,beams:lights('#ffd54a',.3)}),
  beats:[{who:'Commissioner',text:'This year’s '+c.award+'…',cam:cam([X-6,Y+13,5.4],[X+1,Y,5],5,[.4,-.2,0])},{who:'Commissioner',text:c.save.build.name+'.',sound:'cheer',cam:cam([X,Y+10,5.2],[X,Y,5],3.1,[.2,-.1,0])},{text:'They want you to say a few words.',cam:cam([X+.6,Y+9,4.4],[X+1.2,Y,6.1],2.5,[0,-.08,0])}],
  ask:[['My teammates did this',{trust:10},'All fourteen of them post the clip.'],['Everybody back home',{energy:12,fans:.05},'They stayed up to see it.'],['To everybody who passed on me',{fans:.22,trust:-3},'You name them. In order. From memory.']]}),
 // A new city.
 sign:c=>{const [,name]=teamInfo(c.save.team);return {venue:'arena',cast:[meIn(c,{...SUIT,top:'#2b2f3a',bottom:'#22252e',tie:colors(c.save.team)[0]}),person('gm','General manager',{skin:'#c68a5e',hair:'#17110e',tall:.91,shoe:'#17151c',outfit:{...SUIT,top:'#30343c',bottom:'#272a31',tie:colors(c.save.team)[0]}}),...PRESS],props:{room:pressRoom(...colors(c.save.team))},
  view:(t,b,k)=>({people:[at(1.35,-4.8,b===1?'shake':'easy',b===1?[-1.4,-4.8]:[1,20]),at(-1.35,-4.8,b===1?'shake':'hips',b===1?[1.4,-4.8]:[-1,20]),at(-5.6,3.4,'sit',[0,-10]),at(-.4,4.6,'sit',[0,-10]),at(5.2,3.2,'sit',[0,-10])],props:[{name:'room'}],hoops:false,flash:b===1&&(k%.9<.06)?.5:0,show:0}),
  beats:[{text:'New city. New locker. Same you.',cam:cam([X+5,Y+9,6.4],[X,Y-5,4.8],5,[-.6,-.2,0])},{who:'General manager',text:'Welcome to the '+name+'. We’ve wanted you for a long time.',cam:cam([X-.4,Y+4.4,5.3],[X,Y-4.8,5.1],3,[.2,0,0])}],
  ask:[['I came here to win',{fans:.1,trust:2},'The whole city heard that.'],['Just show me the gym',{xp:80},'The lights are already on.'],['Glad to be here',{trust:7},'Your new teammates have already texted you.']]};},
 // The last time.
 goodbye:c=>({venue:'arena',cast:[meIn(c,HOODIE(c.save.team))],
  view:(t,b,k)=>{const go=b===1,shot=go&&k>.9&&k<1.57?{kind:'jump',t:k-.9,dur:.67}:null,fly=clamp((k-1.45)/1);if(b===2)return {people:[{x:X,y:lerp(26,56,k/6.5),vx:0,vy:4.6,look:{x:X,y:94}}],show:lerp(.55,1,smooth(k/5)),cheer:0,balls:[{x:X+2,y:8,z:.4}]};
   return {people:[{x:X,y:24,...(go?{ball:k<1.45,shot,hoop:{x:25,y:5.3},...(k>=1.57?{cue:{id:'end',kind:'follow',time:2}}:{})}:{pose:'hip',ball:true}),look:{x:25,y:5}}],balls:go&&k>=1.45?[{x:25,y:lerp(23.2,5.4,fly),z:k<2.45?lerp(7.7,10,fly)+sin(fly*PI)*6.6:max(.4,10-(k-2.45)*28)}]:[],nets:{far:{flick:go&&k>2.45?max(0,.6-(k-2.45)*1.6):0,pull:0,lit:0}},show:.55,cheer:0};},
  beats:[{text:c.save.history.length+(c.save.history.length===1?' season. ':' seasons. ')+(c.save.rings?c.save.rings+(c.save.rings===1?' ring.':' rings.'):'No ring.')+' Everybody’s gone home.',cam:cam([X+16,46,9],[X,18,5],9,[-.6,-.2,0])},{text:'One more.',secs:4.4,cam:cam([X+4,36,4.4],[X,17,7],4,[-.1,-.3,0])},{text:'You leave the ball where it is. Somebody else will need it.',secs:6.5,cam:cam([X-5,4,6],[X,40,4.4],7,[0,-.25,.1])}]}),
};
function pressQuestion(c){
 const g=c.game||c.save.log[0]||{},a=g.grade?.startsWith('A'),poor=['C','D'].includes(g.grade),beat=g.foe&&g.line&&g.line.pts>g.foe.pts,who=g.foe?.name,score=g.you+'–'+g.them;
 if(!g.won&&a)return {open:'You lost '+score+'. You had '+g.line.pts+'.',text:'You were great tonight and it wasn’t enough. Does that sting?',answers:[['I’d trade every point for the win',{trust:9},'Coach plays that one in the film room.'],['I did my part',{fans:.1,trust:-8},'It gets quiet on the plane.'],['Ask me tomorrow',{energy:8},'They ask you tomorrow.']]};
 if(poor)return {open:(g.won?'You won '+score+', and it wasn’t because of you.':'You lost '+score+'. It was a long one.'),text:'What happened out there?',answers:[['I was bad. That’s on me',{trust:8},'Hard to be mad at that.'],['Next question',{fans:.04,trust:-3},'There isn’t one.'],['I’ll be in the gym in an hour',{xp:90,energy:-8},'You meant it. The security guard lets you in.']]};
 if(beat&&g.won)return {open:g.line.pts+' for you. '+g.foe.pts+' for '+who+'.',text:'You got the better of '+last(who)+' tonight. Was that personal?',answers:[['Every time',{fans:.13},'Mark your calendar for the next one.'],['He’s a great player. We had a plan',{trust:7},'The assistant coach who made the plan is smiling in the back.'],['I didn’t notice who was guarding me',{xp:50,fans:.05},'He’s going to hear about that one.']]};
 if(a)return {open:score+'. You had '+g.line.pts+' points, '+g.line.reb+' rebounds and '+g.line.ast+' assists.',text:'That was some night. When did you know you had it?',answers:[['When I woke up',{fans:.12,trust:-2},'Half the room laughs. The other half writes it down.'],['When my teammates kept finding me',{trust:8},'They heard that.'],['I’m still thinking about the ones I missed',{xp:80},'You name all of them.']]};
 return {open:g.won?'A '+score+' win.':'A '+score+' loss.',text:g.won?'What’s different about this group?':'Where do you go from here?',answers:g.won?[['Nobody cares who scores',{trust:7},'Mostly true.'],['We’ve got me',{fans:.09,trust:-5},'You were joking. Kind of.'],['Ask me in June',{energy:5,xp:25},'They will.']]:[['Practice. Ten a.m.',{xp:55},'You’re there at nine.'],['We stick together',{trust:7},'Somebody has to say it.'],['Home. I’m tired',{energy:12},'You’re asleep before the bus moves.']]};
}
export const SCENE_NAMES={dawn:'Five in the morning',draft:'Draft night',debut:'The first game',faceoff:'Face to face',press:'The press room',huddle:'Before the playoffs',ring:'The ring',award:'Your name on it',sign:'A new city',goodbye:'One more'};
// Puts a scene together for this career. ctx: {save, pool, face, game, team, pick, award}.
export function buildScene(id,ctx){
 const make=SCENES[id];if(!make)return null;const scene=make(ctx);return {id,...scene,ask:scene.ask?.map(([say,does,after])=>({say,does,after}))||null};
}
export const lineTime=beat=>beat.secs||clamp(1.9+String(beat.text||'').length*.052,2.6,6.5);
// Which scene comes up now, or null. Each one plays once, or once a season. `when` is 'game' (before one), 'after' or 'home'.
export function sceneNow(save,when,{game=null,random=hash(save.seed+save.totals.games*7)}={}){
 const seen=new Set(save.scenes||[]),year=save.year,once=(id,key=id)=>seen.has(key)?null:{id,key};
 if(when==='game'){
  if(save.phase==='showcase'&&!save.totals.games)return once('dawn');if(save.phase==='season'&&save.year===1&&!save.season.games)return once('debut');
  if(save.phase==='playoffs'){const p=save.playoffs;if(p.round===0&&!p.wins&&!p.losses)return once('huddle','huddle-'+year);if(p.losses===1&&p.round>=1)return once('huddle','edge-'+year);}
  if(game?.foe&&save.rival&&game.foe.id===save.rival.id)return once('faceoff','face-'+year+'-'+(save.phase==='playoffs'?'p':'s'));return null;
 }
 if(when==='after'&&game&&save.team){const gap=save.totals.games-(save.pressAt||0),loud=game.big||game.grade?.startsWith('A')||['C','D'].includes(game.grade);return gap>=(loud?3:5)&&(loud||random<.5)?{id:'press',key:'press'}:null;}
 return null;
}
