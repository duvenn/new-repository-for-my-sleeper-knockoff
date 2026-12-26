# Courtside Gameplay Asset Pack — Foundation 02

This folder is deliberately **outside the application source tree**. It contains standalone gameplay art assets only. Nothing in `src/`, the React components, gameplay rules, Supabase, or the deployment pipeline is changed by this pack.

## What is included

| Folder | Contents |
| --- | --- |
| `courts/` | Indoor half/full-court and outdoor blacktop SVG surfaces |
| `materials/` | Repeating wood-floor material tile |
| `equipment/` | Basketball and complete hoop/backboard/net vector assets |\n| `arenas/` | Indoor arena bowl backdrop and reusable crowd strip |\n| `effects/` | Shot trail, net swish, defensive impact, and footwork dust effects |
| `players/actions/` | Eight transparent player action sprites |
| `players/` | Front/back uniform template |
| `animations/` | Timing and motion metadata for player and ball actions |
| `preview/` | Contact sheet showing the included assets |

## Asset conventions

- Vector artwork is SVG, so it stays crisp at different screen densities and can be imported by a browser renderer without a new image dependency.
- Court and equipment drawings use their own viewBox dimensions. Preserve the viewBox aspect ratio when scaling.
- Player frames use a shared `0 0 200 280` coordinate space. Feet sit near the bottom edge; transparent padding is intentional.
- Palette is a Courtside purple/white uniform over a warm hardwood floor. Recoloring is safe: change the jersey gradient and trim colors in the player SVGs, not the app code.
- The action JSON files define frame durations, loop behavior, and motion keyframes. The current player art is a set of authored vector poses, **not a weighted 3D rig or motion-captured animation**.

## Current renderer fit

The existing HardwoodVault match view is a 2D half-court layout and the live game uses a 2D full-court play view. These assets are authored for that class of renderer. They are not wired into the app in this branch, so Claude can continue working on application code without merge conflicts.

## Suggested integration order (later)

1. Use `courts/half-court.svg` and `courts/full-court.svg` as background surfaces.
2. Layer `equipment/hoop-assembly.svg` and `equipment/basketball.svg` over court coordinates.
3. Replace generic player placeholders with the matching action sprite, using the same sizing box for every action.
4. Drive transitions from `animations/player-actions.json` and ball motion from `animations/ball-actions.json`.

All artwork in this folder is original project artwork created for PlayCourtside. No external logos, player likenesses, or third-party image files are included.
