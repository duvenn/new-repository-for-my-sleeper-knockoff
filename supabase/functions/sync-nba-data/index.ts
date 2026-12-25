import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
type Row = Record<string, any>;
const ESPN_SITE = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const ESPN_WEB = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba';
const STAT_CATEGORIES = ['general', 'offensive', 'defensive', 'rebounding', 'shooting', 'misc'];
const requestHeaders = {
  Accept: 'application/json, text/plain, */*',
  'User-Agent': 'CourtsideFantasy/1.0 (NBA data sync)',
  Referer: 'https://www.espn.com/nba/',
};
function clean(value: unknown): string { return String(value ?? '').trim(); }
function norm(value: unknown): string {
  return clean(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]/g, '');
}
function number(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const parsed = Number(String(value).replace(/,/g, '').replace(/%/g, ''));
  return Number.isFinite(parsed) ? parsed : null;
}
function round(value: number, places = 3): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}
function position(value: unknown): string {
  const raw = clean((value as Row)?.abbreviation ?? value).toUpperCase();
  if (['PG','SG','SF','PF','C','G','F'].includes(raw)) return raw;
  if (raw.includes('POINT')) return 'PG';
  if (raw.includes('SHOOT')) return 'SG';
  if (raw.includes('SMALL')) return 'SF';
  if (raw.includes('POWER')) return 'PF';
  if (raw.includes('CENTER')) return 'C';
  return raw || 'UTIL';
}
function readTeams(payload: Row): Row[] {
  if (Array.isArray(payload?.teams)) return payload.teams.map((entry: Row) => entry?.team ?? entry);
  const found: Row[] = [];
  for (const sport of payload?.sports ?? []) {
    for (const league of sport?.leagues ?? []) {
      for (const entry of league?.teams ?? []) {
        const team = entry?.team ?? entry;
        if (team?.id) found.push(team);
      }
    }
  }
  return found;
}
function readRoster(payload: Row, team: Row): Row[] {
  const source = payload?.athletes ?? payload?.players ?? payload?.roster?.athletes ?? [];
  const out: Row[] = [];
  const visit = (value: any): void => {
    if (Array.isArray(value)) { value.forEach(visit); return; }
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value.items)) { visit(value.items); return; }
    if (value.athlete && typeof value.athlete === 'object') { visit(value.athlete); return; }
    if (value.id && (value.fullName || value.displayName || value.firstName || value.lastName)) {
      out.push({
        id: clean(value.id),
        name: clean(value.fullName ?? value.displayName ?? [value.firstName, value.lastName].filter(Boolean).join(' ')),
        position: position(value.position),
        team: clean(value.team?.abbreviation ?? team.abbreviation).toUpperCase(),
        headshot: clean(value.headshot?.href ?? value.headshot ?? ''),
      });
      return;
    }
    if (Array.isArray(value.athletes)) visit(value.athletes);
  };
  visit(source);
  return out.filter(player => player.id && player.name && player.team);
}
function statEntries(value: any, out: Row[] = []): Row[] {
  if (Array.isArray(value)) { for (const child of value) statEntries(child, out); return out; }
  if (!value || typeof value !== 'object') return out;
  if (value.name && (value.displayValue !== undefined || value.value !== undefined)) out.push(value);
  for (const [key, child] of Object.entries(value)) {
    if (key === 'athlete' || key === 'team' || key === 'position') continue;
    if (Array.isArray(child) || (child && typeof child === 'object')) statEntries(child, out);
  }
  return out;
}
function putStat(target: Row, entry: Row): void {
  const key = clean(entry.name).toLowerCase().replace(/[^a-z0-9]/g, '');
  const text = clean(entry.displayValue ?? entry.value);
  const parsed = number(text);
  const pair = text.match(/^\s*([\d,.]+)\s*[-/]\s*([\d,.]+)\s*$/);
  if (pair) {
    const made = number(pair[1]), attempted = number(pair[2]);
    if (key.includes('threepoint') || key.includes('3point')) {
      if (made !== null) target.threes = made;
      if (attempted !== null) target.threeAtt = attempted;
    } else if (key.includes('freethrow')) {
      if (made !== null) target.ftm = made;
      if (attempted !== null) target.fta = attempted;
    } else if (key.includes('fieldgoal')) {
      if (made !== null) target.fgm = made;
      if (attempted !== null) target.fga = attempted;
    }
    return;
  }
  if (parsed === null) return;
  const keys: Record<string,string> = {
    avgminutes:'minutes', minutespergame:'minutes',
    gamesplayed:'gamesPlayed', gamesstarted:'gamesStarted',
    avgpoints:'ppg', pointspergame:'ppg',
    avgrebounds:'rpg', reboundspergame:'rpg',
    avgassists:'apg', assistspergame:'apg',
    avgsteals:'spg', stealspergame:'spg',
    avgblocks:'bpg', blockspergame:'bpg',
    avgturnovers:'topg', turnoverspergame:'topg',
    avgoffensiverebounds:'oreb', avgdefensiverebounds:'dreb',
    avgfouls:'pf', avgpersonalfouls:'pf',
    threepointfieldgoalpct:'threePct', fieldgoalpct:'fgPct',
    freethrowpct:'ftPct',
    avgthreepointfieldgoalsmade:'threes',
    avgthreepointfieldgoalsattempted:'threeAtt',
    avgfieldgoalsmade:'fgm', avgfieldgoalsattempted:'fga',
    avgfreethrowsmade:'ftm', avgfreethrowsattempted:'fta',
  };
  const mapped = keys[key];
  if (mapped) target[mapped] = parsed;
}
function readLeaderboardAthletes(payload: Row): Row[] {
  if (Array.isArray(payload?.athletes)) return payload.athletes;
  if (Array.isArray(payload?.items)) return payload.items;
  return [];
}
function makePacer() {
  let nextAt = 0;
  return async () => {
    const now = Date.now();
    const start = Math.max(now, nextAt);
    nextAt = start + 1050;
    if (start > now) await new Promise(resolve => setTimeout(resolve, start - now));
  };
}
const pace = makePacer();
async function espnJson(url: string): Promise<Row> {
  let lastMessage = 'request failed';
  for (let attempt = 0; attempt < 3; attempt++) {
    await pace();
    try {
      const response = await fetch(url, {
        headers: requestHeaders,
        signal: AbortSignal.timeout(20000),
      });
      const payload = await response.json().catch(() => ({}));
      if (response.ok && payload && typeof payload === 'object') return payload as Row;
      lastMessage = 'HTTP ' + response.status + ': ' + clean(payload?.message ?? payload?.error?.message ?? 'ESPN request rejected');
      if (response.status !== 429 && response.status < 500) break;
    } catch (error) {
      lastMessage = error instanceof Error ? error.message : 'ESPN request failed';
    }
    if (attempt < 2) await new Promise(resolve => setTimeout(resolve, 3000 * (attempt + 1)));
  }
  throw new Error('ESPN NBA feed ' + lastMessage);
}
async function mapLimit<T,R>(items: T[], limit: number, work: (item:T)=>Promise<R>): Promise<R[]> {
  const out = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from({length: Math.min(limit, items.length)}, async () => {
    while (true) {
      const index = cursor++;
      if (index >= items.length) return;
      out[index] = await work(items[index]);
    }
  });
  await Promise.all(workers);
  return out;
}
async function fetchLeaderboard(category: string, season?: number): Promise<{rows:Row[]; season:number; requests:number}> {
  const all: Row[] = [];
  let page = 1;
  let pages = 1;
  let seasonYear = season ?? 0;
  let requests = 0;
  do {
    const url = new URL(ESPN_WEB + '/statistics/byathlete');
    url.searchParams.set('category', category);
    url.searchParams.set('limit', '500');
    url.searchParams.set('page', String(page));
    url.searchParams.set('seasontype', '2');
    if (seasonYear) url.searchParams.set('season', String(seasonYear));
    const payload = await espnJson(url.toString());
    requests++;
    const athletes = readLeaderboardAthletes(payload);
    if (!athletes.length && page === 1) {
      throw new Error('ESPN returned an empty ' + category + ' player-stat leaderboard.');
    }
    all.push(...athletes);
    if (!seasonYear) seasonYear = Number(payload?.currentSeason?.year) || 0;
    const pagination = payload?.pagination ?? {};
    const reportedPages = Number(pagination.pages);
    const reportedLimit = Number(pagination.limit);
    const reportedCount = Number(pagination.count);
    pages = Number.isFinite(reportedPages) && reportedPages > 0
      ? Math.min(12, reportedPages)
      : (reportedCount > 0 && reportedLimit > 0 ? Math.min(12, Math.ceil(reportedCount / reportedLimit)) : 1);
    page++;
  } while (page <= pages);
  if (!seasonYear) throw new Error('ESPN did not identify the current NBA season.');
  return { rows: all, season: seasonYear, requests };
}
function buildStatsMap(categories: Map<string, Row[]>): Map<string, Row> {
  const out = new Map<string, Row>();
  for (const rows of categories.values()) {
    for (const entry of rows) {
      const athlete = entry?.athlete ?? entry;
      const id = clean(athlete?.id);
      if (!id) continue;
      const stats = out.get(id) ?? { baseInjuryRisk: 0.022 };
      for (const item of statEntries(entry?.statistics ?? entry?.stats ?? [])) putStat(stats, item);
      out.set(id, stats);
    }
  }
  for (const stats of out.values()) {
    const required = ['ppg','rpg','apg','spg','bpg','topg','minutes'];
    stats.statsAvailable = required.every(key => typeof stats[key] === 'number')
      && Number(stats.gamesPlayed ?? 0) > 0;
    if (stats.threeAtt > 0 && stats.threes !== undefined && stats.threePct === undefined) {
      stats.threePct = round(stats.threes / stats.threeAtt, 4);
    }
    if (stats.fga > 0 && stats.fgm !== undefined && stats.fgPct === undefined) {
      stats.fgPct = round(stats.fgm / stats.fga, 4);
    }
    if (stats.fta > 0 && stats.ftm !== undefined && stats.ftPct === undefined) {
      stats.ftPct = round(stats.ftm / stats.fta, 4);
    }
    if (stats.fga > 0 && stats.fta !== undefined && stats.ppg !== undefined) {
      stats.trueShooting = round(stats.ppg / (2 * (stats.fga + 0.44 * stats.fta)), 4);
    }
    if (stats.statsAvailable) {
      stats.fppg = round(stats.ppg + stats.rpg * 1.2 + stats.apg * 1.5
        + stats.spg * 3 + stats.bpg * 3 - stats.topg, 2);
    }
  }
  return out;
}
function overall(stats: Row): number {
  const score = 47 + Number(stats.ppg || 0) * 0.55 + Number(stats.rpg || 0) * 0.65
    + Number(stats.apg || 0) * 0.55 + Number(stats.spg || 0) * 0.7
    + Number(stats.bpg || 0) * 0.7 - Number(stats.topg || 0) * 0.7;
  return Math.max(45, Math.min(99, Math.round(score)));
}
function normalizedTeam(value: unknown): string {
  const team = clean(value).toUpperCase();
  const aliases: Record<string,string> = { GS:'GSW', NY:'NYK', NO:'NOP', SA:'SAS', UTAH:'UTA', WSH:'WAS' };
  return aliases[team] || team;
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response(JSON.stringify({error:'Use POST.'}), {
    status:405, headers:{...cors,'Content-Type':'application/json'}
  });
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
    if (league.commissioner_id !== user.id) throw new Error('Only the commissioner may refresh this league player feed.');

    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: currentRows, error: currentError } = await admin.from('players')
      .select('id,full_name,position,nba_team,espn_id,headshot_url,stats,overall,injury_status,injury_profile,source_updated_at')
      .eq('provider','courtside').range(0,1499);
    if (currentError) throw currentError;
    const cachedRows = (currentRows ?? []) as Row[];
    const statsCount = cachedRows.filter(row => row.stats?.statsAvailable === true).length;
    const latestUpdate = cachedRows.reduce((latest,row) => {
      const value = row.source_updated_at ? new Date(row.source_updated_at).getTime() : 0;
      return Math.max(latest,value);
    },0);
    if (!body?.force && cachedRows.length >= 300 && statsCount >= 100
      && latestUpdate > 0 && Date.now() - latestUpdate < 20 * 60 * 1000) {
      return new Response(JSON.stringify({
        provider:'Courtside NBA data engine',
        season:cachedRows[0]?.source || 'Current season',
        players_upserted:cachedRows.length,
        players_with_season_stats:statsCount,
        players_without_season_stats:cachedRows.length-statsCount,
        cached:true, has_more_stats:false, updated_at:new Date(latestUpdate).toISOString(),
      }),{headers:{...cors,'Content-Type':'application/json'}});
    }

    const teamsPayload = await espnJson(ESPN_SITE + '/teams?limit=100');
    const teams = readTeams(teamsPayload);
    if (teams.length < 25) throw new Error('ESPN returned only ' + teams.length + ' NBA teams. Existing player data was left unchanged.');
    const rosterPages = await mapLimit(teams, 4, async (team) => {
      const rosterPayload = await espnJson(ESPN_SITE + '/teams/' + encodeURIComponent(clean(team.id)) + '/roster');
      return readRoster(rosterPayload, team);
    });
    const rosterById = new Map<string, Row>();
    for (const roster of rosterPages) {
      for (const player of roster) rosterById.set(player.id, player);
    }
    const rosterPlayers = Array.from(rosterById.values());
    if (rosterPlayers.length < 300) {
      throw new Error('ESPN returned only ' + rosterPlayers.length + ' current roster players. Existing player data was left unchanged.');
    }

    const statCategories = new Map<string, Row[]>();
    let seasonYear = 0;
    let statRequests = 0;
    for (const category of STAT_CATEGORIES) {
      const result = await fetchLeaderboard(category, seasonYear || undefined);
      if (!seasonYear) seasonYear = result.season;
      statCategories.set(category, result.rows);
      statRequests += result.requests;
    }
    const statsById = buildStatsMap(statCategories);
    const seasonLabel = String(seasonYear - 1) + '-' + String(seasonYear).slice(-2);

    const { data: legacyRows, error: legacyError } = await admin.from('players')
      .select('id,full_name,nba_team,overall,injury_status,injury_profile')
      .eq('provider','bigballs').range(0,1999);
    if (legacyError) throw legacyError;
    const priorRows = (legacyRows ?? []) as Row[];
    const byNameTeam = new Map<string, Row>();
    const byName = new Map<string, Row[]>();
    for (const row of priorRows) {
      const name = norm(row.full_name);
      const team = normalizedTeam(row.nba_team);
      if (!name) continue;
      const key = name + ':' + team;
      if (team && !byNameTeam.has(key)) byNameTeam.set(key,row);
      byName.set(name,[...(byName.get(name) ?? []),row]);
    }

    const updatedAt = new Date().toISOString();
    const rows = rosterPlayers.map(player => {
      const key = norm(player.name) + ':' + normalizedTeam(player.team);
      const nameMatches = byName.get(norm(player.name)) ?? [];
      const prior = byNameTeam.get(key) ?? (nameMatches.length === 1 ? nameMatches[0] : undefined);
      const liveStats = statsById.get(player.id);
      const stats = liveStats ?? {statsAvailable:false,baseInjuryRisk:0.022};
      const statsAvailable = stats.statsAvailable === true;
      const id = prior?.id || 'espn:' + player.id;
      return {
        id,
        provider:'courtside',
        provider_id:player.id,
        espn_id:player.id,
        headshot_url:player.headshot || null,
        full_name:player.name,
        position:player.position,
        nba_team:normalizedTeam(player.team),
        stats,
        overall:statsAvailable ? overall(stats) : 45,
        injury_status:prior?.injury_status || 'Healthy',
        injury_profile:prior?.injury_profile || {status:null,baseInjuryRisk:0.022,source:'ESPN NBA injury feed'},
        source:'Courtside · ESPN NBA ' + seasonLabel + ' regular-season stats',
        source_updated_at:updatedAt,
      };
    }).filter(row => row.full_name && row.provider_id);

    const playersWithStats = rows.filter(row => row.stats.statsAvailable === true).length;
    if (rows.length < 300 || playersWithStats < 100) {
      throw new Error('ESPN supplied only ' + playersWithStats + ' complete season stat lines for ' + rows.length + ' roster players. No player rows were changed.');
    }

    for (let i=0;i<rows.length;i+=300) {
      const {error} = await admin.from('players').upsert(rows.slice(i,i+300),{onConflict:'id'});
      if (error) throw error;
    }
    // Keep old IDs available to existing roster foreign keys, but remove stale rows from the active player pool.
    const {error:archiveError} = await admin.from('players').update({
      provider:'legacy',
      source:'Archived legacy player record; not in the current ESPN NBA roster feed',
    }).eq('provider','bigballs');
    if (archiveError) throw archiveError;

    return new Response(JSON.stringify({
      provider:'Courtside NBA data engine',
      data_source:'ESPN public NBA roster and season-stat feeds',
      season:seasonLabel,
      teams:teams.length,
      players_upserted:rows.length,
      players_with_season_stats:playersWithStats,
      players_without_season_stats:rows.length-playersWithStats,
      stats_requests:statRequests,
      has_more_stats:false,
      cached:false,
      updated_at:updatedAt,
    }),{headers:{...cors,'Content-Type':'application/json'}});
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Courtside NBA sync failed.';
    console.error('[sync-nba-data]',message);
    return new Response(JSON.stringify({error:message}),{
      status:400,headers:{...cors,'Content-Type':'application/json'}
    });
  }
});