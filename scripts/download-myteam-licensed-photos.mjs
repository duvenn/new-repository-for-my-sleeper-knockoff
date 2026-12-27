#!/usr/bin/env node
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const manifestPath = path.join(root, "public/assets/myteam-player-photos/licensed-photo-manifest.json");
const reportPath = path.join(root, "public/assets/myteam-player-photos/download-report.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const outputRoot = path.join(root, "public/assets/myteam-player-photos");
const maxBytes = 20 * 1024 * 1024;
const userAgent = "PlayCourtsidePhotoAssetFetcher/1.1 (https://github.com/duvenn/new-repository-for-my-sleeper-knockoff)";
const results = [];

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function assertInsideOutputRoot(filePath) {
  const resolved = path.resolve(root, filePath);
  if (!resolved.startsWith(outputRoot + path.sep)) {
    throw new Error("Refusing path outside photo asset folder: " + filePath);
  }
  return resolved;
}

function retryWaitMs(response, attempt) {
  const retryAfter = response.headers.get("retry-after");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return Math.min(120000, seconds * 1000);
    const dateMs = Date.parse(retryAfter);
    if (Number.isFinite(dateMs)) return Math.min(120000, Math.max(1000, dateMs - Date.now()));
  }
  return Math.min(60000, 5000 * (2 ** attempt));
}

async function fetchWithRetry(url, options, label) {
  const retryableStatuses = new Set([429, 500, 502, 503, 504]);
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const response = await fetch(url, {
      ...options,
      headers: { ...(options?.headers || {}), "User-Agent": userAgent }
    });
    if (response.ok) return response;

    if (!retryableStatuses.has(response.status) || attempt === 5) {
      const detail = await response.text().catch(() => "");
      throw new Error(label + " returned HTTP " + response.status + (detail ? ": " + detail.slice(0, 300) : ""));
    }

    const waitMs = retryWaitMs(response, attempt);
    console.warn(label + " returned HTTP " + response.status + "; retry " + (attempt + 1) + "/5 in " + Math.ceil(waitMs / 1000) + "s");
    if (response.body) await response.body.cancel().catch(() => {});
    await sleep(waitMs);
  }
  throw new Error(label + " failed after retries.");
}

for (const [index, photo] of manifest.photos.entries()) {
  const result = { targetId: photo.targetId, file: photo.localPath, sourcePage: photo.sourcePage, status: "failed" };
  try {
    if (!photo.sourcePage?.startsWith("https://commons.wikimedia.org/wiki/File:")) {
      throw new Error("Source page is not a Wikimedia Commons file page.");
    }

    const licensePage = await fetchWithRetry(photo.sourcePage, {}, "License page");
    const licenseHtml = await licensePage.text();
    if (!licenseHtml.includes(photo.licenseUrl)) {
      throw new Error("Expected license URL not present on source page: " + photo.licenseUrl);
    }

    // Ask the Commons API for the original upload.wikimedia.org URL instead of
    // using Special:FilePath, which can be rate-limited after repeated redirects.
    const apiUrl = new URL("https://commons.wikimedia.org/w/api.php");
    apiUrl.searchParams.set("action", "query");
    apiUrl.searchParams.set("format", "json");
    apiUrl.searchParams.set("prop", "imageinfo");
    apiUrl.searchParams.set("iiprop", "url");
    apiUrl.searchParams.set("titles", "File:" + photo.fileName);
    const apiResponse = await fetchWithRetry(apiUrl, {}, "Commons image metadata API");
    const apiData = await apiResponse.json();
    const pages = Object.values(apiData?.query?.pages || {});
    const imageUrl = pages[0]?.imageinfo?.[0]?.url;
    if (typeof imageUrl !== "string" || !imageUrl.startsWith("https://upload.wikimedia.org/")) {
      throw new Error("Commons API did not return a direct original upload URL.");
    }

    const response = await fetchWithRetry(imageUrl, {}, "Original image download");
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.toLowerCase().startsWith("image/jpeg")) {
      throw new Error("Expected image/jpeg, received " + (contentType || "unknown content type"));
    }

    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 4 || bytes.length > maxBytes) {
      throw new Error("Unexpected JPEG size: " + bytes.length + " bytes");
    }
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
      throw new Error("Downloaded file does not have a valid JPEG signature.");
    }

    const destination = assertInsideOutputRoot(photo.localPath);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, bytes);
    result.status = "downloaded";
    result.bytes = bytes.length;
    result.finalUrl = imageUrl;
    result.license = photo.license;
    result.author = photo.author;
    console.log("Downloaded " + photo.player + " — " + photo.team + " (" + bytes.length + " bytes)");
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
    console.error("Failed " + photo.player + " — " + photo.team + ": " + result.error);
  }
  results.push(result);

  // Keep requests comfortably below Commons' burst limits.
  if (index < manifest.photos.length - 1) await sleep(2500);
}

const report = {
  generatedAt: new Date().toISOString(),
  total: results.length,
  downloaded: results.filter(item => item.status === "downloaded").length,
  failed: results.filter(item => item.status === "failed").length,
  results
};
await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log("Photo download complete: " + report.downloaded + "/" + report.total + " downloaded. Report: " + path.relative(root, reportPath));
if (report.failed > 0) process.exitCode = 1;
