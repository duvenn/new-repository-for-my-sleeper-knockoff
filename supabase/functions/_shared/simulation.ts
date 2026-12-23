type JsonRecord = Record<string, any>;
type Entry = { ownerId: string; playerId?: string | null; customPlayerId?: string | null; player: JsonRecord };
type GameLog = JsonRecord;
type InjuryEvent = JsonRecord;
const clamp=(n:number,min:number,max:number):number=>Math.max(min,Math.min(max,n));
const normal=(mean:number,sd:number):number=>{const u=Math.max(1e-9,Math.random()),v=Math.random();return mean+sd*Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};
const poisson=(lambda:number):number=>{if(lambda<=0)return 0;const limit=Math.exp(-lambda);let k=0,p=1;do{k++;p*=Math.random();}while(p>limit&&k<80);return k-1;};
const asNumber=(value:unknown,fallback=0):number=>Number.isFinite(Number(value))?Number(value):fallback;
function profile(player:JsonRecord):JsonRecord{
 const s=player.stats||{},ppg=asNumber(s.ppg,asNumber(player.ppg,10)),rpg=asNumber(s.rpg,4),threes=asNumber(s.threes,1.5);
 const ftm=asNumber(s.ftm,ppg*.15),fgm=asNumber(s.fgm,Math.max(0,(ppg-3*threes-ftm)/2));
 return {ppg,rpg,apg:asNumber(s.apg,2),spg:asNumber(s.spg,.8),bpg:asNumber(s.bpg,.4),topg:asNumber(s.topg,1.8),oreb:asNumber(s.oreb,rpg*.25),dreb:asNumber(s.dreb,rpg*.75),fgm,fga:asNumber(s.fga,fgm/.46),ftm,fta:asNumber(s.fta,ftm/.78),threes,threeAtt:asNumber(s.threeAtt,threes/.36),pf:asNumber(s.pf,2),tech:asNumber(s.tech,.02),flagrant:asNumber(s.flagrant,.001),minutes:asNumber(s.minutes,30),usage:clamp(asNumber(s.usage,.21),.08,.4),efficiency:clamp(asNumber(s.trueShooting??s.efficiency,.57),.35,.75),risk:clamp(asNumber(s.baseInjuryRisk??player.injuryProfile?.baseInjuryRisk,.022),.002,.12)};
}
function fantasyLine(line:JsonRecord,scoring:JsonRecord):number{
 const categories=Number(line.pts>=10)+Number(line.reb>=10)+Number(line.ast>=10)+Number(line.stl>=10)+Number(line.blk>=10);
 return line.pts*asNumber(scoring.pts,1)+line.reb*asNumber(scoring.reb,1.2)+line.oreb*asNumber(scoring.oreb,0)+line.dreb*asNumber(scoring.dreb,0)+line.ast*asNumber(scoring.ast,1.5)+line.stl*asNumber(scoring.stl,3)+line.blk*asNumber(scoring.blk,3)+line.tov*asNumber(scoring.tov,-1)+Number(categories>=2)*asNumber(scoring.doubleDouble,0)+Number(categories>=3)*asNumber(scoring.tripleDouble,0)+line.tech*asNumber(scoring.tech,-1)+line.flagrant*asNumber(scoring.flagrant,0)+line.pf*asNumber(scoring.pf,0)+line.fgm*asNumber(scoring.fgm,0)+line.fga*asNumber(scoring.fga,0)+line.fgmiss*asNumber(scoring.fgmiss,0)+line.ftm*asNumber(scoring.ftm,0)+line.ftmiss*asNumber(scoring.ftmiss,0)+line.fta*asNumber(scoring.fta,0)+line.threes*asNumber(scoring.three,0)+line.threeAtt*asNumber(scoring.threeAtt,0)+line.threeMiss*asNumber(scoring.threeMiss,0);
}
export function simulateGame(entries:Entry[],scoring:JsonRecord={},gameNumber=1):JsonRecord{
 const logs:GameLog[]=[],injuries:InjuryEvent[]=[];
 for(const entry of entries){
  const player=entry.player,b=profile(player),playerId=entry.playerId||player.id,customPlayerId=entry.customPlayerId||(player.isMyPlayer?player.id:null);
  if(player.injuryStatus==='OUT'||player.injuryStatus==='IR'){
   logs.push({ownerId:entry.ownerId,playerId:customPlayerId?null:playerId,customPlayerId,gameNumber,played:false,minutes:0,pts:0,reb:0,oreb:0,dreb:0,ast:0,stl:0,blk:0,tov:0,threes:0,threeAtt:0,threeMiss:0,fgm:0,fga:0,fgmiss:0,ftm:0,fta:0,ftmiss:0,pf:0,tech:0,flagrant:0,fantasyPoints:0,injury:{status:player.injuryStatus}});
   continue;
  }
  const minutes=clamp(normal(b.minutes,b.minutes*.13),8,42),load=minutes/Math.max(b.minutes,1),age=clamp(asNumber(player.age,26)/27,.8,1.25),recent=clamp(asNumber(player.injuryProfile?.recentMissedGames,0)/12,0,1);
  const probability=clamp(b.risk*clamp(load,.65,1.2)*age*(1+recent*.8),.005,.16),injured=Math.random()<probability,status=injured?(Math.random()<.70?'QUESTIONABLE':'OUT'):null;
  const pts=Math.max(0,Math.round(normal(b.ppg*load*(.65+.35*b.efficiency/.57)*(.88+.12*b.usage/.21),Math.max(2,b.ppg*.23))));
  const oreb=poisson(Math.max(.05,b.oreb*load)),dreb=poisson(Math.max(.1,b.dreb*load)),reb=oreb+dreb;
  const ast=poisson(Math.max(.1,b.apg*load)),stl=poisson(Math.max(.05,b.spg*load)),blk=poisson(Math.max(.05,b.bpg*load)),tov=poisson(Math.max(.1,b.topg*load));
  const threes=poisson(Math.max(.05,b.threes*load)),ftm=poisson(Math.max(.05,b.ftm*load));
  const fgm=Math.max(0,Math.round((pts-threes-ftm)/2)),fga=Math.max(fgm,poisson(Math.max(fgm,b.fga*load)));
  const fta=Math.max(ftm,poisson(Math.max(ftm,b.fta*load))),threeAtt=Math.max(threes,poisson(Math.max(threes,b.threeAtt*load)));
  const line={pts,reb,oreb,dreb,ast,stl,blk,tov,threes,threeAtt,threeMiss:threeAtt-threes,fgm,fga,fgmiss:fga-fgm,ftm,fta,ftmiss:fta-ftm,pf:poisson(Math.max(.1,b.pf*load)),tech:poisson(b.tech*load),flagrant:poisson(b.flagrant*load)};
  logs.push({ownerId:entry.ownerId,playerId:customPlayerId?null:playerId,customPlayerId,gameNumber,played:true,minutes:Number(minutes.toFixed(1)),...line,fantasyPoints:Number(fantasyLine(line,scoring).toFixed(2)),injury:status?{status,estimatedGames:status==='QUESTIONABLE'?1:3}:null});
  if(injured)injuries.push({ownerId:entry.ownerId,playerId:customPlayerId?null:playerId,customPlayerId,status,estimatedGames:status==='QUESTIONABLE'?1:3,probability:Number(probability.toFixed(4))});
 }
 return {logs,injuries,gameNumber};
}
export function simulateWeek(entries:Entry[],scoring:JsonRecord={},scoringMode='points',gamePicks:Record<string,number>={}):JsonRecord{
 const logs:GameLog[]=[],injuries:InjuryEvent[]=[];
 entries.forEach(entry=>{
  const games=Math.random()<.34?3:4;let missed=0;
  for(let gameNumber=1;gameNumber<=games;gameNumber++){
   if(missed>0){logs.push({ownerId:entry.ownerId,playerId:entry.customPlayerId?null:(entry.playerId||entry.player.id),customPlayerId:entry.customPlayerId||(entry.player.isMyPlayer?entry.player.id:null),gameNumber,played:false,minutes:0,pts:0,reb:0,oreb:0,dreb:0,ast:0,stl:0,blk:0,tov:0,threes:0,threeAtt:0,threeMiss:0,fgm:0,fga:0,fgmiss:0,ftm:0,fta:0,ftmiss:0,pf:0,tech:0,flagrant:0,fantasyPoints:0,injury:null});missed--;continue;}
   const result=simulateGame([entry],scoring,gameNumber),log=result.logs[0];logs.push(log);
   if(result.injuries.length){injuries.push(...result.injuries);missed=Math.max(0,Number(result.injuries[0].estimatedGames||1));}
  }
 });
 return {logs,injuries,scoringMode,gamePicks:{...gamePicks},createdAt:new Date().toISOString()};
}

export function calculateLockInScores(result: JsonRecord, lockedGames: Record<string, number> = {}): Record<string, number> {
  const scores: Record<string, number> = {};
  for (const log of result.logs || []) {
    const id = log.playerId || log.customPlayerId;
    if (lockedGames[id] === log.gameNumber && log.played) {
      scores[log.ownerId] = (scores[log.ownerId] || 0) + log.fantasyPoints;
    }
  }
  return scores;
}

export function scheduleMatchups(userIds: string[], week = 1): Array<{ home: string; away: string }> {
  const teams: Array<string | null> = [...userIds];
  if (teams.length < 2) return [];
  if (teams.length % 2) teams.push(null);

  const count = teams.length;
  const rotation = [...teams];
  const rounds: Array<Array<{ home: string; away: string }>> = [];

  for (let round = 0; round < count - 1; round++) {
    const pairs: Array<{ home: string; away: string }> = [];
    for (let i = 0; i < count / 2; i++) {
      let home = rotation[i];
      let away = rotation[count - 1 - i];
      if (home && away) {
        if ((round + week) % 2 === 0) [home, away] = [away, home];
        pairs.push({ home, away });
      }
    }
    rounds.push(pairs);
    rotation.splice(1, 0, rotation.pop()!);
  }
  return rounds[(Math.max(1, week) - 1) % (count - 1)];
}
