type JsonRecord = Record<string, any>;
type Entry = { ownerId: string; playerId?: string | null; customPlayerId?: string | null; player: JsonRecord };
type GameLog = JsonRecord;
type InjuryEvent = JsonRecord;

const clamp = (n: number, min: number, max: number): number => Math.max(min, Math.min(max, n));
const normal = (mean: number, sd: number): number => {
  const u = Math.max(1e-9, Math.random());
  const v = Math.random();
  return mean + sd * Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
const poisson = (lambda: number): number => {
  if (lambda <= 0) return 0;
  const limit = Math.exp(-lambda);
  let k = 0;
  let p = 1;
  do {
    k++;
    p *= Math.random();
  } while (p > limit && k < 80);
  return k - 1;
};
const asNumber = (value: unknown, fallback = 0): number =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;

function profile(player: JsonRecord): JsonRecord {
  const stats = player.stats || {};
  return {
    ppg: asNumber(stats.ppg, asNumber(player.ppg, 10)),
    rpg: asNumber(stats.rpg, 4),
    apg: asNumber(stats.apg, 2),
    spg: asNumber(stats.spg, 0.8),
    bpg: asNumber(stats.bpg, 0.4),
    topg: asNumber(stats.topg, 1.8),
    threes: asNumber(stats.threes, asNumber(stats.threeP, 1.5)),
    minutes: asNumber(stats.minutes, 30),
    usage: clamp(asNumber(stats.usage, 0.21), 0.08, 0.4),
    efficiency: clamp(asNumber(stats.trueShooting ?? stats.trueShootingPct, 0.57), 0.35, 0.75),
    risk: clamp(asNumber(stats.baseInjuryRisk ?? player.injuryProfile?.baseInjuryRisk, 0.022), 0.002, 0.12),
  };
}

function fantasyLine(line: JsonRecord, scoring: JsonRecord): number {
  const categories = Number(line.pts >= 10) + Number(line.reb >= 10) + Number(line.ast >= 10)
    + Number(line.stl >= 10) + Number(line.blk >= 10);
  return line.pts * asNumber(scoring.pts, 1)
    + line.reb * asNumber(scoring.reb, 1.2)
    + line.ast * asNumber(scoring.ast, 1.5)
    + line.stl * asNumber(scoring.stl, 3)
    + line.blk * asNumber(scoring.blk, 3)
    + line.tov * asNumber(scoring.tov, -1)
    + line.threes * asNumber(scoring.three, 0)
    + Number(categories >= 2) * asNumber(scoring.doubleDouble, 0)
    + Number(categories >= 3) * asNumber(scoring.tripleDouble, 0);
}

export function simulateGame(entries: Entry[], scoring: JsonRecord = {}, gameNumber = 1): JsonRecord {
  const logs: GameLog[] = [];
  const injuries: InjuryEvent[] = [];

  for (const entry of entries) {
    const player = entry.player;
    const base = profile(player);
    const playerId = entry.playerId || player.id;
    const customPlayerId = entry.customPlayerId || (player.isMyPlayer ? player.id : null);

    if (player.injuryStatus === 'OUT' || player.injuryStatus === 'IR') {
      logs.push({
        ownerId: entry.ownerId, playerId: customPlayerId ? null : playerId, customPlayerId,
        gameNumber, played: false, minutes: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0,
        tov: 0, threes: 0, fantasyPoints: 0, injury: { status: player.injuryStatus },
      });
      continue;
    }

    const minutes = clamp(normal(base.minutes, base.minutes * 0.13), 8, 42);
    const load = clamp(minutes / 32, 0.65, 1.2);
    const age = clamp(asNumber(player.age, 26) / 27, 0.8, 1.25);
    const recent = clamp(asNumber(player.injuryProfile?.recentMissedGames, 0) / 12, 0, 1);
    const probability = clamp(base.risk * load * age * (1 + recent * 0.8), 0.005, 0.16);
    const injured = Math.random() < probability;
    const status = injured ? (Math.random() < 0.7 ? 'QUESTIONABLE' : 'OUT') : null;
    const points = Math.max(0, Math.round(normal(
      base.ppg * (minutes / Math.max(base.minutes, 1))
        * (0.65 + 0.35 * base.efficiency / 0.57) * (0.88 + 0.12 * base.usage / 0.21),
      Math.max(2, base.ppg * 0.23),
    )));
    const line = {
      pts: points,
      reb: poisson(Math.max(0.1, base.rpg * minutes / Math.max(base.minutes, 1))),
      ast: poisson(Math.max(0.1, base.apg * minutes / Math.max(base.minutes, 1))),
      stl: poisson(Math.max(0.05, base.spg * minutes / Math.max(base.minutes, 1))),
      blk: poisson(Math.max(0.05, base.bpg * minutes / Math.max(base.minutes, 1))),
      tov: poisson(Math.max(0.1, base.topg * minutes / Math.max(base.minutes, 1))),
      threes: poisson(Math.max(0.05, base.threes * minutes / Math.max(base.minutes, 1))),
    };
    logs.push({
      ownerId: entry.ownerId, playerId: customPlayerId ? null : playerId, customPlayerId,
      gameNumber, played: true, minutes: Number(minutes.toFixed(1)), ...line,
      fantasyPoints: Number(fantasyLine(line, scoring).toFixed(2)),
      injury: status ? { status, estimatedGames: status === 'QUESTIONABLE' ? 1 : 3 } : null,
    });
    if (injured) {
      injuries.push({
        ownerId: entry.ownerId, playerId: customPlayerId ? null : playerId, customPlayerId,
        status, estimatedGames: status === 'QUESTIONABLE' ? 1 : 3,
        probability: Number(probability.toFixed(4)),
      });
    }
  }
  return { logs, injuries, gameNumber };
}

export function simulateWeek(
  entries: Entry[],
  scoring: JsonRecord = {},
  scoringMode = 'points',
  gamePicks: Record<string, number> = {},
): JsonRecord {
  const logs: GameLog[] = [];
  const injuries: InjuryEvent[] = [];

  entries.forEach((entry) => {
    const games = Math.random() < 0.34 ? 3 : 4;
    let missed = 0;
    for (let gameNumber = 1; gameNumber <= games; gameNumber++) {
      if (missed > 0) {
        const playerId = entry.playerId || entry.player.id;
        const customPlayerId = entry.customPlayerId || (entry.player.isMyPlayer ? entry.player.id : null);
        logs.push({
          ownerId: entry.ownerId, playerId: customPlayerId ? null : playerId, customPlayerId,
          gameNumber, played: false, minutes: 0, pts: 0, reb: 0, ast: 0, stl: 0, blk: 0,
          tov: 0, threes: 0, fantasyPoints: 0, injury: null,
        });
        missed--;
        continue;
      }
      const result = simulateGame([entry], scoring, gameNumber);
      const log = result.logs[0];
      logs.push(log);
      if (result.injuries.length) {
        injuries.push(...result.injuries);
        missed = Math.max(0, Number(result.injuries[0].estimatedGames || 1));
      }
    }
  });

  return { logs, injuries, scoringMode, gamePicks: { ...gamePicks }, createdAt: new Date().toISOString() };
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
