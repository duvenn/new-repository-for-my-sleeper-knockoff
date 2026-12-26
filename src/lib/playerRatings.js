import { seedPlayers } from '../data/players.js';

const clamp = (value,min,max) => Math.max(min,Math.min(max,value));
const cleanName = value => String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
const TOTAL_THRESHOLDS = { ppg:100,rpg:30,apg:30,spg:10,bpg:10,topg:15,fppg:100 };

export function normalizeSeasonStats(raw = {}) {
  const stats = { ...(raw || {}) };
  const gamesPlayed = Math.max(0,Number(stats.gamesPlayed || stats.gp || 0));
  if (gamesPlayed > 0) {
    for (const [key,threshold] of Object.entries(TOTAL_THRESHOLDS)) {
      const value = Number(stats[key]);
      if (Number.isFinite(value) && value > threshold) stats[key] = Number((value / gamesPlayed).toFixed(2));
    }
  }
  stats.gamesPlayed = gamesPlayed;
  stats.statsAvailable = stats.statsAvailable === true || (stats.statsAvailable !== false && gamesPlayed > 0
    && ['ppg','rpg','apg','spg','bpg','topg'].some(key => Number.isFinite(Number(stats[key]))));
  for (const key of ['fgPct','threePct','ftPct','trueShooting']) {
    const value = Number(stats[key]);
    if (Number.isFinite(value) && value > 1 && value <= 100) stats[key] = value / 100;
  }
  if (!Number.isFinite(Number(stats.fppg)) && stats.statsAvailable) {
    stats.fppg = Number((
      Number(stats.ppg||0) + Number(stats.rpg||0)*1.2 + Number(stats.apg||0)*1.5
      + Number(stats.spg||0)*3 + Number(stats.bpg||0)*3 - Number(stats.topg||0)
    ).toFixed(2));
  }
  return stats;
}

export function calculateNBAOverall(stats = {}, position = 'G') {
  const s = normalizeSeasonStats(stats);
  if (!s.statsAvailable) return 65;
  const points = Number(s.ppg||0), rebounds = Number(s.rpg||0), assists = Number(s.apg||0);
  const steals = Number(s.spg||0), blocks = Number(s.bpg||0), turnovers = Number(s.topg||0);
  const minutes = Number(s.minutes||28);
  const fg = Number(s.fgPct||0.44), three = Number(s.threePct||0.34), ft = Number(s.ftPct||0.75);
  const frontcourt = ['C','PF','F'].includes(String(position||'').toUpperCase());
  const score = 60 + points*.48 + rebounds*(frontcourt?.63:.48) + assists*(frontcourt?.40:.53)
    + steals*2.0 + blocks*(frontcourt?2.15:1.7) - turnovers*.65
    + Math.max(0,minutes-18)*.18 + (fg-.44)*20 + (three-.34)*12 + (ft-.75)*5;
  return clamp(Math.round(score),55,99);
}

export function deriveSimulationAge(identity, overall = 65) {
  const key = String(identity || 'nba-player');
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const rating = Number(overall) || 65;
  const base = 20 + (Math.abs(hash) % 15);
  return rating >= 91 ? Math.min(base, 30) : base;
}

export function potentialForPlayer(overall,age) {
  const rating = clamp(Number(overall)||65,55,99);
  const years = Number(age);
  const upside = Number.isFinite(years)
    ? years <= 20 ? 15 : years <= 22 ? 12 : years <= 24 ? 8 : years <= 26 ? 5 : years <= 28 ? 2 : 0
    : 3;
  return clamp(Math.max(rating,rating+upside),rating,99);
}

export function normalizeNBAPlayerRecord(row = {}) {
  const name = row.name || row.full_name || 'NBA Player';
  const seed = seedPlayers.find(player => cleanName(player.name) === cleanName(name));
  const raw = normalizeSeasonStats(row.stats || {});
  const rawGames = Number(raw.gamesPlayed || 0);
  const rawSeason = Number(raw.statsSeason || 0);
  // The current-season feed cannot legitimately contain more than 82 regular-season games.
  // Some ESPN responses return career totals even when the season query is present.
  const looksLikeCareerStats = rawGames > 82 && rawSeason > 0;
  const hasCurrentStats = raw.statsAvailable === true && !looksLikeCareerStats;
  const stats = hasCurrentStats ? raw : seed
    ? { ...seed.stats, age:raw.age??null, statsAvailable:true, statsSource:'bundled current-season baseline' }
    : { ...raw, statsAvailable:false, statsSource:looksLikeCareerStats?'career totals; awaiting season split':'season stats unavailable' };
  const positionFromSource = String(row.position || row.pos || '').toUpperCase();
  const position = (!positionFromSource || ['G','F','UTIL'].includes(positionFromSource)) && seed
    ? seed.position
    : positionFromSource || 'G';
  const ageValue = Number(row.age ?? stats.age ?? seed?.age);
  const realAge = Number.isFinite(ageValue) && ageValue >= 18 && ageValue <= 50 ? ageValue : null;
  const overall = stats.statsAvailable
    ? calculateNBAOverall(stats,position)
    : looksLikeCareerStats ? clamp(Number(seed?.stats?.overall)||65,55,96)
      : clamp(Number(seed?.stats?.overall)||Number(row.overall)||65,55,96);
  const age = realAge ?? deriveSimulationAge(row.id || row.espn_id || name, overall);
  const ageSource = realAge===null ? 'SIMULATED PROFILE' : 'PLAYER BIO';
  const potential = potentialForPlayer(overall,age);
  return {
    ...row,
    id:String(row.id || row.playerId || name),
    name,
    position,
    team:row.team || row.nba_team || seed?.team || 'NBA',
    age,
    ageSource,
    potential,
    overall,
    headshotUrl:row.headshotUrl || row.headshot_url || seed?.headshotUrl || null,
    injuryStatus:row.injuryStatus || row.injury_status || 'Healthy',
    stats:{ ...stats, overall, age, ageSource, potential, statsAvailable:stats.statsAvailable === true },
    source:hasCurrentStats ? (row.source || 'ESPN current season stats') : seed ? 'Bundled player profile' : (row.source || 'Awaiting current stats'),
  };
}
