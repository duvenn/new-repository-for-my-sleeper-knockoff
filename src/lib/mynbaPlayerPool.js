export const MYNBA_PLAYER_POOL_CACHE_KEY = 'courtside-mynba-player-pool-v1';
const MYNBA_PLAYER_POOL_CACHED_AT_KEY = 'courtside-mynba-player-pool-cached-at-v1';
const MYNBA_PLAYER_POOL_TTL_MS = 30 * 60 * 1000;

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
  const cached = readCachedMyNBAPlayerPool();
  if (!supabase) return cached;
  if (refreshPromise) return refreshPromise;
  try {
    const cachedAt = Number(localStorage.getItem(MYNBA_PLAYER_POOL_CACHED_AT_KEY) || 0);
    if (cached.length && cachedAt && Date.now() - cachedAt < MYNBA_PLAYER_POOL_TTL_MS) return cached;
  } catch {}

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
        localStorage.setItem(MYNBA_PLAYER_POOL_CACHED_AT_KEY, String(Date.now()));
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

export function getMyNBAPortraitUrls(players = []) {
  return [...new Set(
    (Array.isArray(players) ? players : [])
      .map(player => player?.headshotUrl || player?.headshot_url)
      .filter(url => typeof url === 'string' && /^https?:\/\//i.test(url))
  )];
}

export async function preloadMyNBAPortraits(players = [], onProgress = () => {}, options = {}) {
  const urls = getMyNBAPortraitUrls(players);
  const concurrency = Math.max(1, Math.min(24, Number(options.concurrency) || 14));
  const timeoutMs = Math.max(1000, Number(options.timeoutMs) || 7000);
  const totalTimeoutMs = Math.max(timeoutMs, Number(options.totalTimeoutMs) || 18000);
  let completed = 0;
  let loaded = 0;
  let failed = 0;
  let nextIndex = 0;
  const deadline = Date.now() + totalTimeoutMs;

  const report = () => {
    try {
      onProgress({
        completed,
        total: urls.length,
        loaded,
        failed,
        percent: urls.length ? Math.round((completed / urls.length) * 100) : 100,
      });
    } catch (error) {
      console.warn('Portrait preload progress callback failed:', error);
    }
  };

  if (!urls.length || typeof Image === 'undefined') {
    report();
    return { total: urls.length, completed: urls.length, loaded: 0, failed: urls.length };
  }

  const loadOne = url => new Promise(resolve => {
    const image = new Image();
    let settled = false;
    const finish = success => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      image.onload = null;
      image.onerror = null;
      if (success) loaded += 1;
      else failed += 1;
      completed += 1;
      report();
      resolve();
    };
    const remaining = Math.max(1, deadline - Date.now());
    const timer = setTimeout(() => finish(false), Math.min(timeoutMs, remaining));
    image.decoding = 'async';
    image.loading = 'eager';
    image.referrerPolicy = 'no-referrer';
    image.onload = () => finish(true);
    image.onerror = () => finish(false);
    image.src = url;
    if (image.complete && image.naturalWidth > 0) finish(true);
  });

  const worker = async () => {
    while (Date.now() < deadline) {
      const index = nextIndex++;
      if (index >= urls.length) return;
      await loadOne(urls[index]);
    }
  };

  await Promise.all(Array.from({ length: Math.min(concurrency, urls.length) }, worker));
  if (completed < urls.length) {
    const remaining = urls.length - completed;
    failed += remaining;
    completed = urls.length;
    report();
  }
  return { total: urls.length, completed, loaded, failed };
}
