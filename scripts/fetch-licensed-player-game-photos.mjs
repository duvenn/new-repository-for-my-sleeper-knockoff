import fs from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const REGISTER_PATH = path.join(ROOT, "public/assets/player-game-photos/source-register.json");
const OUT_DIR = path.join(ROOT, "public/assets/player-game-photos");
const USER_AGENT = "PlayCourtsidePhotoArchive/1.1 (licensed research; contact: repository maintainers)";
const MIN_WIDTH = 1000;
const MIN_HEIGHT = 900;

function htmlToText(value = "") {
  return String(value).replace(/<br\s*\/?\s*>/gi, " ").replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ").replace(/&amp;/gi, "&").replace(/&quot;/gi, '"')
    .replace(/&#39;/g, "'").replace(/&lt;/gi, "<").replace(/&gt;/gi, ">")
    .replace(/\s+/g, " ").trim();
}
function metaValue(ext, key) { return htmlToText(ext?.[key]?.value || ""); }
function isAllowedLicense(shortName, url) {
  const label = String(shortName || "").trim(), link = String(url || "").toLowerCase();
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
    const response = await fetch(url, {headers});
    if (response.ok) return response;
    const retryable = response.status === 429 || response.status >= 500;
    const retryAfter = Number(response.headers.get("retry-after") || 0) * 1000;
    lastError = new Error(`HTTP ${response.status} for ${url}`);
    if (!retryable || attempt === 5) throw lastError;
    const backoff = Math.max(retryAfter, Math.min(45000, 5000 * (2 ** attempt)));
    console.warn(`Rate limited (HTTP ${response.status}); retrying in ${backoff}ms`);
    await new Promise(resolve => setTimeout(resolve, backoff));
  }
  throw lastError || new Error("Request failed after retries");
}
async function requestJson(url) {
  const response = await fetchWithRetry(url, {"User-Agent":USER_AGENT,"Accept":"application/json"});
  return response.json();
}
async function downloadJpeg(url, destination) {
  const response = await fetchWithRetry(url, {"User-Agent":USER_AGENT,"Accept":"image/jpeg,*/*"});
  const type = (response.headers.get("content-type") || "").toLowerCase();
  if (!type.includes("image/jpeg")) throw new Error(`Expected JPEG, received ${type || "unknown content type"}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 20000 || bytes[0] !== 0xff || bytes[1] !== 0xd8) throw new Error("Payload is not a valid JPEG");
  await fs.writeFile(destination, bytes);
  return bytes.length;
}
async function readJsonIfExists(file) {
  try { return JSON.parse(await fs.readFile(file, "utf8")); }
  catch (error) { if (error.code === "ENOENT") return null; throw error; }
}

const register = JSON.parse(await fs.readFile(REGISTER_PATH, "utf8"));
await fs.mkdir(OUT_DIR,{recursive:true});
const report = {
  generatedAt:new Date().toISOString(), totalStars:register.stars.length,
  candidates:register.sources.length, downloaded:[], alreadyPresent:[], skipped:[], errors:[]
};

for (const candidate of register.sources) {
  const base = `${slug(candidate.player)}-${candidate.team}`;
  const imagePath = path.join(OUT_DIR,`${base}.jpg`);
  const sidecarPath = path.join(OUT_DIR,`${base}.json`);

  try {
    const existing = await readJsonIfExists(sidecarPath);
    if (existing?.sourceLink === candidate.pageUrl) {
      const stat = await fs.stat(imagePath).catch(() => null);
      if (stat?.size > 20000) {
        report.alreadyPresent.push({player:candidate.player,team:candidate.team,file:`${base}.jpg`});
        continue;
      }
    }

    let imageUrl, license, licenseUrl, photographer, description="", width=null, height=null;
    if (candidate.sourceType === "flickr") {
      if (!candidate.imageUrl || !candidate.licenseVerification) throw new Error("Flickr source is missing direct image URL or license-verification note");
      if (!isAllowedLicense(candidate.license,candidate.licenseUrl)) throw new Error(`Flickr license not allowed: ${candidate.license || "unknown"}`);
      imageUrl = candidate.imageUrl;
      license = candidate.license;
      licenseUrl = candidate.licenseUrl;
      photographer = candidate.photographer || "Not stated on source page";
      description = candidate.licenseVerification;
    } else {
      const api = new URL("https://commons.wikimedia.org/w/api.php");
      api.searchParams.set("action","query");
      api.searchParams.set("titles",`File:${candidate.fileTitle}`);
      api.searchParams.set("prop","imageinfo");
      api.searchParams.set("iiprop","url|size|mime|extmetadata");
      api.searchParams.set("format","json");
      api.searchParams.set("formatversion","2");
      const payload = await requestJson(api);
      const info = payload?.query?.pages?.[0]?.imageinfo?.[0];
      if (!info?.url) throw new Error("Commons API did not return an original image URL");
      const ext = info.extmetadata || {};
      license = metaValue(ext,"LicenseShortName");
      licenseUrl = metaValue(ext,"LicenseUrl");
      photographer = metaValue(ext,"Artist") || metaValue(ext,"Credit") || "Not stated on Commons file page";
      description = metaValue(ext,"ImageDescription");
      width = Number(info.width || 0); height = Number(info.height || 0);
      if (!isAllowedLicense(license,licenseUrl)) {
        report.skipped.push({player:candidate.player,team:candidate.team,fileTitle:candidate.fileTitle,reason:`License not allowed: ${license || "unknown"}`});
        continue;
      }
      if (width < MIN_WIDTH || height < MIN_HEIGHT) {
        report.skipped.push({player:candidate.player,team:candidate.team,fileTitle:candidate.fileTitle,reason:`Image too small: ${width}x${height}`});
        continue;
      }
      if (String(info.mime || "").toLowerCase() !== "image/jpeg") {
        report.skipped.push({player:candidate.player,team:candidate.team,fileTitle:candidate.fileTitle,reason:`Not a JPEG: ${info.mime || "unknown"}`});
        continue;
      }
      imageUrl = info.url;
    }

    const bytes = await downloadJpeg(imageUrl,imagePath);
    const sidecar = {
      player:candidate.player, jerseyTeam:candidate.teamName, teamCode:candidate.team,
      filename:`${base}.jpg`, photographer, license, licenseUrl,
      sourceLink:candidate.pageUrl, originalImageUrl:imageUrl,
      sourceFileTitle:candidate.fileTitle, sourceDescription:description,
      sourceEvidence:candidate.evidence, sourceDimensions:width && height ? {width,height} : null,
      downloadedBytes:bytes, changesMade:false,
      compositionDirection:register.visualDirection?.general || "Face and jersey must be clear; player prominent in the frame.",
      preferredMood:register.visualDirection?.moods || [],
      playerStyleNote:register.visualDirection?.styleByPlayer?.[candidate.player] || null,
      reviewStatus:"needs_visual_review",
      reviewChecklist:{correctPlayer:null,faceClearlyVisible:null,jerseyAndTeamClearlyVisible:null,playerProminentInFrame:null},
      note:candidate.sourceType === "flickr"
        ? "Flickr source and CC BY license were manually checked from the source page/deed; framing still requires visual approval."
        : "License and attribution were rechecked automatically from Commons metadata; framing still requires visual approval before app use."
    };
    await fs.writeFile(sidecarPath,JSON.stringify(sidecar,null,2)+"\n");
    report.downloaded.push({player:candidate.player,team:candidate.team,file:`${base}.jpg`,bytes,license,photographer,sourceLink:candidate.pageUrl});
    console.log(`Downloaded ${base}.jpg (${license})`);
    await new Promise(resolve => setTimeout(resolve,2500));
  } catch(error) {
    report.errors.push({player:candidate.player,team:candidate.team,fileTitle:candidate.fileTitle,error:String(error?.message || error)});
    console.error(`Failed ${candidate.player} / ${candidate.team}: ${error?.message || error}`);
  }
}
const presentPlayers = [...report.downloaded, ...report.alreadyPresent].map(x => x.player);
let pendingVisualReview = 0;
for (const candidate of register.sources) {
  const sidecar = await readJsonIfExists(path.join(OUT_DIR, `${slug(candidate.player)}-${candidate.team}.json`));
  if (sidecar?.reviewStatus === "needs_visual_review") pendingVisualReview += 1;
}
report.unresolved = register.unresolvedRequests || [];
report.summary = {
  downloaded:report.downloaded.length, alreadyPresent:report.alreadyPresent.length,
  skipped:report.skipped.length, errors:report.errors.length,
  pendingVisualReview,
  starsWithAtLeastOneCandidate:new Set(presentPlayers).size,
  unresolved:report.unresolved.length
};
await fs.writeFile(path.join(OUT_DIR,"download-report.json"),JSON.stringify(report,null,2)+"\n");
console.log(JSON.stringify(report.summary,null,2));
