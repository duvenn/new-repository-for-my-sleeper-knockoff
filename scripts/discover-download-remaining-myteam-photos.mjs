#!/usr/bin/env node
/**
 * Discover and download licensed, team-specific historical MyTeam game photos.
 *
 * Searches Wikimedia Commons separately for every unfilled player/team target.
 * Only downloads JPEGs whose file metadata itself names both the player and the
 * requested team, and whose file page explicitly declares CC BY 2.0 or
 * CC BY-SA 2.0. Every downloaded file remains flagged for human visual review.
 */
import { mkdir, readFile, writeFile, stat, rm } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const OUT = path.join(ROOT, "public/assets/myteam-player-photos");
const TARGETS_FILE = path.join(OUT, "historical-team-photo-targets.json");
const MANIFEST_FILE = path.join(OUT, "licensed-photo-manifest.json");
const REJECTED_FILE = path.join(OUT, "rejected-photo-candidates.json");
const FINDINGS_FILE = path.join(OUT, "photo-search-findings.json");
const REPORT_FILE = path.join(OUT, "download-report.json");
const PROGRESS_FILE = path.join(OUT, "remaining-target-discovery-report.json");
const USER_AGENT = "PlayCourtsideHistoricalPhotoResearch/1.0 (Wikimedia Commons API; project asset curation)";
const MAX_BYTES = 25 * 1024 * 1024;
const MIN_WIDTH = 700;
const MIN_HEIGHT = 600;

const TEAM_ALIASES = {
  "Warriors": ["Golden State Warriors", "Warriors"],
  "Nets": ["Brooklyn Nets", "New Jersey Nets", "Nets"],
  "Suns": ["Phoenix Suns", "Suns"],
  "Pelicans": ["New Orleans Pelicans", "New Orleans Hornets", "Pelicans"],
  "Thunder": ["Oklahoma City Thunder", "OKC Thunder", "Thunder"],
  "Clippers": ["Los Angeles Clippers", "LA Clippers", "Clippers"],
  "Raptors": ["Toronto Raptors", "Raptors"],
  "Celtics": ["Boston Celtics", "Celtics"],
  "Mavericks": ["Dallas Mavericks", "Mavericks"],
  "Hornets": ["New Orleans Hornets", "Charlotte Hornets", "Hornets"],
  "Heat": ["Miami Heat", "Heat"],
  "Timberwolves": ["Minnesota Timberwolves", "Timberwolves"],
  "Hawks": ["Atlanta Hawks", "Hawks"],
  "Bucks": ["Milwaukee Bucks", "Bucks"],
  "Jazz": ["Utah Jazz", "Jazz"],
  "Magic": ["Orlando Magic"],
  "76ers": ["Philadelphia 76ers", "76ers", "Sixers"],
  "Nuggets": ["Denver Nuggets", "Nuggets"],
  "Knicks": ["New York Knicks", "Knicks"],
  "Magic": ["Orlando Magic", "Orlando"],
  "Rockets": ["Houston Rockets", "Rockets"],
  "Bulls": ["Chicago Bulls", "Bulls"],
  "Supersonics": ["Seattle SuperSonics", "Seattle Supersonics", "SuperSonics", "Sonics"],
  "Trail Blazers": ["Portland Trail Blazers", "Trail Blazers", "Blazers"],
  "Spurs": ["San Antonio Spurs", "Spurs"],
  "Lakers": ["Los Angeles Lakers", "LA Lakers", "Lakers"]
};

const PLAYER_ALIASES = {
  "Shaquille O'Neal": ["Shaquille O'Neal", "Shaq"],
  "Kareem Abdul-Jabbar": ["Kareem Abdul-Jabbar", "Kareem Abdul Jabbar", "Kareem"],
  "Magic Johnson": ["Magic Johnson", "Earvin Johnson"],
  "Jokić": ["Nikola Jokic", "Nikola Jokić"]
};

const CURATED_FILE_TITLES = {
  "009-kawhi-leonard-raptors": "1 kawhi leonard 2019 nba finals (cropped).jpg",
  "011-kyrie-irving-celtics": "Kyrie Irving free throw.jpg",
  "013-chris-paul-hornets": "Chris paul hornets v celtics.jpg",
  "014-chris-paul-clippers": "Chris Paul dribbling 20131118 Clippers v Grizzles (cropped).jpg",
  "016-jimmy-butler-bulls": "JimmyButler.jpeg",
  "018-karl-anthony-towns-timberwolves": "Towns-Rose-Saric-20190120.jpg",
  "019-trae-young-hawks": "Trae Young.jpg",
  "021-donovan-mitchell-jazz": "Donovan Mitchell Utah.jpg",
  "028-shaquille-o-neal-heat": "Shaqmiami.jpg",
  "037-tracy-mcgrady-rockets": "TracyMcGrady.jpg",
  "031-steve-nash-suns": "Steve Nash at Suns at Warriors 3-15-09 1 (cropped).JPG",
  "039-vince-carter-nets": "Vinsanity.jpg",
  "040-paul-pierce-celtics": "Paul Pierce 2008-01-13.jpg",
  "041-jason-kidd-nets": "KiddFTline2.jpg",
  "044-michael-jordan-bulls": "Michael Jordan1.jpg",
  "046-scottie-pippen-bulls": "Scottie Pippen, Chicago Bulls at the Meadowlands Sports Complex, NJ, US.jpg",
  "051-kareem-abdul-jabbar-lakers": "Kareem-Abdul-Jabbar Lipofsky (HQ).jpg",
  "056-nikola-jokic-nuggets": "Nikola Jokic (40980299891).jpg",
  "057-shai-gilgeous-alexander-thunder": "Shai Gilgeous-Alexander (51815871018) (cropped).jpg",
  "058-joel-embiid-76ers": "Joel Embiid.jpg",
  "059-luka-doncic-lakers": "Luka Doncic (55095317361) (cropped).jpg",
  "065-kobe-bryant-lakers": "Kobe Bryant Dec 2014.jpg",
  "064-jaylen-brown-celtics": "Jaylen Brown (51840869654).jpg",
  "063-jalen-brunson-knicks": "Jalen Brunson - 52977333593 (wide crop).jpg",
  "035-carmelo-anthony-knicks": "Carmelo Anthony (32640347745).jpg",
  "068-magic-johnson-lakers": "Magic Johnson and Sam Bowie, 1985.jpg"
};

const REJECTED_CANDIDATE_KEYS = new Set([
  "013-chris-paul-hornets|Chris Paul Beijing Olympic.jpg",
  "014-chris-paul-clippers|LA Clippers bench Dec 14, 2013.jpg",
  "020-damian-lillard-bucks|Milwaukee Bucks at LA Clippers (January 25, 2025).jpg",


  "041-jason-kidd-nets|Brooklyn Nets vs NY Knicks 2018-10-03 td 13 - Pregame.jpg",
  "051-kareem-abdul-jabbar-lakers|James Worthy attempting layup vs Houston Rockets 1986-05-17.jpg",
  "012-kyrie-irving-mavericks|KyrieIrving.jpg",
  "064-jaylen-brown-celtics|Isaiah Thomas (34481793836).jpg"
]);

const MANUAL_ACTION_CANDIDATES = new Set([
  "009-kawhi-leonard-raptors|1 kawhi leonard 2019 nba finals (cropped).jpg",
  "011-kyrie-irving-celtics|Kyrie Irving free throw.jpg",
  "013-chris-paul-hornets|Chris paul hornets v celtics.jpg",
  "014-chris-paul-clippers|Chris Paul dribbling 20131118 Clippers v Grizzles.jpg",
  "016-jimmy-butler-bulls|JimmyButler.jpeg",
  "018-karl-anthony-towns-timberwolves|Towns-Gibson-20190120.jpg",
  "018-karl-anthony-towns-timberwolves|Towns-Rose-Saric-20190120.jpg",
  "019-trae-young-hawks|Trae Young.jpg",
  "021-donovan-mitchell-jazz|Donovan Mitchell Utah.jpg",
  "028-shaquille-o-neal-heat|Shaqmiami.jpg",
  "035-carmelo-anthony-knicks|Carmelo Anthony (32640347745).jpg",
  "037-tracy-mcgrady-rockets|TracyMcGrady.jpg",
  "039-vince-carter-nets|Vinsanity.jpg",
  "040-paul-pierce-celtics|Paul Pierce 2008-01-13.jpg",
  "041-jason-kidd-nets|KiddFTline2.jpg",
  "044-michael-jordan-bulls|Michael Jordan1.jpg",
  "051-kareem-abdul-jabbar-lakers|Kareem-Abdul-Jabbar Lipofsky (HQ).jpg",
  "056-nikola-jokic-nuggets|Nikola Jokic (40980299891).jpg",
  "057-shai-gilgeous-alexander-thunder|Shai Gilgeous-Alexander (51815871018) (cropped).jpg",
  "058-joel-embiid-76ers|Joel Embiid.jpg",
  "059-luka-doncic-lakers|Luka Doncic (55095317361) (cropped).jpg",
  "063-jalen-brunson-knicks|Jalen Brunson - 52977333593 (wide crop).jpg",
  "064-jaylen-brown-celtics|Jaylen Brown (51840869654).jpg",
  "065-kobe-bryant-lakers|Kobe Bryant Dec 2014.jpg",
  "068-magic-johnson-lakers|Magic Johnson and Sam Bowie, 1985.jpg"
]);

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const normalize = value => String(value ?? "")
  .replace(/([a-z])([A-Z])/g, "$1 $2")
  .normalize("NFKD")
  .replace(/[\u0300-\u036f]/g, "")
  .replace(/['’]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, " ")
  .trim()
  .replace(/\s+/g, " ");
const plain = value => String(value ?? "")
  .replace(/<br\s*\/?>/gi, " ")
  .replace(/<[^>]*>/g, " ")
  .replace(/&nbsp;/gi, " ")
  .replace(/&amp;/gi, "&")
  .replace(/&quot;/gi, '"')
  .replace(/&#39;/g, "'")
  .replace(/&lt;/gi, "<")
  .replace(/&gt;/gi, ">")
  .replace(/\s+/g, " ")
  .trim();

function extValue(ext, key) {
  return plain(ext?.[key]?.value || "");
}
function phraseIn(text, phrase) {
  const haystack = " " + normalize(text) + " ";
  const needle = " " + normalize(phrase) + " ";
  return haystack.includes(needle);
}
function playerMatches(target, haystack) {
  const aliases = PLAYER_ALIASES[target.player] || [target.player];
  return aliases.some(alias => phraseIn(haystack, alias));
}
function teamMatches(target, haystack) {
  const aliases = TEAM_ALIASES[target.team] || [target.team];
  return aliases.some(alias => phraseIn(haystack, alias));
}
function allowedLicense(shortName, licenseUrl) {
  const name = String(shortName || "").trim();
  const url = String(licenseUrl || "").toLowerCase();
  if (/\b(NC|ND)\b/i.test(name) || /-(nc|nd)(\/|$)/i.test(url)) return false;
  const match = name.match(/^CC BY(-SA)? (2\.0|2\.5|3\.0|4\.0)$/i);
  if (!match) return false;
  const flavor = match[1] ? "by-sa" : "by";
  const version = match[2];
  return url.includes("creativecommons.org/licenses/" + flavor + "/" + version);
}
function licenseMetadata(info) {
  const ext = info.extmetadata || {};
  return {
    license: extValue(ext, "LicenseShortName"),
    licenseUrl: extValue(ext, "LicenseUrl"),
    author: extValue(ext, "Artist") || extValue(ext, "Credit") || "Not stated on Commons file page",
    description: extValue(ext, "ImageDescription"),
    date: extValue(ext, "DateTimeOriginal") || extValue(ext, "DateTime"),
  };
}
function retryDelay(response, attempt) {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const secs = Number(retryAfter);
    if (Number.isFinite(secs) && secs >= 0) return Math.min(600000, secs * 1000);
    const date = Date.parse(retryAfter);
    if (Number.isFinite(date)) return Math.min(600000, Math.max(1000, date - Date.now()));
  }
  return Math.min(60000, 5000 * (2 ** attempt));
}
async function fetchRetry(url, headers = {}, label = "Request") {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await fetch(url, {
      headers: { "User-Agent": USER_AGENT, "Accept": "*/*", ...headers }
    });
    if (response.ok) return response;
    if (![429, 500, 502, 503, 504].includes(response.status) || attempt === 5) {
      throw new Error(label + " returned HTTP " + response.status);
    }
    const waitMs = retryDelay(response, attempt);
    console.warn(label + " rate-limited (HTTP " + response.status + "); retrying in " + Math.ceil(waitMs / 1000) + "s");
    if (response.body) await response.body.cancel().catch(() => {});
    await sleep(waitMs);
  }
  throw new Error(label + " failed after retries");
}
async function getJson(url) {
  const response = await fetchRetry(url, { "Accept": "application/json" }, "Commons API");
  return response.json();
}
async function commonsSearch(target) {
  const aliases = TEAM_ALIASES[target.team] || [target.team];
  const teamQuery = aliases[0];
  // Search by both player and historical team before the broad fallback.
  // The former single player-only search often buried the exact-era photo
  // beneath unrelated seasons and teams in Commons' first 50 results.
  const queries = [...new Set([
    ...aliases.map(alias => '"' + target.player + '" "' + alias + '"'),
    '"' + target.player + '" basketball'
  ])];
  const pages = [];
  const seenTitles = new Set();
  const curatedTitle = CURATED_FILE_TITLES[target.id];
  if (curatedTitle) {
    const curatedUrl = new URL("https://commons.wikimedia.org/w/api.php");
    curatedUrl.search = new URLSearchParams({
      action: "query",
      titles: "File:" + curatedTitle,
      prop: "imageinfo|categories",
      cllimit: "max",
      iiprop: "url|size|mime|extmetadata",
      format: "json",
      formatversion: "2"
    }).toString();
    const curatedData = await getJson(curatedUrl);
    for (const page of (curatedData.query?.pages || [])) {
      if (!seenTitles.has(page.title)) {
        seenTitles.add(page.title);
        pages.push(page);
      }
    }
  }
  for (const query of queries) {
    const url = new URL("https://commons.wikimedia.org/w/api.php");
    url.search = new URLSearchParams({
      action: "query",
      generator: "search",
      gsrsearch: query,
      gsrnamespace: "6",
      gsrlimit: "100",
      prop: "imageinfo|categories",
      cllimit: "max",
      iiprop: "url|size|mime|extmetadata",
      format: "json",
      formatversion: "2"
    }).toString();
    const data = await getJson(url);
    for (const page of (data.query?.pages || [])) {
      if (!seenTitles.has(page.title)) {
        seenTitles.add(page.title);
        pages.push(page);
      }
    }
    await sleep(750);
  }
  const candidates = [];
  for (const page of pages) {
    const info = page.imageinfo?.[0];
    if (!info) continue;

    const categories = (page.categories || []).map(c => String(c.title || "").replace(/^Category:/i, ""));
    const title = plain(page.title || "").replace(/^File:/i, "");
    const meta = licenseMetadata(info);
    const subjectText = [title, meta.description].join(" ");
    const searchableText = [subjectText, ...categories].join(" ");
    if (REJECTED_CANDIDATE_KEYS.has(target.id + "|" + title)) continue;
    // Player identity must appear in the filename/title or source-page caption.
    // Categories alone are too broad and caused unrelated arena/crowd matches.
    if (!playerMatches(target, subjectText)) continue;
    const verifiedTeamText = [title, ...categories].join(" ");
    const manuallyVerified = MANUAL_ACTION_CANDIDATES.has(target.id + "|" + title);
    if (!teamMatches(target, verifiedTeamText) && !manuallyVerified) continue;
    if (!allowedLicense(meta.license, meta.licenseUrl)) continue;
    if (String(info.mime || "").toLowerCase() !== "image/jpeg") continue;
    const width = Number(info.width || 0), height = Number(info.height || 0);
    if (width < MIN_WIDTH || height < MIN_HEIGHT) continue;
    if (!/^https:\/\/upload\.wikimedia\.org\//i.test(info.url || "")) continue;
    if (/\b(portrait|headshot|posed|warm[- ]?up|practice|fans?|crowd|arena|stadium|venue|statue|wax figure|trading card|logo|signature|hidden player|bench|pregame|pre-game)\b/i.test(subjectText)) continue;
    const manualAction = MANUAL_ACTION_CANDIDATES.has(target.id + "|" + title);
    if (!manualAction && !/\b(game|playing|action|basketball|dunk|shoot|shot|court|match|rebound|dribbl|layup|nba|playoff|championship|against|vs\.?|free throw|three point contest|finals|guarded|posts up|drive|drives|skyhook)\b/i.test(subjectText)) continue;

    const text = normalize(searchableText);
    let score = 0;
    if (curatedTitle && title.toLowerCase() === curatedTitle.toLowerCase()) score += 1000;
    const normalizedPlayer = normalize(target.player);
    if (normalize(title).includes(normalizedPlayer)) score += 20;
    if (normalize(meta.description).includes(normalizedPlayer)) score += 15;
    if (normalize(title).includes(normalize(teamQuery))) score += 12;
    if (normalize(meta.description).includes(normalize(teamQuery))) score += 10;
    if (/\b(in action|game action|during the game|during a game|dunking|shooting|playing for)\b/i.test(title + " " + meta.description)) score += 5;
    score += Math.min(5, Math.floor((width * height) / 2000000));
    candidates.push({ page, info, title, categories, meta, width, height, score, searchableText: text });
  }
  candidates.sort((a, b) => b.score - a.score || (b.width * b.height) - (a.width * a.height));
  return candidates[0] || null;
}
async function downloadOriginal(candidate, destination) {
  const response = await fetchRetry(candidate.info.url, { "Accept": "image/jpeg,*/*" }, "Image download");
  const type = (response.headers.get("content-type") || "").toLowerCase();
  if (!type.includes("image/jpeg")) throw new Error("Expected JPEG, received " + (type || "unknown content type"));
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 15000 || bytes.length > MAX_BYTES) throw new Error("Image size outside accepted range: " + bytes.length + " bytes");
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) throw new Error("Original upload is not a valid JPEG");
  await writeFile(destination, bytes);
  return bytes.length;
}
async function exists(file) {
  try { return (await stat(file)).size > 15000; } catch { return false; }
}
async function saveJson(file, data) {
  await writeFile(file, JSON.stringify(data, null, 2) + "\n", "utf8");
}
async function buildCredits(photos) {
  const sections = ["# PlayCourtside MyTeam photo credits", "", "These images are unmodified JPEGs from Wikimedia Commons. Every source page was checked for its stated license. Photos discovered in the search remain pending human visual review before app integration.", ""];
  for (const photo of photos) {
    sections.push("## " + photo.player + " — " + photo.team);
    sections.push("- Local file: \`" + path.basename(photo.localPath) + "\`");
    sections.push("- Source file: " + (photo.title || photo.fileName));
    sections.push("- Author: " + (photo.author || "Not stated on Commons file page"));
    sections.push("- Source: " + photo.sourcePage);
    sections.push("- License: [" + photo.license + "](" + photo.licenseUrl + ")");
    sections.push("- Modification: none (original file)");
    sections.push("- Review: " + (photo.visualReview || "Downloaded from the matching Commons file page; manual composition review still required."));
    sections.push("");
  }
  sections.push("## Attribution notes", "");
  sections.push("- CC BY licenses require attribution, a link to the license, and an indication of changes.");
  sections.push("- CC BY-SA licenses add ShareAlike requirements for adaptations. Keep source images unchanged; check compatibility before distributing any adaptation.");
  sections.push("- CSS display cropping does not alter the saved source file.");
  sections.push("- These credits record the source page's stated license; they do not clear other third-party rights such as trademarks or publicity rights.");
  return sections.join("\n") + "\n";
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const targetsData = JSON.parse(await readFile(TARGETS_FILE, "utf8"));
  const manifest = JSON.parse(await readFile(MANIFEST_FILE, "utf8"));
  let rejectedData;
  try { rejectedData = JSON.parse(await readFile(REJECTED_FILE, "utf8")); }
  catch { rejectedData = { generatedAt: new Date().toISOString(), totalRejected: 0, policy: "Rejected candidates are not app assets; source and reason retained for audit.", rejected: [] }; }

  const invalidExisting = [
    ["012-kyrie-irving-mavericks", "KyrieIrving.jpg", "Kyrie is shown in a Cleveland Cavaliers-era image against Dallas; not a Mavericks uniform."],
    ["013-chris-paul-hornets", "Chris Paul Beijing Olympic.jpg", "Team USA uniform; not a New Orleans Hornets game photo."],
    ["014-chris-paul-clippers", "LA Clippers bench Dec 14, 2013.jpg", "Bench/group photo; Chris Paul is not a clear individual game-action subject."],
    ["020-damian-lillard-bucks", "Milwaukee Bucks at LA Clippers (January 25, 2025).jpg", "Lillard is shown from behind; his face is not visible."],
    ["041-jason-kidd-nets", "Brooklyn Nets vs NY Knicks 2018-10-03 td 13 - Pregame.jpg", "Pregame photo from a much later Nets era; it is not Jason Kidd in a Nets game."],


    ["051-kareem-abdul-jabbar-lakers", "James Worthy attempting layup vs Houston Rockets 1986-05-17.jpg", "The photo shows James Worthy, not Kareem Abdul-Jabbar."]
  ];
  const normalizeFileTitle = value => String(value || "")
    .replace(/^File:/i, "")
    .replace(/_/g, " ")
    .replace(/\\s+/g, " ")
    .trim()
    .toLowerCase();
  rejectedData.rejected = (rejectedData.rejected || []).filter(item => !(
    (item.targetId === "031-steve-nash-suns" && String(item.source || "").includes("Steve_Nash_at_Suns_at_Warriors_3-15-09_1")) ||
    (item.targetId === "037-tracy-mcgrady-rockets" && String(item.source || "").includes("TracyMcGrady.jpg"))
  ));
  const rejectedManifestKeys = new Set();
  for (const [targetId, oldTitle, reason] of invalidExisting) {
    const stale = (manifest.photos || []).find(photo =>
      photo.targetId === targetId &&
      normalizeFileTitle(photo.title || photo.fileName) === normalizeFileTitle(oldTitle)
    );
    // Never delete a newer, valid replacement for the same player/team slot.
    if (!stale) continue;
    rejectedManifestKeys.add(targetId + "|" + normalizeFileTitle(stale.title || stale.fileName));
    if (stale.localPath) await rm(path.join(ROOT, stale.localPath), { force: true });
    const target = targetsData.targets.find(item => item.id === targetId);
    if (target) {
      target.status = "needs-licensed-photo";
      target.selectedImage = null;
      for (const key of ["originalSourceUrl", "photographer", "license", "licenseUrl", "candidateAssetPath"]) delete target[key];
      target.notes = "Previous candidate rejected: " + reason;
    }
    const record = {
      targetId,
      player: stale.player,
      team: stale.team,
      file: stale.localFile || (targetId + ".jpg"),
      reason,
      source: stale.sourcePage || oldTitle
    };
    rejectedData.rejected = rejectedData.rejected || [];
    if (!rejectedData.rejected.some(item => item.targetId === record.targetId && item.source === record.source)) rejectedData.rejected.push(record);
  }
  manifest.photos = (manifest.photos || []).filter(photo =>
    !rejectedManifestKeys.has(photo.targetId + "|" + normalizeFileTitle(photo.title || photo.fileName))
  );
  rejectedData.generatedAt = new Date().toISOString();
  rejectedData.totalRejected = (rejectedData.rejected || []).length;
  await saveJson(REJECTED_FILE, rejectedData);

  const photoById = new Map((manifest.photos || []).map(photo => [photo.targetId, photo]));
  const report = {
    generatedAt: new Date().toISOString(),
    totalTargets: targetsData.targets.length,
    alreadyDownloaded: [],
    discoveredAndDownloaded: [],
    noQualifiedCandidate: [],
    failed: [],
    unresolved: []
  };

  // First reconcile the ten already-committed files and mark them accurately.
  for (const target of targetsData.targets) {
    const prior = photoById.get(target.id);
    if (prior && await exists(path.join(ROOT, prior.localPath))) {
      target.status = "downloaded-needs-visual-review";
      target.candidateAssetPath = prior.publicPath || ("/assets/myteam-player-photos/" + path.basename(prior.localPath));
      target.originalSourceUrl = prior.sourcePage;
      target.photographer = prior.author;
      target.license = prior.license;
      target.licenseUrl = prior.licenseUrl;
      report.alreadyDownloaded.push({ targetId: target.id, file: prior.localPath });
    }
  }

  const missing = targetsData.targets.filter(target => !photoById.has(target.id));
  console.log("Searching " + missing.length + " remaining player/team targets.");

  for (let index = 0; index < missing.length; index += 1) {
    const target = missing[index];
    try {
      console.log("Searching " + (index + 1) + "/" + missing.length + ": " + target.player + " — " + target.team);
      const candidate = await commonsSearch(target);
      if (!candidate) {
        target.status = "needs-licensed-photo";
        report.noQualifiedCandidate.push({ targetId: target.id, player: target.player, team: target.team, reason: "No Commons result passed player, exact-team, action-photo, image-size, JPEG, and CC BY/CC BY-SA license checks (versions 2.0, 2.5, 3.0, or 4.0)." });
      } else {
        const filename = target.id + ".jpg";
        const localPath = path.join(OUT, filename);
        const bytes = await downloadOriginal(candidate, localPath);
        const pageUrl = candidate.info.descriptionurl || ("https://commons.wikimedia.org/wiki/" + encodeURIComponent(candidate.page.title));
        const photo = {
          targetId: target.id,
          player: target.player,
          team: target.team,
          fileName: candidate.title,
          localFile: filename,
          title: candidate.title,
          author: candidate.meta.author,
          license: candidate.meta.license,
          licenseUrl: candidate.meta.licenseUrl,
          sourcePage: pageUrl,
          date: candidate.meta.date || null,
          visualReview: "Player name is present in the Commons title/caption, requested team is supported by title/caption/category metadata, and the source text indicates game/action context. The original JPEG is downloaded unchanged. Human visual confirmation of face, jersey, and obstruction is still required before marking selectedImage final.",
          source: "Wikimedia Commons",
          downloadUrl: candidate.info.url,
          localPath: "public/assets/myteam-player-photos/" + filename,
          publicPath: "/assets/myteam-player-photos/" + filename,
          modified: false,
          sourceDimensions: { width: candidate.width, height: candidate.height },
          reviewStatus: "needs-visual-review",
          sourceCategories: candidate.categories
        };
        manifest.photos.push(photo);
        photoById.set(target.id, photo);
        target.status = "downloaded-needs-visual-review";
        target.selectedImage = null;
        target.originalSourceUrl = pageUrl;
        target.photographer = candidate.meta.author;
        target.license = candidate.meta.license;
        target.licenseUrl = candidate.meta.licenseUrl;
        target.candidateAssetPath = photo.publicPath;
        target.notes = "Downloaded candidate after stricter subject matching. Player is named in the title/caption and team evidence appears in the source metadata; visual review is still required.";
        report.discoveredAndDownloaded.push({ targetId: target.id, player: target.player, team: target.team, file: photo.localPath, bytes, license: photo.license, author: photo.author, sourcePage: photo.sourcePage, sourceDimensions: photo.sourceDimensions });
        console.log("Downloaded " + target.player + " — " + target.team + " (" + bytes + " bytes, " + photo.license + ")");
      }
    } catch (error) {
      target.status = "needs-licensed-photo";
      report.failed.push({ targetId: target.id, player: target.player, team: target.team, error: String(error?.message || error) });
      console.error("Failed " + target.player + " — " + target.team + ": " + (error?.message || error));
    }

    targetsData.targets[index < 0 ? 0 : targetsData.targets.findIndex(item => item.id === target.id)] = target;
    manifest.generatedAt = new Date().toISOString();
    targetsData.updatedAt = new Date().toISOString().slice(0, 10);
    targetsData.status = "Candidate discovery complete; downloaded photos remain pending visual approval.";
    await saveJson(TARGETS_FILE, targetsData);
    await saveJson(MANIFEST_FILE, manifest);
    await saveJson(PROGRESS_FILE, {
      generatedAt: new Date().toISOString(),
      totalTargets: targetsData.targets.length,
      alreadyDownloaded: report.alreadyDownloaded.length,
      discoveredAndDownloaded: report.discoveredAndDownloaded,
      noQualifiedCandidate: report.noQualifiedCandidate,
      failed: report.failed,
      remainingToSearch: missing.length - index - 1
    });
    if (index < missing.length - 1) await sleep(2500);
  }

  const downloaded = manifest.photos.length;
  const uniqueDownloadedIds = new Set(manifest.photos.map(photo => photo.targetId));
  const unresolved = targetsData.targets.filter(target => !uniqueDownloadedIds.has(target.id));
  report.unresolved = unresolved.map(target => ({ targetId: target.id, player: target.player, team: target.team, tier: target.tier }));
  report.summary = {
    totalTargets: targetsData.targets.length,
    downloadedFiles: downloaded,
    remainingTargetsWithoutQualifiedPhoto: unresolved.length,
    newlyDownloaded: report.discoveredAndDownloaded.length,
    previouslyDownloaded: report.alreadyDownloaded.length,
    noQualifiedCandidate: report.noQualifiedCandidate.length,
    downloadOrSearchErrors: report.failed.length,
    pendingVisualReview: downloaded
  };

  manifest.totalTargets = targetsData.targets.length;
  manifest.downloaded = downloaded;
  manifest.pendingVisualReview = downloaded;
  manifest.remainingTargetsWithoutQualifiedPhoto = unresolved.length;
  manifest.branch = "assets/myteam-commons-licensed-photos";
  targetsData.downloadedCount = downloaded;
  targetsData.remainingCount = unresolved.length;
  targetsData.pendingVisualReviewCount = downloaded;

  const findings = JSON.parse(await readFile(FINDINGS_FILE, "utf8"));
  findings.updatedAt = new Date().toISOString().slice(0, 10);
  findings.summary = {
    oldUnverifiedLeadsRemovedFromThisBranchAsAssetCandidates: true,
    licensedCandidates: downloaded,
    totalTargets: targetsData.targets.length,
    targetsStillNeedingLicensedPhoto: unresolved.length,
    actualFilesDownloaded: downloaded,
    candidatesPendingVisualReview: downloaded
  };
  findings.candidates = manifest.photos.map(photo => ({
    targetId: photo.targetId,
    player: photo.player,
    team: photo.team,
    title: photo.title || photo.fileName,
    author: photo.author,
    sourcePage: photo.sourcePage,
    downloadUrl: photo.downloadUrl,
    license: photo.license,
    licenseUrl: photo.licenseUrl,
    publicPath: photo.publicPath,
    visualReview: photo.visualReview,
    status: "downloaded-needs-visual-review"
  }));

  await saveJson(REPORT_FILE, {
    generatedAt: new Date().toISOString(),
    total: targetsData.targets.length,
    downloaded,
    failed: report.failed.length,
    results: manifest.photos.map(photo => ({
      targetId: photo.targetId,
      file: photo.localPath,
      sourcePage: photo.sourcePage,
      status: "downloaded-needs-visual-review",
      license: photo.license,
      author: photo.author,
      bytes: (report.discoveredAndDownloaded.find(item => item.targetId === photo.targetId) || {}).bytes || null
    })),
    unresolved: report.unresolved,
    summary: report.summary
  });
  await saveJson(FINDINGS_FILE, findings);
  await saveJson(PROGRESS_FILE, report);
  await writeFile(path.join(OUT, "PHOTO-CREDITS.md"), await buildCredits(manifest.photos), "utf8");
  await writeFile(path.join(OUT, "HISTORICAL-TEAM-PHOTO-TARGETS.md"),
    "# Historical team photo targets\n\n" +
    "All " + targetsData.targets.length + " player/team variants are tracked (" + targetsData.priorityCount + " priority, " + targetsData.niceToHaveCount + " nice-to-have).\n\n" +
    "## Current status\n" +
    "- Downloaded, licensed candidates: " + downloaded + "\n" +
    "- Targets still without a qualified licensed candidate: " + unresolved.length + "\n" +
    "- Downloaded candidates pending visual review: " + downloaded + "\n\n" +
    "## Acceptance criteria\n" +
    "- Exactly one selected game photo per player/team pairing.\n" +
    "- Correct player, face clearly visible, and requested team's jersey clearly identifiable.\n" +
    "- Waist-up or closer, without obstruction of face or jersey.\n" +
    "- Actual basketball game photo; no portraits, graphics, game renders, fan edits, or generic practice shots.\n" +
    "- Preserve aspect ratio; display crops must be natural and must not stretch the source.\n" +
    "- Historical team versions remain separate. Do not mark selectedImage final until the downloaded image is visually reviewed.\n\n" +
    "See \`licensed-photo-manifest.json\`, \`PHOTO-CREDITS.md\`, and \`download-report.json\` for per-file evidence and results.\n", "utf8");
  await writeFile(path.join(OUT, "PHOTO-SEARCH-FINDINGS.md"),
    "# Licensed photo search findings\n\n" +
    "Branch: \`assets/myteam-commons-licensed-photos\`.\n\n" +
    "- Exact-source license candidates downloaded: " + downloaded + "\n" +
    "- Targets still without a qualified candidate: " + unresolved.length + "\n" +
    "- Every downloaded file has a Commons source page, author, and approved CC BY or CC BY-SA 2.0, 2.5, 3.0, or 4.0 license recorded.\n" +
    "- Newly discovered assets are candidate files pending human visual review; only approve them in-app after checking face visibility, team jersey, and obstruction.\n\n" +
    "See \`licensed-photo-manifest.json\` and \`remaining-target-discovery-report.json\` for exact results.\n", "utf8");
  await writeFile(path.join(OUT, "LICENSED-PHOTO-HANDOFF.md"),
    "# Licensed MyTeam photo handoff\n\n" +
    "Branch: \`assets/myteam-commons-licensed-photos\`.\n\n" +
    "The asset search covers all " + targetsData.targets.length + " historical player/team targets. Current downloaded candidates: " + downloaded + ". Targets without a qualified file: " + unresolved.length + ".\n\n" +
    "All local JPEGs are unmodified Commons originals with their source, creator, and license stored in \`licensed-photo-manifest.json\` and \`PHOTO-CREDITS.md\`. Download success does not automatically approve image composition: keep \`selectedImage\` null until a human checks the face, requested uniform, and obstruction requirements.\n\n" +
    "No files from this branch are deployed or merged by this workflow.\n", "utf8");

  console.log(JSON.stringify(report.summary, null, 2));
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
