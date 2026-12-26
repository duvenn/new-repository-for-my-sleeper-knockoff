# Courtside Gameplay Asset Pack — Foundation 02

This folder is deliberately **outside the application source tree**. It contains standalone gameplay art assets only. Nothing in `src/`, the React components, gameplay rules, Supabase, or the deployment pipeline is changed by this pack.

## What is included

| Folder | Contents |
| --- | --- |
| `courts/` | Indoor half/full-court and outdoor blacktop SVG surfaces |
| `materials/` | Repeating hardwood floor material tile |
| `equipment/` | Basketball and complete hoop/backboard/net vector assets |
| `arenas/` | Indoor arena bowl backdrop and reusable crowd strip |
| `players/actions/` | Fourteen transparent action sprites: idle, dribble, crossover, shot, layup, dunk, block, defensive slide, pass, rebound, steal, screen, sprint, and box-out |
| `players/` | Front/back uniform template |
| `effects/` | Shot trail, net swish, defensive impact, and footwork dust effects |
| `animations/` | Timing and motion metadata for player and ball actions |
| `preview/` | Contact sheet showing the included assets |

## Asset conventions

- Vector artwork is SVG, so it stays crisp at different screen densities and can be imported by a browser renderer without a new image dependency.
- Court and equipment drawings use their own viewBox dimensions. Preserve the viewBox aspect ratio when scaling.
- Player frames use a shared `0 0 200 280` coordinate space. Feet sit near the bottom edge; transparent padding is intentional.
- Palette is a Courtside purple/white uniform over warm hardwood, with an alternate outdoor blacktop court.
- The action JSON files define frame durations, loop behavior, and motion keyframes. Player art is a set of authored vector poses, **not a weighted 3D rig or motion-captured animation**.
- Effect SVGs use lightweight vector shapes and SVG animation, so they can be layered over the game scene without external libraries.

## Current renderer fit

The existing HardwoodVault match view is a 2D half-court layout and the live game uses a 2D full-court play view. These assets are authored for that class of renderer. They are not wired into the app in this branch, so Claude can continue working on application code without merge conflicts.

## Suggested integration order (later)

1. Use `courts/half-court.svg` and `courts/full-court.svg` as game surfaces; use `courts/outdoor-blacktop.svg` for an outdoor mode.
2. Layer `equipment/hoop-assembly.svg` and `equipment/basketball.svg` over court coordinates.
3. Use `arenas/indoor-bowl.svg` behind the full-court scene, with the crowd strip as a repeating layer.
4. Replace generic player placeholders with the matching action sprite, using the same sizing box for every action.
5. Trigger the shot, swish, impact, and footwork effects from the corresponding game events.
6. Drive player transitions from `animations/player-actions.json` and ball motion from `animations/ball-actions.json`.

All artwork in this folder is original project artwork created for PlayCourtside. No external logos, player likenesses, or third-party image files are included.
