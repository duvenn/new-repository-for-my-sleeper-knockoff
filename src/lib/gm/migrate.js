// Brings a franchise from the old MyNBA engine into the new one. The old save is never changed.
import {traitsFor} from './traits.js';
import {CODES,PLAYIN_DAY,ROUNDS,confOf,nick,roundStart,seeded} from './league.js';
import {bump,marketPay,retires,rookiePay,summer} from './people.js';
import {ROSTER_MAX,playerValue} from './market.js';
import {setGoals} from './story.js';
import {VERSION,createLeague,draftClass} from './season.js';

const object=value=>value&&typeof value==='object'&&!Array.isArray(value)?value:{},clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function migrate(old,pool){
 if(!old||typeof old!=='object')return null;if(old.version===VERSION)return old;if(!CODES.includes(old.franchise))return null;
 const played=Object.values(object(old.wins)).reduce((a,b)=>a+Number(b||0),0),started=played>0||old.season!==2026||old.introSeen;if(!started)return null;
 const over=old.phase==='offseason',season=clamp(Number(old.season)||2026,2026,2100)+(over?1:0),seed='m'+Math.abs([...JSON.stringify([old.franchise,old.season,old.seasonHistory?.length,played])].reduce((h,c)=>Math.imul(h,31)+c.charCodeAt(0)|0,7)).toString(36);
 let state=createLeague(pool,old.franchise,{season:2026,seed}),random=seeded(seed);const people=Object.fromEntries(Object.entries(state.people).map(([id,p])=>[id,{...p}])),dev=object(old.playerDevelopment),moves=object(old.playerTransactions);
 // Trades you made, players you made, and the training you put in all come along.
 for(const row of pool){const p=people[row.id];if(p&&moves[row.id]?.team&&CODES.includes(moves[row.id].team)){p.team=moves[row.id].team;p.contract??={pay:marketPay(p,2026),years:2};}}
 for(const made of Array.isArray(old.createdPlayers)?old.createdPlayers:[]){const model=createLeague([{...made,team:old.franchise,stats:{...made.stats}}],old.franchise,{season:2026,seed}).people[made.id];if(model){const by=made.overall-model.overall;bump(model,by);model.potential=Math.max(model.potential,clamp(made.overall+Math.max(0,27-made.age),made.overall,99));model.created=true;model.traits??=traitsFor(model.id,model);model.team=old.franchise;people[made.id]={...model,contract:{pay:marketPay(model,2026),years:3}};}}
 for(const [id,row] of Object.entries(dev)){const p=people[id];if(p&&Number(row?.trainingSessions)>0&&p.team===old.franchise)bump(p,Math.min(6,Math.ceil(row.trainingSessions*.5)));}
 // The old engine had no draft. Years that already went by get their classes now, and everyone ages properly.
 for(let year=2026;year<season;year++){
  for(const id of Object.keys(people)){if(retires(people[id],random)){delete people[id];continue;}summer(people[id],24,random);if(people[id].contract)people[id].contract={pay:marketPay(people[id],season),years:1+Math.floor(random()*4)};}
  const order=[...CODES].map(code=>({code,v:Object.values(people).filter(p=>p.team===code).sort((a,b)=>b.overall-a.overall).slice(0,8).reduce((s,p)=>s+p.overall,0)+random()*20})).sort((a,b)=>a.v-b.v).map(x=>x.code);
  draftClass({season:year,seed}).class.slice(0,60).forEach((q,i)=>{const {prospect,mock,...p}=q;people[p.id]={...p,team:order[i%30],years:0,drafted:{season:year+1,pick:i+1,team:order[i%30]},contract:{pay:rookiePay(i+1,year+1),years:i<30?4:2,rookie:true}};});
  for(const code of CODES)for(const p of Object.values(people).filter(x=>x.team===code).sort((a,b)=>playerValue(b,year,.5)-playerValue(a,year,.5)).slice(ROSTER_MAX))p.team=null;
  const spare=Object.values(people).filter(p=>!p.team).sort((a,b)=>b.overall-a.overall);
  for(const code of [...order,...order,...order]){const have=Object.values(people).filter(p=>p.team===code).length;if(have<14&&spare.length){const p=spare.shift();p.team=code;p.contract={pay:marketPay(p,season),years:1+Math.floor(random()*2)};}}
  for(const p of spare.slice(70))delete people[p.id];
 }
 const regular=over?false:old.phase!=='playoffs',round=clamp(Number(old.day)||1,1,ROUNDS),blank=over;
 state={...state,season,first:season,people,phase:'regular',day:regular?roundStart(round):1,trust:clamp(Math.round((Number(old.gmTrust)||70)*.82),10,95),introSeen:true,oldSave:true,
  wins:blank?{}:object(old.wins),losses:blank?{}:object(old.losses),pointsFor:blank?{}:object(old.pointsFor),pointsAgainst:blank?{}:object(old.pointsAgainst),gamesSimulated:Number(old.gamesSimulated)||0,
  morale:object(old.morale),history:(Array.isArray(old.seasonHistory)?old.seasonHistory:[]).map(row=>({season:row.season,champion:row.champion||null,finalsMvp:null,mvp:null,wins:row.standings?.find(r=>r.team===old.franchise)?.wins??null,losses:row.standings?.find(r=>r.team===old.franchise)?.losses??null,franchise:old.franchise,reached:row.champion===old.franchise?4:null})).slice(0,40)};
 if(!blank)for(const row of Object.values(object(old.playerSeasonStats)))if(people[row.id]&&row.gp)state.stats[row.id]={id:row.id,team:people[row.id].team||row.team,gp:row.gp,gs:0,min:Number(row.minutes)||0,pts:row.pts||0,reb:row.reb||0,ast:row.ast||0,stl:row.stl||0,blk:row.blk||0,tov:row.tov||0,fgm:0,fga:0,threes:0,threeAtt:0,ftm:0,fta:0};
 state.draft=draftClass(state);state=setGoals(state);state.news=[{id:'moved',type:'league',season,day:state.day,mine:true,text:'Your franchise moved to the new engine. Your record, trades, training and history came with it'+(season>2026?', and the draft classes the league missed have joined':'')+'.'},...(Array.isArray(old.news)?old.news:[]).slice(0,25).map((n,i)=>({id:'old-'+i,type:n.type||'league',text:n.text,season:old.season,day:0}))].filter(n=>n.text);
 // Old playoffs had no play-in. If you were in them, they restart from your final standings.
 if(!regular&&!over){const seeds={};for(const conf of ['East','West'])seeds[conf]=CODES.filter(c=>confOf(c)===conf).sort((a,b)=>(state.wins[b]||0)-(state.wins[a]||0)||(state.pointsFor[b]||0)-(state.pointsAgainst[b]||0)-(state.pointsFor[a]||0)+(state.pointsAgainst[a]||0));Object.assign(state,{phase:'playin',day:PLAYIN_DAY,awards:{allNba:[[],[],[]],allDefense:[]},playoffs:{status:'playin',seeds,playin:[],rounds:[],roundIndex:0,champion:null,mvp:null}});state.news.unshift({id:'again',type:'playoffs',season,day:PLAYIN_DAY,mine:true,text:'The playoffs start over with the new play-in and bracket, using your final standings.'});}
 return state;
}
export {nick};
