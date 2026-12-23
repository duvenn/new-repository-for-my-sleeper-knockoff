# Courtside — Fantasy Basketball

Courtside is a Sleeper-inspired, dark-mode fantasy basketball app built around a playable league simulator. It is a separate project from the older Courtside prototype.

## Run the app locally

Requirements: Node.js 20+ and npm.

```bash
git clone https://github.com/duvenn/new-repository-for-my-sleeper-knockoff.git
cd new-repository-for-my-sleeper-knockoff
npm install
npm run dev
```

Open the Vite URL printed in your terminal (normally `http://localhost:5173`). With no Supabase environment variables, the app starts directly in its browser-only local demo. Demo state is stored in `localStorage`; it is not shared with another browser or another person.

## What is implemented

- Real-Life and Fictional / MyCareer league setup, with manager and team identities.
- 4–16 manager league sizes in the local demo.
- Player pool search, position filters, stat sorting, free agency and roster management.
- Nine active lineup slots, bench and injury reserve.
- Weekly player-game simulation with configurable fantasy scoring and simulated availability/injury events.
- Points, Lock-In and Game Pick scoring modes, box scores, weekly head-to-head matchups and standings.
- Commissioner weekly finalization and a Points-mode regular-season sim action.
- Snake and linear drafts, auction nominations/bids, draft timer and autopick.
- Multi-manager trade proposal UI, player-for-player packages, future draft-pick assets, commissioner review and trade block.
- FAAB waiver claims, league chat, activity feed, projected playoff bracket, settings and JSON export.
- Responsive phone, tablet and desktop layouts, touch-safe navigation, install metadata and a cached app shell for supported browsers.

The seeded player pool is **illustrative demo data**, not an authenticated live NBA feed. NBA rosters, stats and injury designations should not be treated as current until a licensed data provider has been configured and verified.

## Build and tests

```bash
npm run build
npm test
```

GitHub Actions runs the Vite production build, Node test suite and Deno type-checks for the Supabase Edge Functions on pushes and pull requests to `main`. The tests cover player-game simulation output, Lock-In scoring, Game Pick scoring, round-robin pairings and seed-pool uniqueness.

## Local demo vs. online leagues

The local demo is the quickest way to play. It includes CPU manager teams and browser-local persistence. It does not provide actual accounts, shared invites, cross-device sync, synchronized draft clocks, or server-enforced transactions. The installable app shell can cache the site entry page and built assets for return visits, but does not cache live league data or make multiplayer available offline.

The repository also contains an optional Supabase online architecture. Online mode is activated only when both frontend variables below are configured:

```dotenv
VITE_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

Only a Supabase publishable/anon key belongs in `VITE_*` browser variables. **Never put a Supabase service-role key in Vercel frontend environment variables, the repository, or client-side code.**

### Set up Supabase

1. Create a Supabase project and install the Supabase CLI.
2. From the repository root, link the project and apply all migrations to the hosted database:

   ```bash
   supabase login
   supabase link --project-ref YOUR_PROJECT_REF
   supabase db push --remote
   ```

3. In Supabase Auth, configure email confirmation and add the local URL plus your Vercel production and preview URLs to the redirect allowlist.
4. Once the migrations are applied, deploy the Edge Functions:

   ```bash
   supabase functions deploy simulate-week
   supabase functions deploy simulate-season
   supabase functions deploy sync-nba-data
   ```

5. Set server-side secrets in Supabase:

   ```bash
   supabase secrets set SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   supabase secrets set SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
   supabase secrets set SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
   supabase secrets set SPORTSDATAIO_NBA_KEY=YOUR_PROVIDER_KEY
   supabase secrets set SPORTSDATAIO_NBA_SEASON=2027
   ```

   The service-role key is used only by Edge Functions that perform trusted simulation persistence and provider ingestion. Do not copy it into the Vercel frontend.
6. In a trusted local terminal, optionally seed the illustrative player pool:

   ```bash
   SUPABASE_URL=https://YOUR_PROJECT.supabase.co \\
   SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVICE_ROLE_KEY \\
   npm run seed:players
   ```

   Seeding is useful for exercising the schema and online league flow before a provider is configured. It is not a replacement for a live data subscription.

The SQL migrations define league membership, profiles, player profiles, custom MyPlayers, roster slots, drafts, auction bidding, future picks, weekly simulations, box scores, Lock-In selections, Game Picks, matchups, trades, trade review, trade block, FAAB waivers, chat and activity. Row-level security is enabled and sensitive writes are routed through narrow RPCs. Weekly simulation results are persisted through authenticated server Edge Functions; the service-role key is never shipped to the browser.

**Online mode still requires a real Supabase project, applied migrations, deployed functions, and correctly set secrets.** The repo can be built and previewed without these services, but online account and league behavior has not been end-to-end verified against your own Supabase project. Before inviting real users, test the RLS policies and transaction paths with multiple independent accounts.

### NBA data provider

The optional adapter at `supabase/functions/sync-nba-data` is written for a SportsDataIO NBA subscription. It requests active player profiles (including injury fields) and season totals from SportsDataIO's NBA Scores and Stats APIs. The Stats `PlayerSeasonStats` endpoint accepts a four-digit season year (use `2027` for the 2026–27 season, not `2027REG`). Set `SPORTSDATAIO_NBA_SEASON` to the season year covered by your subscription and verify it at each season transition. NBA feed access is subscription-gated; a free trial does not automatically include NBA coverage. Confirm licensing and data rights before relying on the feed.

The simulation’s injury risk is a game mechanic, not medical advice or a clinical prediction. Production calibration requires appropriate historical availability data and holdout validation.

## Deploy to Vercel

1. In Vercel, choose **Add New → Project** and import the GitHub repository:
   `duvenn/new-repository-for-my-sleeper-knockoff`.
2. Use the Vite framework preset.
3. Build command: `npm run build`.
4. Output directory: `dist`.
5. Install command: `npm install`.
6. To enable online mode, set only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in Vercel (Production and Preview), then redeploy.

The repository is configured for Vite deployment (`npm run build`, output `dist`). The production build is served from the Vercel project connected to this repository. Confirm that the Vercel project uses `main` as its production branch and has GitHub auto-deployments enabled. The installable app shell is available on supported browsers; online league data still requires Supabase, and offline mode is limited to the cached app shell rather than multiplayer data.

## Current boundaries

- Local demo data is intentionally browser-local and does not pretend to be multiplayer.
- Seed player stats are illustrative until a real provider feed is configured and checked.
- The online schema and functions are included, but your Supabase project is not provisioned by this repository.
- The playoff page is a projected bracket; playoff series simulation and season rollover automation remain future work.
- Auction bidding, trade review, future-pick assets and waiver processing have local-demo and database paths; run real multi-account tests after applying migrations before using a competitive public league.
