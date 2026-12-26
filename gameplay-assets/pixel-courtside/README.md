# Pixel Courtside Gameplay Pack

Original pixel-art basketball assets for a readable 2D basketball game. The art direction takes broad genre inspiration from retro/top-down basketball titles such as Hoop Land, without copying proprietary artwork.

## Player sprites and appearance
- `players/player-actions-v2.svg`: 18 action clips × 6 frames = 108 frames, 40×48 logical pixels.
- `players/player-actions-v2.json`: frame coordinates, frame rates, looping and ball-attachment metadata.
- `players/player-identities.svg`: 12 varied starter athlete looks across guard, wing, forward and center builds.
- `players/player-identities.json`: 6 skin palettes, 6 hairstyle silhouettes, 4 body builds and identity atlas coordinates.
- `players/jersey-numbers.svg`: pixel number glyphs 0–9 for jersey decoration.
- `players/jersey-numbers.json`: digit atlas coordinates.

## Uniforms and equipment
- `uniforms/uniform-kits.svg`: 12 home, away and alternate uniform colorways.
- `uniforms/uniform-kits.json`: uniform frame coordinates and palette values.
- `equipment/ball-sprites.svg` and its JSON sidecar: 8 basketball frames for spin and dribble loops.
- `equipment/gear-atlas.svg`: 10 equipment sprites for footwear, headwear, bands, sleeves, pads, socks and compression gear.

## Courts and arenas
- `courts/pixel-arena.svg`: indoor pixel arena court.
- `courts/blacktop-court.svg`: outdoor blacktop court.
- `courts/practice-gym.svg`: indoor practice gym.
- `courts/hardwood-tiles.svg`: repeating hardwood floor tile set.
- `courts/court-markings.svg`: transparent court-line overlay.
- `arenas/crowd-sprite-strip.svg`: crowd sprite strip.
- `arenas/hoop-net-frames.svg`: six hoop/net animation frames.
- `arenas/environment-props.svg`: 12 arena and sideline props including benches, scorer table, ball rack, stanchion, ad boards, shot clock and lighting.

## Animation support
- `animations/movement-controller.json`: suggested clip transitions, possession flags, root-motion hints and cancel behavior.
- `animations/action-events.json`: frame-specific events for foot plants, ball release, rim contact, catches and defensive interactions.
- `RENDERER-CONTRACT.md`: draw order, atlas mapping and rendering requirements for a future canvas/sprite renderer.

## Action clips
Idle, dribble, crossover, run, sprint, chest pass, jump shot, layup, dunk, defense, defensive slide, block, rebound, steal, screen, stepback, free throw and backpedal.

## Rendering rules
Use the logical dimensions in each JSON sidecar. Keep nearest-neighbor sampling enabled, disable image smoothing and scale by integer multiples. The SVG sheets use hard-edged pixel blocks; preserve their aspect ratio and transparent regions.

## Earlier foundation
The sibling folders in the parent `gameplay-assets/` folder include the first-generation vector court, player and basketball assets. The v2 player action and appearance sheets here are the preferred pixel-art direction.

## Scope and limitations
This pack contains actual visual sprites, court scenes, equipment atlases, arena props and animation metadata. It is not a 3D model set, motion-captured rig, physics engine or finished basketball simulation. The assets are not integrated into app source code or the live deployment; all work remains isolated in this dedicated asset folder and branch.
