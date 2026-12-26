# Courtside Gameplay Assets

This folder is deliberately **outside the application source tree**. It contains standalone gameplay art assets only. Nothing in `src/`, React components, gameplay rules, Supabase or the deployment pipeline is changed by this pack.

## Preferred visual direction: pixel-courtside

The current recommended asset family is `pixel-courtside/`. It is an original pixel-art basketball presentation inspired by the readability and compact court perspective of classic 2D basketball games.

It includes 18 action clips with 108 player frames, 12 starting athlete looks, skin/hair/build options, 12 uniform kits, basketball and equipment atlases, jersey digits, three pixel-art court environments, court markings, crowd and hoop animations, 12 arena props, plus animation-event and renderer handoff metadata.

Start here:
- `pixel-courtside/README.md` — complete asset inventory.
- `pixel-courtside/manifest.json` — machine-readable inventory and counts.
- `pixel-courtside/players/player-actions-v2.svg` — main player action atlas.
- `pixel-courtside/players/player-identities.svg` — starter appearance atlas.
- `pixel-courtside/RENDERER-CONTRACT.md` — renderer-facing asset contract.

## Earlier vector foundation

The sibling folders contain the initial SVG court surfaces, generic player poses, basketball, hoop assembly, arena backdrop and effects. Keep these as a legacy/reference set; the pixel-courtside v2 assets are the preferred direction for the requested Hoop Land-inspired visual style.

## Isolation and integration status

All files remain in this dedicated asset folder and the `assets/gameplay-pack-foundation` branch. This work does not modify the app source tree, Supabase, or Vercel deployment. The asset pack has not been wired into the live app; renderer and gameplay integration should happen separately.
