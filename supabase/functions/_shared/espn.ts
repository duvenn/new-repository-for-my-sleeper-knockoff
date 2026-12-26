// Turns ESPN's NBA feeds into Courtside rows. Pure functions, so they can be tested without a network.
// Rule for all of them: if a feed does not look right, throw. A caller then keeps the data it has.
type Row = Record<string, any>;
export const clean = (value: unknown): string => String(value ?? '').trim();
export const nameKey = (value: unknown): string => clean(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]/g, '');
const ALIASES: Record<string, string> = { GS: 'GSW', NY: 'NYK', NO: 'NOP', SA: 'SAS', UTAH: 'UTA', WSH: 'WAS' };
export const teamCode = (value: unknown): string => { const team = clean(value).toUpperCase(); return ALIASES[team] || team; };
// ESPN names a season by the year it ends.
export function seasonEndYear(now = new Date()): number { return now.getUTCMonth() >= 8 ? now.getUTCFullYear() + 1 : now.getUTCFullYear(); }
const num = (value: unknown): number | null => { const n = typeof value === 'number' ? value : Number(clean(value).replace(/[,%]/g, '') || NaN); return Number.isFinite(n) ? n : null; };
const round = (value: number, places = 2): number => Number(value.toFixed(places));

// ESPN field -> Courtside field. Every value here is a per-game average for one season.
const FIELDS: Record<string, string> = {
  gamesPlayed: 'gamesPlayed', avgMinutes: 'minutes', avgFouls: 'pf', doubleDouble: 'doubleDouble', tripleDouble: 'tripleDouble', technicalFouls: 'technicalFouls', flagrantFouls: 'flagrantFouls', avgRebounds: 'rpg',
  avgPoints: 'ppg', avgFieldGoalsMade: 'fgm', avgFieldGoalsAttempted: 'fga', fieldGoalPct: 'fgPct', avgThreePointFieldGoalsMade: 'threes', avgThreePointFieldGoalsAttempted: 'threeAtt', threePointFieldGoalPct: 'threePct',
  avgFreeThrowsMade: 'ftm', avgFreeThrowsAttempted: 'fta', freeThrowPct: 'ftPct', avgAssists: 'apg', avgTurnovers: 'topg', avgSteals: 'spg', avgBlocks: 'bpg',
};
const NEEDED = ['gamesPlayed', 'minutes', 'ppg', 'rpg', 'apg', 'spg', 'bpg', 'topg'];
export function readStatsPage(payload: Row, season: number): { pages: number; players: Map<string, Row> } {
  const names = new Map<string, string[]>((payload?.categories ?? []).filter((c: Row) => Array.isArray(c?.names)).map((c: Row) => [c.name, c.names]));
  if (!['general', 'offensive', 'defensive'].every(name => names.has(name)) || !Array.isArray(payload?.athletes)) throw new Error('ESPN changed its season stats format. Existing stats were kept.');
  const answered = num(payload?.requestedSeason?.year);
  if (answered !== null && answered !== season) throw new Error('ESPN answered for season ' + answered + ' instead of ' + season + '. Existing stats were kept.');
  const players = new Map<string, Row>();
  for (const entry of payload.athletes) {
    const id = clean(entry?.athlete?.id), stats: Row = {};
    if (!id) continue;
    for (const category of entry?.categories ?? []) {
      (names.get(category?.name) ?? []).forEach((field, i) => {
        const target = FIELDS[field], value = num(category?.values?.[i] ?? category?.totals?.[i]);
        if (target && value !== null) stats[target] = /Pct$/.test(target) ? round(value / 100, 4) : round(value);
      });
    }
    // More than 82 games can only be a career row, which is the mistake this file replaces.
    if (!NEEDED.every(key => typeof stats[key] === 'number') || stats.gamesPlayed < 1 || stats.gamesPlayed > 82) continue;
    if (stats.fga > 0) stats.trueShooting = round(stats.ppg / (2 * (stats.fga + 0.44 * (stats.fta || 0))), 4);
    stats.fppg = round(stats.ppg + stats.rpg * 1.2 + stats.apg * 1.5 + stats.spg * 3 + stats.bpg * 3 - stats.topg);
    players.set(id, { ...stats, statsAvailable: true, statsSeason: season });
  }
  return { pages: Math.max(1, num(payload?.pagination?.pages) ?? 1), players };
}
// This season once someone has played enough games to mean something, otherwise last season, clearly marked.
export const MIN_GAMES = 5;
export function chooseSeason(current: Row | undefined, previous: Row | undefined): Row | null {
  if (current && (current.gamesPlayed >= MIN_GAMES || !previous)) return current;
  if (previous) return { ...previous, ...(current ? { currentGames: current.gamesPlayed } : { currentGames: 0 }), fromLastSeason: true };
  return null;
}
// Same formula the app uses, so a stored rating and a shown rating always agree.
export function overallFor(s: Row, position: string): number {
  if (!s?.statsAvailable) return 65;
  const front = ['C', 'PF', 'F'].includes(position), v = (key: string, fallback = 0) => Number(s[key] ?? fallback);
  const score = 60 + v('ppg') * .48 + v('rpg') * (front ? .63 : .48) + v('apg') * (front ? .40 : .53) + v('spg') * 2 + v('bpg') * (front ? 2.15 : 1.7) - v('topg') * .65
    + Math.max(0, v('minutes', 28) - 18) * .18 + (v('fgPct', .44) - .44) * 20 + (v('threePct', .34) - .34) * 12 + (v('ftPct', .75) - .75) * 5;
  return Math.max(55, Math.min(99, Math.round(score)));
}
export function readTeams(payload: Row): Row[] {
  const list = (payload?.sports ?? []).flatMap((s: Row) => (s?.leagues ?? []).flatMap((l: Row) => (l?.teams ?? []).map((t: Row) => t?.team ?? t)));
  const teams = (list.length ? list : (payload?.teams ?? []).map((t: Row) => t?.team ?? t)).filter((t: Row) => t?.id && t?.abbreviation);
  if (teams.length !== 30) throw new Error('ESPN returned ' + teams.length + ' NBA teams instead of 30. Existing rosters were kept.');
  return teams;
}
export function readRoster(payload: Row, abbreviation: string): Row[] {
  const groups = Array.isArray(payload?.athletes) ? payload.athletes : [], list = groups.flatMap((g: Row) => Array.isArray(g?.items) ? g.items : [g]);
  const players = list.filter((p: Row) => p?.id && (p.displayName || p.fullName)).map((p: Row) => {
    const position = clean(p.position?.abbreviation).toUpperCase(), age = num(p.age), pay = num(p.contract?.salary), left = num(p.contract?.yearsRemaining), years = num(p.experience?.years);
    return { id: clean(p.id), name: clean(p.displayName ?? p.fullName), position: ['PG', 'SG', 'SF', 'PF', 'C', 'G', 'F'].includes(position) ? position : 'F', team: teamCode(abbreviation), jersey: clean(p.jersey) || null, height: num(p.height), age: age !== null && age >= 18 && age <= 50 ? age : null, birthDate: clean(p.dateOfBirth) || null, experience: years !== null && years >= 0 && years <= 30 ? years : null, salary: pay !== null && pay > 0 && pay < 2e8 ? Math.round(pay) : null, contractYears: left !== null && left >= 0 && left <= 6 ? Math.max(1, left) : null, headshot: clean(p.headshot?.href) || 'https://a.espncdn.com/i/headshots/nba/players/full/' + encodeURIComponent(clean(p.id)) + '.png' };
  });
  if (players.length < 10) throw new Error('ESPN returned only ' + players.length + ' players for ' + abbreviation + '. Existing rosters were kept.');
  return players;
}
export function injuryStatus(value: unknown): string {
  const s = clean(value).toLowerCase().replace(/[_\s]+/g, '-');
  if (s === 'out' || s === 'ir' || s.includes('injured-reserve')) return 'OUT';
  if (s.includes('day-to-day')) return 'DAY-TO-DAY';
  if (s.includes('suspen')) return 'SUSPENDED';
  if (['doubtful', 'questionable', 'probable'].includes(s)) return s.toUpperCase();
  if (s === 'gtd') return 'QUESTIONABLE';
  return s === 'active' || s === 'available' ? 'Healthy' : s ? s.toUpperCase().slice(0, 24) : 'QUESTIONABLE';
}
export function readInjuries(payload: Row): Map<string, Row> {
  if (payload?.status !== 'success' || !Array.isArray(payload?.injuries) || !payload.injuries.length) throw new Error('ESPN returned no injury report. Existing statuses were kept.');
  const latest = new Map<string, Row>();
  for (const team of payload.injuries) for (const item of team?.injuries ?? []) {
    // The feed has no plain athlete id; it is inside the player's own page and photo addresses.
    const athlete = item?.athlete ?? {}, links = [clean(athlete.id), ...(athlete.links ?? []).map((l: Row) => clean(l?.href)), clean(athlete.headshot?.href)];
    const id = links.map(text => /^\d+$/.test(text) ? text : text.match(/\/id\/(\d+)/)?.[1] ?? text.match(/\/full\/(\d+)\.png/)?.[1]).find(Boolean) ?? null;
    const name = clean(athlete.displayName), key = id ?? 'name:' + nameKey(name), d = item?.details ?? {};
    if (!name) continue;
    const row = { id, name, status: injuryStatus(item?.status ?? item?.type?.description), rawStatus: clean(item?.status), type: clean(d.type) || null, location: clean(d.location) || null, detail: clean(d.detail) || null, side: clean(d.side) || null, returnDate: clean(d.returnDate) || null, reportDate: clean(item?.date) || null, reason: clean(item?.shortComment) || clean(d.type) || null };
    const old = latest.get(key);
    if (!old || clean(row.reportDate) >= clean(old.reportDate)) latest.set(key, row);
  }
  if (!latest.size) throw new Error('ESPN returned an empty injury report. Existing statuses were kept.');
  return latest;
}
export function readGames(payload: Row): Row[] {
  if (!Array.isArray(payload?.events)) throw new Error('ESPN returned no scoreboard. Existing scores were kept.');
  return payload.events.map((event: Row) => {
    const sides = event?.competitions?.[0]?.competitors ?? [], side = (name: string) => sides.find((s: Row) => s?.homeAway === name) ?? {}, home = side('home'), away = side('away'), state = clean(event?.status?.type?.state);
    const record = (s: Row) => clean((s.records ?? []).find((r: Row) => r?.type === 'total' || r?.name === 'overall')?.summary) || null, score = (s: Row) => state === 'pre' ? null : num(s.score);
    return { id: clean(event?.id), starts_at: clean(event?.date), season: num(event?.season?.year), season_type: num(event?.season?.type), state: ['pre', 'in', 'post'].includes(state) ? state : 'pre', detail: clean(event?.status?.type?.shortDetail).slice(0, 60), home: teamCode(home.team?.abbreviation), away: teamCode(away.team?.abbreviation), home_score: score(home), away_score: score(away), home_record: record(home), away_record: record(away) };
  }).filter((g: Row) => g.id && g.starts_at && g.home && g.away);
}
