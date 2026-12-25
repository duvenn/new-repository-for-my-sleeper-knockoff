import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const headers = {
  Accept: 'application/json, text/plain, */*',
  'User-Agent': 'CourtsideFantasy/1.0 (NBA player data sync)',
  Referer: 'https://www.espn.com/nba/',
};
const END_YEAR = new Date().getUTCMonth() >= 8
  ? new Date().getUTCFullYear() + 1
  : new Date().getUTCFullYear();

type Json = Record<string, any>;
type PlayerStats = {
  gamesPlayed: number; minutes: number; ppg: number; rpg: number; oreb: number; dreb: number;
  apg: number; spg: number; bpg: number; topg: number; fgm: number; fga: number;
  threes: number; threeAtt: number; ftm: number; fta: number; pf: number;
  threePct: number; ftPct: number; trueShooting: number; usage: number; fppg: number;
  baseInjuryRisk: number; statsAvailable: boolean;
};

function number(value: unknown, fallback = 0): number {
  if (typeof value === 'string') {
    const parsed = Number.parseFloat(value.replace(/[% ,]/g, ''));
    return Number.isFinite(parsed) ? parsed : fallback;
  }
  return Number.isFinite(Number(value)) ? Number(value) : fallback;
}
function splitMadeAttempted(value: unknown): [number, number] {
  const match = String(value ?? '').match(/([0-9.]+)\s*[-/]\s*([0-9.]+)/);
  return match ? [number(match[1]), number(match[2])] : [0, 0];
}
function normalizePosition(value: unknown): string {
  const position = String(value ?? '').trim().toUpperCase();
  if (position === 'C' || position.includes('CENTER')) return 'C';
  if (position === 'PG' || position.includes('POINT GUARD')) return 'PG';
  if (position === 'SG' || position.includes('SHOOTING GUARD')) return 'SG';
  if (position === 'SF' || position.includes('SMALL FORWARD')) return 'SF';
  if (position === 'PF' || position.includes('POWER FORWARD')) return 'PF';
  if (position === 'G' || position.startsWith('G-')) return 'G';
  if (position === 'F' || position.startsWith('F-')) return 'F';
  return 'UTIL';
}
async function fetchJson(url: string, timeoutMs = 15000): Promise<Json> {
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error('ESPN request returned HTTP ' + response.status + ' for ' + new URL(url).pathname);
  const payload = await response.json();
  if (!payload || typeof payload !== 'object') throw new Error('ESPN returned an invalid JSON payload.');
  return payload as Json;
}
function allTeams(payload: Json): Json[] {
  const result: Json[] = [];
  for (const sport of payload?.sports ?? []) {
    for (const league of sport?.leagues ?? []) {
      for (const row of league?.teams ?? []) {
        const team = row?.team ?? row;
        if (team?.id) result.push(team);
      }
    }
  }
  if (!result.length) {
    for (const row of payload?.teams ?? []) {
      const team = row?.team ?? row;
      if (team?.id) result.push(team);
    }
  }
  return Array.from(new Map(result.map(team => [String(team.id), team])).values());
}
function rosterAthletes(payload: Json): Json[] {
  const result: Json[] = [];
  for (const item of payload?.athletes ?? []) {
    if (Array.isArray(item?.items)) result.push(...item.items);
    else if (item?.id) result.push(item);
  }
  return result;
}
function statMap(payload: Json): Record<string, number> {
  const result: Record<string, number> = {};
  for (const category of payload?.categories ?? payload?.statCategories ?? []) {
    const labels: unknown[] = category?.labels ?? category?.names ?? [];
    const directValues = category?.totals ?? category?.values;
    if (Array.isArray(directValues)) {
      labels.forEach((label, index) => {
        const key = String(label ?? '').trim();
        if (key) result[key] = number(directValues[index]);
      });
    }
    for (const item of category?.statistics ?? []) {
      const values = item?.stats ?? item?.values ?? item?.totals;
      if (Array.isArray(values)) {
        labels.forEach((label, index) => {
          const key = String(label ?? '').trim();
          if (key) result[key] = number(values[index]);
        });
      }
      if (Array.isArray(item?.names) && Array.isArray(item?.stats)) {
        item.names.forEach((label: unknown, index: number) => {
          const key = String(label ?? '').trim();
          if (key) result[key] = number(item.stats[index]);
        });
      }
      if (item?.name) result[String(item.name)] = number(item.value ?? item.displayValue);
    }
  }
  const statistics = payload?.statistics;
  if (statistics?.names && statistics?.values) {
    statistics.names.forEach((name: unknown, index: number) => {
      result[String(name)] = number(statistics.values[index]);
    });
  }
  if (statistics?.labels && statistics?.values) {
    statistics.labels.forEach((label: unknown, index: number) => {
      result[String(label).toUpperCase().replace(/[^A-Z0-9]/g, '')] = number(statistics.values[index]);
    });
  }
  return result;
}
function categoryValues(payload: Json | null, ...names: string[]): unknown[] {
  for (const categoryName of names) {
    const category = (payload?.categories ?? payload?.statCategories ?? [])
      .find((item: Json) => String(item?.name ?? '').toLowerCase() === categoryName.toLowerCase());
    if (!category) continue;
    if (Array.isArray(category.totals)) return category.totals;
    if (Array.isArray(category.values)) return category.values;
    if (Array.isArray(category.statistics?.[0]?.stats)) return category.statistics[0].stats;
    if (Array.isArray(category.statistics?.[0]?.values)) return category.statistics[0].values;
  }
  return [];
}

function value(map: Record<string, number>, ...names: string[]): number {
  for (const name of names) {
    if (Object.prototype.hasOwnProperty.call(map, name)) return map[name];
  }
  return 0;
}
function parseStats(payload: Json | null): PlayerStats {
  if (!payload) return {
    gamesPlayed: 0, minutes: 0, ppg: 0, rpg: 0, oreb: 0, dreb: 0, apg: 0, spg: 0,
    bpg: 0, topg: 0, fgm: 0, fga: 0, threes: 0, threeAtt: 0, ftm: 0, fta: 0,
    pf: 0, threePct: 0, ftPct: 0, trueShooting: 0, usage: 0, fppg: 0,
    baseInjuryRisk: 0.022, statsAvailable: false,
  };
  const map = statMap(payload);
  const averageLabels: string[] = (payload?.categories ?? payload?.statCategories ?? [])
    .find((category: Json) => ['averages', 'general'].includes(String(category?.name ?? '').toLowerCase()))?.labels
    ?? (payload?.categories ?? payload?.statCategories ?? [])
      .find((category: Json) => ['averages', 'general'].includes(String(category?.name ?? '').toLowerCase()))?.names
    ?? [];
  const averageValues = categoryValues(payload, 'averages', 'general');
  const splitValue = (label: string) => {
    const index = averageLabels.findIndex(value => String(value).toUpperCase() === label);
    return index >= 0 ? averageValues[index] : null;
  };
  const [fgmPair, fgaPair] = splitMadeAttempted(splitValue('FG'));
  const [threePair, threeAttPair] = splitMadeAttempted(splitValue('3PT'));
  const [ftPair, ftAttPair] = splitMadeAttempted(splitValue('FT'));
  const gamesPlayed = value(map, 'GP', 'gamesPlayed', 'avgGamesPlayed');
  const ppg = value(map, 'PTS', 'avgPoints', 'pointsPerGame');
  const rpg = value(map, 'REB', 'avgRebounds', 'reboundsPerGame');
  const oreb = value(map, 'OR', 'OREB', 'avgOffensiveRebounds');
  const dreb = value(map, 'DR', 'DREB', 'avgDefensiveRebounds');
  const apg = value(map, 'AST', 'avgAssists', 'assistsPerGame');
  const spg = value(map, 'STL', 'avgSteals', 'stealsPerGame');
  const bpg = value(map, 'BLK', 'avgBlocks', 'blocksPerGame');
  const topg = value(map, 'TO', 'TOV', 'avgTurnovers', 'turnoversPerGame');
  const minutes = value(map, 'MIN', 'avgMinutes', 'minutesPerGame');
  const fgm = fgmPair || value(map, 'avgFieldGoalsMade', 'FGM');
  const fga = fgaPair || value(map, 'avgFieldGoalsAttempted', 'FGA');
  const threes = threePair || value(map, 'avgThreePointFieldGoalsMade', '3PM');
  const threeAtt = threeAttPair || value(map, 'avgThreePointFieldGoalsAttempted', '3PA');
  const ftm = ftPair || value(map, 'avgFreeThrowsMade', 'FTM');
  const fta = ftAttPair || value(map, 'avgFreeThrowsAttempted', 'FTA');
  const pf = value(map, 'PF', 'avgFouls', 'personalFouls');
  const threePct = threeAtt > 0 ? threes / threeAtt : 0;
  const ftPct = fta > 0 ? ftm / fta : 0;
  const trueShooting = ppg > 0 && fga + fta * 0.44 > 0
    ? ppg / (2 * (fga + 0.44 * fta))
    : (value(map, 'FG%', 'fieldGoalPct') || 0) > 1
        ? (value(map, 'FG%', 'fieldGoalPct') || 0) / 100
        : (value(map, 'FG%', 'fieldGoalPct') || 0);
  const fppg = ppg + rpg * 1.2 + apg * 1.5 + spg * 3 + bpg * 3 - topg;
  const statsAvailable = gamesPlayed > 0 || ppg > 0 || rpg > 0 || apg > 0 || minutes > 0
    || fga > 0 || threeAtt > 0 || fta > 0;
  return {
    gamesPlayed, minutes, ppg, rpg, oreb, dreb, apg, spg, bpg, topg, fgm, fga,
    threes, threeAtt, ftm, fta, pf, threePct, ftPct,
    trueShooting: Math.max(0.3, Math.min(0.85, trueShooting || 0.55)),
    usage: 0.21, fppg: Math.max(0, fppg), baseInjuryRisk: 0.022, statsAvailable,
  };
}
async function mapLimit<T, R>(items: T[], limit: number, work: (item: T) => Promise<R>): Promise<R[]> {
  const output = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      output[index] = await work(items[index]);
    }
  });
  await Promise.all(workers);
  return output;
}
function injuryFromRoster(athlete: Json): string {
  const injury = athlete?.injuries?.[0];
  if (!injury) return 'Healthy';
  const status = String(injury?.status ?? injury?.type?.description ?? '').toUpperCase();
  if (status.includes('OUT')) return 'OUT';
  if (status.includes('DOUBT')) return 'DOUBTFUL';
  if (status.includes('QUESTION')) return 'QUESTIONABLE';
  if (status.includes('PROB')) return 'PROBABLE';
  if (status.includes('DAY')) return 'DAY-TO-DAY';
  return status || 'QUESTIONABLE';
}
function playerOverall(stats: PlayerStats): number {
  const score = 47 + stats.ppg * 0.55 + stats.rpg * 0.65 + stats.apg * 0.55
    + stats.spg * 0.7 + stats.bpg * 0.7 - stats.topg * 0.7;
  return Math.max(45, Math.min(99, Math.round(score)));
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Use POST.' }), {
      status: 405, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const anon = Deno.env.get('SUPABASE_ANON_KEY');
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anon || !service) throw new Error('Supabase server environment is incomplete.');
    const authorization = req.headers.get('Authorization');
    if (!authorization) throw new Error('Authorization is required.');

    const userClient = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) throw new Error('Invalid user session.');
    const body = await req.json().catch(() => ({}));
    const leagueId = body?.league_id;
    if (!leagueId) throw new Error('league_id is required.');

    const { data: league, error: leagueError } = await userClient
      .from('leagues').select('id,commissioner_id').eq('id', leagueId).single();
    if (leagueError) throw leagueError;
    if (league.commissioner_id !== user.id) {
      throw new Error('Only the commissioner may refresh this league player feed.');
    }

    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    const existingResult = await admin.from('players')
      .select('id,provider_id,espn_id,stats,overall,injury_status,injury_profile,source_updated_at')
      .eq('provider', 'espn');
    if (existingResult.error) throw existingResult.error;
    const existingByEspn = new Map((existingResult.data ?? []).map((row: Json) => [String(row.espn_id || row.provider_id), row]));

    const teamsPayload = await fetchJson('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams?limit=1000');
    const teams = allTeams(teamsPayload);
    if (teams.length < 25) {
      throw new Error('ESPN returned only ' + teams.length + ' NBA teams. No player records were changed.');
    }

    const rosterResults = await mapLimit(teams, 8, async (team: Json) => {
      try {
        const payload = await fetchJson(
          'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/' + encodeURIComponent(String(team.id)) + '/roster?season=' + END_YEAR,
        );
        return rosterAthletes(payload).map(athlete => ({ athlete, team }));
      } catch (error) {
        console.error('[sync-nba-data] roster failed for team ' + team.id + ':', error);
        return [];
      }
    });
    const rosterRows = rosterResults.flat();
    const uniqueAthletes = new Map<string, { athlete: Json; team: Json }>();
    for (const row of rosterRows) {
      const id = String(row.athlete?.id ?? '').trim();
      if (id) uniqueAthletes.set(id, row);
    }
    const athletes = Array.from(uniqueAthletes.values());
    if (athletes.length < 200) {
      throw new Error('ESPN returned only ' + athletes.length + ' unique NBA roster players. No player records were changed.');
    }

    // ESPN's by-athlete leaderboard returns hundreds of players per request.
    // Pull stat groups in bulk instead of issuing one request for every rostered athlete.
    const statsById = new Map<string, PlayerStats>();
    const rawStatsById = new Map<string, Record<string, number>>();
    const nowMs = Date.now();
    const needsStats = athletes.filter(({ athlete }) => {
      const prior = existingByEspn.get(String(athlete.id));
      const age = prior?.source_updated_at ? nowMs - new Date(prior.source_updated_at).getTime() : Infinity;
      const fresh = prior?.stats?.statsAvailable && age >= 0 && age < 6 * 60 * 60 * 1000;
      if (fresh) statsById.set(String(athlete.id), prior.stats as PlayerStats);
      return !fresh;
    });
    // ESPN's NBA by-athlete endpoint accepts the NBA leaderboard category `offensive`.
    // The other category names used previously are not valid NBA categories and return HTTP 400.
    const statGroups = ['offensive'];
    let leaderboardRequests = 0;
    for (const group of statGroups) {
      try {
        const base = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete';
        const query = 'region=us&lang=en&contentorigin=espn&season=' + END_YEAR
          + '&seasontype=2&limit=500&page=1&category=' + encodeURIComponent(group);
        const first = await fetchJson(base + '?' + query);
        if (!Array.isArray(first?.athletes)) {
          throw new Error('ESPN leaderboard response did not contain an athlete list.');
        }
        leaderboardRequests++;
        const pages = Math.max(1, Math.min(10, number(first?.pagination?.pages, 1)));
        const payloads = [first];
        if (pages > 1) {
          const more = await mapLimit(
            Array.from({ length: pages - 1 }, (_, index) => index + 2),
            3,
            page => fetchJson(base + '?' + query.replace('page=1', 'page=' + page)),
          );
          payloads.push(...more);
          leaderboardRequests += more.length;
        }
        for (const payload of payloads) {
          for (const row of payload?.athletes ?? []) {
            const id = String(row?.athlete?.id ?? row?.id ?? '').trim();
            if (!id) continue;
            const merged = rawStatsById.get(id) ?? {};
            const statRows = row?.statistics ?? row?.stats ?? row?.statistics?.items ?? [];
            if (Array.isArray(statRows)) {
              for (const statistic of statRows) {
                const statName = statistic?.name ?? statistic?.abbreviation ?? statistic?.shortDisplayName;
                if (statName) merged[String(statName)] = number(statistic.displayValue ?? statistic.value ?? statistic.displayValue);
              }
            } else if (statRows && typeof statRows === 'object') {
              for (const [key, val] of Object.entries(statRows)) merged[key] = number(val);
            }
            rawStatsById.set(id, merged);
          }
        }
        if (rawStatsById.size === 0) {
          console.warn('[sync-nba-data] ESPN leaderboard shape:', JSON.stringify({
            category: group,
            payloadKeys: Object.keys(first ?? {}),
            firstAthleteKeys: Object.keys(first?.athletes?.[0] ?? {}),
            firstAthleteSample: first?.athletes?.[0] ?? null,
          }).slice(0, 3500));
        }
      } catch (error) {
        console.warn('[sync-nba-data] leaderboard group ' + group + ' unavailable:', error);
      }
    }
    for (const [id, raw] of rawStatsById) {
      const parsed = parseStats({ statistics: { names: Object.keys(raw), values: Object.values(raw) } });
      if (parsed.statsAvailable) statsById.set(id, parsed);
    }
    const individualStats = 0;
    const leaderboardPlayers = rawStatsById.size;

    const now = new Date().toISOString();
    const rows = athletes.map(({ athlete, team }) => {
      const providerId = String(athlete.id);
      const prior = existingByEspn.get(providerId);
      const parsed = statsById.get(providerId) ?? null;
      const stats = parsed?.statsAvailable
        ? parsed
        : prior?.stats?.statsAvailable
          ? prior.stats as PlayerStats
          : parsed ?? parseStats(null);
      const status = injuryFromRoster(athlete);
      const name = String(athlete.fullName ?? athlete.displayName ?? athlete.shortName ?? '').trim();
      return {
        id: 'espn:' + providerId,
        provider: 'espn',
        provider_id: providerId,
        espn_id: providerId,
        full_name: name,
        position: normalizePosition(athlete?.position?.abbreviation ?? athlete?.position?.displayName),
        nba_team: String(athlete?.team?.abbreviation ?? team?.abbreviation ?? 'FA').toUpperCase(),
        stats: { ...stats, statsAvailable: Boolean(stats.statsAvailable) },
        overall: playerOverall(stats),
        injury_status: status,
        injury_profile: status === 'Healthy'
          ? { status: null, baseInjuryRisk: stats.baseInjuryRisk, source: 'ESPN roster' }
          : {
              status, reason: athlete?.injuries?.[0]?.shortComment ?? null,
              type: athlete?.injuries?.[0]?.type?.description ?? null,
              reportDate: athlete?.injuries?.[0]?.date ?? null,
              baseInjuryRisk: stats.baseInjuryRisk, source: 'ESPN roster',
            },
        source: 'ESPN ' + END_YEAR + ' NBA season stats and rosters',
        source_updated_at: now,
      };
    }).filter(row => row.full_name);

    if (rows.length < 200) throw new Error('The normalized ESPN player pool is too small. Existing records were left unchanged.');
    const rowsWithStats = rows.filter(row => (row.stats as Json).statsAvailable).length;
    if (rowsWithStats < 100) {
      throw new Error('ESPN returned only ' + rowsWithStats + ' players with usable season stats. No player records were changed.');
    }
    for (let i = 0; i < rows.length; i += 400) {
      const { error } = await admin.from('players').upsert(rows.slice(i, i + 400), { onConflict: 'id' });
      if (error) throw error;
    }

    return new Response(JSON.stringify({
      provider: 'ESPN public NBA teams, rosters, and season statistics',
      season: String(END_YEAR - 1) + '-' + String(END_YEAR).slice(-2),
      teams: teams.length,
      players_upserted: rows.length,
      players_with_season_stats: rowsWithStats,
      players_without_season_stats: rows.length - rowsWithStats,
      leaderboard_requests: leaderboardRequests,
      leaderboard_players: leaderboardPlayers,
      cached_player_stats: athletes.length - needsStats.length,
      updated_at: now,
    }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'NBA player sync failed.';
    console.error('[sync-nba-data]', message);
    return new Response(JSON.stringify({ error: message }), {
      status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
