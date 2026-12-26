# Courtside Gameplay Assets

This folder is deliberately **outside the application source tree**. It contains standalone gameplay art assets only. Nothing in `src/`, React components, gameplay rules, Supabase or the deployment pipeline is changed by this pack.

## Preferred art direction: pixel-courtside

The recommended asset family is `pixel-courtside/`, an original pixel-art basketball presentation with four-way player movement and compact top-down / three-quarter court views.

It includes a four-direction player atlas (192 frames across 12 actions), a second 18-action player atlas (108 frames), 12 starter looks, palette and build options, 12 uniform kits, jersey digits, basketball spin and flight atlases, 7 ball path presets, 6 referee actions, 4 hoop assemblies, net reaction frames, player shadows, 12 gameplay effects, 12 arena props, crowd animations, and half/full-court environments.

Start here:
- `pixel-courtside/README.md` — full inventory.
- `pixel-courtside/manifest.json` — machine-readable inventory and counts.
- `pixel-courtside/players/directional-player-atlas-v3.svg` — primary directional player atlas.
- `pixel-courtside/RENDERER-CONTRACT.md` — rendering and handoff instructions.

## Earlier vector foundation
The sibling folders contain the first-generation SVG court surfaces, generic player poses, basketball, hoop assembly, arena backdrop and effects. Keep those as a legacy/reference set; pixel-courtside is the preferred direction.

## Isolation and integration status
All files remain in this dedicated asset folder and the `assets/gameplay-pack-foundation` branch. This work does not modify app source, Supabase or Vercel deployment. Assets are not yet wired into the live app; gameplay/render integration is a separate step.
