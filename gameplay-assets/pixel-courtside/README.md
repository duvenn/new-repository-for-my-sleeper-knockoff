# Pixel Courtside Gameplay Pack

Original pixel-art basketball gameplay assets for a readable 2D top-down / three-quarter court game. The look takes broad genre inspiration from classic pixel basketball games without copying proprietary artwork.

## Players and animation
- `players/directional-player-atlas-v3.svg`: 192 frames, 4 directions × 12 actions × 4 frames, 32×40 logical-pixel cells.
- `players/directional-player-atlas-v3.json`: exact frame coordinates, rates, loops, possession flags and palette slots.
- `players/player-actions-v2.svg`: alternate 108-frame pose set covering 18 action clips at 40×48.
- `players/player-identities.svg`: 12 starter athlete looks; metadata provides 6 skin palettes, 6 hairstyles and 4 body builds.
- `players/jersey-numbers.svg`: pixel numerals 0–9.
- `players/player-shadow-atlas.svg`: 8 separate shadow sizes for jumps and elevation.
- `players/referee-actions.svg`: 6 official signals: idle, whistle, foul, made basket, inbound and jump ball.

## Uniforms and equipment
- `uniforms/uniform-kits.svg`: 12 home, away and alternate colorways.
- `equipment/ball-sprites.svg`: 8-frame ball spin strip.
- `equipment/ball-flight-atlas.svg`: 12-frame flight / elevation strip with separate shadow dimensions.
- `equipment/gear-atlas.svg`: footwear, headwear, bands, sleeves, pads, socks and compression gear.
- `equipment/hoop-net-reaction.svg`: 8-frame net response.
- `equipment/pixel-hoop-assembly.svg`: 4 backboard / rim / support variations.

## Courts and arenas
- `courts/pixel-arena.svg`: pixel-art full arena court.
- `courts/pixel-halfcourt.svg`: pixel-art half-court scene.
- `courts/blacktop-court.svg`: outdoor blacktop.
- `courts/practice-gym.svg`: indoor practice gym.
- `courts/hardwood-tiles.svg` and `courts/court-markings.svg`: floor texture and line overlays.
- `arenas/crowd-sprite-strip.svg` and `arenas/crowd-cheer-atlas.svg`: static and animated crowd art.
- `arenas/environment-props.svg`: 12 sideline / arena objects, including bench, scorer table, ball rack, shot clock, ad board and arena banner.

## Gameplay event and motion support
- `animations/movement-controller.json`: suggested action transitions, possession flags and cancel / blend hints.
- `animations/action-events.json`: frame events for foot plants, ball releases, rim contact, catches and defensive actions.
- `animations/ball-trajectory-presets.json`: 7 visual paths for passes, lobs, layups, shots and dunks.
- `effects/gameplay-effects-v2.svg`: 12 overlay effects for screens, blocks, swishes, rebounds, steals, foot plants and ball bounces.
- `RENDERER-CONTRACT.md`: renderer handoff and integration expectations.

## Rendering requirements
Use frame sizes and source rectangles from JSON sidecars. Disable image smoothing, use nearest-neighbor sampling, and scale by integer multiples. Draw player shadows on the court plane independently from player height; use ball-flight metadata to offset the ball visually while leaving its shadow on the floor.

## Scope and integration status
This pack contains visual sprites, courts, equipment atlases, arena props and animation metadata. It is not a 3D model set, motion-captured rig, physics engine, collision system or finished basketball simulation. It has not been integrated into the web app. All work remains isolated in this asset folder and branch; no application source, Supabase schema or deployment files are changed.
