# Courtside MyTeam Player Photo Sources

Status: source research only. This branch contains no game integration and no finished image assets yet.

## Goal

Give MyTeam cards real player photography with transparent player cutouts instead of using only headshots. Prioritize vertical in-game action shots with enough room for arms, legs, shoes, ball, and jersey details.

## Candidate sources

All listed photo files are on Wikimedia Commons. The license below applies to the photographer's image copyright; it does not automatically resolve a player's publicity/likeness rights, NBA/team marks, or other commercial-use requirements. Keep these as development candidates until Courtside's intended public/commercial use has been reviewed.

| Player | Photographer | Photo license | Source page | Notes |
|---|---|---|---|---|
| Stephen Curry | Erik Drost | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Steph_Curry_(51915376334).jpg | Vertical game photo candidate; inspect for full-body framing. |
| Giannis Antetokounmpo | Erik Drost | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Giannis_Antetokounmpo_(51916274036).jpg | 2022 All-Star photo candidate; inspect framing and player separation. |
| Ja Morant | Erik Drost | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Ja_Morant_(51814444505).jpg | Vertical action photo candidate; inspect limbs/ball edges. |
| Joel Embiid | Erik Drost | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Joel_Embiid_(51914904728).jpg | Action photo candidate; inspect background before cutting. |
| Damian Lillard | Erik Drost | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Damian_Lillard_(51658705299).jpg | Vertical game photo candidate. |
| Trae Young | Erik Drost | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Trae_Young_(51916204569).jpg | All-Star action photo candidate; inspect for other players in frame. |
| Donovan Mitchell | Erik Drost | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Donovan_Mitchell_(53368718915).jpg | 2023 Cleveland game action; wide source may need a careful portrait crop. |
| Devin Booker | Erik Drost | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Devin_Booker_(51915409000).jpg | Vertical photo candidate; inspect background and full-body visibility. |
| Victor Wembanyama | Frenchieinportland | CC BY 4.0 | https://commons.wikimedia.org/wiki/File:Victor_Wembanyama_San_Antonio_Spurs_2024.jpg | Recent Spurs game photo; appears more tightly framed, so use only if card crop works. |
| Luka Dončić | Erik Drost | CC BY 2.0 | https://commons.wikimedia.org/wiki/File:Luka_Don%C4%8Di%C4%87_2021.jpg | Backup portrait/upper-body candidate, not the preferred full-body look. |

## Attribution requirements

- CC BY 2.0: https://creativecommons.org/licenses/by/2.0/
- CC BY 4.0: https://creativecommons.org/licenses/by/4.0/
- Keep an attribution record for every exported cutout with: player, original filename, photographer, Wikimedia Commons source-page URL, license URL, and a note that the image was modified (background removed and/or cropped).
- Do not imply that a photographer, player, team, or league endorses Courtside.
- Keep CC BY-SA images out of this starter set. If a future source is CC BY-SA, review the share-alike obligations before making a derivative.

## Transparent cutout workflow

1. Download the original file from its Commons source page. Do not use a random thumbnail, low-resolution preview, or hotlinked image in the finished app.
2. Run background removal on the original-resolution source. A local rembg/U²-Net pass is a good first pass:
   ```bash
   python -m pip install "rembg[cpu]"
   rembg i source.jpg player-cutout.png
   ```
3. Open the PNG and verify it really has an alpha channel. Remove crowd, court, hoop, and unrelated players, but preserve the target player's hair, jersey edges, fingers, ball, shoes, and extended limbs. Repair missed edges manually; automatic cutouts often damage fingers, nets, and ball seams.
4. Keep the player's natural proportions. Do not stretch the image to fit the card. Leave transparent breathing room around the full silhouette; never crop off shoes, hands, or the ball just to force a 4:5 crop.
5. Export a transparent PNG (RGBA). Keep a high-quality master and make an optimized card-size derivative only after the cutout is approved.
6. Save an attribution record beside each image, for example stephen-curry.json.

Suggested future filenames:
- stephen-curry.png
- giannis-antetokounmpo.png
- ja-morant.png
- joel-embiid.png
- damian-lillard.png
- trae-young.png
- donovan-mitchell.png
- devin-booker.png
- victor-wembanyama.png
- luka-doncic.png

## Integration boundary

This is a research handoff only. Do not import these sources into MyTeam, change card rendering, add runtime image URLs, alter player data, or deploy as part of this handoff. Claude can review this file and add approved transparent PNGs in a later, separate asset-only change.


---

## Complete roster inventory and bulk photo search

The branch now also includes `roster-map.json`, a snapshot of all 1,073 rows in the app's Supabase `public.players` table as of 2026-12-26. It retains each player's database team code and position. The roster spans 51 database team labels, including international and legacy teams. 530 rows already have a headshot URL; those are portrait fallbacks, not action shots.

Claude can search/download candidate in-game photography for the full inventory with:

```bash
node scripts/fetch-wikimedia-player-photos.mjs --limit 25
node scripts/fetch-wikimedia-player-photos.mjs
```

The script searches Wikimedia Commons, accepts only exact named-player matches with in-game/action context and a CC BY 2.0/3.0/4.0, CC0, or public-domain license, then saves the 1200px image and its source/license metadata. Every result is marked for visual review; it is not automatically approved for card use. Use `--search-only` to create a manifest without downloading.

**Important:** The roster map, handoff, and fetch script are committed. No photo binaries were downloaded in this environment because external image-file retrieval was unavailable here. The script is ready for a network-enabled Claude environment to run. A photograph's copyright license also does not, by itself, settle player-likeness/publicity rights or league/team mark permissions.


## Manually reviewed source set (2026-12-26)

The accompanying `verified-action-photo-candidates.json` contains the file page, attribution, license and team-at-photo-capture for reviewed sources.

Allowed starter candidates (all CC BY 2.0):
- Giannis Antetokounmpo — 2016 Bucks in-game photo by Erik Drost, vertical original 2187×3813. Database team is MIA; historical jersey is MIL.
  https://commons.wikimedia.org/wiki/File:Giannis_Antetokoummpo_(31669417562).jpg
- Damian Lillard — 2013 Portland jump shot by nikk_la, original 1000×667. Database team and jersey team are POR.
  https://commons.wikimedia.org/wiki/File:Warriors_vs_Blazers.jpg
- Luka Doncic — 2021 Dallas game image by Erik Drost, cropped derivative 1072×1199. Database team is LAL; historical jersey is DAL.
  https://commons.wikimedia.org/wiki/File:Luka_Doncic_2021_(cropped).jpg

Excluded pending a different source/license or identity review:
- Stephen Curry shooting photo: CC BY-SA 2.0.
- Devin Booker cropped action photo: CC BY-SA 2.0 (a separate CC0 Kentucky scrimmage photo is only 313×400).
- Joel Embiid / Ben Simmons game photo: CC BY-SA 2.0.
- Trae Young photo: CC BY-SA 2.0; another candidate is All-Star event material rather than clearly verified game play.
- Donovan Mitchell candidate: page is CC BY 2.0, but a derivative from the same source is captioned as Max Christie, so the exact image identity needs inspection.

The bulk downloader prioritizes the three allowed sources and checks their current licenses against the recorded license before downloading. It deliberately excludes share-alike photos from the normal bulk flow. CC BY attribution must be preserved; do not imply photographer/player/team endorsement. Player publicity rights and league/team marks require a separate review for public/commercial use.
