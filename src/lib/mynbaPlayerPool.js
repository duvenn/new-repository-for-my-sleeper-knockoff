export const MYNBA_PLAYER_POOL_CACHE_KEY = 'courtside-mynba-player-pool-v1';

let refreshPromise = null;

export function readCachedMyNBAPlayerPool() {
  try {
    const rows = JSON.parse(localStorage.getItem(MYNBA_PLAYER_POOL_CACHE_KEY) || '[]');
    return Array.isArray(rows) ? rows.filter(player => player?.id && player?.name && player?.team) : [];
  } catch {
    return [];
  }
}

function normalizePlayerRow(row) {
  const raw = row.stats || {};
  const gamesPlayed = Number(raw.gamesPlayed || raw.gp || 0);
  const totals = gamesPlayed > 0 && Number(raw.ppg) > 100;
  const average = key => {
    const value = Number(raw[key]);
    return Number.isFinite(value) ? (totals ? value / gamesPlayed : value) : 0;
  };
  const ppg = average('ppg');
  const rpg = average('rpg');
  const apg = average('apg');
  const spg = average('spg');
  const bpg = average('bpg');
  const topg = average('topg');
  const fppg = average('fppg');
  const statsAvailable = raw.statsAvailable !== false;
  const sourceOverall = Number(row.overall ?? raw.overall);
  const overall = Number.isFinite(sourceOverall) && sourceOverall >= 55 && sourceOverall <= 99
    ? Math.round(sourceOverall)
    : statsAvailable
      ? Math.max(55, Math.min(99, Math.round(60 + ppg * .55 + rpg * .72 + apg * .62 + spg * 1.2 + bpg * 1.1)))
      : 65;

  return {
    id: row.id,
    name: row.full_name,
    team: row.nba_team,
    position: row.position || 'G',
    overall,
    espnId: row.espn_id || null,
    headshotUrl: row.headshot_url || null,
    injuryStatus: row.injury_status || 'Healthy',
    stats: {
      ...raw, ppg, rpg, apg, spg, bpg, topg, fppg, overall,
      minutes: Number(raw.minutes || 30),
      statsAvailable,
    },
  };
}

export async function refreshMyNBAPlayerPool(supabase) {
  if (!supabase) return readCachedMyNBAPlayerPool();
  if (refreshPromise) return refreshPromise;

  refreshPromise = (async () => {
    const { data, error } = await supabase
      .from('players')
      .select('id,provider,full_name,position,nba_team,stats,overall,injury_status,espn_id,headshot_url')
      .eq('provider', 'courtside')
      .order('full_name')
      .limit(1200);
    if (error) throw error;

    const normalized = (data || []).map(normalizePlayerRow).filter(player => player.id && player.name && player.team);
    if (normalized.length) {
      try {
        localStorage.setItem(MYNBA_PLAYER_POOL_CACHE_KEY, JSON.stringify(normalized));
      } catch (error) {
        console.warn('MyNBA player cache could not be written; live data remains available.', error);
      }
    }
    return normalized;
  })().finally(() => {
    refreshPromise = null;
  });

  return refreshPromise;
}
