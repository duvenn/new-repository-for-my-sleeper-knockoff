#!/usr/bin/env node
/**
 * Search Wikimedia Commons for real, in-game basketball photos for every player
 * in public/assets/myteam-player-photos/roster-map.json.
 *
 * Run from the repository root:
 *   node scripts/fetch-wikimedia-player-photos.mjs
 *   node scripts/fetch-wikimedia-player-photos.mjs --limit 25
 *   node scripts/fetch-wikimedia-player-photos.mjs --search-only
 *
 * Downloads are conservative and remain marked needs-visual-review. The script
 * does not crop, remove backgrounds, or silently substitute generated art.
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ROSTER_FILE = path.join(ROOT, 'public/assets/myteam-player-photos/roster-map.json');
const OUTPUT_DIR = path.join(ROOT, 'public/assets/myteam-player-photos');
const MANIFEST_FILE = path.join(OUTPUT_DIR, 'photo-source-manifest.json');
const CURATED_FILE = path.join(OUTPUT_DIR, 'verified-action-photo-candidates.json');
const USER_AGENT = 'PlayCourtsidePhotoAssetResearch/1.0 (development asset curation)';
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_LICENSES = /^(CC BY (2\.0|3\.0|4\.0)|CC0|Public domain|Public Domain|PD-self|PD-USGov)$/i;
const ACTION_CONTEXT = /\b(game|playing|played|shoot|shooting|dunk|dunking|match|layup|rebound|dribble|action|defend|defense|three[- ]point|free throw|attempts? a jumper|attempts? a jump shot|goes up for|scores)\b/i;
const BLOCKED_CONTEXT = /\b(portrait|headshot|trading card|logo|signature|statue|wax figure|video game|2k[0-9]{2})\b/i;

const args = process.argv.slice(2);
const searchOnly = args.includes('--search-only');
const limitIndex = args.indexOf('--limit');
const limit = limitIndex >= 0 ? Math.max(1, Number(args[limitIndex + 1]) || 1) : Infinity;
const offsetIndex = args.indexOf('--offset');
const offset = offsetIndex >= 0 ? Math.max(0, Number(args[offsetIndex + 1]) || 0) : 0;

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const normalize = value => String(value ?? '')
  .normalize('NFKD')
  .replace(/[\u0300-\u036f]/g, '')
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, ' ')
  .trim();
const plain = value => String(value ?? '')
  .replace(/<[^>]*>/g, ' ')
  .replace(/&amp;/g, '&')
  .replace(/&quot;/g, '"')
  .replace(/&#39;/g, "'")
  .replace(/&lt;/g, '<')
  .replace(/&gt;/g, '>')
  .replace(/\s+/g, ' ')
  .trim();
const slug = value => normalize(value).replace(/\s+/g, '-');

async function getJson(url) {
  for (let attempt = 0; attempt < 4; attempt++) {
    const response = await fetch(url, { headers: { 'User-Agent': USER_AGENT } });
    if (response.ok) return response.json();
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === 3) {
      throw new Error(`HTTP ${response.status} for ${url}`);
    }
    const retryAfter = Number(response.headers.get('retry-after') || 0) * 1000;
    await sleep(Math.max(retryAfter, 1000 * (attempt + 1)));
  }
  throw new Error(`Unable to fetch JSON after retries: ${url}`);
}

function licenseFor(info) {
  const meta = info.extmetadata ?? {};
  const short = plain(meta.LicenseShortName?.value || '');
  const url = plain(meta.LicenseUrl?.value || '');
  if (!ALLOWED_LICENSES.test(short)) return null;
  return { short, url, artist: plain(meta.Artist?.value || 'Unknown photographer') };
}

function makeCandidate(player, page) {
  const info = page.imageinfo?.[0];
  if (!info || !/^image\/(jpeg|png|webp)$/i.test(info.mime || '')) return null;
  const license = licenseFor(info);
  if (!license) return null;

  const title = plain(page.title || '').replace(/^File:/i, '');
  const description = plain(info.extmetadata?.ImageDescription?.value || '');
  const text = normalize(title + ' ' + description);
  const playerName = normalize(player.name);
  const tokens = playerName.split(' ').filter(Boolean);
  const nameMatches = tokens.length > 0 && tokens.every(token => text.split(' ').includes(token));
  if (!nameMatches) return null;
  if (!ACTION_CONTEXT.test(title + ' ' + description)) return null;
  if (BLOCKED_CONTEXT.test(title)) return null;

  const titleText = normalize(title);
  const exactTitle = titleText.includes(playerName) ? 12 : 0;
  const actionWords = /\b(in action|game action|during a game|shooting|dunking|playing)\b/i.test(title + ' ' + description) ? 4 : 0;
  const portraitPenalty = /\b(portrait|headshot)\b/i.test(title + ' ' + description) ? 20 : 0;
  return {
    title,
    description,
    pageUrl: info.descriptionurl || '',
    downloadUrl: info.thumburl || info.url || '',
    mime: info.mime,
    width: info.thumbwidth || info.width || null,
    height: info.thumbheight || info.height || null,
    score: exactTitle + actionWords - portraitPenalty,
    license,
  };
}

async function findCandidate(player, curatedCandidates = []) {
  const curated = curatedCandidates.find(item => normalize(item.playerName) === normalize(player.name));
  if (curated) {
    const url = new URL('https://commons.wikimedia.org/w/api.php');
    url.search = new URLSearchParams({
      action: 'query',
      titles: 'File:' + curated.commonsTitle,
      prop: 'imageinfo',
      iiprop: 'url|size|mime|extmetadata',
      iiurlwidth: '1200',
      format: 'json',
      formatversion: '2',
    }).toString();
    const data = await getJson(url);
    const page = (data.query?.pages ?? []).find(item => item.imageinfo?.length);
    const info = page?.imageinfo?.[0];
    const license = info ? licenseFor(info) : null;
    if (!info || !license || license.short.toLowerCase() !== curated.license.toLowerCase()) {
      throw new Error('Curated source license did not match reviewed candidate');
    }
    return {
      title: plain(page.title || curated.commonsTitle).replace(/^File:/i, ''),
      description: plain(info.extmetadata?.ImageDescription?.value || curated.description || ''),
      pageUrl: info.descriptionurl || curated.sourcePage,
      downloadUrl: info.thumburl || info.url || '',
      mime: info.mime,
      width: info.thumbwidth || info.width || null,
      height: info.thumbheight || info.height || null,
      score: 100,
      license,
      curatedFilename: curated.filename,
      teamAtPhotoCapture: curated.teamAtPhotoCapture || null,
      curatorNotes: curated.notes || '',
    };
  }

  const url = new URL('https://commons.wikimedia.org/w/api.php');
  url.search = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: `"${player.name}" basketball`,
    gsrnamespace: '6',
    gsrlimit: '8',
    prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata',
    iiurlwidth: '1200',
    format: 'json',
    formatversion: '2',
  }).toString();

  const data = await getJson(url);
  const pages = data.query?.pages ?? [];
  const candidates = pages
    .map(page => makeCandidate(player, page))
    .filter(Boolean)
    .sort((a, b) => b.score - a.score || (a.width || 0) - (b.width || 0));
  return candidates[0] ?? null;
}

async function downloadCandidate(candidate, player) {
  if (!candidate.downloadUrl) return null;
  const response = await fetch(candidate.downloadUrl, { headers: { 'User-Agent': USER_AGENT } });
  if (!response.ok) throw new Error(`Image HTTP ${response.status}: ${candidate.downloadUrl}`);
  const buffer = Buffer.from(await response.arrayBuffer());
  if (!buffer.length || buffer.length > MAX_BYTES) {
    throw new Error(`Image size outside allowed range (${buffer.length} bytes)`);
  }

  const ext = candidate.mime === 'image/png' ? 'png' : candidate.mime === 'image/webp' ? 'webp' : 'jpg';
  const idSuffix = slug(String(player.id).split(':').at(-1)).slice(0, 8);
  const filename = candidate.curatedFilename || `${slug(player.name)}-${slug(player.team)}-${idSuffix}.${ext}`;
  const fullPath = path.join(OUTPUT_DIR, filename);
  await fs.writeFile(fullPath, buffer);
  return { filename, bytes: buffer.length };
}

async function main() {
  const roster = JSON.parse(await fs.readFile(ROSTER_FILE, 'utf8'));
  const curatedManifest = JSON.parse(await fs.readFile(CURATED_FILE, 'utf8'));
  const curatedCandidates = curatedManifest.allowedForDownload ?? [];
  const players = roster.players.slice(offset, offset + limit);
  const manifest = {
    generatedAt: new Date().toISOString(),
    source: 'Wikimedia Commons API',
    rosterSnapshotDate: roster.snapshotDate,
    rosterTotalPlayers: roster.players.length,
    offset,
    totalPlayersChecked: players.length,
    downloadedCount: 0,
    needsReviewCount: 0,
    notFoundCount: 0,
    errors: [],
    players: [],
  };

  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  // Commons API requests are deliberately sequential and paced to avoid overloading the service.
  for (let index = 0; index < players.length; index += 1) {
    const group = players.slice(index, index + 1);
    const results = await Promise.all(group.map(async player => {
      try {
        const candidate = await findCandidate(player, curatedCandidates);
        await sleep(700);
        if (!candidate) {
          return { playerId: player.id, name: player.name, databaseTeam: player.team, status: 'no-qualified-photo-found' };
        }
        const result = {
          playerId: player.id,
          name: player.name,
          databaseTeam: player.team,
          position: player.position,
          status: searchOnly ? 'candidate-found-needs-visual-review' : 'candidate-found-needs-visual-review',
          sourceTitle: candidate.title,
          sourcePage: candidate.pageUrl,
          artist: candidate.license.artist,
          license: candidate.license.short,
          licenseUrl: candidate.license.url,
          description: candidate.description,
          teamAtPhotoCapture: candidate.teamAtPhotoCapture || null,
          curatorNotes: candidate.curatorNotes || '',
          imageSize: { width: candidate.width, height: candidate.height },
        };
        if (!searchOnly) {
          const downloaded = await downloadCandidate(candidate, player);
          if (downloaded) {
            result.localPath = `public/assets/myteam-player-photos/${downloaded.filename}`;
            result.bytes = downloaded.bytes;
            result.status = 'downloaded-needs-visual-review';
          }
        }
        return result;
      } catch (error) {
        return { playerId: player.id, name: player.name, databaseTeam: player.team, status: 'error', error: String(error.message || error) };
      }
    }));
    manifest.players.push(...results);
    manifest.downloadedCount = manifest.players.filter(p => p.status === 'downloaded-needs-visual-review').length;
    manifest.needsReviewCount = manifest.players.filter(p => p.status.includes('candidate-found') || p.status.includes('downloaded')).length;
    manifest.notFoundCount = manifest.players.filter(p => p.status === 'no-qualified-photo-found').length;
    manifest.errors = manifest.players.filter(p => p.status === 'error').map(p => ({ name: p.name, error: p.error }));
    await fs.writeFile(MANIFEST_FILE, JSON.stringify(manifest, null, 2));
    console.log(`Checked ${Math.min(index + group.length, players.length)}/${players.length}; downloaded ${manifest.downloadedCount}`);
  }

  console.log(JSON.stringify({
    totalPlayersChecked: manifest.totalPlayersChecked,
    downloadedCount: manifest.downloadedCount,
    needsReviewCount: manifest.needsReviewCount,
    notFoundCount: manifest.notFoundCount,
    errors: manifest.errors.length,
    manifest: path.relative(ROOT, MANIFEST_FILE),
  }, null, 2));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
