// Road to the Ring away from the ball: what your coach wants tonight, who you're measured against, the texts you get,
// the shoe deal, and what you spend your money on. Pure functions, each returns a new save.
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),seeded=n=>{let h=(Math.imul(n|0,2654435761))>>>0;return()=>{h=Math.imul(h^h>>>15,2246822507)>>>0;h=(h^h>>>13)>>>0;return h/4294967296;};};
export const cashLabel=n=>n>=1e6?'$'+(n/1e6).toFixed(n>=1e7?0:1)+'M':n>=1000?'$'+Math.round(n/1000)+'K':'$'+Math.round(n);

// ---- the crew -------------------------------------------------------------------------------------------------
export const CREW=[
 {id:'trainer',name:'Trainer',text:['10% more XP','20% more XP','35% more XP'],cost:[4e5,1.6e6,6e6]},
 {id:'chef',name:'Chef',text:['+3 energy after games','+6 energy after games','+10 energy after games'],cost:[3e5,1.2e6,4e6]},
 {id:'agent',name:'Agent',text:['Deals pay 20% more','Deals pay 45% more','Deals pay 80% more'],cost:[5e5,2e6,8e6]},
 {id:'film',name:'Film guy',text:['Goals pay more trust','Goals pay a lot more trust','Trust barely drops'],cost:[2.5e5,1e6,3.5e6]},
];
export const crewLevel=(save,id)=>clamp(Math.floor(Number(save.crew?.[id])||0),0,3);
export const crewCost=(save,id)=>CREW.find(row=>row.id===id)?.cost[crewLevel(save,id)]??null;
export function hire(save,id){const cost=crewCost(save,id);if(cost===null||(save.cash||0)<cost)return save;return {...save,cash:save.cash-cost,crew:{...save.crew,[id]:crewLevel(save,id)+1}};}

// ---- the shoe deal ----------------------------------------------------------------------------------------------
// Made-up brands. Each one wants something from you before it pays, and leaves you its color to wear.
export const BRANDS=[
 {id:'northpaw',name:'Northpaw',fans:0,color:'#f2f2f2',text:'A small shop back home'},{id:'kinetic',name:'Kinetic 9',fans:4000,color:'#ff5a1f',text:'Built for speed'},{id:'lowtide',name:'Low Tide',fans:15000,color:'#1fc7d6',text:'Quiet, clean, expensive'},
 {id:'bricklayer',name:'Bricklayer',fans:60000,color:'#c22b2b',text:'For people who defend'},{id:'altitude',name:'Altitude',fans:250000,color:'#8a5cff',text:'Everybody’s first choice'},{id:'goldroom',name:'Goldroom',fans:1200000,color:'#e6b422',text:'One player at a time. You'},
];
const ASKS=[['pts',18,'score 18'],['ast',6,'hand out 6 assists'],['reb',7,'grab 7 rebounds'],['threes',3,'hit 3 threes'],['stops',3,'get 3 steals or blocks']];
export function dealOffers(save){
 if(save.deal||!save.team)return [];const random=seeded(save.seed+save.totals.games*13+7),open=BRANDS.filter(b=>save.fans>=b.fans&&!(save.brands||[]).includes(b.id)).slice(-2),level=1+Math.min(3,save.year)*.35;
 return open.map(brand=>{const i=BRANDS.indexOf(brand),[stat,need,text]=ASKS[Math.floor(random()*ASKS.length)],want=Math.max(2,Math.round(need*(.7+i*.09)*Math.min(1.25,level)));return {id:brand.id,stat,need:want,text:text.replace(/\d+/,want),hits:3,games:6,pay:Math.round((9e4*(1+i)**2.1)*(1+[0,.2,.45,.8][crewLevel(save,'agent')])/1e4)*1e4,fans:Math.round(1200*(1+i)**2)};});
}
export const signDeal=(save,deal)=>save.deal||!deal?save:{...save,deal:{...deal,have:0,left:deal.games}};
export const statOf=(line,stat)=>stat==='stops'?(line.stl||0)+(line.blk||0):line[stat]||0;

// ---- what the coach wants tonight ----------------------------------------------------------------------------------
const GOALS=[
 ['pts',n=>'Score '+n,[8,12,17,24]],['ast',n=>n+' assists',[2,4,6,9]],['reb',n=>n+' rebounds',[3,5,7,11]],['stops',n=>n+' steals or blocks',[1,2,3,4]],['threes',n=>n+(n===1?' three':' threes'),[1,2,3,5]],
 ['clean',()=>'Shoot 50% or better',[1,1,1,1]],['win',()=>'Win the game',[1,1,1,1]],
];
const LIKES={PG:['ast','threes','pts'],SG:['pts','threes','stops'],SF:['pts','reb','stops'],PF:['reb','stops','pts'],C:['reb','stops','clean']};
export function goalsFor(save,role='Starter'){
 const random=seeded(save.seed+save.totals.games*31+3),tier={Bench:0,Prospect:1,'Sixth man':1,Starter:2,Star:3}[role]??1,first=LIKES[save.build.position]||LIKES.SF,ids=[first[Math.floor(random()*first.length)]];
 while(ids.length<3){const id=GOALS[Math.floor(random()*GOALS.length)][0];if(!ids.includes(id))ids.push(id);}
 return ids.map(id=>{const [,text,steps]=GOALS.find(row=>row[0]===id),need=steps[tier];return {id,need,text:text(need)};});
}
export const goalDone=(goal,game)=>goal.id==='win'?Boolean(game.won):goal.id==='clean'?game.line.shots>=4&&game.line.made/game.line.shots>=.5:statOf(game.line,goal.id)>=goal.need;

// ---- who you're measured against -------------------------------------------------------------------------------------
const near={PG:['PG','SG'],SG:['SG','PG','SF'],SF:['SF','SG','PF'],PF:['PF','SF','C'],C:['C','PF']};
// The other team's best player at your spot tonight, with a stat line to beat that fits how good he is.
export function matchupFor(save,opponent,pool){
 if(!opponent)return null;const list=(pool||[]).filter(p=>p.team===opponent),fits=list.filter(p=>near[save.build.position].includes(String(p.position).split(/[/,-]/)[0])),man=[...(fits.length?fits:list)].sort((a,b)=>b.overall-a.overall)[0];if(!man)return null;
 const random=seeded(save.seed+save.totals.games*17+opponent.charCodeAt(0));return {id:String(man.id),name:man.name,team:opponent,overall:man.overall,photo:man.headshotUrl||null,position:man.position,pts:Math.max(4,Math.round((man.overall-62)*.72*(.7+random()*.6)))};
}
export const beatHim=(game)=>game.foe?game.line.pts>game.foe.pts:null;

// ---- texts --------------------------------------------------------------------------------------------------------
// who, what he says, and your answers: [what you say, what it does, what happens]. `when` decides if it can come up.
const MAIL=[
 ['minutes','Coach','You looked gassed in the fourth. Want me to cut your minutes this week?',[['I’m good, keep me out there',{trust:4,energy:-10},'He likes that. Your legs don’t.'],['Yeah, let me rest up',{energy:22,trust:-2},'You sleep twelve hours.']],s=>s.energy<75],
 ['extra','Your trainer','Gym’s open at 6 a.m. tomorrow. Nobody else is coming.',[['I’ll be there',{xp:80,energy:-12},'Four hundred shots before breakfast.'],['Not this time',{energy:8},'You needed the sleep.']]],
 ['quote','A reporter','People say your team only goes as far as you take it. True?',[['We’re all in this together',{trust:7},'Your teammates post it in the group chat.'],['I mean… yeah',{fans:.09,trust:-6},'It’s everywhere by lunch.'],['No comment',{},'Smart. Boring, but smart.']],s=>Boolean(s.team)],
 ['rookie','A teammate','Dinner’s on the new guy. That’s the rule. It’s a nice place.',[['Order whatever you want',{cash:-9e3,trust:8},'They order everything. They love you now.'],['I know a taco truck',{cash:-200,trust:3},'Best tacos any of them ever had.']],s=>Boolean(s.team)&&s.year===1],
 ['camp','Your old high school','Any chance you’d come back and run a camp for the kids?',[['I’ll be there Saturday',{fans:.07,energy:-9},'Two hundred kids wear your number.'],['Send me the bill, I’ll pay for it',{cash:-3e4,fans:.05},'The gym has your name on it now.'],['Can’t this year',{},'They understand.']],s=>Boolean(s.team)],
 ['friend','Your best friend','Big party tonight, everybody’s going. You play tomorrow though.',[['I’m staying in',{energy:10,trust:2},'You’re asleep by ten.'],['One hour',{fans:.05,energy:-14},'It was not one hour.']]],
 ['mom','Mom','Proud of you. Are you eating real food?',[['Yes ma’am',{energy:6},'She sends a picture of the dog.'],['Come to the next game',{energy:4,trust:2},'She sits right behind the bench.']]],
 ['ref','Coach','You got a tech last night. We can’t have that.',[['My bad, won’t happen again',{trust:5},'Handled.'],['He missed the call',{trust:-4,fans:.05},'The fans agree with you.']],s=>Boolean(s.team)],
 ['trade','Your agent','Another team called about you. Want me to listen?',[['I’m not going anywhere',{trust:9},'It gets back to the coach. He’s happy.'],['Hear them out',{trust:-7,fans:.06},'Rumors all week.']],s=>Boolean(s.team)&&s.year>1],
 ['slump','A veteran','You’re thinking too much out there. Come watch film with me.',[['Let’s do it',{trust:4,xp:55},'He shows you three things nobody ever has.'],['I’ll shoot my way out of it',{xp:35,energy:-6},'Six hundred jumpers later.']],s=>['C','D'].includes(s.log[0]?.grade?.[0])],
 ['hot','Your agent','You’re on fire. A talk show wants you tonight.',[['Book it',{fans:.13,energy:-10},'You’re funny. Who knew.'],['After the season',{energy:5,trust:3},'Coach heard about that too.']],s=>s.log.slice(0,2).every(g=>g?.grade?.startsWith('A'))&&s.log.length>1],
 ['shoes','A kid online','I saved up for your shoes and they don’t have my size.',[['Send me your address',{cash:-150,fans:.06},'He wears them to school. The video gets four million views.'],['Hang in there',{},'He says thanks anyway.']],s=>(s.brands||[]).length>0],
 ['car','A car dealer','I can put you in something loud today.',[['Hand me the keys',{cash:-1.4e5,fans:.05},'Your neighbors know when you’re home.'],['I’ll keep the old one',{trust:2},'It still starts. Mostly.']],s=>(s.cash||0)>6e5],
 ['house','Your agent','You’ve got real money now. Want to buy your parents a house?',[['Yes. Tomorrow',{cash:-7.5e5,energy:15,trust:3},'Your dad doesn’t say anything for a full minute.'],['Next summer',{},'You promise yourself you will.']],s=>(s.cash||0)>2e6&&!(s.mailSeen||[]).includes('house')],
 ['trash','A rival','I heard you’re supposed to be good.',[['See you out there',{xp:45},'You don’t sleep. You watch his film.'],['Who is this?',{fans:.05},'He posts the screenshot. Everyone’s on your side.']],s=>Boolean(s.rival)],
 ['chem','A teammate','Nobody passes me the ball. Can you help me out?',[['I got you',{trust:6},'He runs the floor harder for you now.'],['Get open more',{trust:-3,xp:30},'Fair. Cold, but fair.']],s=>Boolean(s.team)],
 ['playoffs','Coach','This is what we worked for. What do you need from me?',[['The ball at the end',{trust:6,fans:.04},'“Good answer.”'],['Nothing. I’m ready',{energy:14},'You both know it’s true.']],s=>s.phase==='playoffs'],
 ['legend','A legend','I watch your games. You remind me of somebody.',[['That means everything',{xp:90},'He gives you his number. His real one.'],['Come work out with me',{xp:130,energy:-15},'He’s sixty and he still cooks you.']],s=>s.awards.length>0],
 ['scout','A scout','I drove four hours to see you play. Don’t make me regret it.',[['You won’t',{stock:4},'He writes something down.'],['Bring a friend next time',{stock:2,fans:.1},'He laughs. Then he calls a friend.']],s=>s.phase==='showcase'],
];
export const mailById=id=>{const row=MAIL.find(m=>m[0]===id);return row?{id:row[0],who:row[1],text:row[2],answers:row[3].map(([say,does,after])=>({say,does,after}))}:null;};
// One text every other game or so, never the same one twice until you've seen them all.
export function nextMail(save,random=Math.random){
 if(save.mail||save.phase==='retired'||save.phase==='draft')return null;const seen=save.mailSeen||[],open=MAIL.filter(([id,,,,when])=>(!when||when(save))&&!seen.includes(id)),again=MAIL.filter(([id,,,,when])=>(!when||when(save))&&!seen.slice(0,8).includes(id)),list=open.length?open:again;
 return list.length&&random()<.6?list[Math.floor(random()*list.length)][0]:null;
}
const PLUS={trust:'coach trust',energy:'energy',xp:'XP',stock:'draft stock'};
export const effectText=does=>[...Object.entries(PLUS).filter(([key])=>does[key]).map(([key,name])=>(does[key]>0?'+':'−')+Math.abs(does[key])+' '+name),does.fans?'More fans':null,does.cash?(does.cash>0?'+':'−')+cashLabel(Math.abs(does.cash)):null].filter(Boolean).join(', ');
// What an answer does to the save, whoever asked. XP is left for road.js.
export const applyDoes=(save,d)=>({...save,trust:clamp(save.trust+(d.trust||0),0,100),energy:clamp(save.energy+(d.energy||0),0,100),stock:clamp(save.stock+(d.stock||0),0,100),fans:Math.round(save.fans*(1+(d.fans||0))+(d.fans?300:0)),cash:Math.max(0,(save.cash||0)+(d.cash||0))});
// The parts of an answer that touch the save. XP is handed back so road.js can turn it into levels.
export function answerMail(save,index){
 const mail=mailById(save.mail),answer=mail?.answers[index];if(!answer)return {save,xp:0,after:''};const d=answer.does;
 if(d.cash<0&&(save.cash||0)<-d.cash)return {save,xp:0,after:'You can’t afford that yet.',broke:true};
 return {save:{...applyDoes(save,d),mail:null,mailSeen:[mail.id,...(save.mailSeen||[])].slice(0,40)},xp:d.xp||0,after:answer.after};
}
// ---- after a game ---------------------------------------------------------------------------------------------------
// Everything above that a finished game moves: goals, your matchup, the deal, your paycheck and the next text.
export function afterGame(save,game,random=Math.random){
 const goals=(game.goals||[]).map(goal=>({...goal,done:goalDone(goal,game)})),hit=goals.filter(goal=>goal.done).length,film=crewLevel(save,'film'),notes=[];let next={...save},xp=hit*22+(goals.length&&hit===goals.length?34:0);
 if(goals.length){next.trust=clamp(next.trust+hit*(1+film*.6)-(hit?0:film>=3?0:3),0,100);if(hit===goals.length)notes.push('All three goals');}
 next.energy=clamp(next.energy+[0,3,6,10][crewLevel(save,'chef')],0,100);
 if(save.contract&&save.team&&save.phase!=='showcase')next.cash=(next.cash||0)+Math.round(save.contract.salary*1e6/20*.5);
 const won=beatHim(game);if(won!==null){const old=save.rival?.id===game.foe.id?save.rival:{id:game.foe.id,name:game.foe.name,team:game.foe.team,photo:game.foe.photo,you:0,him:0};const now={...old,team:game.foe.team,you:old.you+(won?1:0),him:old.him+(won?0:1)};next.duels={you:(save.duels?.you||0)+(won?1:0),him:(save.duels?.him||0)+(won?0:1)};
  // Somebody becomes your rival the first time he gets the better of you, and stays that way.
  if(save.rival?.id===game.foe.id||!save.rival&&!won)next.rival=now;if(won){xp+=18;next.fans=Math.round(next.fans*1.02);}}
 if(save.deal){const good=statOf(game.line,save.deal.stat)>=save.deal.need,deal={...save.deal,have:save.deal.have+(good?1:0),left:save.deal.left-1},brand=BRANDS.find(b=>b.id===deal.id);
  if(deal.have>=deal.hits){next.cash=(next.cash||0)+deal.pay;next.fans+=deal.fans;next.brands=[...(save.brands||[]),deal.id];next.deal=null;notes.push(brand.name+' paid you '+cashLabel(deal.pay));}
  else if(deal.left<=0){next.deal=null;notes.push(brand.name+' let the deal go');}else next.deal=deal;}
 if(!next.mail)next.mail=nextMail(next,random);
 return {save:next,xp:Math.round(xp*(1+[0,.1,.2,.35][crewLevel(save,'trainer')])),goals,notes};
}
// Old saves have none of this, and a broken one gets sensible values.
export function cleanLife(raw={}){
 const n=(v,a,b,f)=>{const x=Number(v);return Number.isFinite(x)?clamp(x,a,b):f;},ids=v=>(Array.isArray(v)?v:[]).map(String),r=raw.rival,d=raw.deal;
 return {cash:Math.round(n(raw.cash,0,1e10,0)),crew:Object.fromEntries(CREW.map(({id})=>[id,Math.floor(n(raw.crew?.[id],0,3,0))])),brands:ids(raw.brands).filter(id=>BRANDS.some(b=>b.id===id)),shoe:typeof raw.shoe==='string'&&/^#[0-9a-f]{6}$/i.test(raw.shoe)?raw.shoe:null,
  deal:d&&BRANDS.some(b=>b.id===d.id)?{id:d.id,stat:String(d.stat),need:n(d.need,1,99,5),text:String(d.text||'').slice(0,60),hits:3,games:6,pay:n(d.pay,0,1e9,0),fans:n(d.fans,0,1e9,0),have:n(d.have,0,3,0),left:n(d.left,0,6,6)}:null,
  rival:r?.id&&r.name?{id:String(r.id),name:String(r.name).slice(0,40),team:String(r.team||''),photo:typeof r.photo==='string'?r.photo:null,you:n(r.you,0,999,0),him:n(r.him,0,999,0)}:null,duels:{you:n(raw.duels?.you,0,9999,0),him:n(raw.duels?.him,0,9999,0)},mail:mailById(raw.mail)?raw.mail:null,mailSeen:ids(raw.mailSeen).slice(0,40),drills:n(raw.drills,0,1e6,0),scenes:ids(raw.scenes).slice(0,80),pressAt:n(raw.pressAt,0,1e6,0)};
}
