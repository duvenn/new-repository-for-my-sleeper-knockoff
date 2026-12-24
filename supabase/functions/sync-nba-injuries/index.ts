import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

type Row = Record<string, any>;
const requestHeaders = {
  Accept: 'application/json, text/plain, */*',
  'User-Agent': 'CourtsideFantasy/1.0 (NBA availability sync)',
  Referer: 'https://www.espn.com/nba/',
};
function clean(value: unknown): string {
  return String(value ?? '').trim();
}
function normalizedName(value: unknown): string {
  return clean(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]/g, '');
}
function normalizedStatus(value: unknown): string {
  const status = clean(value).toLowerCase().replace(/[_\s]+/g, '-');
  if (status === 'out' || status.includes('injured-reserve') || status === 'ir') return 'OUT';
  if (status === 'doubtful') return 'DOUBTFUL';
  if (status === 'questionable' || status === 'gtd') return 'QUESTIONABLE';
  if (status === 'probable') return 'PROBABLE';
  if (status.includes('day-to-day') || status === 'day-to-day') return 'DAY-TO-DAY';
  if (status.includes('suspend')) return 'SUSPENDED';
  if (status === 'available' || status === 'active') return 'AVAILABLE';
  return status ? status.toUpperCase() : 'QUESTIONABLE';
}
async function fetchInjuries(): Promise<Row[]> {
  const response = await fetch(
    'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries',
    { headers: requestHeaders, signal: AbortSignal.timeout(15000) },
  );
  if (!response.ok) throw new Error('ESPN injury feed returned HTTP ' + response.status + '.');
  const payload = await response.json();
  if (payload?.status !== 'success' || !Array.isArray(payload?.injuries)) {
    throw new Error('ESPN injury feed returned an unexpected response. Existing player statuses were preserved.');
  }
  const flattened: Row[] = [];
  for (const teamEntry of payload.injuries) {
    const team = teamEntry?.team ?? teamEntry ?? {};
    for (const injury of teamEntry?.injuries ?? []) {
      const athlete = injury?.athlete ?? {};
      const playerId = clean(athlete?.id);
      const playerName = clean(athlete?.displayName ?? [athlete?.firstName, athlete?.lastName].filter(Boolean).join(' '));
      if (!playerId && !playerName) continue;
      flattened.push({
        espn_id: playerId || null,
        player_name: playerName,
        team_abbr: clean(injury?.team?.abbreviation ?? team?.abbreviation).toUpperCase() || null,
        status: normalizedStatus(injury?.status ?? injury?.type?.name),
        raw_status: clean(injury?.status ?? injury?.type?.name) || 'Unknown',
        injury_type: clean(injury?.details?.type ?? injury?.type?.name),
        location: clean(injury?.details?.location),
        detail: clean(injury?.details?.detail),
        side: clean(injury?.details?.side),
        return_date: clean(injury?.details?.returnDate),
        report_date: clean(injury?.date),
        short_comment: clean(injury?.shortComment),
        long_comment: clean(injury?.longComment),
      });
    }
  }
  return flattened;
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

    const injuries = await fetchInjuries();
    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: players, error: playersError } = await admin
      .from('players')
      .select('id,espn_id,full_name,nba_team')
      .eq('provider', 'espn');
    if (playersError) throw playersError;
    const rows = (players ?? []) as Row[];
    if (!rows.length) {
      throw new Error('The ESPN player pool is empty. The commissioner must sync NBA players before injury statuses can be matched.');
    }

    const byId = new Map<string, Row>();
    const byNameTeam = new Map<string, Row>();
    for (const player of rows) {
      if (player.espn_id) byId.set(String(player.espn_id), player);
      const key = normalizedName(player.full_name) + ':' + clean(player.nba_team).toUpperCase();
      if (key !== ':') byNameTeam.set(key, player);
    }
    const latestByPlayer = new Map<string, Row>();
    let unmatched = 0;
    for (const injury of injuries) {
      const player = (injury.espn_id ? byId.get(injury.espn_id) : null)
        ?? byNameTeam.get(normalizedName(injury.player_name) + ':' + clean(injury.team_abbr).toUpperCase())
        ?? rows.find(row => normalizedName(row.full_name) === normalizedName(injury.player_name));
      if (!player) {
        unmatched++;
        continue;
      }
      const previous = latestByPlayer.get(player.id);
      if (!previous || clean(injury.report_date) >= clean(previous.report_date)) {
        latestByPlayer.set(player.id, injury);
      }
    }

    // A successful league-wide response is a complete snapshot. Clear stale statuses
    // first, then write the currently listed players below. Stats and roster records remain intact.
    const { error: resetError } = await admin.from('players')
      .update({
        injury_status: 'Healthy',
        injury_profile: { status: null, baseInjuryRisk: 0.022, source: 'ESPN league-wide injury feed' },
      })
      .eq('provider', 'espn');
    if (resetError) throw resetError;

    const updates = Array.from(latestByPlayer.entries());
    let updated = 0;
    const workers = Array.from({ length: Math.min(8, updates.length) }, async (_, workerIndex) => {
      for (let i = workerIndex; i < updates.length; i += 8) {
        const [playerId, injury] = updates[i];
        const profile = {
          status: injury.status,
          rawStatus: injury.raw_status,
          reason: injury.short_comment || injury.long_comment || injury.detail || injury.injury_type || null,
          type: injury.injury_type || null,
          location: injury.location || null,
          detail: injury.detail || null,
          side: injury.side || null,
          reportDate: injury.report_date || null,
          returnDate: injury.return_date || null,
          source: 'ESPN league-wide injury feed',
          baseInjuryRisk: 0.022,
        };
        const { error } = await admin.from('players')
          .update({ injury_status: injury.status, injury_profile: profile })
          .eq('id', playerId);
        if (error) throw error;
        updated++;
      }
    });
    await Promise.all(workers);

    return new Response(JSON.stringify({
      provider: 'ESPN public NBA league-wide injury feed',
      season: String(new Date().getUTCMonth() >= 8 ? new Date().getUTCFullYear() : new Date().getUTCFullYear() - 1) + '-' + String(new Date().getUTCMonth() >= 8 ? new Date().getUTCFullYear() + 1 : new Date().getUTCFullYear()).slice(-2),
      source_timestamp: new Date().toISOString(),
      listed_injuries: injuries.length,
      player_statuses_updated: updated,
      unmatched_injuries: unmatched,
      players_in_pool: rows.length,
      note: 'Statuses are player availability listings, not game-specific NBA injury-report rows.',
    }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'NBA injury sync failed.';
    console.error('[sync-nba-injuries]', message);
    return new Response(JSON.stringify({ error: message }), {
      status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
