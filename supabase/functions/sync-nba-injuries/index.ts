import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';
import { asyncBufferFromUrl, parquetReadObjects } from 'https://esm.sh/hyparquet@1.35.3';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const REPORT_COLUMNS = [
  'report_datetime',
  'game_date',
  'game_time',
  'report_matchup',
  'away_team_abbr',
  'home_team_abbr',
  'team',
  'report_player_name',
  'current_status',
  'reason',
  'previous_status',
  'game_id',
  'team_id',
  'person_id',
  'match_method',
];

function dateValue(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  if (typeof value === 'number') return new Date(value).toISOString().slice(0, 10);
  return String(value ?? '').slice(0, 10);
}

function timestampValue(value: unknown): string {
  if (value instanceof Date) return value.toISOString().replace('T', ' ').slice(0, 19);
  if (typeof value === 'number') return new Date(value).toISOString().replace('T', ' ').slice(0, 19);
  return String(value ?? '').replace('T', ' ').slice(0, 19);
}

function dateInNewYork(offsetDays = 0): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date()).split('-').map(Number);
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + offsetDays));
  return date.toISOString().slice(0, 10);
}

function slug(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 64);
}

function seasonEndYear(): number {
  const now = new Date();
  return now.getUTCMonth() >= 8 ? now.getUTCFullYear() + 1 : now.getUTCFullYear();
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Use POST.' }), {
      status: 405,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }

  try {
    const url = Deno.env.get('SUPABASE_URL');
    const anon = Deno.env.get('SUPABASE_ANON_KEY');
    const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anon || !service) throw new Error('Supabase server environment is incomplete.');

    const authorization = req.headers.get('Authorization');
    if (!authorization) throw new Error('Authorization is required.');
    const userClient = createClient(url, anon, {
      global: { headers: { Authorization: authorization } },
    });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) throw new Error('Invalid user session.');

    const body = await req.json().catch(() => ({}));
    const force = body?.force === true;
    const admin = createClient(url, service, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: newest, error: newestError } = await admin
      .from('nba_injury_reports')
      .select('updated_at')
      .order('updated_at', { ascending: false })
      .limit(1)
      .maybeSingle();
    if (newestError) throw newestError;

    if (newest?.updated_at) {
      const ageMs = Date.now() - new Date(newest.updated_at).getTime();
      const cacheWindowMs = force ? 60 * 1000 : 12 * 60 * 1000;
      if (ageMs >= 0 && ageMs < cacheWindowMs) {
        return new Response(JSON.stringify({
          provider: 'NBA official injury report via SportsDataverse structured archive',
          cached: true,
          last_synced_at: newest.updated_at,
          retry_after_seconds: Math.ceil((cacheWindowMs - ageMs) / 1000),
        }), { headers: { ...cors, 'Content-Type': 'application/json' } });
      }
    }

    const endYear = seasonEndYear();
    const sourceUrl = `https://github.com/sportsdataverse/sportsdataverse-data/releases/download/nba_stats_injury_report/injury_report_${endYear}.parquet`;
    const file = await asyncBufferFromUrl({ url: sourceUrl });
    const sourceRows = await parquetReadObjects({
      file,
      columns: REPORT_COLUMNS,
    }) as Record<string, unknown>[];

    if (!Array.isArray(sourceRows) || !sourceRows.length) {
      throw new Error('The published injury archive returned no rows. Existing reports were preserved.');
    }

    const today = dateInNewYork(0);
    const endDate = dateInNewYork(3);
    const eligible = sourceRows.filter((row) => {
      const day = dateValue(row.game_date);
      return day >= today && day <= endDate && Boolean(row.report_datetime);
    });

    // Keep the newest published report version for each game date.
    const latestByDate = new Map<string, string>();
    for (const row of eligible) {
      const day = dateValue(row.game_date);
      const stamp = timestampValue(row.report_datetime);
      if (!day || !stamp) continue;
      if (!latestByDate.has(day) || stamp > latestByDate.get(day)!) {
        latestByDate.set(day, stamp);
      }
    }

    const selected = eligible.filter((row) =>
      timestampValue(row.report_datetime) === latestByDate.get(dateValue(row.game_date))
    );

    const rows = selected.map((row) => {
      const gameDate = dateValue(row.game_date);
      const playerId = row.person_id == null ? null : String(row.person_id);
      const playerName = row.report_player_name == null || !String(row.report_player_name).trim()
        ? null
        : String(row.report_player_name).trim();
      const team = String(row.team ?? '').trim();
      const matchup = String(row.report_matchup ?? '').trim();
      const identity = playerId || slug(playerName) || 'team-submission';
      const id = [gameDate, slug(matchup), slug(team), identity].join(':');

      return {
        id,
        game_id: row.game_id == null ? null : String(row.game_id),
        game_date: gameDate,
        game_time: row.game_time == null ? null : String(row.game_time),
        matchup: matchup || null,
        away_team_abbr: row.away_team_abbr == null ? null : String(row.away_team_abbr),
        home_team_abbr: row.home_team_abbr == null ? null : String(row.home_team_abbr),
        team_abbr: team || null,
        team_id: row.team_id == null ? null : String(row.team_id),
        player_name: playerName,
        player_id: playerId,
        current_status: row.current_status == null ? null : String(row.current_status),
        reason: row.reason == null ? null : String(row.reason),
        previous_status: row.previous_status == null ? null : String(row.previous_status),
        match_method: row.match_method == null ? null : String(row.match_method),
        report_datetime: timestampValue(row.report_datetime),
        updated_at: new Date().toISOString(),
      };
    }).filter((row) => row.game_date && row.report_datetime && row.team_abbr);

    if (!rows.length) {
      throw new Error('No current or upcoming injury reports were found. Existing reports were preserved.');
    }

    for (let i = 0; i < rows.length; i += 500) {
      const { error } = await admin
        .from('nba_injury_reports')
        .upsert(rows.slice(i, i + 500), { onConflict: 'id' });
      if (error) throw error;
    }

    // After the current snapshot is safely upserted, retire older versions for those dates.
    for (const [day, stamp] of latestByDate.entries()) {
      const { error } = await admin
        .from('nba_injury_reports')
        .delete()
        .eq('game_date', day)
        .lt('report_datetime', stamp);
      if (error) throw error;
    }
    const { error: expiredError } = await admin
      .from('nba_injury_reports')
      .delete()
      .lt('game_date', today);
    if (expiredError) throw expiredError;

    return new Response(JSON.stringify({
      provider: 'NBA official injury report via SportsDataverse structured archive',
      season_end_year: endYear,
      date_range: { from: today, through: endDate },
      report_versions: latestByDate.size,
      rows_upserted: rows.length,
      player_reports: rows.filter((row) => row.player_name).length,
      team_submissions_pending: rows.filter((row) => !row.player_name).length,
      attribution: 'SportsDataverse injury report archive (CC BY 4.0), sourced from NBA official reports.',
      updated_at: new Date().toISOString(),
    }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'NBA injury sync failed.';
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
