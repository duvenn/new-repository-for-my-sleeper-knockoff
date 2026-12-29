// Players as the franchise mode sees them: ratings on a 2K-style scale, skills, age, contract and health.
import {capFor,seeded} from './league.js';
import {has,traitsFor} from './traits.js';

const {min,max,round,abs}=Math,clamp=(v,a,b)=>max(a,min(b,v)),num=(v,d=0)=>Number.isFinite(Number(v))&&v!==null&&v!==''?Number(v):d;
export const SKILLS=['finish','mid','three','handle','pass','steal','block','rebound','defense','speed'];
export const SKILL_NAMES={finish:'Finishing',mid:'Mid-range',three:'Three',handle:'Handle',pass:'Passing',steal:'Steals',block:'Blocks',rebound:'Rebounding',defense:'Defense',speed:'Speed'};
const SHAPE={PG:[-1,1,4,7,7,3,-18,-14,-1,6],SG:[1,3,5,3,1,3,-14,-10,1,4],SF:[2,2,2,0,0,1,-7,-3,2,1],PF:[4,1,-3,-6,-4,-3,4,5,1,-3],C:[7,-2,-14,-12,-6,-7,9,9,2,-8]};
const WEIGHT={PG:[1,1,1.5,1.6,1.7,.6,.1,.2,1,1],SG:[1.2,1.2,1.7,1.1,.8,.7,.2,.3,1.1,.9],SF:[1.3,1.1,1.4,.8,.7,.7,.5,.7,1.3,.7],PF:[1.6,.9,1,.5,.6,.4,1,1.4,1.3,.5],C:[1.9,.6,.4,.3,.6,.3,1.6,1.8,1.6,.3]};

// ---- first ratings, worked out from real season averages ------------------------------------------------
// Production first, with minutes and efficiency, then spread onto a 2K-style curve so one superstar
// is 97 or so, starters sit in the high 70s and the end of the bench is in the 60s.
function impact(s){
 const minutes=num(s.minutes),games=num(s.gamesPlayed);if(!minutes||!games)return null;
 const eff=clamp(num(s.trueShooting,.565)/.575,.78,1.2);
 const value=num(s.ppg)*(.35+.65*eff)*.95+num(s.rpg)*.5+num(s.apg)*1.05+num(s.spg)*1.7+num(s.bpg)*1.4-num(s.topg)*.9+minutes*.17;
 return value*(games>=12?1:.72+games*.0233);
}
const CURVE=[[0,98],[1,96.5],[3,95],[6,93],[12,90],[20,87.5],[35,85],[60,82],[95,79.5],[150,76.5],[210,74],[280,71.5],[360,69],[440,66.5],[520,64],[620,61]];
const curve=rank=>{for(let i=1;i<CURVE.length;i++)if(rank<=CURVE[i][0]){const [a,x]=CURVE[i-1],[b,y]=CURVE[i];return x+(y-x)*(rank-a)/(b-a);}return 60;};
export function slotFor(player){
 const s=player.stats||{},given=String(player.position||'').toUpperCase(),tall=num(s.height)||0,guardish=num(s.apg)*1.3-num(s.rpg)*.5;
 if(['PG','SG','SF','PF','C'].includes(given))return given;
 if(given==='G'||given==='UTIL')return tall&&tall>=79&&guardish<3?'SF':guardish>=3.1||(tall&&tall<=74)?'PG':'SG';
 return tall?(tall>=81||(tall===80&&num(s.rpg)>=6.5)?'PF':'SF'):num(s.rpg)>=6.5?'PF':'SF';
}
// What a player is good at, from what he actually does on the floor.
export function skillsFrom(position,overall,s={}){
 // A star scorer is not automatically a star rebounder, so the other half of the game follows his rating less closely.
 const big=position==='C'||position==='PF',tie=[1,1,1,.85,.8,.22,.22,big?.55:.4,.6,.4],shape=SHAPE[position]||SHAPE.SF,out=shape.map((v,i)=>73+(overall-73)*tie[i]+v),m=num(s.minutes),per=key=>m>=8?num(s[key])*34/max(14,m):null;
 if(m>=8&&num(s.gamesPlayed)>=3){
  const near=(i,key,usual,scale,low,high)=>{const v=per(key);if(v!==null)out[i]+=clamp((v-usual)*scale,low,high);};
  const tries=per('threeAtt')??0,hit=num(s.threePct);out[2]+=clamp((tries-4.5)*1.5,-14,6)+(tries>=1?clamp((hit-.355)*85,-9,8):-8);
  out[0]+=clamp((num(s.fgPct,.46)-(big?.53:.46))*70,-7,8);out[1]+=clamp((num(s.ftPct,.77)-.78)*45,-9,7);
  near(3,'apg',position==='PG'?6.5:3,1.1,-6,8);near(4,'apg',position==='PG'?6.5:position==='C'?2.2:3,1.7,-8,11);near(5,'spg',1,8,-7,10);near(6,'bpg',position==='C'?1.4:position==='PF'?.8:.4,7,-7,13);near(7,'rpg',position==='C'?9.5:position==='PF'?7:position==='SF'?5:3.8,1.7,-8,12);
  out[8]+=clamp((num(per('spg'))-1)*3.5+(num(per('bpg'))-(big?1:.4))*3.5,-5,8);
 }
 return out.map(v=>round(clamp(v,28,99)));
}
export const skill=(player,name)=>player.skills[SKILLS.indexOf(name)];
export function overallFrom(position,skills){const w=WEIGHT[position]||WEIGHT.SF,shape=SHAPE[position]||SHAPE.SF;let sum=0,total=0;skills.forEach((v,i)=>{sum+=(v-shape[i])*w[i];total+=w[i];});return sum/total;}
// How much of the offense runs through him.
const loadFrom=(overall,s={})=>{const m=num(s.minutes),used=num(s.fga)+num(s.fta)*.44+num(s.topg)*.6;return m>=8&&used?clamp(used*34/max(14,m)/15.5,.35,2.4):clamp(.55+(overall-68)*.034,.35,2);};
export function potentialFrom(overall,age,random){
 const room=age<=19?17:age<=20?15:age<=21?12.5:age<=22?10:age<=23?8:age<=24?6:age<=25?4.5:age<=26?3:age<=27?2:age<=28?1:0;
 return round(clamp(overall+room*(.25+random()*.95),overall,overall>=95?99:98));
}


// ---- contracts ------------------------------------------------------------------------------------------
// The most a player can earn depends on how long he has been in the league: 25%, 30% or 35% of the cap.
export const topShare=years=>years>=10?.35:years>=7?.3:.25;
export const maxPay=(player,season)=>round(capFor(season).cap*topShare(player.years)/1e4)*1e4;
export const leastPay=(player,season)=>round(capFor(season).min*(player.years>=10?2.75:player.years>=7?2.3:player.years>=4?1.95:player.years>=2?1.7:player.years===1?1.55:1)/1e4)*1e4;
// What the open market would pay, as a share of the cap. Lined up with what the league really pays:
// stars get the max, good starters 15 to 25 million, rotation players 5 to 12, the end of the bench the minimum.
const PRICE=[[68,.0125],[70,.019],[72,.031],[74,.05],[76,.075],[78,.105],[80,.14],[82,.18],[84,.225],[86,.27],[88,.31],[90,.35]];
const share=o=>{if(o<68)return 0;for(let i=1;i<PRICE.length;i++)if(o<=PRICE[i][0]){const [a,x]=PRICE[i-1],[b,y]=PRICE[i];return x+(y-x)*(o-a)/(b-a);}return .35;};
export function marketPay(player,season){
 const cap=capFor(season),o=player.overall+(player.age<=24?max(0,(player.potential-player.overall)*.32):0)-(player.age>=33?(player.age-32)*1.15:0);
 return round(clamp(cap.cap*share(o),leastPay(player,season),maxPay(player,season))/1e4)*1e4;
}
// Players still on their first deal are paid by draft slot, not by how good they turned out to be.
const firstDeal=(player,season,random)=>{const slot=clamp(round((84-player.overall)*2.1+random()*8-4),1,34);return {pay:rookiePay(slot,season-player.years),years:max(1,4-player.years),rookie:true};};
export const rookiePay=(pick,season)=>round((pick<=30?13.8e6*Math.exp(-(pick-1)*.058)+.6e6:1.45e6)*capFor(season).k/1e4)*1e4;

// Opening night starts with everyone healthy: today's injuries say nothing about October.
// ---- playing like himself ------------------------------------------------------------------------------------
// The game engine works from skills. For real players this also stores how far his actual season is from what those
// skills alone would give, so he shoots, passes and rebounds at his real rate and keeps doing so as he develops.
export const RATES={
 use:p=>.5*p.load*max(.35,(p.skills[0]+p.skills[1]+p.skills[2])/3/76)**.8,
 lose:p=>clamp(.122-(p.skills[3]-76)*.0014,.05,.2),
 foul:p=>clamp(.105+(p.skills[0]-78)*.0022,.03,.24),
 deep:p=>clamp(.4+(p.skills[2]-76)*.0135,.01,.85),
 three:p=>.352+(p.skills[2]-78)*.0036,
 two:p=>.538+(p.skills[0]-78)*.0034+(p.skills[1]-78)*.0012,
 line:p=>clamp(.775+(p.skills[1]-78)*.0055,.42,.95),
 ast:p=>.072*Math.exp((p.skills[4]-74)*.062),
 reb:p=>.17*Math.exp((p.skills[7]-74)*.034),
 stl:p=>.031*Math.exp((p.skills[5]-74)*.05),
 blk:p=>.017*Math.exp((p.skills[6]-74)*.062),
};
const RATIO=new Set(['use','ast','reb','stl','blk']);
export function rate(p,key){const base=RATES[key](p),f=p.fit?.[key];if(f===undefined)return base;return RATIO.has(key)?base*f:base+f;}
export function fitTo(p,s){
 const m=max(6,num(s.minutes)),games=max(1,num(s.gamesPlayed)),fga=num(s.fga),fta=num(s.fta),three=num(s.threeAtt),two=max(0,fga-three),plays=fga+fta/2+num(s.topg),out={};
 if(plays<=.4)return out;
 // Small samples lean on what the skills say, so nobody shoots 60% from three because he went 3 for 5.
 const lean=(made,tries,prior,weight)=>(made*games+prior*weight)/(tries*games+weight),real={use:plays/m,lose:num(s.topg)/plays,foul:fta/2/plays,deep:lean(three,fga,RATES.deep(p),25),three:lean(num(s.threes),three,RATES.three(p),70),two:lean(max(0,num(s.fgm)-num(s.threes)),two,RATES.two(p),45),line:lean(num(s.ftm),fta,RATES.line(p),30),ast:num(s.apg)/m,reb:num(s.rpg)/m,stl:(num(s.spg)*games+.7)/(m*games+24),blk:(num(s.bpg)*games+.4)/(m*games+24)};
 for(const key in real){const base=RATES[key](p),v=RATIO.has(key)?clamp(real[key]/base,.2,5):real[key]-base;out[key]=Number(v.toFixed(3));}
 return out;
}

// ---- building the league from the live NBA pool ------------------------------------------------------------
export function fromPool(pool,season=2026){
 const ranked=pool.map(row=>({row,score:impact(row.stats||{})})).filter(x=>x.score!==null).sort((a,b)=>b.score-a.score),place=new Map(ranked.map((x,i)=>[x.row.id,i])),people={};
 for(const row of pool){
  const s=row.stats||{},random=seeded('person'+row.id),rank=place.get(row.id),age=clamp(round(num(row.age??s.age,24)),18,46);
  // No NBA minutes yet: judged as the young bench player he is.
  const overall=round(rank===undefined?clamp(60+(24-age)*.9+random()*5,58,68):curve(rank)),position=slotFor(row),years=Number.isFinite(Number(s.experience))&&s.experience!==null?Number(s.experience):max(0,age-19);
  const player={id:String(row.id),name:row.name,position,team:row.team&&row.team!=='FA'?row.team:null,overall,potential:potentialFrom(overall,age,random),age,years,number:s.jersey??null,headshotUrl:row.headshotUrl||null,skills:skillsFrom(position,overall,s),load:Number(loadFrom(overall,s).toFixed(2)),height:s.height||null,fatigue:0,injury:null};
  const real=num(s.salary),left=num(s.contractYears);
  player.contract=real>0?{pay:round(real),years:clamp(left||1,1,5),real:true}:years<=3&&age<=24?firstDeal(player,season,random):{pay:marketPay(player,season),years:1+Math.floor(random()*(age>=33?2:4))};
  player.traits=traitsFor(player.id,player);player.bird=player.team?clamp(1+Math.floor(seeded('bird'+row.id)()*4),1,max(1,years+1)):0;
  const m=num(s.minutes);if(m>=6&&num(s.gamesPlayed)>=3){player.mins=Number(m.toFixed(1));player.fit=fitTo(player,s);}
  people[player.id]=player;
 }
 return people;
}

// ---- made-up people --------------------------------------------------------------------------------------------
// Draft classes are fictional. First and last names are mixed, so no class describes real prospects.
const FIRST='Malik Tyrese Jalen Darius Marcus Isaiah Elijah Caleb Xavier Andre Devin Trey Amari Jaxon Kobe Zion Micah Nasir Quentin Roman Silas Tobias Theo Omari Kendrick Dante Rashad Julian Emmett Cassius Boubacar Luka Matteo Nikola Stefan Ousmane Cheick Idris Kofi Emeka Lamar Terrence Bryce Colby Desmond Everett Felix Gideon Hakim Jabari'.split(' ');
const LAST='Okafor Whitfield Bellamy Carrington Delacroix Easterling Fontaine Garrison Hollins Ingram Jernigan Kingsley Lattimore Merriweather Nwosu Oduya Pemberton Quarles Ravenell Sheffield Tillman Underwood Vaughn Westbrooks Yarborough Abernathy Blackwood Crowder Drummond Ellington Faulkner Goodwin Hargrove Ibarra Jefferies Kovac Lindqvist Moreau Novak Petrov Ramsey Santiago Traore Diallo Weatherspoon Zimmer Ashford Birdsong Colquitt Dunmore'.split(' ');
export const madeName=random=>FIRST[Math.floor(random()*FIRST.length)]+' '+LAST[Math.floor(random()*LAST.length)];
const BUILDS={PG:['Floor general','Shot creator','Speedster'],SG:['Sharpshooter','Slasher','Two-way guard'],SF:['3-and-D wing','Point forward','Athletic wing'],PF:['Stretch four','Bruiser','Versatile big'],C:['Rim protector','Post scorer','Stretch five']};
const TILT={'Floor general':{4:6,3:3,2:-3},'Shot creator':{1:5,2:3,4:-4},Speedster:{9:7,0:4,2:-5},Sharpshooter:{2:8,1:4,0:-5},Slasher:{0:7,9:4,2:-7},'Two-way guard':{8:6,5:5,3:-4},'3-and-D wing':{2:5,8:6,3:-5},'Point forward':{4:8,3:5,2:-4},'Athletic wing':{0:6,9:6,2:-6},'Stretch four':{2:9,1:3,7:-5},Bruiser:{0:5,7:6,2:-8},'Versatile big':{8:4,4:4,2:1},'Rim protector':{6:8,8:5,1:-6},'Post scorer':{0:6,1:5,6:-5},'Stretch five':{2:14,1:4,7:-4}};
const TALL={PG:[73,77],SG:[75,79],SF:[78,81],PF:[80,83],C:[82,87]};
export function invent(id,season,random,{age,overall,potential,position}){
 const pos=position||['PG','SG','SF','PF','C'][Math.floor(random()*5)],style=BUILDS[pos][Math.floor(random()*3)],pick=list=>list[Math.floor(random()*list.length)],[lo,hi]=TALL[pos];
 const skills=skillsFrom(pos,overall).map((v,i)=>round(clamp(v+(TILT[style][i]||0)+(random()-.5)*7,25,97)));
 return {id,name:madeName(random),position:pos,style,made:true,team:null,overall:round(overall),potential:round(clamp(potential,overall,99)),age,years:0,number:Math.floor(random()*56),headshotUrl:null,skills,load:Number(clamp(.6+(overall-66)*.03+(random()-.5)*.3,.4,1.7).toFixed(2)),height:lo+Math.floor(random()*(hi-lo+1)),fatigue:0,injury:null,contract:null,traits:traitsFor(id,{age,overall}),bird:0};
}
export const feet=inches=>inches?Math.floor(inches/12)+'\''+(inches%12)+'"':'';

// ---- getting better and getting older ------------------------------------------------------------------------------
export function bump(player,change){
 const next=clamp(player.overall+change,50,99),by=next-player.overall;if(!by)return 0;
 const w=WEIGHT[player.position]||WEIGHT.SF;player.skills=player.skills.map((v,i)=>round(clamp(v+by*(w[i]>=1?1:.7),25,99)));player.overall=round(next);player.potential=max(player.potential,player.overall);return by;
}
// One summer. Young players climb toward their potential, faster with minutes; older ones fade.
export function summer(player,minutes,random){
 const before=player.overall,room=(player.potential-player.overall)*(has(player,'gymrat')?1.15:has(player,'easygoing')?.94:1);player.age++;player.years++;let change;
 if(player.age<=22)change=room*(.2+random()*.24)*(.6+min(1,minutes/28)*.6)+(random()-.35)*1.6;
 else if(player.age<=25)change=room*(.18+random()*.2)*(.6+min(1,minutes/30)*.6)+(random()-.4)*1.5;
 else if(player.age<=28)change=room*.25*random()+(random()-.42)*1.6;
 else if(player.age<=31)change=(random()-.62)*1.8;
 else if(player.age<=34)change=-.5-random()*2;
 else change=-1.2-random()*2.8;
 bump(player,round(change));if(player.age>=29)player.potential=player.overall;else if(player.age>=24)player.potential=max(player.overall,round(player.potential-(player.potential-player.overall)*.14));
 // Next year's role follows how good he is now, not how much he used to play.
 if(player.mins)player.mins=Number(clamp(player.mins*.5+clamp(12+(player.overall-68)*1.35,6,35)*.5,4,37).toFixed(1));
 player.fatigue=0;player.injury=null;return player.overall-before;
}
export const retires=(player,random)=>player.age>=43||(player.age>=39&&player.overall<78&&random()<.75)||(player.age>=36&&player.overall<71&&random()<.6)||(player.age>=33&&player.overall<66&&random()<.45);
export const healthy=player=>!player.injury||player.injury.days<=0;
export {clamp,num};
