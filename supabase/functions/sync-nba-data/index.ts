import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const num = (value: unknown, fallback = 0): number =>
  Number.isFinite(Number(value)) ? Number(value) : fallback;

const round = (value: number, places = 2): number =>
  Number(value.toFixed(places));

const normalizePosition = (value: unknown): string => {
  const position = String(value ?? '').trim().toUpperCase();
  if (position === 'C' || position.includes('CENTER')) return 'C';
  if (position === 'PG' || position.includes('POINT GUARD')) return 'PG';
  if (position === 'SG' || position.includes('SHOOTING GUARD')) return 'SG';
  if (position === 'SF' || position.includes('SMALL FORWARD')) return 'SF';
  if (position === 'PF' || position.includes('POWER FORWARD')) return 'PF';
  if (position === 'G' || position.startsWith('G-')) return 'G';
  if (position === 'F' || position.startsWith('F-')) return 'F';
  return 'UTIL';
};

const currentSeason = () => {
  const now = new Date();
  const year = now.getUTCFullYear();
  // The NBA regular season begins in the fall.
  const start = now.getUTCMonth() >= 8 ? year : year - 1;
  return `${start}-${String(start + 1).slice(-2)}`;
};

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

    const body = await req.json();
    const leagueId = body?.league_id;
    if (!leagueId) throw new Error('league_id is required.');

    const { data: league, error: leagueError } = await userClient
      .from('leagues')
      .select('id,commissioner_id')
      .eq('id', leagueId)
      .single();
    if (leagueError) throw leagueError;
    if (league.commissioner_id !== user.id) {
      throw new Error('Only the commissioner may refresh this league player feed.');
    }

    const season = typeof body?.season === 'string' && /^\\d{4}-\\d{2}$/.test(body.season)
      ? body.season
      : currentSeason();
    const params = new URLSearchParams({
      College: '',
      Conference: '',
      Country: '',
      DateFrom: '',
      DateTo: '',
      Division: '',
      DraftPick: '',
      DraftYear: '',
      GameScope: '',
      GameSegment: '',
      Height: '',
      LastNGames: '0',
      LeagueID: '00',
      Location: '',
      MeasureType: 'Base',
      Month: '0',
      OpponentTeamID: '0',
      Outcome: '',
      PORound: '0',
      PerMode: 'PerGame',
      Period: '0',
      PlayerExperience: '',
      PlayerPosition: '',
      PlusMinus: 'N',
      Rank: 'N',
      Season: season,
      SeasonSegment: '',
      SeasonType: 'Regular Season',
      ShotClockRange: '',
      StarterBench: '',
      TeamID: '0',
      TwoWay: '0',
      VsConference: '',
      VsDivision: '',
      Weight: '',
    });

    const response = await fetch(
      'https://stats.nba.com/stats/leaguedashplayerstats?' + params.toString(),
      {
        headers: {
          'Accept': 'application/json, text/plain, */*',
          'Origin': 'https://www.nba.com',
          'Referer': 'https://www.nba.com/',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36',
          'x-nba-stats-origin': ' stats',
          'x-nba-stats-token': 'true',
        },
      },
    );

    if (!response.ok) {
      throw new Error(`NBA.com stats feed returned HTTP ${response.status}. The free public feed may rate-limit or block automated requests; no player records were changed.`);
    }

    const payload = await response.json();
    const resultSet = payload?.resultSets?.[0] ?? payload?.resultSet;
    const headers: string[] = resultSet?.headers ?? [];
    const data: unknown[][] = resultSet?.rowSet ?? [];
    if (!headers.length || !Array.isArray(data)) {
      throw new Error('NBA.com returned an unexpected player-stats response. No player records were changed.');
    }

    const index = (name: string) => headers.indexOf(name);
    const get = (row: unknown[], name: string, fallback: unknown = 0) => {
      const i = index(name);
      return i >= 0 ? row[i] ?? fallback : fallback;
    };

    // Enrich NBA.com player records with ESPN's own athlete IDs for headshots.
    const espnIdByName = new Map<string, { id: string; position: string }>();
    try {
      const teamsResponse = await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams?limit=1000');
      if (!teamsResponse.ok) throw new Error('ESPN team index unavailable.');
      const teamsPayload = await teamsResponse.json();
      const teams = (teamsPayload?.sports ?? []).flatMap((sport: any) => sport?.leagues ?? [])
        .flatMap((league: any) => league?.teams ?? [])
        .map((entry: any) => entry?.team ?? entry)
        .filter((team: any) => team?.id);
      const uniqueTeams = Array.from(new Map(teams.map((team: any) => [String(team.id), team])).values());
      const rosterResults = await Promise.all(uniqueTeams.map(async (team: any) => {
        const response = await fetch('https://site.api.espn.com/apis/site/v2/sports/basketball/nba/teams/' + encodeURIComponent(String(team.id)) + '/roster');
        if (!response.ok) return [];
        const roster = await response.json();
        return Array.isArray(roster?.athletes) ? roster.athletes : [];
      }));
      for (const athlete of rosterResults.flat()) {
        const id = String(athlete?.id ?? '').trim();
        const name = String(athlete?.fullName ?? athlete?.displayName ?? '').trim();
        if (!id || !name) continue;
        const position = String(athlete?.position?.abbreviation ?? 'UTIL').toUpperCase();
        espnIdByName.set(name.toLowerCase().replace(/[^a-z0-9]/g, ''), { id, position: ['PG','SG','SF','PF','C'].includes(position) ? position : 'UTIL' });
      }
    } catch (error) {
      console.warn('ESPN roster enrichment unavailable; NBA stats will still sync without photo IDs.', error);
    }

    const rows = data
      .filter((row) => get(row, 'PLAYER_ID') != null && String(get(row, 'PLAYER_NAME', '')).trim())
      .map((row) => {
        const providerId = String(get(row, 'PLAYER_ID'));
        const name = String(get(row, 'PLAYER_NAME')).trim();
        const team = String(get(row, 'TEAM_ABBREVIATION', 'FA')).trim() || 'FA';
        const espn = espnIdByName.get(name.toLowerCase().replace(/[^a-z0-9]/g, ''));
        const ppg = num(get(row, 'PTS'));
        const rpg = num(get(row, 'REB'));
        const apg = num(get(row, 'AST'));
        const spg = num(get(row, 'STL'));
        const bpg = num(get(row, 'BLK'));
        const topg = num(get(row, 'TOV'));
        const threes = num(get(row, 'FG3M'));
        const minutes = num(get(row, 'MIN'));
        const oreb = num(get(row, 'OREB'));
        const dreb = num(get(row, 'DREB'));
        const fgm = num(get(row, 'FGM'));
        const fga = num(get(row, 'FGA'));
        const ftm = num(get(row, 'FTM'));
        const fta = num(get(row, 'FTA'));
        const threeAtt = num(get(row, 'FG3A'));
        const personalFouls = num(get(row, 'PF'));
        const usage = num(get(row, 'USG_PCT'), 0.2);
        const ts = num(get(row, 'TS_PCT'), 0.55);
        const overall = Math.max(45, Math.min(99, Math.round(
          54 + ppg * 0.55 + rpg * 0.65 + apg * 0.55 + spg * 0.7 + bpg * 0.7 - topg * 0.7
        )));

        return {
          id: 'nba:' + providerId,
          provider: 'nba.com',
          provider_id: providerId,
          full_name: name,
          position: normalizePosition(get(row, 'PLAYER_POSITION', espn?.position || 'UTIL')),
          espn_id: espn?.id || null,
          nba_team: team,
          stats: {
            ppg: round(ppg),
            rpg: round(rpg),
            apg: round(apg),
            spg: round(spg),
            bpg: round(bpg),
            topg: round(topg),
            threes: round(threes),
            threeAtt: round(threeAtt),
            oreb: round(oreb),
            dreb: round(dreb),
            fgm: round(fgm),
            fga: round(fga),
            ftm: round(ftm),
            fta: round(fta),
            pf: round(personalFouls),
            minutes: round(minutes),
            usage: round(usage, 4),
            trueShooting: round(Math.min(0.85, Math.max(0.3, ts)), 4),
            baseInjuryRisk: 0.022,
          },
          overall,
          // NBA.com's public player-stats endpoint does not include current injury reports.
          injury_status: 'Unknown',
          injury_profile: {
            status: null,
            body_part: null,
            description: null,
            start_date: null,
            baseInjuryRisk: 0.022,
            source: 'NBA.com player stats; injury data unavailable',
          },
          source: 'NBA.com ' + season + ' Regular Season per-game stats',
          source_updated_at: new Date().toISOString(),
        };
      });

    if (!rows.length) {
      throw new Error('NBA.com returned no usable player rows. Existing player records were left unchanged.');
    }

    const admin = createClient(url, service, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    for (let i = 0; i < rows.length; i += 400) {
      const { error } = await admin.from('players').upsert(rows.slice(i, i + 400), { onConflict: 'id' });
      if (error) throw error;
    }

    return new Response(JSON.stringify({
      provider: 'NBA.com public stats feed',
      season,
      players_upserted: rows.length,
      injury_data: 'Not provided by this endpoint; injury_status is Unknown.',
      updated_at: new Date().toISOString(),
    }), { headers: { ...cors, 'Content-Type': 'application/json' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'NBA.com sync failed.';
    return new Response(JSON.stringify({ error: message }), {
      status: 400,
      headers: { ...cors, 'Content-Type': 'application/json' },
    });
  }
});
