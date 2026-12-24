const defaultId = () => globalThis.crypto?.randomUUID?.()
  ?? ('playoff-' + Date.now() + '-' + Math.random().toString(36).slice(2));

const seedSource = seed => ({ type: 'seed', seed });
const winnerSource = gameId => ({ type: 'winner', gameId });

function makeGame(homeSource, awaySource, seedsByNumber, idFactory) {
  return {
    id: idFactory(),
    homeSource,
    awaySource,
    homeUserId: homeSource.type === 'seed' ? seedsByNumber.get(homeSource.seed)?.userId ?? null : null,
    awayUserId: awaySource.type === 'seed' ? seedsByNumber.get(awaySource.seed)?.userId ?? null : null,
    status: homeSource.type === 'seed' && awaySource.type === 'seed' ? 'ready' : 'waiting',
    homeWins: 0,
    awayWins: 0,
    games: [],
    winnerId: null,
  };
}

export function createPlayoffBracket(rankedTeams, playoffTeams = 4, idFactory = defaultId) {
  const count = Number(playoffTeams);
  if (![2, 4, 6, 8].includes(count)) throw new Error('Playoffs support 2, 4, 6, or 8 teams.');
  if (!Array.isArray(rankedTeams) || rankedTeams.length < count) {
    throw new Error('Not enough managers to fill the playoff bracket.');
  }
  const seeds = rankedTeams.slice(0, count).map((team, index) => ({
    seed: index + 1,
    userId: team.userId,
    teamName: team.teamName,
    displayName: team.displayName,
    wins: Number(team.wins || 0),
    losses: Number(team.losses || 0),
    pointsFor: Number(team.pointsFor || 0),
    pointsAgainst: Number(team.pointsAgainst || 0),
  }));
  const seedsByNumber = new Map(seeds.map(team => [team.seed, team]));
  const rounds = [];
  const addRound = (name, pairs) => {
    const games = pairs.map(([home, away]) => makeGame(home, away, seedsByNumber, idFactory));
    rounds.push({ id: idFactory(), name, games });
    return games;
  };
  const s = seedSource;
  const w = game => winnerSource(game.id);

  if (count === 2) {
    addRound('Finals', [[s(1), s(2)]]);
  } else if (count === 4) {
    const semi = addRound('Semifinals', [[s(1), s(4)], [s(2), s(3)]]);
    addRound('Finals', [[w(semi[0]), w(semi[1])]]);
  } else if (count === 6) {
    const quarter = addRound('Quarterfinals', [[s(3), s(6)], [s(4), s(5)]]);
    const semi = addRound('Semifinals', [[s(1), w(quarter[1])], [s(2), w(quarter[0])]]);
    addRound('Finals', [[w(semi[0]), w(semi[1])]]);
  } else {
    const quarter = addRound('Quarterfinals', [[s(1), s(8)], [s(4), s(5)], [s(2), s(7)], [s(3), s(6)]]);
    const semi = addRound('Semifinals', [[w(quarter[0]), w(quarter[1])], [w(quarter[2]), w(quarter[3])]]);
    addRound('Finals', [[w(semi[0]), w(semi[1])]]);
  }

  const bracket = {
    id: idFactory(),
    status: 'active',
    startedAt: new Date().toISOString(),
    bestOf: 3,
    playoffTeams: count,
    seeds,
    rounds,
    championId: null,
  };
  advancePlayoffBracket(bracket);
  return bracket;
}

export function advancePlayoffBracket(bracket) {
  if (!bracket || !Array.isArray(bracket.rounds) || !bracket.rounds.length) return bracket;
  const resolve = source => {
    if (!source) return null;
    if (source.type === 'seed') return bracket.seeds.find(team => team.seed === Number(source.seed))?.userId ?? null;
    if (source.type === 'winner') {
      return bracket.rounds.flatMap(round => round.games)
        .find(game => game.id === source.gameId)?.winnerId ?? null;
    }
    return null;
  };
  for (const round of bracket.rounds) {
    for (const game of round.games) {
      if (game.winnerId) {
        game.status = 'complete';
        continue;
      }
      game.homeUserId = resolve(game.homeSource);
      game.awayUserId = resolve(game.awaySource);
      game.status = game.homeUserId && game.awayUserId ? 'ready' : 'waiting';
    }
  }
  const finalRound = bracket.rounds[bracket.rounds.length - 1];
  if (finalRound.games.length && finalRound.games.every(game => game.winnerId)) {
    bracket.status = 'complete';
    bracket.championId = finalRound.games[0].winnerId;
    bracket.completedAt ||= new Date().toISOString();
  }
  return bracket;
}

export function recordPlayoffGame(bracket, gameId, homeScore, awayScore, summary = {}) {
  if (!bracket || bracket.status !== 'active') throw new Error('This playoff bracket is not active.');
  const game = bracket.rounds.flatMap(round => round.games).find(item => item.id === gameId);
  if (!game || game.status !== 'ready' || game.winnerId) throw new Error('This playoff series is not ready for another game.');
  const home = Number(homeScore);
  const away = Number(awayScore);
  if (!Number.isFinite(home) || !Number.isFinite(away) || home < 0 || away < 0) {
    throw new Error('The simulated playoff score is invalid.');
  }
  if (home === away) throw new Error('A playoff game cannot end tied. Simulate overtime.');
  const gameNumber = game.games.length + 1;
  const result = {
    gameNumber,
    homeScore: Number(home.toFixed(2)),
    awayScore: Number(away.toFixed(2)),
    winnerId: home > away ? game.homeUserId : game.awayUserId,
    createdAt: new Date().toISOString(),
    ...summary,
  };
  game.games.push(result);
  if (home > away) game.homeWins += 1;
  else game.awayWins += 1;
  const winsNeeded = Math.ceil(Number(bracket.bestOf || 3) / 2);
  if (game.homeWins >= winsNeeded) game.winnerId = game.homeUserId;
  else if (game.awayWins >= winsNeeded) game.winnerId = game.awayUserId;
  if (game.winnerId) game.status = 'complete';
  advancePlayoffBracket(bracket);
  return bracket;
}
