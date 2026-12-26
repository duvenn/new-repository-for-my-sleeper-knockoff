# PlayCourtside music library handoff

This folder is the handoff location for the soundtrack files and the in-game music player integration.

- Expected audio files: 43 MP3s
- Total staged audio size: 216,216,178 bytes (~206 MiB)
- Track inventory: [tracks.json](./tracks.json)
- Intended audio location: `public/music/`

**Important:** this commit contains the track inventory only. The MP3 binaries are currently staged outside the repository at `/mnt/data/courtside_music`; they have not been copied into this GitHub branch yet. Do not wire playback to fake URLs. Once the binaries are transferred into `public/music/`, use the filenames in `tracks.json` as the source for the player catalogue.