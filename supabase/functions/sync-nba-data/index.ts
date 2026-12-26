import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { chooseSeason, clean, nameKey, overallFor, readGames, readInjuries, readRoster, readStatsPage, readTeams, seasonEndYear } from '../_shared/espn.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
type Row = Record<string, any>;
const SITE = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba';
const STATS = 'https://site.web.api.espn.com/apis/common/v3/sports/basketball/nba/statistics/byathlete?region=us&lang=en&contentorigin=espn&isqualified=false&limit=50&sort=offensive.avgPoints:desc&seasontype=2';
const OWNER = '915d781a-6afb-44f0-a868-0a283a8af751';
// How old each feed may get before it is fetched again, in seconds. Rosters come first because stats need them.
const FEEDS: [string, number][] = [['rosters', 6 * 3600], ['stats', 3 * 3600], ['injuries', 30 * 60], ['scores', 5 * 60]];

async function espn(url: string): Promise<Row> {
  let last = 'no answer';
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt) await new Promise(resolve => setTimeout(resolve, 1500 * attempt));
    try {
      const response = await fetch(url, { headers: { Accept: 'application/json', 'User-Agent': 'Courtside/1.0 (NBA data sync)', Referer: 'https://www.espn.com/nba/' }, signal: AbortSignal.timeout(20000) });
      if (response.ok) return await response.json();
      last = 'HTTP ' + response.status;
      await response.body?.cancel();
      if (response.status !== 429 && response.status < 500) break;
    } catch (error) { last = error instanceof Error ? error.message : 'request failed'; }
  }
  throw new Error('ESPN did not answer (' + last + '). Existing data was kept.');
}
async function eachLimit<T>(items: T[], limit: number, work: (item: T) => Promise<void>) {
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => { while (next < items.length) await work(items[next++]); }));
}
const check = <T extends { error: any }>(result: T): T => { if (result.error) throw new Error(result.error.message || 'Database error'); return result; };
const pool = async (admin: any, columns: string): Promise<Row[]> => check(await admin.from('players').select(columns).eq('provider', 'courtside').range(0, 1499)).data ?? [];
async function save(admin: any, rows: Row[]) { for (let i = 0; i < rows.length; i += 150) check(await admin.from('players').upsert(rows.slice(i, i + 150), { onConflict: 'id' })); }

async function syncRosters(admin: any): Promise<number> {
  const teams = readTeams(await espn(SITE + '/teams?limit=100')), found = new Map<string, Row>();
  await eachLimit(teams, 5, async team => { for (const player of readRoster(await espn(SITE + '/teams/' + encodeURIComponent(clean(team.id)) + '/roster'), team.abbreviation)) found.set(player.id, player); });
  if (found.size < 400) throw new Error('ESPN returned only ' + found.size + ' players. Existing rosters were kept.');
  const old = new Map((await pool(admin, 'id,provider_id,stats,overall,injury_status,injury_profile')).map(row => [clean(row.provider_id), row])), now = new Date().toISOString();
  await save(admin, [...found.values()].map(p => {
    const before = old.get(p.id);
    return { id: before?.id ?? 'espn:' + p.id, provider: 'courtside', provider_id: p.id, espn_id: p.id, headshot_url: p.headshot, full_name: p.name, position: p.position, nba_team: p.team, stats: { ...(before?.stats ?? { statsAvailable: false, baseInjuryRisk: .022 }), age: p.age ?? before?.stats?.age ?? null, birthDate: p.birthDate ?? before?.stats?.birthDate ?? null, jersey: p.jersey, height: p.height, experience: p.experience, salary: p.salary, contractYears: p.contractYears }, overall: before?.overall ?? 65, injury_status: before?.injury_status ?? 'Healthy', injury_profile: before?.injury_profile ?? {}, source: 'Courtside · ESPN NBA roster', source_updated_at: now };
  }));
  // Anyone no longer on a roster keeps their record, so leagues and saves that use them still work.
  const gone = [...old.entries()].filter(([id]) => !found.has(id)).map(([, row]) => row.id);
  if (gone.length && gone.length <= 60) check(await admin.from('players').update({ nba_team: 'FA', source: 'Courtside · not on a current NBA roster' }).in('id', gone));
  return found.size;
}
async function seasonStats(season: number): Promise<Map<string, Row>> {
  const first = readStatsPage(await espn(STATS + '&page=1&season=' + season), season), players = first.players;
  for (let page = 2; page <= Math.min(first.pages, 16); page++) for (const [id, row] of readStatsPage(await espn(STATS + '&page=' + page + '&season=' + season), season).players) players.set(id, row);
  return players;
}
async function syncStats(admin: any): Promise<number> {
  const season = seasonEndYear(), rows = await pool(admin, 'id,provider,provider_id,full_name,position,nba_team,espn_id,headshot_url,stats');
  const current = await seasonStats(season);
  // Last season never changes, so it is only fetched while someone still needs it.
  const missing = rows.some(row => { const c = current.get(clean(row.provider_id)); return (!c || c.gamesPlayed < 5) && !row.stats?.checkedLastSeason; });
  const previous = missing ? await seasonStats(season - 1) : new Map<string, Row>(), now = new Date().toISOString();
  if (current.size < 200 && previous.size < 200) throw new Error('ESPN returned stats for only ' + current.size + ' players. Existing stats were kept.');
  let written = 0;
  await save(admin, rows.map(row => {
    const id = clean(row.provider_id), keep = row.stats ?? {}, saved = keep.fromLastSeason && keep.statsSeason === season - 1 ? keep : undefined;
    const stats = chooseSeason(current.get(id), previous.get(id) ?? saved);
    if (stats) written++;
    const next = { ...(stats ?? { statsAvailable: false }), age: keep.age ?? null, birthDate: keep.birthDate ?? null, jersey: keep.jersey ?? null, height: keep.height ?? null, experience: keep.experience ?? null, salary: keep.salary ?? null, contractYears: keep.contractYears ?? null, baseInjuryRisk: .022, checkedLastSeason: season - 1, statsFetchedAt: now, statsSource: 'ESPN NBA season averages' };
    return { ...row, stats: next, overall: overallFor(next, row.position), source: stats ? 'Courtside · ESPN ' + (stats.statsSeason - 1) + '-' + String(stats.statsSeason).slice(-2) + ' season averages' : 'Courtside · no NBA games in the last two seasons', source_updated_at: now };
  }));
  return written;
}
async function syncInjuries(admin: any): Promise<number> {
  const report = readInjuries(await espn(SITE + '/injuries')), rows = await pool(admin, 'id,provider_id,full_name,injury_status'), now = new Date().toISOString();
  const byName = new Map<string, Row[]>(); for (const row of rows) { const key = nameKey(row.full_name); byName.set(key, [...(byName.get(key) ?? []), row]); }
  const byId = new Map(rows.map(row => [clean(row.provider_id), row])), hurt = new Map<string, Row>();
  for (const injury of report.values()) { const same = byName.get(nameKey(injury.name)) ?? [], row = (injury.id && byId.get(injury.id)) || (same.length === 1 ? same[0] : null); if (row && injury.status !== 'Healthy') hurt.set(row.id, injury); }
  if (hurt.size < 10) throw new Error('Only ' + hurt.size + ' injuries matched a player. Existing statuses were kept.');
  await eachLimit([...hurt.entries()], 8, async ([id, injury]) => { const { id: _id, name: _name, ...details } = injury; check(await admin.from('players').update({ injury_status: injury.status, injury_profile: { ...details, source: 'ESPN NBA injury report', sourceUpdatedAt: now, baseInjuryRisk: .022 } }).eq('id', id)); });
  const healed = rows.filter(row => !hurt.has(row.id) && row.injury_status !== 'Healthy').map(row => row.id);
  if (healed.length) check(await admin.from('players').update({ injury_status: 'Healthy', injury_profile: { status: null, source: 'ESPN NBA injury report', sourceUpdatedAt: now, baseInjuryRisk: .022 } }).in('id', healed));
  return hurt.size;
}
async function syncScores(admin: any): Promise<number> {
  // NBA days run on Eastern time.
  const day = (offset: number) => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date(Date.now() + offset * 864e5)).replace(/-/g, '');
  const games = new Map<string, Row>(), now = new Date().toISOString();
  for (const offset of [-1, 0, 1]) for (const game of readGames(await espn(SITE + '/scoreboard?limit=50&dates=' + day(offset)))) games.set(game.id, { ...game, updated_at: now });
  if (games.size) check(await admin.from('nba_games').upsert([...games.values()], { onConflict: 'id' }));
  check(await admin.from('nba_games').delete().lt('starts_at', new Date(Date.now() - 14 * 864e5).toISOString()));
  return games.size;
}
const WORK: Record<string, (admin: any) => Promise<number>> = { rosters: syncRosters, stats: syncStats, injuries: syncInjuries, scores: syncScores };

Deno.serve(async (req: Request) => {
  const answer = (body: Row, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return answer({ error: 'Use POST.' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL'), anon = Deno.env.get('SUPABASE_ANON_KEY'), service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anon || !service) throw new Error('Supabase server environment is incomplete.');
    const userClient = createClient(url, anon, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } });
    const { data: { user } } = await userClient.auth.getUser();
    if (!user) return answer({ error: 'Sign in first.' }, 401);
    const body = await req.json().catch(() => ({})), role = clean(user.app_metadata?.role), developer = role === 'developer' || user.id === OWNER;
    if (!developer && role !== 'tester') {
      const { data: league } = await userClient.from('leagues').select('commissioner_id').eq('id', body?.league_id ?? '00000000-0000-0000-0000-000000000000').maybeSingle();
      if (league?.commissioner_id !== user.id) return answer({ error: 'Only the commissioner can refresh this league’s player feed.' }, 403);
    }
    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    // One feed per call keeps each run small. The database hands a feed to one caller at a time.
    const force = body?.force === true && developer;
    let ran: string | null = null, rows = 0;
    for (const [feed, age] of FEEDS) {
      if (body?.feed && body.feed !== feed) continue;
      if (check(await admin.rpc('claim_nba_feed', { p_feed: feed, p_max_age: force && body?.feed === feed ? 0 : age })).data !== true) continue;
      ran = feed;
      try { rows = await WORK[feed](admin); check(await admin.rpc('finish_nba_feed', { p_feed: feed, p_rows: rows, p_error: null })); }
      catch (error) { const message = error instanceof Error ? error.message : 'Sync failed.'; await admin.rpc('finish_nba_feed', { p_feed: feed, p_rows: 0, p_error: message }); throw new Error(message); }
      break;
    }
    const { count: players } = await admin.from('players').select('id', { count: 'exact', head: true }).eq('provider', 'courtside');
    const { count: withStats } = await admin.from('players').select('id', { count: 'exact', head: true }).eq('provider', 'courtside').eq('stats->>statsAvailable', 'true');
    // The last four fields are what app versions before 0.14.0 read.
    return answer({ ran, rows, more: ran !== null && !body?.feed, players_upserted: players ?? 0, players_with_season_stats: withStats ?? 0, has_more_stats: false, stats_requests_failed: 0 });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'NBA sync failed.';
    console.error('[sync-nba-data]', message);
    return answer({ error: message }, 400);
  }
});
