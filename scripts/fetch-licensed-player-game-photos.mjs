import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const REGISTER_PATH = path.join(ROOT, "public/assets/player-game-photos/source-register.json");
const OUT_DIR = path.join(ROOT, "public/assets/player-game-photos");
const USER_AGENT = "PlayCourtsidePhotoArchive/1.0 (licensed research; contact: repository maintainers)";
const MIN_WIDTH = 1000;
const MIN_HEIGHT = 900;

function htmlToText(value = "") {
  return String(value)
    .replace(/<br\s*\/?\s*>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ")
    .trim();
}

function metaValue(ext, key) {
  return htmlToText(ext?.[key]?.value || "");
}

function isAllowedLicense(shortName, url) {
  const label = String(shortName || "").trim();
  const link = String(url || "").toLowerCase();
  if (/cc\s*by-sa|by-sa|cc\s*by-nc|by-nc|cc\s*by-nd|by-nd/i.test(label + " " + link)) return false;
  if (/^CC BY (1\.0|2\.0|2\.5|3\.0|4\.0)$/i.test(label)) return true;
  if (/^CC0(?: 1\.0)?$/i.test(label) || /creativecommons\.org\/publicdomain\/zero/i.test(link)) return true;
  if (/public domain|public-domain|^pd(?:\s|$)/i.test(label)) return true;
  return false;
}

function slug(value) {
  return value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

async function fetchWithRetry(url, headers) {
  let lastError;
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await fetch(url, { headers });
    if (response.ok) return response;
    const retryable = response.status === 429 || response.status >= 500;
    const retryAfter = Number(response.headers.get("retry-after") || 0) * 1000;
    lastError = new Error(`HTTP ${response.status} for ${url}`);
    if (!retryable || attempt === 5) throw lastError;
    const backoff = Math.max(retryAfter, Math.min(45_000, 5_000 * (2 ** attempt)));
    console.warn(`Request throttled (HTTP ${response.status}); retrying in ${backoff}ms`);
    await new Promise(resolve => setTimeout(resolve, backoff));
  }
  throw lastError || new Error("Request failed after retries");
}

async function requestJson(url) {
  const response = await fetchWithRetry(url, { "User-Agent": USER_AGENT, "Accept": "application/json" });
  return response.json();
}

async function download(url, destination) {
  const response = await fetchWithRetry(url, { "User-Agent": USER_AGENT });
  const contentType = (response.headers.get("content-type") || "").toLowerCase();
  if (!contentType.includes("image/jpeg")) throw new Error(`Expected JPEG, got ${contentType || "unknown content type"}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 20_000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) {
    throw new Error("Downloaded payload does not look like a valid JPEG");
  }
  await fs.writeFile(destination, bytes);
  return bytes.length;
}

const register = JSON.parse(await fs.readFile(REGISTER_PATH, "utf8"));
await fs.mkdir(OUT_DIR, { recursive: true });

const report = {
  generatedAt: new Date().toISOString(),
  totalStars: register.stars.length,
  candidates: register.sources.length,
  downloaded: [],
  skipped: [],
  errors: []
};

const seen = new Set();

for (const candidate of register.sources) {
  const key = `${candidate.player}| ${candidate.team}`.replace(" ", "");
  if (seen.has(key)) {
    report.skipped.push({ player: candidate.player, team: candidate.team, reason: "Duplicate player/team source entry" });
    continue;
  }
  seen.add(key);

  try {
    const api = new URL("https://commons.wikimedia.org/w/api.php");
    api.searchParams.set("action", "query");
    api.searchParams.set("titles", `File:${candidate.fileTitle}`);
    api.searchParams.set("prop", "imageinfo");
    api.searchParams.set("iiprop", "url|size|mime|extmetadata");
    api.searchParams.set("format", "json");
    api.searchParams.set("formatversion", "2");

    const payload = await requestJson(api);
    const pages = payload?.query?.pages || [];
    const page = pages[0];
    const imageInfo = page?.imageinfo?.[0];
    if (!imageInfo?.url) throw new Error("Commons API did not return an original image URL");

    const ext = imageInfo.extmetadata || {};
    const license = metaValue(ext, "LicenseShortName");
    const licenseUrl = metaValue(ext, "LicenseUrl");
    const photographer = metaValue(ext, "Artist") || metaValue(ext, "Credit") || "Not stated on Commons file page";
    const description = metaValue(ext, "ImageDescription");
    const width = Number(imageInfo.width || 0);
    const height = Number(imageInfo.height || 0);

    if (!isAllowedLicense(license, licenseUrl)) {
      report.skipped.push({ player: candidate.player, team: candidate.team, fileTitle: candidate.fileTitle, reason: `License not allowed: ${license || "unknown"}` });
      continue;
    }
    if (width < MIN_WIDTH || height < MIN_HEIGHT) {
      report.skipped.push({ player: candidate.player, team: candidate.team, fileTitle: candidate.fileTitle, reason: `Image too small: ${width}x${height}` });
      continue;
    }
    if (String(imageInfo.mime || "").toLowerCase() !== "image/jpeg") {
      report.skipped.push({ player: candidate.player, team: candidate.team, fileTitle: candidate.fileTitle, reason: `Not a JPEG: ${imageInfo.mime || "unknown"}` });
      continue;
    }

    const base = `${slug(candidate.player)}-${candidate.team}`;
    const imagePath = path.join(OUT_DIR, `${base}.jpg`);
    const sidecarPath = path.join(OUT_DIR, `${base}.json`);
    const bytes = await download(imageInfo.url, imagePath);
    const sidecar = {
      player: candidate.player,
      jerseyTeam: candidate.teamName,
      teamCode: candidate.team,
      filename: `${base}.jpg`,
      photographer,
      license,
      licenseUrl,
      sourceLink: candidate.pageUrl,
      originalImageUrl: imageInfo.url,
      sourceFileTitle: candidate.fileTitle,
      sourceDescription: description,
      sourceEvidence: candidate.evidence,
      sourceDimensions: { width, height },
      downloadedBytes: bytes,
      changesMade: false,
      reviewStatus: "needs_visual_review",
      reviewChecklist: {
        correctPlayer: null,
        faceClearlyVisible: null,
        jerseyAndTeamClearlyVisible: null,
        playerProminentInFrame: null
      },
      note: "License and attribution were checked automatically from Commons metadata. Visual composition and jersey identity still require human review before app use."
    };
    await fs.writeFile(sidecarPath, JSON.stringify(sidecar, null, 2) + "\n");
    report.downloaded.push({ player: candidate.player, team: candidate.team, file: `${base}.jpg`, bytes, license, photographer, sourceLink: candidate.pageUrl });
    console.log(`Downloaded ${base}.jpg (${width}x${height}, ${license})`);
    await new Promise(resolve => setTimeout(resolve, 2_500));
  } catch (error) {
    report.errors.push({ player: candidate.player, team: candidate.team, fileTitle: candidate.fileTitle, error: String(error?.message || error) });
    console.error(`Failed ${candidate.player} / ${candidate.team}: ${error?.message || error}`);
  }
}

report.summary = {
  downloaded: report.downloaded.length,
  skipped: report.skipped.length,
  errors: report.errors.length,
  pendingVisualReview: report.downloaded.length,
  starsWithAtLeastOneCandidate: new Set(report.downloaded.map(x => x.player)).size
};
await fs.writeFile(path.join(OUT_DIR, "download-report.json"), JSON.stringify(report, null, 2) + "\n");
console.log(JSON.stringify(report.summary, null, 2));
