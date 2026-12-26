# PlayCourtside — Music Import + MyTeam Performance Handoff

Updated: 2026-12-26

This file is for **PlayCourtside** (the Vercel project `playcourtside`, GitHub repository `duvenn/new-repository-for-my-sleeper-knockoff`). It is not for the older standalone Courtside practice-court prototype.

## 1. Import the user's music into PlayCourtside

### Source inventory
- Dropbox source folder: `/music for courtside`.
- The folder currently contains 43 MP3 files (approximately 206 MB total). Treat this as the currently available batch, not necessarily the user's entire intended collection.
- Preserve each original filename and avoid inventing metadata. Parse artist/title when possible and use the filename as a fallback.

### Storage and integration
- PlayCourtside already uses Supabase. First inspect the existing Supabase project, storage buckets, access policies, and environment configuration.
- Prefer an existing appropriate bucket if one is already configured. Otherwise create a dedicated music bucket with deliberate access rules. Do not put MP3 binaries in Git or in the Vite static bundle.
- Transfer the MP3 files from the Dropbox folder into the chosen storage. Use resumable/batched uploads where possible and verify each file's size/object key after upload.
- Build a track manifest containing stable ID, display title, artist (when parseable), storage object key or URL, duration (when available), and file size.
- Avoid exposing private service-role credentials in the client. Use authenticated access or short-lived signed URLs if the bucket is private. Do not publish all files publicly without checking the intended access/licensing arrangement with the user.
- Add a proper music player to PlayCourtside: browse/search tracks, play/pause, next/previous, queue, volume, current-track display, and loading/failed states. No autoplay with sound. Stream audio; do not fetch the whole library on initial page load.
- Test actual playback on desktop and mobile, including seeking, track changes, signed URL expiry/refresh, and interrupted/failed requests.

### Completion criteria
- All 43 currently available files are uploaded and verified, or each failed upload is listed clearly.
- Manifest records resolve to playable audio objects.
- Playback works inside PlayCourtside, not in a separate demo page.
- Report the bucket/access model and any files not imported.

## 2. Optimize PlayCourtside, prioritizing MyTeam

Profile the existing app first, then optimize the actual bottlenecks. MyTeam is the main focus.

Relevant current code includes:
- `src/components/MyTeam.jsx`
- `src/components/MyTeamCards.jsx`
- `src/components/MyTeamPreview.jsx`
- `src/lib/myteamRules.js`
- `tests/myteam.test.js`
- Existing MyTeam cloud-save and developer-access migrations under `supabase/migrations/`

### Performance work
- Inspect render frequency and React Profiler timings for MyTeam screens, card gallery, inventory, lineup builder, pack opening, and mode transitions.
- Reduce unnecessary rerenders by keeping state close to the components that use it, memoizing stable card/player components, and memoizing expensive selectors/calculations.
- Avoid rebuilding large card/player arrays, sorting collections, or recalculating ratings on every render. Cache derived results and invalidate them when source data changes.
- Use pagination or list virtualization for large galleries and inventories. Lazy-load card artwork and use appropriately sized/cached thumbnails.
- Prevent duplicate Supabase requests, overlapping refresh loops, and repeated polling. Reuse/cache data where safe, clean up subscriptions/timers, and avoid refetching on harmless UI changes.
- Keep animations efficient and avoid loading large images/audio until needed.
- Check bundle size and route-level lazy loading so MyTeam-only assets do not slow the initial app load.
- Preserve data correctness, developer-only access rules, cloud saves, and all existing gameplay/collection functionality. Do not replace real features with mock data or remove functionality to make screens look faster.

### Preserve and verify MyTeam features
- Full card gallery: show all cards; unowned cards dimmed but names visible.
- CPU opponents that users can play against.
- Auto Pick lineup.
- Auto Sell for the requested Low through Lower Mid card tiers, with safe confirmation and exclusion/favorite handling.
- Watch mode for online shared viewing.
- Existing pack opening, card collection, lineup, cloud-save, and developer access flows.

### Test checklist
- Opening MyTeam and switching between its sections.
- Loading and scrolling a large card gallery.
- Searching/filtering cards and opening card details.
- Selecting cards and managing lineups.
- Auto Pick and Auto Sell confirmation flows.
- CPU matchup setup and game start.
- Pack opening and collection updates.
- Watch mode entry/exit.
- Cloud save/load and developer/ordinary-user permission boundaries.
- Mobile touch responsiveness and desktop responsiveness.
- Check network requests and render timings before/after optimization.

## 3. Delivery rules
- Work in small, testable changes; avoid broad rewrites.
- Run existing tests, add regression tests for changed MyTeam logic, and run the production build.
- Record measurable before/after performance where possible (render duration, request count, payload size, gallery responsiveness).
- Keep the app's update log granular: each QoL/performance fix should have its own entry.
- Do not claim music is imported until the files and manifest are verified and playback is tested inside PlayCourtside.
- Do not deploy to production until the build and relevant checks pass.


## Wager — Stay Aligned With the Real NBA Season

Wager is intended to be on par with the actual, current NBA season. It must not run on a separate fictional, simulated, or outdated season.

Requirements:
- Use the real NBA season currently in progress, including its official season dates and season context.
- Keep NBA teams, schedules, upcoming matchups, game status, standings, team records, and relevant stats aligned with the real season.
- Base wager opportunities and matchup displays on actual scheduled NBA games, not invented fixtures.
- Update results and related data as real games finish and the season progresses.
- Handle the offseason and season transitions correctly so the feature moves to the new real NBA season rather than staying on stale data.
- Clearly show when data was last updated and handle unavailable or delayed live data honestly; never fabricate odds, results, or game information.
- Preserve the existing Wager experience while making its season data accurate and current.
