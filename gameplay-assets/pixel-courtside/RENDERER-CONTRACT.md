# Pixel Courtside Renderer Contract

This folder is an asset-only handoff. It does not modify the web app, gameplay source, database or deployment.

## Recommended player atlas
Use `players/directional-player-atlas-v3.svg` with its JSON sidecar for four-way play. It contains 32×40 frames in four columns. Rows are ordered by direction and action as listed in the `frames` array. Use exact x/y coordinates from JSON.

The larger `players/player-actions-v2.svg` remains available for the 18-clip 40×48 pose set. Use one player atlas per renderer pass, not both at once.

## Player draw order
1. Court-plane shadow from `players/player-shadow-atlas.svg`.
2. Player body frame from the selected direction/action atlas.
3. Optional jersey number, gear and palette variants.
4. Ball attachment only while the player owns the ball.
5. Independent ball sprite / flight arc once a release event transfers possession to the ball simulation.

## Movement and ball events
Use `animations/movement-controller.json` for suggested transitions and `animations/action-events.json` for exact frame events. A pass or shot should detach the ball on its matching `release_ball` event. Ball path visuals come from `animations/ball-trajectory-presets.json`; actual shot probability, player collision, movement integration, pass interception and rim collision belong to the game simulation.

## Ball and hoop
- Spin: `equipment/ball-sprites.svg`.
- Flight / height / separate shadow: `equipment/ball-flight-atlas.svg`.
- Trajectory presets: `animations/ball-trajectory-presets.json`.
- Hoop/backboard variations: `equipment/pixel-hoop-assembly.svg`.
- Net reaction: `equipment/hoop-net-reaction.svg`.

## Other gameplay art
Referee signals are in `players/referee-actions.svg`. Sideline props are in `arenas/environment-props.svg`. The crowd has static and cheer strips. Contact, block, footwork, swish and bounce feedback is in `effects/gameplay-effects-v2.svg`.

## Pixel rendering rules
1. Disable image smoothing and use nearest-neighbor sampling.
2. Render at integer multiples of the logical sprite size.
3. Keep frame dimensions and atlas coordinates from JSON sidecars.
4. Keep visual z-height separate from court coordinates. Shadows remain on the floor when players or balls rise.
5. Do not treat animation metadata as physics or scoring rules.

## Explicit limitations
This is not a weighted 3D rig, motion capture, physics engine, collision system or working game implementation. Assets are not wired into the app or deployed. The gameplay simulation must consume them in a separate implementation task.
