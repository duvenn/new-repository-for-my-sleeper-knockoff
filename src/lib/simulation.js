const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const normal=(mean,sd)=>{const u=Math.max(1e-9,Math.random()),v=Math.random();return mean+sd*Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};
const poisson=lambda=>{if(lambda<=0)return 0;const limit=Math.exp(-lambda);let k=0,p=1;do{k++;p*=Math.random();}while(p>limit&&k<80);return k-1;};
const number=(v,d=0)=>Number.isFinite(Number(v))?Number(v):d;

function getProfile(player){
 const s=player.stats||{},ppg=number(s.ppg,number(player.ppg,10)),rpg=number(s.rpg,4),threes=number(s.threes,1.5);
 const ftm=number(s.ftm,ppg*.15),fgm=number(s.fgm,Math.max(0,(ppg-3*threes-ftm)/2));
 return {
  ppg,rpg,apg:number(s.apg,2),spg:number(s.spg,.8),bpg:number(s.bpg,.4),topg:number(s.topg,1.8),
  oreb:number(s.oreb,rpg*.25),dreb:number(s.dreb,rpg*.75),
  fgm,fga:number(s.fga,fgm/.46),ftm,fta:number(s.fta,ftm/.78),
  threes,threeAtt:number(s.threeAtt,threes/.36),
  pf:number(s.pf,2),tech:number(s.tech,.02),flagrant:number(s.flagrant,.001),
  minutes:number(s.minutes,30),usage:clamp(number(s.usage,.21),.08,.40),
  efficiency:clamp(number(s.trueShooting??s.efficiency,.57),.35,.75),
  risk:clamp(number(s.baseInjuryRisk??player.injuryProfile?.baseInjuryRisk,.022),.002,.12)
 };
}
function fantasyPoints(x,s){
 const cats=Number(x.pts>=10)+Number(x.reb>=10)+Number(x.ast>=10)+Number(x.stl>=10)+Number(x.blk>=10);
 return x.pts*number(s.pts,1)+x.reb*number(s.reb,1.2)+x.oreb*number(s.oreb,0)+x.dreb*number(s.dreb,0)
  +x.ast*number(s.ast,1.5)+x.stl*number(s.stl,3)+x.blk*number(s.blk,3)+x.tov*number(s.tov,-1)
  +Number(cats>=2)*number(s.doubleDouble,0)+Number(cats>=3)*number(s.tripleDouble,0)
  +x.tech*number(s.tech,-1)+x.flagrant*number(s.flagrant,0)+x.pf*number(s.pf,0)
  +x.fgm*number(s.fgm,0)+x.fga*number(s.fga,0)+x.fgmiss*number(s.fgmiss,0)
  +x.ftm*number(s.ftm,0)+x.ftmiss*number(s.ftmiss,0)+x.fta*number(s.fta,0)
  +x.threes*number(s.three,0)+x.threeAtt*number(s.threeAtt,0)+x.threeMiss*number(s.threeMiss,0);
}
export function simulateGame(entries,scoring={},gameNumber=1){
 const logs=[],injuries=[];
 for(const entry of entries){
  const p=entry.player,b=getProfile(p),playerId=entry.playerId||p.id,customPlayerId=entry.customPlayerId||(p.isMyPlayer?p.id:null);
  if(p.injuryStatus==='OUT'||p.injuryStatus==='IR'){
   logs.push({ownerId:entry.ownerId,playerId:customPlayerId?null:playerId,customPlayerId,gameNumber,played:false,minutes:0,pts:0,reb:0,oreb:0,dreb:0,ast:0,stl:0,blk:0,tov:0,threes:0,threeAtt:0,threeMiss:0,fgm:0,fga:0,fgmiss:0,ftm:0,fta:0,ftmiss:0,pf:0,tech:0,flagrant:0,fantasyPoints:0,injury:{status:p.injuryStatus}});
   continue;
  }
  const minutes=clamp(normal(b.minutes,b.minutes*.13),8,42),load=minutes/Math.max(b.minutes,1);
  const age=clamp(number(p.age,26)/27,.8,1.25),recent=clamp(number(p.injuryProfile?.recentMissedGames,0)/12,0,1);
  const probability=clamp(b.risk*clamp(load,.65,1.2)*age*(1+recent*.8),.005,.16);
  const injury=Math.random()<probability,status=injury?(Math.random()<.70?'QUESTIONABLE':'OUT'):null;
  const pts=Math.max(0,Math.round(normal(b.ppg*load*(.65+.35*b.efficiency/.57)*(.88+.12*b.usage/.21),Math.max(2,b.ppg*.23))));
  const oreb=poisson(Math.max(.05,b.oreb*load)),dreb=poisson(Math.max(.1,b.dreb*load)),reb=oreb+dreb;
  const ast=poisson(Math.max(.1,b.apg*load)),stl=poisson(Math.max(.05,b.spg*load)),blk=poisson(Math.max(.05,b.bpg*load)),tov=poisson(Math.max(.1,b.topg*load));
  const threes=poisson(Math.max(.05,b.threes*load)),ftm=poisson(Math.max(.05,b.ftm*load));
  const fgm=Math.max(0,Math.round((pts-threes-ftm)/2)),fga=Math.max(fgm,poisson(Math.max(fgm,b.fga*load)));
  const fta=Math.max(ftm,poisson(Math.max(ftm,b.fta*load))),threeAtt=Math.max(threes,poisson(Math.max(threes,b.threeAtt*load)));
  const line={pts,reb,oreb,dreb,ast,stl,blk,tov,threes,threeAtt,threeMiss:threeAtt-threes,fgm,fga,fgmiss:fga-fgm,ftm,fta,ftmiss:fta-ftm,pf:poisson(Math.max(.1,b.pf*load)),tech:poisson(b.tech*load),flagrant:poisson(b.flagrant*load)};
  logs.push({ownerId:entry.ownerId,playerId:customPlayerId?null:playerId,customPlayerId,gameNumber,played:true,minutes:Number(minutes.toFixed(1)),...line,fantasyPoints:Number(fantasyPoints(line,scoring).toFixed(2)),injury:status?{status,estimatedGames:status==='QUESTIONABLE'?1:3}:null});
  if(injury)injuries.push({ownerId:entry.ownerId,playerId:customPlayerId?null:playerId,customPlayerId,status,estimatedGames:status==='QUESTIONABLE'?1:3,probability:Number(probability.toFixed(4))});
 }
 return {logs,injuries,gameNumber};
}
export function simulateWeek(entries,scoring={},scoringMode='points',gamePicks={}){
 const logs=[],injuries=[];
 entries.forEach(entry=>{
  const games=Math.random()<.34?3:4;let missed=0;
  for(let gameNumber=1;gameNumber<=games;gameNumber++){
   if(missed>0){
    logs.push({ownerId:entry.ownerId,playerId:entry.customPlayerId?null:(entry.playerId||entry.player.id),customPlayerId:entry.customPlayerId||(entry.player.isMyPlayer?entry.player.id:null),gameNumber,played:false,minutes:0,pts:0,reb:0,oreb:0,dreb:0,ast:0,stl:0,blk:0,tov:0,threes:0,threeAtt:0,threeMiss:0,fgm:0,fga:0,fgmiss:0,ftm:0,fta:0,ftmiss:0,pf:0,tech:0,flagrant:0,fantasyPoints:0,injury:null});
    missed--;continue;
   }
   const result=simulateGame([entry],scoring,gameNumber),log=result.logs[0];
   logs.push(log);if(result.injuries.length){injuries.push(...result.injuries);missed=Math.max(0,Number(result.injuries[0].estimatedGames||1));}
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


export function simulateMatchup1000(teamAEntries,teamBEntries,scoring={},runs=1000){
 const trials=Math.max(1,Math.floor(Number(runs)||1000));
 const ownerA='simulation-home',ownerB='simulation-away';
 const entries=[
  ...teamAEntries.map(entry=>({...entry,ownerId:ownerA})),
  ...teamBEntries.map(entry=>({...entry,ownerId:ownerB}))
 ];
 let winsA=0,winsB=0,ties=0,totalA=0,totalB=0;
 const margins=[];
 for(let trial=0;trial<trials;trial++){
  const result=simulateWeek(entries,scoring,'points',{});
  let scoreA=0,scoreB=0;
  for(const log of result.logs){
   if(!log.played)continue;
   if(log.ownerId===ownerA)scoreA+=log.fantasyPoints;
   else if(log.ownerId===ownerB)scoreB+=log.fantasyPoints;
  }
  totalA+=scoreA;totalB+=scoreB;
  const margin=scoreA-scoreB;margins.push(margin);
  if(margin>0)winsA++;else if(margin<0)winsB++;else ties++;
 }
 margins.sort((a,b)=>a-b);
 const percentile=p=>margins[Math.min(margins.length-1,Math.max(0,Math.floor((margins.length-1)*p)))];
 return {
  runs:trials,
  teamAWinProbability:100*(winsA+ties*.5)/trials,
  teamBWinProbability:100*(winsB+ties*.5)/trials,
  tieProbability:100*ties/trials,
  averageTeamA:totalA/trials,
  averageTeamB:totalB/trials,
  averageMargin:(totalA-totalB)/trials,
  medianMargin:percentile(.5),
  margin10:percentile(.1),
  margin90:percentile(.9),
 };
}

export function simulateMatchupOdds(teamAEntries,teamBEntries,scoring={},runs=1000,mode='points',lockedGamesA={},lockedGamesB={},gamePicksA={},gamePicksB={}){
 const trials=Math.max(1,Math.floor(Number(runs)||1000)),ownerA='odds-home',ownerB='odds-away';
 const entries=[...teamAEntries.map(e=>({...e,ownerId:ownerA})),...teamBEntries.map(e=>({...e,ownerId:ownerB}))];
 let winsA=0,winsB=0,ties=0,totalA=0,totalB=0;
 const margins=[];
 for(let i=0;i<trials;i++){
  const week=simulateWeek(entries,scoring,'points',{});
  const pickScore=(owner,locked,picks)=>{
   const rows=week.logs.filter(x=>x.ownerId===owner&&x.played);
   if(mode==='lock_in'){
    const best={};
    rows.forEach(x=>{const id=x.playerId||x.customPlayerId;if(!best[id]||x.fantasyPoints>best[id].fantasyPoints)best[id]=x;});
    return Object.values(best).reduce((sum,x)=>sum+x.fantasyPoints,0);
   }
   if(mode==='game_pick'){
    return rows.filter(x=>Number(x.gameNumber)===Number(picks[x.playerId||x.customPlayerId]||1)).reduce((sum,x)=>sum+x.fantasyPoints,0);
   }
   return rows.reduce((sum,x)=>sum+x.fantasyPoints,0);
  };
  const a=pickScore(ownerA,lockedGamesA,gamePicksA),b=pickScore(ownerB,lockedGamesB,gamePicksB);
  totalA+=a;totalB+=b;margins.push(a-b);
  if(a>b)winsA++;else if(b>a)winsB++;else ties++;
 }
 margins.sort((a,b)=>a-b);
 const percentile=p=>margins[Math.min(margins.length-1,Math.max(0,Math.floor((margins.length-1)*p)))];
 return {runs:trials,teamAWinProbability:100*(winsA+ties*.5)/trials,teamBWinProbability:100*(winsB+ties*.5)/trials,tieProbability:100*ties/trials,averageTeamA:totalA/trials,averageTeamB:totalB/trials,averageMargin:(totalA-totalB)/trials,medianMargin:percentile(.5),margin10:percentile(.1),margin90:percentile(.9)};
}
