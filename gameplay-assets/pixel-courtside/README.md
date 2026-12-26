# Pixel Courtside Gameplay Pack

Original pixel-art basketball art direction for a readable 2D basketball game. It takes broad genre inspiration from retro/top-down basketball titles such as Hoop Land, without copying their proprietary artwork.

## Preferred v2 gameplay assets

| Asset | Contents |
|---|---|
| `players/player-actions-v2.svg` | 18 action clips, 6 frames each, 108 frames total, 40×48 logical pixels |
| `players/player-actions-v2.json` | Exact frame coordinates, frame rates, looping and ball-attachment metadata |
| `players/player-identities.svg` | 12 starting athlete looks across guard, wing, forward and center builds |
| `players/player-identities.json` | Skin palettes, hairstyle choices, body-build options and identity atlas coordinates |
| `uniforms/uniform-kits.svg` | 12 home, away and alternate uniform colorways |
| `uniforms/uniform-kits.json` | Uniform frame coordinates and palette values |
| `equipment/gear-atlas.svg` | 10 equipment sprites: footwear, headwear, bands, sleeves, pads and compression pieces |
| `courts/blacktop-court.svg` | Outdoor blacktop court |
| `courts/practice-gym.svg` | Indoor practice gym |
| `arenas/crowd-sprite-strip.svg` | Crowd sprite strip |
| `arenas/hoop-net-frames.svg` | Six hoop/net animation frames |
| `animations/movement-controller.json` | Suggested clip transitions, possession flags, root-motion hints and cancel behavior |

## Action clips

Idle, dribble, crossover, run, sprint, chest pass, jump shot, layup, dunk, defense, defensive slide, block, rebound, steal, screen, stepback, free throw and backpedal.

## Rendering rules

Use the logical dimensions in each JSON sidecar. Keep nearest-neighbor sampling enabled, disable image smoothing, and scale by integer multiples. The SVG sheets use hard-edged pixel blocks and transparent backgrounds for sprite elements.

## Earlier foundation

The sibling folders in the parent `gameplay-assets/` folder include the first-generation court, player and basketball SVG assets. The v2 player action and appearance sheets here are the preferred pixel-art direction.

## Scope and limitations

This pack contains actual visual sprites, court scenes, equipment atlases and animation metadata. It is not a 3D model set, motion-captured rig, physics engine, or finished basketball simulation. The assets are not integrated into app source code or the live deployment; this work remains isolated in the dedicated asset folder and branch.
