import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const num = (value: unknown, fallback = 0): number => Number.isFinite(Number(value)) ? Number(value) : fallback;
const perGame = (total: unknown, games: unknown): number => num(total, 0) / Math.max(1, num(games, 1));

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
    const key = Deno.env.get('SPORTSDATAIO_NBA_KEY');
    const season = (Deno.env.get('SPORTSDATAIO_NBA_SEASON') || '2027').trim();

    if (!url || !anon || !service) throw new Error('Supabase server environment is incomplete.');
    if (!key) throw new Error('SPORTSDATAIO_NBA_KEY is not configured. Seed player profiles remain available without it.');
    if (!/^\d{4}$/.test(season)) throw new Error('SPORTSDATAIO_NBA_SEASON must be a four-digit season year such as 2027.');

    const auth = req.headers.get('Authorization');
    if (!auth) throw new Error('Authorization is required.');
    const userClient = createClient(url, anon, { global: { headers: { Authorization: auth } } });
    const { data: { user }, error: userError } = await userClient.auth.getUser();
    if (userError || !user) throw new Error('Invalid user session.');

    const body = await req.json();
    const leagueId = body?.league_id;
    if (!leagueId) throw new Error('league_id is required.');
    const { data: league, error: leagueError } = await userClient
      .from('leagues').select('id,commissioner_id').eq('id', leagueId).single();
    if (leagueError) throw leagueError;
    if (league.commissioner_id !== user.id) throw new Error('Only the commissioner may refresh this league player feed.');

    const scoresBase = 'https://api.sportsdata.io/v3/nba/scores/json/';
    const statsBase = 'https://api.sportsdata.io/v3/nba/stats/json/';
    const headers = { 'Ocp-Apim-Subscription-Key': key };
    const [playersResponse, statsResponse] = await Promise.all([
      fetch(scoresBase + 'Players', { headers }),
      fetch(statsBase + 'PlayerSeasonStats/' + encodeURIComponent(season), { headers }),
    ]);

    if (!playersResponse.ok) throw new Error('SportsDataIO Players feed returned HTTP ' + playersResponse.status + '.');
    if (!statsResponse.ok) throw new Error('SportsDataIO PlayerSeasonStats/' + season + ' feed returned HTTP ' + statsResponse.status + '.');

    const [players, seasonStats] = await Promise.all([playersResponse.json(), statsResponse.json()]) as [any[], any[]];
    if (!Array.isArray(players) || !Array.isArray(seasonStats)) throw new Error('SportsDataIO returned an unexpected response shape.');

    const statsById = new Map(seasonStats.filter(p => p.PlayerID != null).map(p => [String(p.PlayerID), p]));
    const rows = players
      .filter(p => p.PlayerID != null && p.FirstName && p.LastName && p.Team)
      .map(p => {
        const id = String(p.PlayerID);
        const raw = statsById.get(id) || {};
        const games = Math.max(1, num(raw.Games, 1));
        const points = perGame(raw.Points, games);
        const rebounds = perGame(raw.Rebounds, games);
        const assists = perGame(raw.Assists, games);
        const steals = perGame(raw.Steals, games);
        const blocks = perGame(raw.BlockedShots, games);
        const turnovers = perGame(raw.Turnovers, games);
        const minutes = perGame(raw.Minutes, games);
        const threes = perGame(raw.ThreePointersMade, games);
        const attempts = num(raw.FieldGoalsAttempted, 0) + 0.44 * num(raw.FreeThrowsAttempted, 0);
        const trueShooting = attempts > 0 ? num(raw.Points, 0) / (2 * attempts) : 0.55;
        const usage = num(raw.UsageRate, 0.21);
        const injuryStatus = p.InjuryStatus || 'Healthy';
        const injuryProfile = {
          status: p.InjuryStatus || null,
          body_part: p.InjuryBodyPart || null,
          description: p.InjuryNotes || null,
          start_date: p.InjuryStartDate || null,
          baseInjuryRisk: p.InjuryStatus && String(p.InjuryStatus).toLowerCase() !== 'healthy' ? 0.04 : 0.022,
        };
        const overall = Math.max(45, Math.min(99, Math.round(
          54 + points * 0.55 + rebounds * 0.65 + assists * 0.55 + steals * 0.7 + blocks * 0.7 - turnovers * 0.7
        )));

        return {
          id: 'sportsdataio:' + id,
          provider: 'sportsdataio',
          provider_id: id,
          full_name: (p.FirstName + ' ' + p.LastName).trim(),
          position: p.Position || 'UTIL',
          nba_team: p.Team,
          stats: {
            ppg: Number(points.toFixed(2)),
            rpg: Number(rebounds.toFixed(2)),
            apg: Number(assists.toFixed(2)),
            spg: Number(steals.toFixed(2)),
            bpg: Number(blocks.toFixed(2)),
            topg: Number(turnovers.toFixed(2)),
            threes: Number(threes.toFixed(2)),
            minutes: Number(minutes.toFixed(2)),
            usage,
            trueShooting: Number(Math.min(0.8, Math.max(0.3, trueShooting)).toFixed(4)),
            baseInjuryRisk: injuryProfile.baseInjuryRisk,
          },
          overall,
          injury_status: injuryStatus,
          injury_profile: injuryProfile,
          source: 'SportsDataIO NBA ' + season,
          source_updated_at: new Date().toISOString(),
        };
      });

    if (!rows.length) throw new Error('The provider returned no usable NBA player rows.');
    const admin = createClient(url, service, { auth: { autoRefreshToken: false, persistSession: false } });
    for (let i = 0; i < rows.length; i += 400) {
      const { error } = await admin.from('players').upsert(rows.slice(i, i + 400), { onConflict: 'id' });
      if (error) throw error;
    }

    return new Response(JSON.stringify({
      provider: 'SportsDataIO',
      season,
      players_upserted: rows.length,
      players_with_injury_status: rows.filter(p => p.injury_status !== 'Healthy').length,
      updated_at: new Date().toISOString(),
    }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Provider sync failed.';
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
