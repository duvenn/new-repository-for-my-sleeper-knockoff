# Multi-source photo search findings

Updated: 2026-12-27  
Branch: `assets/myteam-photo-sources`

## Coverage

- **69/69 player/team combinations now have at least one image-source lead.**
- 54 priority targets and 15 nice-to-have targets.
- 76 source leads are recorded (some pairings have alternate photos).
- Search has included Pinterest, Flickr, Getty, AP, ESPN, NBA.com/team galleries, FOX Sports, NBC Sports, Sports Illustrated, Washington Post, The Sporting News, Wikimedia Commons, local newspaper archives, specialist basketball sites, eBay photo listings, and more.

## Important status distinction

A source lead is not automatically a final selection. Every image still needs to pass the user's hard visual rules at the actual card crop:

1. Correct player.
2. Correct requested team jersey.
3. Face clearly visible.
4. Waist-up or closer.
5. Nobody or nothing blocks the face or jersey.
6. Actual in-game basketball photo, not a posed portrait, jersey-only photo, fan edit, graphic, or video-game render.

The working JSON retains exact player/team pairing, source page, direct image URL when returned by search, and notes about any remaining check. Targets are marked `candidate-found-not-final` until a final photo is actually selected and visually checked.

## Multi-platform approach

Pinterest is useful for discovering images, but save the original pin link and trace the image to the underlying original publisher or photographer whenever possible. The user explicitly asked not to exclude visually suitable candidate discovery based on usage rights. Source and photographer metadata should still be preserved when available.

## Remaining execution work

- Inspect candidate images at their final card crop.
- Choose exactly one image for each of the 69 pairings.
- Fetch/save the selected originals into the asset-only branch.
- Create per-image attribution/source metadata for traceability.
- Only after the full image set is visually checked should it be considered ready for integration. Do not modify production or deploy while this remains an asset-only research branch.

See `photo-search-findings.json` for the 76 source records and `historical-team-photo-targets.json` for the full 69-target checklist.
