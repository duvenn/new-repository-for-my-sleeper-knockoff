# MyTeam player-photo handoff

Claude: this branch is the photo-asset workspace.

## Full roster

- `roster-map.json` contains all **1,073** rows from Supabase `public.players`.
- Every row includes the saved player ID, full name, team code, position, ESPN ID, and any existing headshot URL.
- The export contains 51 database team labels, including NBA and international/legacy teams.
- `headshotUrl` is only a portrait fallback. It is not an in-game action image.

## Photo search and download

Run from the repository root in a network-enabled Node.js environment:

```bash
node scripts/fetch-wikimedia-player-photos.mjs
```

The script queries Wikimedia Commons for each player, keeps only named player matches with a basketball/game context and an allowed license (CC BY 2.0/3.0/4.0, CC0, or public domain), and downloads a 1200px version where available. It writes:

- image files into `public/assets/myteam-player-photos/`
- `photo-source-manifest.json` with each player's database team, Commons source page, photographer, license, dimensions, and local path

Use `--limit 25` for a small test run and `--search-only` to create a candidate report without downloading.

## Review before card use

Every downloaded image is marked `downloaded-needs-visual-review`. Review that the image really depicts the named player, is an in-game shot (not a pre-game portrait or warm-up), has usable framing, and does not contradict the card's team badge. The database team label should remain separate from the photo's historical jersey; do not change player team data based on an older photo.

Keep the source/photographer/license attribution when cards use the image. A copyright license for a photograph does not, by itself, settle player-likeness/publicity rights or NBA/team mark permissions for a public/commercial release.

## Current status from this assistant run

The isolated branch now contains **3 actual JPEG photo files**, each with a JSON attribution sidecar:

| Player | Database team | Team shown in photo | Asset |
|---|---:|---:|---|
| Damian Lillard | POR | POR | `damian-lillard-por.jpg` |
| Giannis Antetokounmpo | MIA | MIL | `giannis-antetokounmpo-mia.jpg` |
| Luka Doncic | LAL | DAL | `luka-doncic-lal.jpg` |

These are real files committed to Git, not links or placeholders. Their source pages, photographers, CC BY 2.0 licenses, and image dates are recorded in the matching `.json` files.

A GitHub Actions workflow now runs the paced Commons search against all 1,073 roster rows and writes `photo-source-manifest.json`. It records each database team independently from any historical team shown in the photograph. The current run is:

https://github.com/duvenn/new-repository-for-my-sleeper-knockoff/actions/runs/52056167649

The full-roster scan has started but is not yet complete. When it finishes, use the manifest to see which players received a licensed photo candidate, which had no qualified match, and which need a retry. Every downloaded candidate still needs visual review before being enabled on cards.


## Manually checked starter candidates

`verified-action-photo-candidates.json` records 3 good candidates that the fetch script will prioritize:

- **Giannis Antetokounmpo** — in-game Bucks dunk/action photo, CC BY 2.0. The database currently labels his team `MIA`, while this historical image shows `MIL`.
- **Damian Lillard** — in-game Portland jump shot, CC BY 2.0. Database label and photo jersey both say `POR`; horizontal crop needs review.
- **Luka Doncic** — in-game Dallas action photo, CC BY 2.0. Database currently labels him `LAL`, while the photo is Mavericks-era.

The same JSON lists several tempting sources that must not be used automatically: they are CC BY-SA or have identity/framing ambiguity. The downloader reads the curated allow-list, verifies the live Commons API license against the reviewed license, and uses those exact sources before falling back to per-player Commons search.
