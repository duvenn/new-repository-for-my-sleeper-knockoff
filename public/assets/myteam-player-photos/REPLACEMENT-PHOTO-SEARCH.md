# Replacement Photo Search — Four Rejected MyTeam Images

Updated: 2026-12-27  
Branch: `assets/myteam-photo-sources`  
Status: research-only; nothing in the live app changed.

## Requirements

Find close in-game frames where the player's face is visible. Include both calm/focused and expressive/celebration options where possible. Match the requested historical jersey (Cleveland LeBron, Lakers LeBron, Grizzlies Ja, Brooklyn Nets Kyrie). Never accept a frame where the player is facing away, too small, or blocked by a defender. Do not stretch the player to fit a card.

## Best rights-checked candidates

### LeBron James — Cleveland Cavaliers

**Best current candidate:** [LeBron James (40585279762).jpg](https://commons.wikimedia.org/wiki/File:LeBron_James_(40585279762).jpg)

Photographer Erik Drost; originally posted to Flickr; CC BY 2.0; 6000×4000. The preview shows LeBron dribbling in the wine-and-gold Cleveland jersey, with his face visible and not covered. Other players are in the frame, so check the silhouette and ball/arm edges carefully after background removal.

Original Flickr page: https://www.flickr.com/photos/edrost88/40585279762/  
License: https://creativecommons.org/licenses/by/2.0/

A stronger action alternative exists in the [Cavaliers' official March 21, 2018 gallery](https://www.nba.com/cavaliers/photogallery/torcle-180321), including a LeBron layup frame. Its reuse rights are not established by the gallery page; do not download or ship it without permission.

### LeBron James — Los Angeles Lakers

**Best current candidate:** [LeBron James - 51959723161.jpg](https://commons.wikimedia.org/wiki/File:LeBron_James_-_51959723161.jpg)

Photographer Erik Drost; originally posted to Flickr; CC BY 2.0; 5504×8256. The vertical preview shows LeBron in the Lakers' yellow No. 6 uniform, with his face clearly visible and no defender blocking him. It is a calmer/focused frame rather than a high-action finish, so use it as the calm option.

Original Flickr page: https://www.flickr.com/photos/edrost88/51959723161/  
License: https://creativecommons.org/licenses/by/2.0/

A stronger layup image is visible in the [Lakers' official March 21, 2022 gallery](https://www.nba.com/lakers/gallery/photos-lakers-vs-cavaliers-3/21/22). The gallery image appears Getty-supplied and is not cleared for reuse; do not ship without permission.

### Ja Morant — Memphis Grizzlies

**No visually suitable CC BY 2.0 image has been confirmed yet.** The CC-licensed Erik Drost photos checked are unsuitable: one has Ja facing away, one has his face obstructed, and one is too wide for a player card.

**Best visual lead, rights not cleared:** [FOX Sports — Ja Morant's 34-point return and game-winner](https://www.foxsports.com/stories/nba/ja-morant-scores-34-points-game-winner-in-season-debut-to-lead-grizzlies-to-115-113-win-over-pelicans). The associated image shows Ja in a Memphis jersey, face visible, driving through contact with an expressive finish. The image itself is at:
https://a57.foxsports.com/statics.foxsports.com/www.foxsports.com/content/uploads/2023/12/1280/1280/Ja-Morant_horizontal_12.19.23.jpg?tl=1&ve=1

This is a visual reference only. The photographer/license was not confirmed from the accessible page; obtain permission before use.

Additional Getty licensing leads:
- [December 26, 2023 dunk — Sean Gardner/Getty Images](https://www.gettyimages.co.uk/detail/news-photo/ja-morant-of-the-memphis-grizzlies-dunks-the-gall-during-news-photo/1891007355)
- [October 24, 2022 dunk — Justin Ford/Getty Images](https://www.gettyimages.co.uk/detail/news-photo/ja-morant-of-the-memphis-grizzlies-dunks-during-the-game-news-photo/1436529126)

Getty identifies these as rights-managed images requiring prior approval. Do not download or deploy without clearance.

### Kyrie Irving — Brooklyn Nets

**Best current candidate:** [Kyrie Irving - 51831772061 01 (cropped).jpg](https://commons.wikimedia.org/wiki/File:Kyrie_Irving_-_51831772061_01_(cropped).jpg)

Original photo by Erik Drost; crop derivative by CalDoesIt; CC BY 2.0; 1678×2221. The preview is a tight in-game portrait of Kyrie in the white Brooklyn Nets jersey. His face is clear, no defender blocks him, and the crop is close to the intended card framing. Verify and preserve the attribution chain for the derivative.

Original Flickr page: https://www.flickr.com/photos/edrost88/51831772061/  
License: https://creativecommons.org/licenses/by/2.0/

The wider [Kyrie Irving (51832460480).jpg](https://commons.wikimedia.org/wiki/File:Kyrie_Irving_(51832460480).jpg) is also CC BY 2.0 by Erik Drost, but the subject is too small in the frame; prefer the tighter cropped version.

## Other source platforms checked

- **Flickr:** useful when a photographer explicitly publishes under an appropriate license. Always verify the original photo page, not just a repost.
- **Pinterest:** search was attempted for all four player/team combinations, but no individually verifiable original pin surfaced. Treat Pinterest as discovery only; trace the pin to the photographer or publisher and verify the underlying rights.
- **NBA.com team galleries:** excellent visual references for action poses, but viewing a gallery is not permission to reuse its photos.
- **Getty Images:** useful for finding strong closeups and exact photo credits. The reviewed sports results were rights-managed and require prior approval.
- **FOX Sports / AP syndication:** useful for expressive Ja Morant moments, but the examined images did not have a verified reusable license.

## Integration boundary

This shortlist is research only. Do not add runtime image URLs, change card rendering, alter player data, or deploy these sources. The three CC BY 2.0 candidates still need high-resolution download, exact attribution JSON, clean transparent background removal, and a final card-size visual review. Ja Morant remains blocked until a suitable photo is found with verifiable reuse rights or a license is obtained.

The full machine-readable details are in `replacement-photo-shortlist.json`.
