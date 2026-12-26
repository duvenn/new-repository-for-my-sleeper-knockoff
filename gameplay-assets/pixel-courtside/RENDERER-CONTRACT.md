# Pixel Courtside Renderer Contract

This folder is an asset-only handoff. It deliberately does not modify the web app or any gameplay source.

## Player actions
Use `players/player-actions-v2.svg` with `players/player-actions-v2.json`. Each frame is 40×48 logical pixels. There are 6 columns and 18 action rows. The JSON `frames` array contains the exact source rectangle for every action/frame pair.

## Character looks
Use `players/player-identities.svg` and its JSON sidecar for the 12 starter appearances. The metadata also provides skin palettes, six hairstyle silhouettes, four body builds and uniform associations. Use `uniforms/uniform-kits.svg` for additional kit colorways.

## Other atlases
- Ball: `equipment/ball-sprites.svg` and `equipment/ball-sprites.json`.
- Accessories: `equipment/gear-atlas.svg` and `equipment/gear-atlas.json`.
- Environment props: `arenas/environment-props.svg` and `arenas/environment-props.json`.
- Crowd and net: `arenas/crowd-sprite-strip.svg`, `arenas/hoop-net-frames.svg`.
- Courts: `courts/pixel-arena.svg`, `courts/blacktop-court.svg`, `courts/practice-gym.svg`.
- Court markings: `courts/court-markings.svg`.

## Rendering requirements
1. Set image smoothing off / nearest-neighbor sampling on.
2. Draw at integer scale factors to preserve crisp edges.
3. Keep sprite frame sizes and atlas source coordinates from the JSON files.
4. For a player draw pass, render court shadow, legs/body sprite, equipment overlays, then the ball when it is not being drawn as an attached layer.
5. During a pass or shot, use the `release_ball` event in `animations/action-events.json` to detach the ball from the player and hand it to the ball-flight simulation.
6. The movement controller JSON describes suggested transitions only. Actual movement, collisions, timing, shot outcomes and ball physics must be implemented by the gameplay simulation.

## Important
These are 2D visual assets and metadata, not a full working basketball engine. No React components, API routes, database logic, or deployment files are changed by this asset pack.
