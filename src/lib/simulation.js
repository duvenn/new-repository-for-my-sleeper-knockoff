const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const normal=(mean,sd)=>{const u=Math.max(1e-9,Math.random()),v=Math.random();return mean+sd*Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};
const poisson=lambda=>{if(lambda<=0)return 0;const limit=Math.exp(-lambda);let k=0,p=1;do{k++;p*=Math.random();}while(p>limit&&k<80);return k-1;};
const number=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;

function getProfile(player){
 const s=player?.stats||{},ppg=Math.max(0,number(s.ppg,number(player?.ppg,10))),rpg=Math.max(0,number(s.rpg,4));
 const usage=clamp(number(s.usage,.21),.08,.40),trueShooting=clamp(number(s.trueShooting??s.true_shooting??s.efficiency,.57),.35,.78);
 const threeAtt=Math.max(0,number(s.threeAtt??s.fg3a,Math.max(.25,ppg*(usage>=.28?.16:.12))));
 const threes=Math.max(0,number(s.threes??s.fg3m,threeAtt*.36));
 const fta=Math.max(0,number(s.fta,ppg*.14)),ftm=Math.max(0,number(s.ftm,fta*.78));
 const fga=Math.max(threeAtt,number(s.fga,Math.max(threeAtt+1,ppg/(2*trueShooting)-.44*fta)));
 const targetTwoMakes=Math.max(0,(ppg-3*threes-ftm)/2);
 const threePct=clamp(number(s.threePct??s.fg3_pct??s.fg3Pct,threeAtt>0?threes/threeAtt:.36),.18,.55);
 const ftPct=clamp(number(s.ftPct??s.ft_pct,fta>0?ftm/fta:.78),.45,.98);
 const baselineFgm=Math.max(threes,number(s.fgm,targetTwoMakes+threes));
 const twoPct=clamp(number(s.twoPct??s.two_pct,(baselineFgm-threes)/Math.max(1,fga-threeAtt)),.28,.76);
 return {
  ppg,rpg,apg:Math.max(0,number(s.apg,2)),spg:Math.max(0,number(s.spg,.8)),bpg:Math.max(0,number(s.bpg,.4)),topg:Math.max(0,number(s.topg,1.8)),
  oreb:Math.max(0,number(s.oreb,rpg*.25)),dreb:Math.max(0,number(s.dreb,rpg*.75)),
  fga,fta,ftm,ftPct,threeAtt,threes,threePct,twoPct,
  pf:Math.max(0,number(s.pf??s.personal_fouls,2)),tech:Math.max(0,number(s.tech??s.technical_fouls,.02)),flagrant:Math.max(0,number(s.flagrant??s.flagrant_fouls,.001)),
  minutes:clamp(number(s.minutes??s.mpg,30),4,42),usage,trueShooting,
  fppg:Math.max(0,number(s.fppg??s.projectedFppg??s.projected_fppg,0)),
  risk:clamp(number(s.baseInjuryRisk??player?.injuryProfile?.baseInjuryRisk,.018),.001,.12)
 };
}
function sampleBinomial(trials,probability){
 const n=clamp(Math.floor(number(trials,0)),0,100);
 let made=0;for(let i=0;i<n;i++)if(Math.random()<probability)made++;
 return made;
}
function emptyGameLog(entry,gameNumber,status=null){
 const p=entry.player||{},customPlayerId=entry.customPlayerId||(p.isMyPlayer?p.id:null);
 return {ownerId:entry.ownerId,playerId:customPlayerId?null:(entry.playerId||p.id),customPlayerId,gameNumber,played:false,minutes:0,pts:0,reb:0,oreb:0,dreb:0,ast:0,stl:0,blk:0,tov:0,threes:0,threeAtt:0,threeMiss:0,fgm:0,fga:0,fgmiss:0,ftm:0,fta:0,ftmiss:0,pf:0,tech:0,flagrant:0,fantasyPoints:0,injury:status?{status}:null};
}
function fantasyPoints(x,s){
 const categories=Number(x.pts>=10)+Number(x.reb>=10)+Number(x.ast>=10)+Number(x.stl>=10)+Number(x.blk>=10);
 return x.pts*number(s.pts,1)+x.reb*number(s.reb,1.2)+x.oreb*number(s.oreb,0)+x.dreb*number(s.dreb,0)
  +x.ast*number(s.ast,1.5)+x.stl*number(s.stl,3)+x.blk*number(s.blk,3)+x.tov*number(s.tov,-1)
  +Number(categories>=2)*number(s.doubleDouble,0)+Number(categories>=3)*number(s.tripleDouble,0)
  +x.tech*number(s.tech,-1)+x.flagrant*number(s.flagrant,0)+x.pf*number(s.pf,0)
  +x.fgm*number(s.fgm,0)+x.fga*number(s.fga,0)+x.fgmiss*number(s.fgmiss,0)
  +x.ftm*number(s.ftm,0)+x.ftmiss*number(s.ftmiss,0)+x.fta*number(s.fta,0)
  +x.threes*number(s.three,0)+x.threeAtt*number(s.threeAtt,0)+x.threeMiss*number(s.threeMiss,0);
}

// Projection baseline: convert a player's expected box score into this league's
// scoring settings. A supplied fantasy-points projection is blended in only for
// the default scoring profile; custom scoring is always recalculated from stats.
const DEFAULT_SCORING={pts:1,reb:1.2,oreb:0,dreb:0,ast:1.5,stl:3,blk:3,tov:-1,doubleDouble:0,tripleDouble:0,tech:-1,flagrant:0,pf:0,fgm:0,fga:0,fgmiss:0,ftm:0,ftmiss:0,fta:0,three:0,threeAtt:0,threeMiss:0};
export function getProjectedFantasyPoints(player,scoring={}){
 const b=getProfile(player);
 const expected={pts:b.ppg,reb:b.rpg,oreb:b.oreb,dreb:b.dreb,ast:b.apg,stl:b.spg,blk:b.bpg,tov:b.topg,
  threes:b.threes,threeAtt:b.threeAtt,threeMiss:Math.max(0,b.threeAtt-b.threes),
  fgm:b.fga>0?b.fga*.46:0,fga:b.fga,fgmiss:b.fga>0?b.fga*.54:0,
  ftm:b.ftm,fta:b.fta,ftmiss:Math.max(0,b.fta-b.ftm),pf:b.pf,tech:b.tech,flagrant:b.flagrant};
 const settings={...DEFAULT_SCORING,...scoring};
 const calculated=Math.max(0,fantasyPoints(expected,settings));
 const isDefault=Object.keys(DEFAULT_SCORING).every(key=>Number(settings[key])===DEFAULT_SCORING[key]);
 const anchored=isDefault&&b.fppg>0?calculated*.35+b.fppg*.65:calculated;
 return Number(Math.max(0,anchored).toFixed(1));
}
export function rankDraftCandidates(players,scoring={},queueIds=[]){
 const queueRank=new Map(queueIds.map((id,index)=>[id,index]));
 return [...players].sort((a,b)=>{
  const aq=queueRank.has(a.id),bq=queueRank.has(b.id);
  if(aq!==bq)return aq?-1:1;
  if(aq&&bq)return queueRank.get(a.id)-queueRank.get(b.id);
  const projection=getProjectedFantasyPoints(b,scoring)-getProjectedFantasyPoints(a,scoring);
  return projection||number(b?.stats?.overall,b?.overall||0)-number(a?.stats?.overall,a?.overall||0)||String(a.name||'').localeCompare(String(b.name||''));
 });
}
export function simulateGame(entries,scoring={},gameNumber=1){
 const logs=[],injuries=[];
 for(const entry of entries){
  const p=entry.player||{},b=getProfile(p),id=entry.playerId||entry.customPlayerId||p.id;
  const injuryStatus=String(p.injuryStatus||p.injury_status||'').toUpperCase();
  // Do not generate fictional box scores for players with no verified season statistics.
  if(p.stats?.statsAvailable===false){logs.push(emptyGameLog(entry,gameNumber,'NO SEASON STATS'));continue;}
  if(['OUT','IR','INACTIVE'].includes(injuryStatus)){logs.push(emptyGameLog(entry,gameNumber,injuryStatus));continue;}
  if(injuryStatus==='DOUBTFUL'&&Math.random()<.65){logs.push(emptyGameLog(entry,gameNumber,'DOUBTFUL'));continue;}
  if(['QUESTIONABLE','DAY-TO-DAY'].includes(injuryStatus)&&Math.random()<.28){logs.push(emptyGameLog(entry,gameNumber,injuryStatus));continue;}
  const availability=['QUESTIONABLE','DAY-TO-DAY'].includes(injuryStatus)?.88:injuryStatus==='DOUBTFUL'?.72:1;
  const minutes=clamp(normal(b.minutes*availability,Math.max(2.6,b.minutes*.115)),0,44);
  if(minutes<4){logs.push(emptyGameLog(entry,gameNumber));continue;}
  const load=minutes/Math.max(b.minutes,1);
  const form=clamp(normal(1,.13),.62,1.38);
  const usageFactor=clamp(1+(b.usage-.21)*.30,.92,1.06);
  const projected=getProjectedFantasyPoints(p,scoring);
  const baseline=Math.max(.1,fantasyPoints({pts:b.ppg,reb:b.rpg,oreb:b.oreb,dreb:b.dreb,ast:b.apg,stl:b.spg,blk:b.bpg,tov:b.topg,
   threes:b.threes,threeAtt:b.threeAtt,threeMiss:Math.max(0,b.threeAtt-b.threes),fgm:b.fga*.46,fga:b.fga,fgmiss:b.fga*.54,
   ftm:b.ftm,fta:b.fta,ftmiss:Math.max(0,b.fta-b.ftm),pf:b.pf,tech:b.tech,flagrant:b.flagrant},scoring));
  const projectionScale=clamp(projected/baseline,.72,1.35);
  const rateLoad=load*form*usageFactor*projectionScale;
  const threeAtt=Math.max(0,poisson(b.threeAtt*rateLoad));
  const fga=Math.max(threeAtt,poisson(b.fga*rateLoad));
  const fta=poisson(b.fta*rateLoad);
  const threes=sampleBinomial(threeAtt,b.threePct);
  const twoMakes=sampleBinomial(Math.max(0,fga-threeAtt),b.twoPct);
  const ftm=sampleBinomial(fta,b.ftPct);
  const fgm=twoMakes+threes;
  const pts=2*twoMakes+3*threes+ftm;
  const oreb=poisson(Math.max(0,b.oreb*load*form*projectionScale)),dreb=poisson(Math.max(0,b.dreb*load*form*projectionScale)),reb=oreb+dreb;
  const ast=poisson(Math.max(0,b.apg*rateLoad)),stl=poisson(Math.max(0,b.spg*load*form*projectionScale)),blk=poisson(Math.max(0,b.bpg*load*form*projectionScale)),tov=poisson(Math.max(0,b.topg*rateLoad));
  const line={pts,reb,oreb,dreb,ast,stl,blk,tov,threes,threeAtt,threeMiss:threeAtt-threes,fgm,fga,fgmiss:fga-fgm,ftm,fta,ftmiss:fta-ftm,pf:poisson(Math.max(0,b.pf*load)),tech:poisson(b.tech*load),flagrant:poisson(b.flagrant*load)};
  const customPlayerId=entry.customPlayerId||(p.isMyPlayer?p.id:null);
  logs.push({ownerId:entry.ownerId,playerId:customPlayerId?null:id,customPlayerId,gameNumber,played:true,minutes:Number(minutes.toFixed(1)),...line,fantasyPoints:Number(fantasyPoints(line,scoring).toFixed(2)),injury:null});
  const age=clamp(number(p.age,26)/27,.8,1.25),recent=clamp(number(p.injuryProfile?.recentMissedGames,0)/12,0,1);
  const injuryProbability=clamp(b.risk*clamp(load,.65,1.2)*age*(1+recent*.65),.002,.12);
  if(Math.random()<injuryProbability){
   const status=Math.random()<.72?'QUESTIONABLE':'OUT',estimatedGames=status==='QUESTIONABLE'?1:3;
   logs[logs.length-1].injury={status,estimatedGames};
   injuries.push({ownerId:entry.ownerId,playerId:customPlayerId?null:id,customPlayerId,status,estimatedGames,probability:Number(injuryProbability.toFixed(4))});
  }
 }
 return {logs,injuries,gameNumber};
}
export function simulateWeek(entries,scoring={},scoringMode='points',gamePicks={}){
 const logs=[],injuries=[];
 entries.forEach(entry=>{
  const games=Math.random()<.34?3:4;let missed=0;
  for(let gameNumber=1;gameNumber<=games;gameNumber++){
   if(missed>0){logs.push(emptyGameLog(entry,gameNumber));missed--;continue;}
   const result=simulateGame([entry],scoring,gameNumber),log=result.logs[0];logs.push(log);
   if(result.injuries.length){injuries.push(...result.injuries);missed=Math.max(0,Number(result.injuries[0].estimatedGames||1));}
  }
 });
 return {logs,injuries,scoringMode,gamePicks:{...gamePicks},createdAt:new Date().toISOString()};
}
export function calculateLockInScores(result,lockedGames={}){
 const scores={};
 (result?.logs||[]).forEach(log=>{const id=log.playerId||log.customPlayerId;if(lockedGames[id]===log.gameNumber&&log.played)scores[log.ownerId]=(scores[log.ownerId]||0)+log.fantasyPoints;});
 return scores;
}
export function scoreGamePick(result,gamePicks={}){
 const scores={};
 (result?.logs||[]).forEach(log=>{const id=log.playerId||log.customPlayerId;if(Number(gamePicks[id])===log.gameNumber&&log.played)scores[log.ownerId]=(scores[log.ownerId]||0)+log.fantasyPoints;});
 return scores;
}
export function scheduleMatchups(userIds,week=1){
 const teams=[...userIds];if(teams.length<2)return [];
 if(teams.length%2)teams.push(null);
 const n=teams.length,rotation=[...teams],rounds=[];
 for(let round=0;round<n-1;round++){
  const pairs=[];
  for(let i=0;i<n/2;i++){let home=rotation[i],away=rotation[n-1-i];if(home&&away){if((round+week)%2===0)[home,away]=[away,home];pairs.push({home,away});}}
  rounds.push(pairs);
  rotation.splice(1,0,rotation.pop());
 }
 return rounds[(Math.max(1,week)-1)%(n-1)];
}


function getTeamProjection(entries,generatedLogs,ownerId,mode,lockedGames={},gamePicks={},existingLogs=[]){
 let total=0;
 for(const entry of entries){
  const id=entry.playerId||entry.customPlayerId||entry.player?.id;
  if(!id)continue;
  const saved=existingLogs.filter(log=>(log.playerId||log.customPlayerId)===id&&log.ownerId===ownerId);
  const logs=(saved.length?saved:generatedLogs.filter(log=>(log.playerId||log.customPlayerId)===id&&log.ownerId===ownerId)).filter(log=>log.played);
  if(mode==='lock_in'){
   const lockedGame=lockedGames[id];
   if(lockedGame!==undefined&&lockedGame!==null){
    const fixed=logs.find(log=>Number(log.gameNumber)===Number(lockedGame));
    total+=Number(fixed?.fantasyPoints||0);
   }else if(logs.length){
    total+=Math.max(...logs.map(log=>Number(log.fantasyPoints||0)));
   }
  }else if(mode==='game_pick'){
   const selected=gamePicks[id];
   const chosen=selected?logs.find(log=>Number(log.gameNumber)===Number(selected)):null;
   total+=Number((chosen||(!selected&&logs.length?logs.reduce((best,log)=>log.fantasyPoints>best.fantasyPoints?log:best):null))?.fantasyPoints||0);
  }else{
   total+=logs.reduce((sum,log)=>sum+Number(log.fantasyPoints||0),0);
  }
 }
 return total;
}
export function simulateMatchupOdds(teamAEntries,teamBEntries,scoring={},runs=1000,mode='points',lockedGamesA={},lockedGamesB={},gamePicksA={},gamePicksB={},existingLogs=[]){
 const trials=Math.max(1,Math.floor(Number(runs)||1000)),ownerA='odds-home',ownerB='odds-away';
 const entries=[...teamAEntries.map(entry=>({...entry,ownerId:ownerA})),...teamBEntries.map(entry=>({...entry,ownerId:ownerB}))];
 const teamAOwners=new Set(teamAEntries.map(entry=>entry.ownerId)),teamBOwners=new Set(teamBEntries.map(entry=>entry.ownerId));
 const mappedExisting=existingLogs.map(log=>({...log,ownerId:teamAOwners.has(log.ownerId)?ownerA:teamBOwners.has(log.ownerId)?ownerB:log.ownerId}));
 let winsA=0,winsB=0,ties=0,totalA=0,totalB=0;const margins=[];
 for(let i=0;i<trials;i++){
  const week=simulateWeek(entries,scoring,'points',{});
  const scoreA=getTeamProjection(teamAEntries,week.logs,ownerA,mode,lockedGamesA,gamePicksA,mappedExisting);
  const scoreB=getTeamProjection(teamBEntries,week.logs,ownerB,mode,lockedGamesB,gamePicksB,mappedExisting);
  totalA+=scoreA;totalB+=scoreB;margins.push(scoreA-scoreB);
  if(scoreA>scoreB)winsA++;else if(scoreB>scoreA)winsB++;else ties++;
 }
 margins.sort((x,y)=>x-y);
 const percentile=p=>margins[Math.min(margins.length-1,Math.max(0,Math.floor((margins.length-1)*p)))];
 return {runs:trials,teamAWinProbability:100*(winsA+ties*.5)/trials,teamBWinProbability:100*(winsB+ties*.5)/trials,tieProbability:100*ties/trials,averageTeamA:totalA/trials,averageTeamB:totalB/trials,averageMargin:(totalA-totalB)/trials,medianMargin:percentile(.5),margin10:percentile(.1),margin90:percentile(.9)};
}
export function simulateMatchup1000(teamAEntries,teamBEntries,scoring={},runs=1000){
 return simulateMatchupOdds(teamAEntries,teamBEntries,scoring,runs,'points');
}
