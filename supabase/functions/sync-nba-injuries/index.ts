import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
type Row = Record<string, any>;
const ESPN_INJURIES = 'https://site.api.espn.com/apis/site/v2/sports/basketball/nba/injuries';
const requestHeaders = {
  Accept: 'application/json, text/plain, */*',
  'User-Agent': 'CourtsideFantasy/1.0 (NBA availability sync)',
  Referer: 'https://www.espn.com/nba/',
};
function clean(value: unknown): string { return String(value ?? '').trim(); }
function normalizedName(value: unknown): string {
  return clean(value).normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]/g, '');
}
function normalizedTeam(value: unknown): string {
  const team = clean(value).toUpperCase();
  const aliases: Record<string,string> = { GS:'GSW', NY:'NYK', NO:'NOP', SA:'SAS', UTAH:'UTA', WSH:'WAS' };
  return aliases[team] || team;
}
function normalizedStatus(value: unknown): string {
  const status = clean(value).toLowerCase().replace(/[_\s]+/g, '-');
  if (status === 'out' || status.includes('injured-reserve') || status === 'ir') return 'OUT';
  if (status === 'doubtful') return 'DOUBTFUL';
  if (status === 'questionable' || status === 'gtd') return 'QUESTIONABLE';
  if (status === 'probable') return 'PROBABLE';
  if (status.includes('day-to-day')) return 'DAY-TO-DAY';
  if (status.includes('suspend')) return 'SUSPENDED';
  if (status === 'available' || status === 'active') return 'AVAILABLE';
  if (status === 'healthy') return 'Healthy';
  return status ? status.toUpperCase() : 'QUESTIONABLE';
}
async function fetchInjuries(): Promise<{ injuries: Row[]; teamGroups: number }> {
  const response = await fetch(ESPN_INJURIES, {
    headers: requestHeaders,
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error('ESPN injury feed returned HTTP ' + response.status + '. Existing player statuses were preserved.');
  const payload = await response.json();
  if (payload?.status !== 'success' || !Array.isArray(payload?.injuries)) {
    throw new Error('ESPN injury feed returned an unexpected response. Existing player statuses were preserved.');
  }
  const flattened: Row[] = [];
  for (const teamEntry of payload.injuries) {
    const team = teamEntry?.team ?? teamEntry ?? {};
    for (const injury of teamEntry?.injuries ?? []) {
      const athlete = injury?.athlete ?? {};
      const playerName = clean(athlete?.displayName ?? [athlete?.firstName, athlete?.lastName].filter(Boolean).join(' '));
      if (!playerName) continue;
      flattened.push({
        player_name: playerName,
        team_abbr: normalizedTeam(injury?.team?.abbreviation ?? team?.abbreviation) || null,
        status: normalizedStatus(injury?.status ?? injury?.type?.description),
        raw_status: clean(injury?.status ?? injury?.type?.description) || 'Unknown',
        injury_type: clean(injury?.details?.type ?? injury?.type?.description ?? injury?.type?.name),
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
  return { injuries: flattened, teamGroups: payload.injuries.length };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (req.method !== 'POST') return new Response(JSON.stringify({ error: 'Use POST.' }), {
    status: 405, headers: { ...cors, 'Content-Type': 'application/json' },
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

    const { injuries, teamGroups } = await fetchInjuries();
    if (teamGroups < 1 || injuries.length === 0) {
      throw new Error('ESPN returned an empty NBA injury snapshot. Existing player statuses were preserved.');
    }
    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    const { data: players, error: playersError } = await admin
      .from('players').select('id,full_name,nba_team').eq('provider', 'bigballs');
    if (playersError) throw playersError;
    const rows = (players ?? []) as Row[];
    if (!rows.length) throw new Error('The Big Balls player pool is empty. Sync NBA players before injury statuses can be matched.');

    const byNameTeam = new Map<string, Row>();
    const byName = new Map<string, Row[]>();
    for (const player of rows) {
      const normalized = normalizedName(player.full_name);
      const key = normalized + ':' + clean(player.nba_team).toUpperCase();
      if (normalized && player.nba_team) byNameTeam.set(key, player);
      if (normalized) byName.set(normalized, [...(byName.get(normalized) ?? []), player]);
    }

    const latestByPlayer = new Map<string, Row>();
    let unmatched = 0;
    for (const injury of injuries) {
      const name = normalizedName(injury.player_name);
      const team = clean(injury.team_abbr).toUpperCase();
      const matched = (team ? byNameTeam.get(name + ':' + team) : null)
        ?? ((byName.get(name)?.length === 1) ? byName.get(name)?.[0] : null);
      if (!matched) { unmatched++; continue; }
      const previous = latestByPlayer.get(matched.id);
      if (!previous || clean(injury.report_date) >= clean(previous.report_date)) latestByPlayer.set(matched.id, injury);
    }

    // We only clear statuses after a full league-wide snapshot has passed validation.
    const updatedAt = new Date().toISOString();
    const { error: resetError } = await admin.from('players').update({
      injury_status: 'Healthy',
      injury_profile: {
        status: null, baseInjuryRisk: 0.022,
        source: 'ESPN league-wide NBA injury feed', sourceUpdatedAt: updatedAt,
      },
    }).eq('provider', 'bigballs');
    if (resetError) throw resetError;

    const updates = Array.from(latestByPlayer.entries());
    let updated = 0;
    for (let i = 0; i < updates.length; i += 100) {
      const chunk = updates.slice(i, i + 100);
      const results = await Promise.all(chunk.map(async ([playerId, injury]) => {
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
          source: 'ESPN league-wide NBA injury feed',
          sourceUpdatedAt: updatedAt,
          baseInjuryRisk: 0.022,
        };
        const { error } = await admin.from('players').update({
          injury_status: injury.status, injury_profile: profile,
        }).eq('id', playerId);
        if (error) throw error;
        return playerId;
      }));
      updated += results.length;
    }

    return new Response(JSON.stringify({
      provider: 'ESPN public NBA league-wide injury feed',
      updated_at: updatedAt,
      team_groups: teamGroups,
      listed_injuries: injuries.length,
      player_statuses_updated: updated,
      unmatched_injuries: unmatched,
      players_in_pool: rows.length,
      note: 'ESPN injury statuses are matched to Big Balls player records by normalized player name and NBA team.',
    }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'NBA injury sync failed.';
    console.error('[sync-nba-injuries]', message);
    return new Response(JSON.stringify({ error: message }), {
      status: 400, headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
