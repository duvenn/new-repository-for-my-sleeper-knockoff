type JsonRecord = Record<string, any>;
type Entry = { ownerId: string; playerId?: string | null; customPlayerId?: string | null; player: JsonRecord };
type GameLog = JsonRecord;
type InjuryEvent = JsonRecord;
const clamp=(n:number,min:number,max:number):number=>Math.max(min,Math.min(max,n));
const normal=(mean:number,sd:number):number=>{const u=Math.max(1e-9,Math.random()),v=Math.random();return mean+sd*Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v);};
const poisson=(lambda:number):number=>{if(lambda<=0)return 0;const limit=Math.exp(-lambda);let k=0,p=1;do{k++;p*=Math.random();}while(p>limit&&k<80);return k-1;};
const asNumber=(value:unknown,fallback=0):number=>Number.isFinite(Number(value))?Number(value):fallback;
function profile(player:JsonRecord):JsonRecord{
 const s=player.stats||{},ppg=Math.max(0,asNumber(s.ppg,asNumber(player.ppg,10))),rpg=Math.max(0,asNumber(s.rpg,4));
 const usage=clamp(asNumber(s.usage,.21),.08,.40),trueShooting=clamp(asNumber(s.trueShooting??s.true_shooting??s.efficiency,.57),.35,.78);
 const threeAtt=Math.max(0,asNumber(s.threeAtt??s.fg3a,Math.max(.25,ppg*(usage>=.28?.16:.12))));
 const threes=Math.max(0,asNumber(s.threes??s.fg3m,threeAtt*.36));
 const fta=Math.max(0,asNumber(s.fta,ppg*.14)),ftm=Math.max(0,asNumber(s.ftm,fta*.78));
 const fga=Math.max(threeAtt,asNumber(s.fga,Math.max(threeAtt+1,ppg/(2*trueShooting)-.44*fta)));
 const targetTwoMakes=Math.max(0,(ppg-3*threes-ftm)/2);
 const threePct=clamp(asNumber(s.threePct??s.fg3_pct??s.fg3Pct,threeAtt>0?threes/threeAtt:.36),.18,.55);
 const ftPct=clamp(asNumber(s.ftPct??s.ft_pct,fta>0?ftm/fta:.78),.45,.98);
 const baselineFgm=Math.max(threes,asNumber(s.fgm,targetTwoMakes+threes));
 const twoPct=clamp(asNumber(s.twoPct??s.two_pct,(baselineFgm-threes)/Math.max(1,fga-threeAtt)),.28,.76);
 return {ppg,rpg,apg:Math.max(0,asNumber(s.apg,2)),spg:Math.max(0,asNumber(s.spg,.8)),bpg:Math.max(0,asNumber(s.bpg,.4)),topg:Math.max(0,asNumber(s.topg,1.8)),
  oreb:Math.max(0,asNumber(s.oreb,rpg*.25)),dreb:Math.max(0,asNumber(s.dreb,rpg*.75)),fga,fta,ftm,ftPct,threeAtt,threes,threePct,twoPct,
  pf:Math.max(0,asNumber(s.pf??s.personal_fouls,2)),tech:Math.max(0,asNumber(s.tech??s.technical_fouls,.02)),flagrant:Math.max(0,asNumber(s.flagrant??s.flagrant_fouls,.001)),
  minutes:clamp(asNumber(s.minutes??s.mpg,30),4,42),usage,trueShooting,
  fppg:Math.max(0,asNumber(s.fppg??s.projectedFppg??s.projected_fppg,0)),
  risk:clamp(asNumber(s.baseInjuryRisk??player.injuryProfile?.baseInjuryRisk,.018),.001,.12)};
}
function sampleBinomial(trials:number,probability:number):number{
 const n=clamp(Math.floor(asNumber(trials,0)),0,100);let made=0;
 for(let i=0;i<n;i++)if(Math.random()<probability)made++;
 return made;
}
function emptyGameLog(entry:Entry,gameNumber:number,status:string|null=null):GameLog{
 const player=entry.player||{},customPlayerId=entry.customPlayerId||(player.isMyPlayer?player.id:null);
 return {ownerId:entry.ownerId,playerId:customPlayerId?null:(entry.playerId||player.id),customPlayerId,gameNumber,played:false,minutes:0,pts:0,reb:0,oreb:0,dreb:0,ast:0,stl:0,blk:0,tov:0,threes:0,threeAtt:0,threeMiss:0,fgm:0,fga:0,fgmiss:0,ftm:0,fta:0,ftmiss:0,pf:0,tech:0,flagrant:0,fantasyPoints:0,injury:status?{status}:null};
}
function fantasyLine(line:JsonRecord,scoring:JsonRecord):number{
 const categories=Number(line.pts>=10)+Number(line.reb>=10)+Number(line.ast>=10)+Number(line.stl>=10)+Number(line.blk>=10);
 return line.pts*asNumber(scoring.pts,1)+line.reb*asNumber(scoring.reb,1.2)+line.oreb*asNumber(scoring.oreb,0)+line.dreb*asNumber(scoring.dreb,0)+line.ast*asNumber(scoring.ast,1.5)+line.stl*asNumber(scoring.stl,3)+line.blk*asNumber(scoring.blk,3)+line.tov*asNumber(scoring.tov,-1)+Number(categories>=2)*asNumber(scoring.doubleDouble,0)+Number(categories>=3)*asNumber(scoring.tripleDouble,0)+line.tech*asNumber(scoring.tech,-1)+line.flagrant*asNumber(scoring.flagrant,0)+line.pf*asNumber(scoring.pf,0)+line.fgm*asNumber(scoring.fgm,0)+line.fga*asNumber(scoring.fga,0)+line.fgmiss*asNumber(scoring.fgmiss,0)+line.ftm*asNumber(scoring.ftm,0)+line.ftmiss*asNumber(scoring.ftmiss,0)+line.fta*asNumber(scoring.fta,0)+line.threes*asNumber(scoring.three,0)+line.threeAtt*asNumber(scoring.threeAtt,0)+line.threeMiss*asNumber(scoring.threeMiss,0);
}
const DEFAULT_SCORING:JsonRecord={pts:1,reb:1.2,oreb:0,dreb:0,ast:1.5,stl:3,blk:3,tov:-1,doubleDouble:0,tripleDouble:0,tech:-1,flagrant:0,pf:0,fgm:0,fga:0,fgmiss:0,ftm:0,ftmiss:0,fta:0,three:0,threeAtt:0,threeMiss:0};
function projectedFantasyPoints(player:JsonRecord,scoring:JsonRecord={}):number{
 const b=profile(player);
 const expected={pts:b.ppg,reb:b.rpg,oreb:b.oreb,dreb:b.dreb,ast:b.apg,stl:b.spg,blk:b.bpg,tov:b.topg,
  threes:b.threes,threeAtt:b.threeAtt,threeMiss:Math.max(0,b.threeAtt-b.threes),
  fgm:b.fga>0?b.fga*.46:0,fga:b.fga,fgmiss:b.fga>0?b.fga*.54:0,
  ftm:b.ftm,fta:b.fta,ftmiss:Math.max(0,b.fta-b.ftm),pf:b.pf,tech:b.tech,flagrant:b.flagrant};
 const settings={...DEFAULT_SCORING,...scoring};
 const calculated=Math.max(0,fantasyLine(expected,settings));
 const isDefault=Object.keys(DEFAULT_SCORING).every(key=>Number(settings[key])===DEFAULT_SCORING[key]);
 const anchored=isDefault&&b.fppg>0?calculated*.35+b.fppg*.65:calculated;
 return Math.max(0,anchored);
}
export function simulateGame(entries:Entry[],scoring:JsonRecord={},gameNumber=1):JsonRecord{
 const logs:GameLog[]=[],injuries:InjuryEvent[]=[];
 for(const entry of entries){
  const player=entry.player||{},b=profile(player),id=entry.playerId||entry.customPlayerId||player.id;
  const injuryStatus=String(player.injuryStatus||player.injury_status||'').toUpperCase();
  if(player.stats?.statsAvailable===false){logs.push(emptyGameLog(entry,gameNumber,'NO SEASON STATS'));continue;}
  if(['OUT','IR','INACTIVE'].includes(injuryStatus)){logs.push(emptyGameLog(entry,gameNumber,injuryStatus));continue;}
  if(injuryStatus==='DOUBTFUL'&&Math.random()<.65){logs.push(emptyGameLog(entry,gameNumber,'DOUBTFUL'));continue;}
  if(['QUESTIONABLE','DAY-TO-DAY'].includes(injuryStatus)&&Math.random()<.28){logs.push(emptyGameLog(entry,gameNumber,injuryStatus));continue;}
  const availability=['QUESTIONABLE','DAY-TO-DAY'].includes(injuryStatus)?.88:injuryStatus==='DOUBTFUL'?.72:1;
  const minutes=clamp(normal(b.minutes*availability,Math.max(2.6,b.minutes*.115)),0,44);
  if(minutes<4){logs.push(emptyGameLog(entry,gameNumber));continue;}
  const load=minutes/Math.max(b.minutes,1),form=clamp(normal(1,.13),.62,1.38),usageFactor=clamp(1+(b.usage-.21)*.30,.92,1.06);
  const projected=projectedFantasyPoints(player,scoring);
  const expected={pts:b.ppg,reb:b.rpg,oreb:b.oreb,dreb:b.dreb,ast:b.apg,stl:b.spg,blk:b.bpg,tov:b.topg,
   threes:b.threes,threeAtt:b.threeAtt,threeMiss:Math.max(0,b.threeAtt-b.threes),fgm:b.fga*.46,fga:b.fga,fgmiss:b.fga*.54,
   ftm:b.ftm,fta:b.fta,ftmiss:Math.max(0,b.fta-b.ftm),pf:b.pf,tech:b.tech,flagrant:b.flagrant};
  const baseline=Math.max(.1,fantasyLine(expected,scoring));
  const projectionScale=clamp(projected/baseline,.72,1.35);
  const rateLoad=load*form*usageFactor*projectionScale;
  const threeAtt=Math.max(0,poisson(b.threeAtt*rateLoad)),fga=Math.max(threeAtt,poisson(b.fga*rateLoad)),fta=poisson(b.fta*rateLoad);
  const threes=sampleBinomial(threeAtt,b.threePct),twoMakes=sampleBinomial(Math.max(0,fga-threeAtt),b.twoPct),ftm=sampleBinomial(fta,b.ftPct);
  const fgm=twoMakes+threes,pts=2*twoMakes+3*threes+ftm;
  const oreb=poisson(Math.max(0,b.oreb*load*form*projectionScale)),dreb=poisson(Math.max(0,b.dreb*load*form*projectionScale)),reb=oreb+dreb;
  const ast=poisson(Math.max(0,b.apg*rateLoad)),stl=poisson(Math.max(0,b.spg*load*form*projectionScale)),blk=poisson(Math.max(0,b.bpg*load*form*projectionScale)),tov=poisson(Math.max(0,b.topg*rateLoad));
  const line={pts,reb,oreb,dreb,ast,stl,blk,tov,threes,threeAtt,threeMiss:threeAtt-threes,fgm,fga,fgmiss:fga-fgm,ftm,fta,ftmiss:fta-ftm,pf:poisson(Math.max(0,b.pf*load)),tech:poisson(b.tech*load),flagrant:poisson(b.flagrant*load)};
  const customPlayerId=entry.customPlayerId||(player.isMyPlayer?player.id:null);
  logs.push({ownerId:entry.ownerId,playerId:customPlayerId?null:id,customPlayerId,gameNumber,played:true,minutes:Number(minutes.toFixed(1)),...line,fantasyPoints:Number(fantasyLine(line,scoring).toFixed(2)),injury:null});
  const age=clamp(asNumber(player.age,26)/27,.8,1.25),recent=clamp(asNumber(player.injuryProfile?.recentMissedGames,0)/12,0,1);
  const injuryProbability=clamp(b.risk*clamp(load,.65,1.2)*age*(1+recent*.65),.002,.12);
  if(Math.random()<injuryProbability){
   const status=Math.random()<.72?'QUESTIONABLE':'OUT',estimatedGames=status==='QUESTIONABLE'?1:3;
   logs[logs.length-1].injury={status,estimatedGames};
   injuries.push({ownerId:entry.ownerId,playerId:customPlayerId?null:id,customPlayerId,status,estimatedGames,probability:Number(injuryProbability.toFixed(4))});
  }
 }
 return {logs,injuries,gameNumber};
}
export function simulateWeek(entries:Entry[],scoring:JsonRecord={},scoringMode='points',gamePicks:Record<string,number>={}):JsonRecord{
 const logs:GameLog[]=[],injuries:InjuryEvent[]=[];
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
