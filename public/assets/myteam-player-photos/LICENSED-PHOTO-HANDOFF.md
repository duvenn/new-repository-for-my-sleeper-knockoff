# Licensed MyTeam photo handoff

Branch: `assets/myteam-commons-licensed-photos`

This branch replaces the old 76-link research sheet as the source for actual MyTeam assets. The previous leads included unverified and non-reusable sources; do not import those leads into the app.

## What is ready

- 10 exact Commons files with source pages stating CC BY 2.0 or CC BY-SA 2.0.
- Per-file author, source URL, license, and visual review notes in `licensed-photo-manifest.json`.
- A Node-only downloader that rechecks the license page and writes original JPEGs into `public/assets/myteam-player-photos/`.
- Credits in `PHOTO-CREDITS.md`.
- Target inventory retains all 69 player/team variants; 59 remain explicitly marked as needing a licensed photo.

## Download the actual images

From the repository root, run:

```bash
node scripts/download-myteam-licensed-photos.mjs
```

The script uses Node's built-in `fetch`; no new package is required. It validates the Commons page's license URL, checks the JPEG response, saves original files without altering them, and writes `public/assets/myteam-player-photos/download-report.json`. Failed files are reported and do not prevent the other downloads from completing.

## App integration

Use each manifest `publicPath` / target `candidateAssetPath` after the downloader succeeds. Keep a top-focused portrait crop in the card UI (for example, a 4:5 media frame with `object-fit: cover` and `object-position: center 20%`) for the few original game frames that show more than waist-up. Do not stretch the image or edit the original file.

Do not mark `selectedImage` final until the local file exists and the rendered crop has been checked in the app. Do not merge or deploy this branch as part of the asset import.
