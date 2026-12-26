# Pixel Courtside Gameplay Pack

Original pixel-art basketball gameplay assets inspired by the readable, compact presentation of classic top-down basketball games. This is an original art direction, not a copy of Hoop Land assets.

## Included
- `players/player-sprites.svg`: 36 frames, 32x40 each, 4 frames for each of 9 actions.
- `players/player-sprites.json`: frame coordinates, action rows, frame rates and looping rules.
- `equipment/ball-sprites.svg`: 8-frame basketball sprite strip.
- `equipment/ball-sprites.json`: spin/dribble animation metadata.
- `courts/hardwood-tiles.svg`: 8 tile hardwood atlas, 16x16 tiles.
- `courts/pixel-arena.svg`: sample pixel-art court with stands, court lines and hoops.
- `effects/gameplay-effects.svg`: compact sprite strip for shot trail, swish, contact and dust.

## Rendering
All sheets use crisp pixel edges. Render at integer multiples of the logical pixel size and disable smoothing / image interpolation. The player sheet uses a 4-column grid with 32x40 frames; the ball strip uses 16x16 frames. Keep frame dimensions fixed when swapping actions.

## Current scope
These are 2D pixel-art sprites and animation atlases suitable for a browser canvas or sprite renderer. They are not 3D models, skeletal rigs, or a complete physics engine. This folder is separate from application source code and is not integrated into the live app.
