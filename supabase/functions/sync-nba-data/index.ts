import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
type Row = Record<string, any>;
const ESPN_SITE = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const ESPN_WEB = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba';
const STAT_BATCH_SIZE = 45;
const STATS_TTL_MS = 23 * 60 * 60 * 1000;
const ROSTER_TTL_MS = 20 * 60 * 1000;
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
function ageFromBirthDate(value: unknown): number | null {
  const raw = clean(value);
  if (!raw) return null;
  const timestamp = Date.parse(raw);
  if (!Number.isFinite(timestamp)) return null;
  const birth = new Date(timestamp);
  const now = new Date();
  let age = now.getUTCFullYear() - birth.getUTCFullYear();
  if (now.getUTCMonth() < birth.getUTCMonth()
    || (now.getUTCMonth() === birth.getUTCMonth() && now.getUTCDate() < birth.getUTCDate())) age -= 1;
  return age >= 18 && age <= 50 ? age : null;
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
        age: number(value.age) ?? ageFromBirthDate(value.dateOfBirth ?? value.birthDate ?? value.dob),
        birthDate: clean(value.dateOfBirth ?? value.birthDate ?? value.dob) || null,
        team: clean(value.team?.abbreviation ?? team.abbreviation).toUpperCase(),
        // ESPN CDN headshots are keyed by the same athlete ID even when
        // the roster payload omits its optional headshot object.
        headshot: clean(value.headshot?.href ?? value.headshot ?? ('https://a.espncdn.com/i/headshots/nba/players/full/' + encodeURIComponent(String(value.id)) + '.png')),
      });
      return;
    }
    if (Array.isArray(value.athletes)) visit(value.athletes);
  };
  visit(source);
  return out.filter(player => player.id && player.name && player.team);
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
function statKey(value: unknown): string {
  return clean(value).toLowerCase().replace(/[^a-z0-9]/g, '');
}
const statFields: Record<string,string> = {
  // ESPN common/v3 player season responses primarily use labels + totals.
  // Keep normalized field names too, for alternate ESPN response variants.
  gamesplayed:'gamesPlayed', gp:'gamesPlayed', gamesstarted:'gamesStarted', gs:'gamesStarted',
  avgminutes:'minutes', minutespergame:'minutes', min:'minutes', mpg:'minutes',
  avgpoints:'ppg', pointspergame:'ppg', pts:'ppg', points:'ppg',
  avgrebounds:'rpg', reboundspergame:'rpg', reb:'rpg', rebounds:'rpg', totalrebounds:'rpg',
  avgassists:'apg', assistspergame:'apg', ast:'apg', assists:'apg',
  avgsteals:'spg', stealspergame:'spg', stl:'spg', steals:'spg',
  avgblocks:'bpg', blockspergame:'bpg', blk:'bpg', blocks:'bpg',
  avgturnovers:'topg', turnoverspergame:'topg', tov:'topg', to:'topg', turnovers:'topg',
  avgoffensiverebounds:'oreb', offensiverebounds:'oreb', oreb:'oreb',
  avgdefensiverebounds:'dreb', defensiverebounds:'dreb', dreb:'dreb',
  avgfouls:'pf', avgpersonalfouls:'pf', pf:'pf',
  avgfieldgoalsmade:'fgm', fieldgoalsmade:'fgm', fgm:'fgm',
  avgfieldgoalsattempted:'fga', fieldgoalsattempted:'fga', fga:'fga',
  fieldgoalpercentage:'fgPct', fieldgoalpct:'fgPct', fgpct:'fgPct', fg:'fgPct',
  avgthreepointfieldgoalsmade:'threes', threepointfieldgoalsmade:'threes', threes:'threes', '3pm':'threes', '3pt':'threes',
  avgthreepointfieldgoalsattempted:'threeAtt', threepointfieldgoalsattempted:'threeAtt', threeatt:'threeAtt', '3pa':'threeAtt',
  threepointfieldgoalpercentage:'threePct', threepointfieldgoalpct:'threePct', threepct:'threePct', '3p':'threePct',
  avgfreethrowsmade:'ftm', freethrowsmade:'ftm', ftm:'ftm',
  avgfreethrowsattempted:'fta', freethrowsattempted:'fta', fta:'fta',
  freethrowpercentage:'ftPct', freethrowpct:'ftPct', ftpct:'ftPct', ft:'ftPct',
  doubledouble:'doubleDouble', dd2:'doubleDouble',
  tripledouble:'tripleDouble', td3:'tripleDouble',
  technicalfouls:'technicalFouls', flagrantfouls:'flagrantFouls',
};
function addStat(stats: Row, name: unknown, raw: unknown): void {
  const key = statKey(name);
  const target = statFields[key];
  if (!target) return;
  const value = number((raw as Row)?.displayValue ?? (raw as Row)?.value ?? raw);
  if (value === null) return;
  const isPercentage = target === 'fgPct' || target === 'threePct' || target === 'ftPct';
  stats[target] = isPercentage && value > 1 && value <= 100 ? value / 100 : value;
}
function readCategoryStats(payload: Row): Row {
  const stats: Row = { baseInjuryRisk: 0.022 };
  const categorySource = payload?.categories ?? payload?.statCategories ?? [];
  const categories = Array.isArray(categorySource) ? categorySource : Object.values(categorySource);
  const visitLabeledStats = (labels: any, values: any): void => {
    if (!Array.isArray(labels) || !Array.isArray(values)) return;
    labels.forEach((name: unknown, index: number) => addStat(stats, name, values[index]));
  };
  const visitStats = (raw: any): void => {
    if (!raw) return;
    if (Array.isArray(raw)) {
      for (const item of raw) {
        if (!item || typeof item !== 'object') continue;
        if (item.name || item.abbreviation || item.displayName) {
          addStat(stats, item.name ?? item.abbreviation ?? item.displayName, item.displayValue ?? item.value ?? item);
        } else if (Array.isArray(item.labels) && (Array.isArray(item.totals) || Array.isArray(item.values))) {
          visitLabeledStats(item.labels, item.totals ?? item.values);
        } else if (item.names && (item.values || item.totals)) {
          visitLabeledStats(item.names, item.values ?? item.totals);
        }
      }
      return;
    }
    if (typeof raw === 'object') {
      if (Array.isArray(raw.labels) && (Array.isArray(raw.totals) || Array.isArray(raw.values) || Array.isArray(raw.displayValues))) {
        visitLabeledStats(raw.labels, raw.totals ?? raw.values ?? raw.displayValues);
      } else if (Array.isArray(raw.names) && (Array.isArray(raw.values) || Array.isArray(raw.totals) || Array.isArray(raw.displayValues))) {
        visitLabeledStats(raw.names, raw.values ?? raw.totals ?? raw.displayValues);
      } else if (Array.isArray(raw.values) && Array.isArray(raw.labels)) {
        visitLabeledStats(raw.labels, raw.values);
      } else {
        for (const [name,value] of Object.entries(raw)) addStat(stats,name,value);
      }
    }
  };
  if (Array.isArray(categories)) {
    const categoryName = (category: Row) => statKey(category?.name ?? category?.displayName ?? category?.abbreviation ?? category?.type);
    // Prefer ESPN's per-game averages category. The old parser iterated all categories,
    // allowing the later career/totals category to overwrite correct season averages.
    const averageCategories = categories.filter((category: Row) => /average|pergame/.test(categoryName(category)));
    const nonCareerCategories = categories.filter((category: Row) => !/career|total/.test(categoryName(category)));
    const selectedCategories = averageCategories.length ? averageCategories : nonCareerCategories.length ? nonCareerCategories : categories;
    for (const category of selectedCategories) {
      visitStats(category?.stats ?? category?.statistics ?? category?.values ?? []);
      if (Array.isArray(category?.labels) && (Array.isArray(category?.totals) || Array.isArray(category?.values))) {
        visitLabeledStats(category.labels, category.totals ?? category.values);
      }
    }
  }
  // Some ESPN responses place the first statistics group outside categories.
  if (payload?.statistics) visitStats(payload.statistics);
  if (payload?.stats) visitStats(payload.stats);
  const required = ['gamesPlayed','minutes','ppg','rpg','apg','spg','bpg','topg'];
  stats.statsAvailable = required.every(key => typeof stats[key] === 'number')
    && Number(stats.gamesPlayed) > 0;
  if (stats.fga > 0 && stats.fgm !== undefined && stats.fgPct === undefined) stats.fgPct = round(stats.fgm / stats.fga,4);
  if (stats.threeAtt > 0 && stats.threes !== undefined && stats.threePct === undefined) stats.threePct = round(stats.threes / stats.threeAtt,4);
  if (stats.fta > 0 && stats.ftm !== undefined && stats.ftPct === undefined) stats.ftPct = round(stats.ftm / stats.fta,4);
  if (stats.fga > 0 && stats.fta !== undefined && stats.ppg !== undefined) {
    stats.trueShooting = round(stats.ppg / (2 * (stats.fga + 0.44 * stats.fta)),4);
  }
  if (stats.statsAvailable) {
    stats.fppg = round(stats.ppg + stats.rpg * 1.2 + stats.apg * 1.5 + stats.spg * 3 + stats.bpg * 3 - stats.topg,2);
  }
  return stats;
}
function normalizeSeasonAverages(source: Row): Row {
  const stats = { ...source };
  const gp = Math.max(0, Number(stats.gamesPlayed || 0));
  if (gp > 0) {
    const thresholds: Record<string, number> = { ppg:100,rpg:30,apg:30,spg:10,bpg:10,topg:15,fppg:100 };
    for (const [key, threshold] of Object.entries(thresholds)) {
      const value = Number(stats[key]);
      if (Number.isFinite(value) && value > threshold) stats[key] = round(value / gp, 2);
    }
  }
  return stats;
}
function overall(source: Row, playerPosition = 'G'): number {
  const stats = normalizeSeasonAverages(source);
  const score = 60 + Number(stats.ppg || 0) * 0.48
    + Number(stats.rpg || 0) * (['C','PF','F'].includes(String(playerPosition).toUpperCase()) ? 0.63 : 0.48)
    + Number(stats.apg || 0) * (['C','PF','F'].includes(String(playerPosition).toUpperCase()) ? 0.40 : 0.53)
    + Number(stats.spg || 0) * 2.0 + Number(stats.bpg || 0) * 2.0
    - Number(stats.topg || 0) * 0.65 + Math.max(0, Number(stats.minutes || 28) - 18) * 0.18
    + (Number(stats.fgPct || 0.44) - 0.44) * 20
    + (Number(stats.threePct || 0.34) - 0.34) * 12
    + (Number(stats.ftPct || 0.75) - 0.75) * 5;
  return Math.max(55, Math.min(99, Math.round(score)));
}
function normalizedTeam(value: unknown): string {
  const team = clean(value).toUpperCase();
  const aliases: Record<string,string> = { GS:'GSW', NY:'NYK', NO:'NOP', SA:'SAS', UTAH:'UTA', WSH:'WAS' };
  return aliases[team] || team;
}
function seasonEndYear(): number {
  const now = new Date();
  return now.getUTCMonth() >= 8 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
}
async function fetchPlayerStats(athleteId: string, season: number): Promise<Row> {
  const path = ESPN_WEB + '/athletes/' + encodeURIComponent(athleteId)
    + '/stats?season=' + season + '&seasontype=2';
  const payload = await espnJson(path);
  const parsed = normalizeSeasonAverages(readCategoryStats(payload));
  const athlete = payload?.athlete ?? payload?.player ?? payload?.athleteDetails ?? {};
  parsed.age = number(athlete.age) ?? ageFromBirthDate(athlete.dateOfBirth ?? athlete.birthDate ?? athlete.dob);
  parsed.birthDate = clean(athlete.dateOfBirth ?? athlete.birthDate ?? athlete.dob) || null;
  parsed.statsFetchedAt = new Date().toISOString();
  parsed.statsSeason = season;
  parsed.statsSource = 'ESPN NBA athlete stats endpoint';
  return parsed;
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
    const role = String(user.app_metadata?.role || '');
    const trustedDeveloperId = '915d781a-6afb-44f0-a868-0a283a8af751';
    const canRefreshMyNBA = body?.source === 'mynba'
      && (role === 'developer' || role === 'tester' || user.id === trustedDeveloperId);
    if (!canRefreshMyNBA) {
      const leagueId = body?.league_id;
      if (!leagueId) throw new Error('league_id is required.');
      const { data: league, error: leagueError } = await userClient
        .from('leagues').select('id,commissioner_id').eq('id', leagueId).single();
      if (leagueError) throw leagueError;
      if (league.commissioner_id !== user.id) throw new Error('Only the commissioner may refresh this league player feed.');
    }

    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: currentData, error: currentError } = await admin.from('players')
      .select('id,provider,provider_id,full_name,position,nba_team,espn_id,headshot_url,stats,overall,injury_status,injury_profile,source_updated_at')
      .eq('provider','courtside').range(0,1499);
    if (currentError) throw currentError;
    let currentRows = (currentData ?? []) as Row[];
    const updateTimes = currentRows.map(row => row.source_updated_at ? new Date(row.source_updated_at).getTime() : 0).filter((x:number)=>x>0);
    const oldestUpdatedAt = updateTimes.length ? Math.min(...updateTimes) : 0;
    const hasIncompleteIdentity = currentRows.some(row => !row.espn_id || !row.headshot_url);
    const rosterIsFresh = currentRows.length >= 300 && oldestUpdatedAt > 0
      && Date.now() - oldestUpdatedAt < ROSTER_TTL_MS
      && !hasIncompleteIdentity;

    if (!rosterIsFresh || body?.force) {
      const teamsPayload = await espnJson(ESPN_SITE + '/teams?limit=100');
      const teams = readTeams(teamsPayload);
      if (teams.length < 25) throw new Error('ESPN returned only ' + teams.length + ' NBA teams. Existing player data was left unchanged.');
      const rosterPages = await mapLimit(teams,4,async (team) => {
        const rosterPayload = await espnJson(ESPN_SITE + '/teams/' + encodeURIComponent(clean(team.id)) + '/roster');
        return readRoster(rosterPayload,team);
      });
      const rosterById = new Map<string,Row>();
      for (const roster of rosterPages) for (const player of roster) rosterById.set(player.id,player);
      const rosterPlayers = Array.from(rosterById.values());
      if (rosterPlayers.length < 300) {
        throw new Error('ESPN returned only ' + rosterPlayers.length + ' current roster players. Existing player data was left unchanged.');
      }
      const {data:legacyData,error:legacyError}=await admin.from('players')
        .select('id,full_name,nba_team,injury_status,injury_profile').eq('provider','bigballs').range(0,1999);
      if (legacyError) throw legacyError;
      const legacyRows=(legacyData??[]) as Row[];
      const currentByEspnId = new Map(currentRows.map(row=>[String(row.provider_id),row]));
      const legacyByNameTeam = new Map<string,Row[]>();
      for (const row of legacyRows) {
        const key=norm(row.full_name)+':'+normalizedTeam(row.nba_team);
        legacyByNameTeam.set(key,[...(legacyByNameTeam.get(key)??[]),row]);
      }
      const now = new Date().toISOString();
      const nextRows = rosterPlayers.map(player => {
        const key=norm(player.name)+':'+normalizedTeam(player.team);
        const matches=legacyByNameTeam.get(key)??[];
        const old=currentByEspnId.get(player.id);
        const priorId=old?.id || (matches.length===1 ? matches[0].id : 'espn:'+player.id);
        const stats={...(old?.stats || {statsAvailable:false,baseInjuryRisk:0.022}),age:player.age??old?.stats?.age??null,birthDate:player.birthDate??old?.stats?.birthDate??null};
        return {
          id:priorId,
          provider:'courtside',
          provider_id:player.id,
          espn_id:player.id,
          headshot_url:player.headshot||null,
          full_name:player.name,
          position:player.position,
          nba_team:normalizedTeam(player.team),
          stats,
          overall:stats?.statsAvailable ? overall(stats,player.position) : 65,
          injury_status:old?.injury_status || 'Healthy',
          injury_profile:old?.injury_profile || {status:null,baseInjuryRisk:0.022,source:'Awaiting current ESPN injury snapshot'},
          source:'Courtside · ESPN NBA roster; season stats pending',
          source_updated_at:now,
        };
      }).filter(row=>row.full_name&&row.provider_id);
      if (nextRows.length < 300) throw new Error('Normalized ESPN roster was too small. Existing player records were left unchanged.');
      for (let i=0;i<nextRows.length;i+=300) {
        const {error}=await admin.from('players').upsert(nextRows.slice(i,i+300),{onConflict:'id'});
        if (error) throw error;
      }
      const {error:archiveError}=await admin.from('players').update({
        provider:'legacy',
        source:'Archived legacy player record; not in the current ESPN NBA roster feed',
      }).eq('provider','bigballs');
      if (archiveError) throw archiveError;
      const {data:refreshed,error:refreshedError}=await admin.from('players')
        .select('id,provider_id,full_name,position,nba_team,espn_id,headshot_url,stats,overall,injury_status,injury_profile,source_updated_at')
        .eq('provider','courtside').range(0,1499);
      if (refreshedError) throw refreshedError;
      currentRows=(refreshed??[]) as Row[];
    }

    const season = seasonEndYear();
    const nowMs = Date.now();
    const pending = currentRows.filter(row => {
      const fetched = row.stats?.statsFetchedAt ? new Date(row.stats.statsFetchedAt).getTime() : 0;
      return !fetched || nowMs - fetched >= STATS_TTL_MS;
    });
    const batch = pending.slice(0,STAT_BATCH_SIZE);
    const results = await mapLimit(batch,4,async (player) => {
      try {
        const stats = await fetchPlayerStats(String(player.provider_id),season);
        return {player,stats,error:null};
      } catch (error) {
        return {player,stats:null,error:error instanceof Error?error.message:'ESPN stats request failed'};
      }
    });
    const fetchedAt = new Date().toISOString();
    const successfulRows = results.filter(result=>result.stats).map(result => ({
      id:result.player.id,
      provider:'courtside',
      provider_id:result.player.provider_id,
      espn_id:result.player.espn_id,
      headshot_url:result.player.headshot_url,
      full_name:result.player.full_name,
      position:result.player.position,
      nba_team:result.player.nba_team,
      stats:{...result.stats,age:result.player.stats?.age??null,birthDate:result.player.stats?.birthDate??null},
      overall:result.stats?.statsAvailable ? overall(result.stats,result.player.position) : 65,
      injury_status:result.player.injury_status || 'Healthy',
      injury_profile:result.player.injury_profile || {},
      source:result.stats?.statsAvailable
        ? 'Courtside · ESPN NBA ' + (season-1) + '-' + String(season).slice(-2) + ' regular-season player stats'
        : 'Courtside · ESPN NBA roster; season stats unavailable for this player',
      source_updated_at:fetchedAt,
    }));
    for (let i=0;i<successfulRows.length;i+=300) {
      const {error}=await admin.from('players').upsert(successfulRows.slice(i,i+300),{onConflict:'id'});
      if(error) throw error;
    }

    const playersWithStats=currentRows.length
      ? currentRows.reduce((count,row)=>{
          const changed=successfulRows.find(entry=>entry.id===row.id) as Row | undefined;
          return count + ((changed?.stats?.statsAvailable ?? row.stats?.statsAvailable)===true?1:0);
        },0)
      : 0;
    const failedCount=results.filter(result=>result.error).length;
    const pendingAfterBatch=Math.max(0,pending.length-successfulRows.length-failedCount);
    const hasMoreStats=pendingAfterBatch>0 && failedCount===0;
    return new Response(JSON.stringify({
      provider:'Courtside NBA data engine',
      data_source:'ESPN NBA team roster and per-athlete season stats',
      season:String(season-1)+'-'+String(season).slice(-2),
      teams:30,
      players_upserted:currentRows.length,
      players_with_season_stats:playersWithStats,
      players_without_season_stats:currentRows.length-playersWithStats,
      stats_requests_this_batch:results.length,
      stats_requests_failed:failedCount,
      stats_requests_remaining:pendingAfterBatch,
      has_more_stats:hasMoreStats,
      roster_cached:rosterIsFresh,
      updated_at:fetchedAt,
      errors:results.filter(result=>result.error).slice(0,3).map(result=>result.error),
    }),{headers:{...cors,'Content-Type':'application/json'}});
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Courtside NBA sync failed.';
    console.error('[sync-nba-data]',message);
    return new Response(JSON.stringify({error:message}),{
      status:400,headers:{...cors,'Content-Type':'application/json'}
    });
  }
});