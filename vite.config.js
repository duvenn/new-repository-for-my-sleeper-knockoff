import { readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// src/release.json is the only place the version is written. The app is built with
// it, and the same build publishes it as /version.json for open tabs to compare.
function buildId() {
  const fromHost = process.env.VERCEL_GIT_COMMIT_SHA || process.env.GITHUB_SHA;
  if (fromHost) return fromHost.slice(0, 7);
  try { return execSync('git rev-parse --short=7 HEAD', { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim(); } catch { return 'local'; }
}
function releaseManifest(build) {
  return {
    name: 'courtside-release-manifest',
    apply: 'build',
    generateBundle() {
      const release = JSON.parse(readFileSync(new URL('./src/release.json', import.meta.url), 'utf8'));
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        // audience and message are read by app versions before 0.11.0.
        source: JSON.stringify({ ...release, build, builtAt: new Date().toISOString(), audience: 'beta', message: 'This page is outdated, COURTSIDE got a new update' }, null, 2),
      });
    },
  };
}

const build = buildId();
export default defineConfig({
  plugins: [react(), releaseManifest(build)],
  define: { __APP_BUILD__: JSON.stringify(build) },
  server: { host: '0.0.0.0' },
  preview: { host: '0.0.0.0' },
});
