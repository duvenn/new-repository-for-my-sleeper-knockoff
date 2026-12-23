const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
const normal=(mean,sd)=>{const u=Math.max(1e-9,Math.random()),v=Math.random();return mean+sd*Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};
const poisson=lambda=>{if(lambda<=0)return 0;const limit=Math.exp(-lambda);let k=0,p=1;do{k++;p*=Math.random();}while(p>limit&&k<80);return k-1;};
const asNumber=(n,d=0)=>Number.isFinite(Number(n))?Number(n):d;
function profile(p){
 const s=p.stats||{};
 return {
  ppg:asNumber(s.ppg,asNumber(p.ppg,10)),rpg:asNumber(s.rpg,4),apg:asNumber(s.apg,2),
  spg:asNumber(s.spg,.8),bpg:asNumber(s.bpg,.4),topg:asNumber(s.topg,1.8),
  threes:asNumber(s.threes,asNumber(s.threeP,1.5)),minutes:asNumber(s.minutes,30),
  usage:clamp(asNumber(s.usage,.21),.08,.40),efficiency:clamp(asNumber(s.trueShooting??s.trueShootingPct,.57),.35,.75),
  risk:clamp(asNumber(s.baseInjuryRisk??p.injuryProfile?.baseInjuryRisk,.022),.002,.12),
  overall:asNumber(s.overall,70)
 };
}
function fantasyLine(x,scoring){
 const double=(Number(x.pts>=10)+Number(x.reb>=10)+Number(x.ast>=10)+Number(x.stl>=10)+Number(x.blk>=10))>=2;
 const triple=(Number(x.pts>=10)+Number(x.reb>=10)+Number(x.ast>=10)+Number(x.stl>=10)+Number(x.blk>=10))>=3;
 return x.pts*asNumber(scoring.pts,1)+x.reb*asNumber(scoring.reb,1.2)+x.ast*asNumber(scoring.ast,1.5)+x.stl*asNumber(scoring.stl,3)+x.blk*asNumber(scoring.blk,3)+x.tov*asNumber(scoring.tov,-1)+x.threes*asNumber(scoring.three,0)+Number(double)*asNumber(scoring.doubleDouble,0)+Number(triple)*asNumber(scoring.tripleDouble,0);
}
export function simulateWeek(entries,scoring={},scoringMode='points',gamePicks={}){
 const logs=[],injuries=[];
 for(const entry of entries){
  const p=entry.player,base=profile(p),playerId=entry.playerId||p.id,customPlayerId=entry.customPlayerId||(p.isMyPlayer?p.id:null);
  const games=Math.random()<.34?3:4;let injuryGames=0,injuryStatus=null;
  for(let gameNumber=1;gameNumber<=games;gameNumber++){
   const workload=clamp(base.minutes/32,.65,1.2);
   const ageFactor=clamp(asNumber(p.age,26)/27,.8,1.25);
   const recent=clamp(asNumber(p.injuryProfile?.recentMissedGames,0)/12,0,1);
   const prior=clamp(base.risk*workload*ageFactor*(1+recent*.8),.005,.16);
   const injury=Math.random()<prior;
   if(injury&&injuryGames===0&&entry.injuriesEnabled!==false){
    injuryGames=Math.random()<.70?1:(Math.random()<.72?3:7);
    injuryStatus=injuryGames===1?'QUESTIONABLE':injuryGames<=3?'OUT':'IR';
    injuries.push({ownerId:entry.ownerId,playerId:customPlayerId?null:playerId,customPlayerId,status:injuryStatus,estimatedGames:injuryGames,probability:Number(prior.toFixed(4))});
   }
   const played=injuryGames===0||gameNumber===1&&injuryGames===1?true:Math.random()>.88;
   if(!played){logs.push({ownerId:entry.ownerId,playerId:customPlayerId?null:playerId,customPlayerId,gameNumber,played:false,minutes:0,pts:0,reb:0,ast:0,stl:0,blk:0,tov:0,threes:0,fantasyPoints:0,injury:{status:injuryStatus}});continue;}
   const minutes=clamp(normal(base.minutes,base.minutes*.13),8,42);
   const minScale=minutes/Math.max(base.minutes,1);
   const usageScale=clamp(base.usage/.21,.72,1.35);
   const effScale=clamp(base.efficiency/.57,.78,1.18);
   const pts=Math.max(0,Math.round(normal(base.ppg*minScale*(.65+.35*effScale)*(.88+.12*usageScale),Math.max(2,base.ppg*.23))));
   const reb=poisson(Math.max(.1,base.rpg*minScale));
   const ast=poisson(Math.max(.1,base.apg*minScale));
   const stl=poisson(Math.max(.05,base.spg*minScale));
   const blk=poisson(Math.max(.05,base.bpg*minScale));
   const tov=poisson(Math.max(.1,base.topg*minScale));
   const threes=poisson(Math.max(.05,base.threes*minScale));
   const line={pts,reb,ast,stl,blk,tov,threes};
   logs.push({ownerId:entry.ownerId,playerId:customPlayerId?null:playerId,customPlayerId,gameNumber,played:true,minutes:Number(minutes.toFixed(1)),...line,fantasyPoints:Number(fantasyLine(line,scoring).toFixed(2)),injury:null});
  }
 }
 return {logs,injuries,scoringMode,gamePicks:{...gamePicks},createdAt:new Date().toISOString()};
}
export function calculateLockInScores(result,lockedGames={}){
 const scores={};
 for(const log of result.logs||[]){
  const id=log.playerId||log.customPlayerId;
  if(lockedGames[id]===log.gameNumber&&log.played)scores[log.ownerId]=(scores[log.ownerId]||0)+log.fantasyPoints;
 }
 return scores;
}
export function scheduleMatchups(userIds,week=1){
 let teams=[...userIds];if(teams.length<2)return [];
 if(teams.length%2)teams.push(null);
 const count=teams.length,pairs=[];
 const rotated=[teams[0],...teams.slice(1)];
 for(let i=0;i<count/2;i++){
  const home=rotated[i],away=rotated[count-1-i];
  if(home&&away)pairs.push({home,away});
 }
 const rest=[rotated[0],...rotated.slice(2),rotated[1]];
 return pairs.map((p,i)=>week%2===0?{home:p.away,away:p.home}:p);
}
