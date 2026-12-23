const clamp = (n, min, max) => Math.min(max, Math.max(min, n));
const randn = () => {
  let u = 0, v = 0;
  while (!u) u = Math.random();
  while (!v) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const sample = (mean, cv, floor = 0) => Math.max(floor, mean + randn() * Math.max(0.5, mean * cv));

export function injuryProbability(player, context = {}) {
  const s = player.stats || player;
  const base = Number(s.baseInjuryRisk ?? 0.02);
  const age = Number(player.age || 26);
  const minutes = Number(s.minutes || 30);
  const workload = Number(context.workload || minutes);
  const restDays = Number(context.restDays ?? 1);
  const recentInjury = Number(context.recentInjuryMultiplier || 1);
  const logit = Math.log(clamp(base, 0.002, 0.25) / (1 - clamp(base, 0.002, 0.25)))
    + Math.max(0, age - 27) * 0.025
    + Math.max(0, workload - 32) * 0.025
    - Math.max(0, restDays - 1) * 0.06
    + Math.log(clamp(recentInjury, 0.7, 2.5));
  return clamp(1 / (1 + Math.exp(-logit)), 0.004, 0.12);
}

export function simulatePlayerGame(player, gameNumber, scoring, context = {}) {
  const s = player.stats || player;
  if (player.injuryStatus === 'Out' || player.status === 'OUT') {
    return { gameNumber, played:false, minutes:0, pts:0, reb:0, ast:0, stl:0, blk:0, tov:0, fantasyPoints:0, injury:null };
  }
  const minutes = clamp(sample(Number(s.minutes || 30), 0.10, 8), 8, 42);
  const minuteFactor = minutes / Math.max(20, Number(s.minutes || 30));
  const usage = clamp(Number(s.usage || 0.22), 0.10, 0.42);
  const efficiency = clamp(Number(s.trueShooting || 0.58), 0.40, 0.75);
  const paceFactor = clamp(Number(context.paceFactor || 1), 0.88, 1.12);
  const roleFactor = clamp((usage / 0.22) * (0.55 + efficiency), 0.78, 1.3);
  const pts = Math.round(sample(Number(s.ppg || 10) * minuteFactor * paceFactor * roleFactor, 0.22));
  const reb = Math.round(sample(Number(s.rpg || 4) * minuteFactor * paceFactor, 0.24));
  const ast = Math.round(sample(Number(s.apg || 2) * minuteFactor * paceFactor, 0.28));
  const stl = Math.round(sample(Number(s.spg || 0.8) * minuteFactor, 0.55));
  const blk = Math.round(sample(Number(s.bpg || 0.4) * minuteFactor, 0.65));
  const tov = Math.round(sample(Number(s.topg || 1.8) * minuteFactor, 0.35));
  const f = scoring || {};
  const fantasyPoints = pts * Number(f.pts ?? 1)
    + reb * Number(f.reb ?? 1.2)
    + ast * Number(f.ast ?? 1.5)
    + stl * Number(f.stl ?? 3)
    + blk * Number(f.blk ?? 3)
    + tov * Number(f.tov ?? -1);
  const pInjury = injuryProbability(player, { workload:minutes, restDays:context.restDays, recentInjuryMultiplier:context.recentInjuryMultiplier });
  const injured = Math.random() < pInjury;
  const severity = injured ? (Math.random() < 0.72 ? 'Questionable' : 'Out') : null;
  return {
    gameNumber, played:true, minutes:Math.round(minutes), pts, reb, ast, stl, blk, tov,
    fantasyPoints:Math.round(fantasyPoints * 10) / 10,
    injury: injured ? { status:severity, estimatedGames:severity === 'Out' ? 2 + Math.floor(Math.random() * 4) : 1, probability:pInjury } : null,
  };
}

export function simulateWeek(rosters, scoring, scoringMode, gamePicks = {}) {
  const logs = [];
  const injuries = [];
  for (const entry of rosters) {
    const player = entry.player;
    if (!player) continue;
    const games = 2 + Math.floor(Math.random() * 3);
    for (let gameNumber = 1; gameNumber <= games; gameNumber++) {
      const stat = simulatePlayerGame(player, gameNumber, scoring, { paceFactor:0.96 + Math.random() * 0.08, restDays:gameNumber === 1 ? 2 : 1 });
      const log = { playerId:player.id, playerName:player.name, ownerId:entry.ownerId, position:entry.position || player.position, ...stat };
      logs.push(log);
      if (stat.injury) injuries.push({ playerId:player.id, playerName:player.name, ownerId:entry.ownerId, ...stat.injury, gameNumber });
    }
  }
  const scores = {};
  const byPlayer = new Map();
  for (const log of logs) {
    if (!byPlayer.has(log.playerId)) byPlayer.set(log.playerId, []);
    byPlayer.get(log.playerId).push(log);
  }
  for (const entry of rosters) {
    const games = byPlayer.get(entry.player?.id) || [];
    let counted = [];
    if (scoringMode === 'points') counted = games;
    if (scoringMode === 'game_pick') counted = games.filter(g => g.gameNumber === Number(gamePicks[entry.player?.id] || 0));
    if (scoringMode === 'lock_in') counted = [];
    const points = counted.reduce((sum, g) => sum + (g.played ? g.fantasyPoints : 0), 0);
    scores[entry.ownerId] = (scores[entry.ownerId] || 0) + points;
  }
  return { logs, injuries, scores, gamePicks, scoringMode, createdAt:new Date().toISOString() };
}

export function calculateLockInScores(weekResult, lockedGames = {}) {
  const scores = {};
  const logsByPlayer = new Map();
  weekResult.logs.forEach(log => {
    if (!logsByPlayer.has(log.playerId)) logsByPlayer.set(log.playerId, []);
    logsByPlayer.get(log.playerId).push(log);
  });
  for (const [playerId, gameNumber] of Object.entries(lockedGames)) {
    const game = (logsByPlayer.get(playerId) || []).find(x => x.gameNumber === Number(gameNumber));
    if (game?.played) scores[game.ownerId] = (scores[game.ownerId] || 0) + game.fantasyPoints;
  }
  return scores;
}

export function scheduleMatchups(memberIds, week) {
  if (memberIds.length < 2) return [];
  const ids = [...memberIds];
  const fixed = ids.shift();
  const rotating = ids;
  const rounds = memberIds.length % 2 ? memberIds.length : memberIds.length - 1;
  const round = (Math.max(1, week) - 1) % rounds;
  for (let i = 0; i < round; i++) rotating.unshift(rotating.pop());
  const circle = [fixed, ...rotating];
  const pairs = [];
  for (let i = 0; i < Math.floor(circle.length / 2); i++) {
    const a = circle[i], b = circle[circle.length - 1 - i];
    if (a && b) pairs.push({ home:a, away:b });
  }
  return pairs;
}