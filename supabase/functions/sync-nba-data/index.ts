import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
type Row = Record<string, any>;
const BBS_BASE = 'https://api.bigballsdata.com';
const SEASON = new Date().getUTCMonth() >= 8
  ? new Date().getUTCFullYear()
  : new Date().getUTCFullYear() - 1;
const BATCH_SIZE = 35;
const teamCodes: Record<string, string> = {
  'atlanta hawks':'ATL','boston celtics':'BOS','brooklyn nets':'BKN','new york knicks':'NYK',
  'philadelphia 76ers':'PHI','toronto raptors':'TOR','chicago bulls':'CHI','cleveland cavaliers':'CLE',
  'detroit pistons':'DET','indiana pacers':'IND','milwaukee bucks':'MIL','denver nuggets':'DEN',
  'minnesota timberwolves':'MIN','oklahoma city thunder':'OKC','portland trail blazers':'POR',
  'utah jazz':'UTA','golden state warriors':'GSW','los angeles clippers':'LAC','la clippers':'LAC',
  'los angeles lakers':'LAL','phoenix suns':'PHX','sacramento kings':'SAC','dallas mavericks':'DAL',
  'houston rockets':'HOU','memphis grizzlies':'MEM','new orleans pelicans':'NOP','san antonio spurs':'SAS',
  'miami heat':'MIA','orlando magic':'ORL','charlotte hornets':'CHA'
};
function clean(v: unknown): string { return String(v ?? '').trim(); }
function n(v: unknown): number | null {
  if (v === null || v === undefined || v === '') return null;
  const value = typeof v === 'string' ? Number(v.replace(/,/g, '')) : Number(v);
  return Number.isFinite(value) ? value : null;
}
function avg(rows: Row[], key: string): number | undefined {
  const vals = rows.map(row => n(row?.[key])).filter((v): v is number => v !== null);
  if (!vals.length) return undefined;
  return vals.reduce((sum, value) => sum + value, 0) / vals.length;
}
function minutesValue(v: unknown): number | null {
  const value = clean(v);
  if (!value) return null;
  if (/^\d+:\d{1,2}$/.test(value)) {
    const [m, s] = value.split(':').map(Number);
    return m + s / 60;
  }
  return n(value);
}
function position(v: unknown): string {
  const p = clean(v).toUpperCase();
  if (p.includes('POINT') || p === 'PG') return 'PG';
  if (p.includes('SHOOTING') || p === 'SG') return 'SG';
  if (p.includes('SMALL') || p === 'SF') return 'SF';
  if (p.includes('POWER') || p === 'PF') return 'PF';
  if (p.includes('CENTER') || p === 'C') return 'C';
  if (p === 'G' || p.startsWith('G-')) return 'G';
  if (p === 'F' || p.startsWith('F-')) return 'F';
  return 'UTIL';
}
function teamAbbr(v: unknown): string {
  const name = clean(v).toLowerCase().replace(/\s+/g, ' ');
  return teamCodes[name] || clean(v).toUpperCase().slice(0, 3) || 'FA';
}
function overall(s: Row): number {
  const score = 47 + Number(s.ppg || 0) * 0.55 + Number(s.rpg || 0) * 0.65
    + Number(s.apg || 0) * 0.55 + Number(s.spg || 0) * 0.7
    + Number(s.bpg || 0) * 0.7 - Number(s.topg || 0) * 0.7;
  return Math.max(45, Math.min(99, Math.round(score)));
}
function readArray(payload: Row): Row[] {
  if (Array.isArray(payload?.data)) return payload.data;
  if (Array.isArray(payload?.data?.players)) return payload.data.players;
  if (Array.isArray(payload?.data?.items)) return payload.data.items;
  if (Array.isArray(payload?.players)) return payload.players;
  return [];
}
function parseGameLog(payload: Row): { stats: Row; games: number } {
  const games = readArray(payload).filter(row => row && row.postseason !== true
    && (n(row.min_played) ?? 0) > 0);
  if (!games.length) return { stats: { statsAvailable: false, baseInjuryRisk: 0.022 }, games: 0 };

  const stats: Row = { gamesPlayed: games.length, statsAvailable: false, baseInjuryRisk: 0.022 };
  const fields: Record<string, string> = {
    ppg:'pts', rpg:'reb', apg:'ast', spg:'stl', bpg:'blk', topg:'turnovers',
    fgm:'fgm', fga:'fga', threes:'fg3m', threeAtt:'fg3a', ftm:'ftm', fta:'fta',
    oreb:'oreb', dreb:'dreb', pf:'pf'
  };
  for (const [target, source] of Object.entries(fields)) {
    const value = avg(games, source);
    if (value !== undefined) stats[target] = Number(value.toFixed(3));
  }
  const mins = games.map(row => minutesValue(row.min_played)).filter((v): v is number => v !== null);
  if (mins.length) stats.minutes = Number((mins.reduce((a,b)=>a+b,0)/mins.length).toFixed(2));
  if (stats.threeAtt > 0 && stats.threes !== undefined) stats.threePct = Number((stats.threes / stats.threeAtt).toFixed(4));
  if (stats.fta > 0 && stats.ftm !== undefined) stats.ftPct = Number((stats.ftm / stats.fta).toFixed(4));
  if (stats.fga > 0 && stats.fta !== undefined && stats.ppg !== undefined) {
    stats.trueShooting = Number((stats.ppg / (2 * (stats.fga + 0.44 * stats.fta))).toFixed(4));
  }
  const required = ['ppg','rpg','apg','spg','bpg','topg','minutes'];
  stats.statsAvailable = required.every(key => typeof stats[key] === 'number');
  if (stats.statsAvailable && ['spg','bpg','topg'].every(key => typeof stats[key] === 'number')) {
    stats.fppg = Number((stats.ppg + stats.rpg * 1.2 + stats.apg * 1.5
      + stats.spg * 3 + stats.bpg * 3 - stats.topg).toFixed(2));
  }
  return { stats, games: games.length };
}
async function mapLimit<T,R>(items:T[], limit:number, work:(item:T)=>Promise<R>):Promise<R[]> {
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
function makePacer() {
  let nextAt = 0;
  return async () => {
    const now = Date.now();
    const start = Math.max(now, nextAt);
    nextAt = start + 1000;
    if (start > now) await new Promise(resolve => setTimeout(resolve, start - now));
  };
}
async function bbsJson(path: string, apiKey: string, pace?: () => Promise<void>): Promise<Row> {
  if (pace) await pace();
  const response = await fetch(BBS_BASE + path, {
    headers: { Authorization: 'Bearer ' + apiKey, Accept: 'application/json' },
    signal: AbortSignal.timeout(30000),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = payload?.error?.message || payload?.message || 'Request rejected.';
    throw new Error('Big Balls API returned HTTP ' + response.status + ': ' + message);
  }
  if (!payload || typeof payload !== 'object') throw new Error('Big Balls API returned invalid JSON.');
  return payload as Row;
}
async function fetchPlayers(apiKey: string): Promise<Row[]> {
  const all: Row[] = [];
  let offset = 0;
  let total = 0;
  do {
    const payload = await bbsJson('/v1/players?sport=basketball&league=nba&limit=200&offset=' + offset, apiKey);
    const page = readArray(payload);
    if (!Array.isArray(page)) throw new Error('Big Balls player directory did not return a player array.');
    all.push(...page);
    const totalValue = n(payload?.pagination?.total);
    if (totalValue === null) throw new Error('Big Balls player directory did not include pagination.total. No player records were changed.');
    total = totalValue;
    if (!page.length) {
      if (offset < total) throw new Error('Big Balls player directory ended before pagination.total. No player records were changed.');
      break;
    }
    offset += page.length;
  } while (offset < total && offset < 2000);
  const current = new Map<string, Row>();
  for (const player of all) {
    const id = clean(player?.id);
    const teamName = clean(player?.team_name);
    if (id && teamName && player?.team_id) current.set(id, player);
  }
  return Array.from(current.values());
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
    const apiKey = Deno.env.get('BBS_API_KEY');
    if (!url || !anon || !service) throw new Error('Supabase server environment is incomplete.');
    if (!apiKey) throw new Error('BBS_API_KEY is not configured in Supabase Edge Function secrets.');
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

    // This authenticated call verifies the saved key without ever exposing it to the client.
    await bbsJson('/v1/user/me', apiKey);
    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    const existingResult = await admin.from('players')
      .select('id,provider_id,full_name,position,nba_team,headshot_url,stats,overall,injury_status,injury_profile,source_updated_at')
      .eq('provider','bigballs');
    if (existingResult.error) throw existingResult.error;
    const existing = new Map((existingResult.data ?? []).map((row:Row)=>[String(row.provider_id),row]));
    const directory = await fetchPlayers(apiKey);
    if (directory.length < 200) {
      throw new Error('Big Balls returned only ' + directory.length + ' current NBA roster players. No player records were changed.');
    }

    const nowMs = Date.now();
    const cacheWindowMs = 23 * 60 * 60 * 1000;
    const pending: Row[] = [];
    const byId = new Map<string, Row>();
    for (const athlete of directory) {
      const id = clean(athlete.id);
      const prior = existing.get(id) as Row | undefined;
      const updated = prior?.source_updated_at ? new Date(prior.source_updated_at).getTime() : 0;
      const fresh = updated > 0 && nowMs - updated >= 0 && nowMs - updated < cacheWindowMs;
      if (!fresh) pending.push(athlete);
      byId.set(id, { athlete, prior, fresh });
    }

    const batch = pending.slice(0, BATCH_SIZE);
    const pace = makePacer();
    const fetched = await mapLimit(batch, 14, async athlete => {
      const id = clean(athlete.id);
      const path = '/v1/players/' + encodeURIComponent(id) + '/gamelog?season=' + SEASON + '&postseason=false&limit=50';
      const result = await bbsJson(path, apiKey, pace);
      return { id, parsed: parseGameLog(result) };
    });
    const statsById = new Map(fetched.map(entry => [entry.id, entry.parsed]));

    const timestamp = new Date().toISOString();
    const rows = directory.map(athlete => {
      const providerId = clean(athlete.id);
      const prior = existing.get(providerId) as Row | undefined;
      const attempt = statsById.get(providerId);
      const stats = attempt?.stats ?? (prior?.stats || { statsAvailable:false, baseInjuryRisk:0.022 });
      const statsAvailable = Boolean(stats?.statsAvailable);
      const teamName = clean(athlete.team_name);
      return {
        id: 'bigballs:' + providerId,
        provider: 'bigballs',
        provider_id: providerId,
        espn_id: null,
        headshot_url: clean(athlete.headshot_url) || null,
        full_name: clean(athlete.name),
        position: position(athlete.position),
        nba_team: teamAbbr(teamName),
        stats,
        overall: statsAvailable ? overall(stats) : Number(prior?.overall || 45),
        injury_status: prior?.injury_status || 'Healthy',
        injury_profile: prior?.injury_profile || {status:null,baseInjuryRisk:0.022,source:'Big Balls injury feed'},
        source: statsAvailable
          ? 'Big Balls NBA ' + SEASON + '-' + String(SEASON + 1).slice(-2) + ' regular-season game log averages'
          : 'Big Balls NBA player directory; current-season game stats unavailable',
        source_updated_at: attempt ? timestamp : (prior?.source_updated_at || null),
      };
    }).filter(row=>row.full_name && row.provider_id);

    if (rows.length < 200) throw new Error('The normalized Big Balls NBA player pool is too small. Existing records were left unchanged.');
    for (let i=0;i<rows.length;i+=400) {
      const {error} = await admin.from('players').upsert(rows.slice(i,i+400),{onConflict:'id'});
      if(error) throw error;
    }
    const playersWithStats = rows.filter(row=>(row.stats as Row).statsAvailable).length;
    const attempted = batch.length;
    const pendingAfterBatch = Math.max(0, pending.length - attempted);
    const returnedGames = fetched.reduce((sum,entry)=>sum+entry.parsed.games,0);
    return new Response(JSON.stringify({
      provider:'Big Balls Sports Data',
      season:String(SEASON)+'-'+String(SEASON+1).slice(-2),
      teams:30,
      players_upserted:rows.length,
      players_with_season_stats:playersWithStats,
      players_without_season_stats:rows.length-playersWithStats,
      stats_requests_this_batch:attempted,
      stats_requests_remaining:pendingAfterBatch,
      has_more_stats:pendingAfterBatch>0,
      games_used_for_averages:returnedGames,
      stats_window:'Current regular-season games returned by Big Balls, up to 50 per player',
      cached_players:Math.max(0,directory.length-pending.length),
      updated_at:timestamp,
    }),{headers:{...cors,'Content-Type':'application/json'}});
  } catch (error) {
    const message = error instanceof Error ? error.message : 'NBA player sync failed.';
    console.error('[sync-nba-data]',message);
    return new Response(JSON.stringify({error:message}),{
      status:400,headers:{...cors,'Content-Type':'application/json'}
    });
  }
});
