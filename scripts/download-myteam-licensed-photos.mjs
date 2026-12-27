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
const results = [];

function assertInsideOutputRoot(filePath) {
  const resolved = path.resolve(root, filePath);
  if (!resolved.startsWith(outputRoot + path.sep)) {
    throw new Error(`Refusing path outside photo asset folder: ${filePath}`);
  }
  return resolved;
}

for (const photo of manifest.photos) {
  const result = { targetId: photo.targetId, file: photo.localPath, sourcePage: photo.sourcePage, status: "failed" };
  try {
    if (!photo.sourcePage?.startsWith("https://commons.wikimedia.org/wiki/File:")) {
      throw new Error("Source page is not a Wikimedia Commons file page.");
    }
    const licensePage = await fetch(photo.sourcePage, {
      headers: { "User-Agent": "PlayCourtside-PhotoAssetFetcher/1.0" }
    });
    if (!licensePage.ok) throw new Error(`License page returned HTTP ${licensePage.status}`);
    const licenseHtml = await licensePage.text();
    if (!licenseHtml.includes(photo.licenseUrl)) {
      throw new Error(`Expected license URL not present on source page: ${photo.licenseUrl}`);
    }

    const imageUrl = new URL(`https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(photo.fileName)}`);
    const response = await fetch(imageUrl, {
      redirect: "follow",
      headers: { "User-Agent": "PlayCourtside-PhotoAssetFetcher/1.0" }
    });
    if (!response.ok) throw new Error(`Image download returned HTTP ${response.status}`);
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.toLowerCase().startsWith("image/jpeg")) {
      throw new Error(`Expected image/jpeg, received ${contentType || "unknown content type"}`);
    }

    const bytes = Buffer.from(await response.arrayBuffer());
    if (bytes.length < 4 || bytes.length > maxBytes) {
      throw new Error(`Unexpected JPEG size: ${bytes.length} bytes`);
    }
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) {
      throw new Error("Downloaded file does not have a valid JPEG signature.");
    }

    const destination = assertInsideOutputRoot(photo.localPath);
    await mkdir(path.dirname(destination), { recursive: true });
    await writeFile(destination, bytes);
    result.status = "downloaded";
    result.bytes = bytes.length;
    result.finalUrl = response.url;
    result.license = photo.license;
    result.author = photo.author;
    console.log(`Downloaded ${photo.player} — ${photo.team} (${bytes.length} bytes)`);
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
    console.error(`Failed ${photo.player} — ${photo.team}: ${result.error}`);
  }
  results.push(result);
}

const report = {
  generatedAt: new Date().toISOString(),
  total: results.length,
  downloaded: results.filter(item => item.status === "downloaded").length,
  failed: results.filter(item => item.status === "failed").length,
  results
};
await writeFile(reportPath, JSON.stringify(report, null, 2) + "\n", "utf8");
console.log(`Photo download complete: ${report.downloaded}/${report.total} downloaded. Report: ${path.relative(root, reportPath)}`);
if (report.failed > 0) process.exitCode = 1;
