# Keyboard songbook

A small static site of keyboard sheets: public domain hymns, Christmas carols, classical pieces and folk songs, drawn with abcjs. Each song can be shown three ways:

- **Melody**: the tune for the right hand, with chord letters above it.
- **Both hands**: the tune plus a left-hand bass note for each chord.
- **Fuller**: a harmony note under the longer melody notes, and a moving left hand (bass note, then chord).

It also has play-along sound with lit notes, key change, note size, speed, search, favorites and folders.

## Put it on GitHub Pages

1. Create a new public repository and add all the files here (`index.html`, `songs.js`, `arrange.js`, `app.js`, this README) to the main branch.
2. In the repository, open Settings > Pages, choose "Deploy from a branch", pick `main` and `/ (root)`, and save.
3. The site appears at `https://<your-username>.github.io/<repo-name>/` after a minute or two.

## Files

- `songs.js`: the song list. Each song has its melody in ABC notation (`mel`) and one chord entry per bar (`ch`). In `ch`, bars are separated by `|`, `-` means no chord, and `G:2 D:1` means G for two quarter-note beats, then D for one.
- `arrange.js`: builds the Both hands and Fuller versions from the melody and chords.
- `app.js`: the page itself (library, playback, settings). Game music links live in `GAME_LINKS` at the top.

## Sound delay

Bluetooth speakers and car audio play sound a little late. The page times the lit notes to what you hear, using the delay the browser reports plus the "Sound delay" slider. If the lit notes run ahead of the music, slide it to the right until they match. The setting is remembered on that device.

## Favorites and folders

These are saved in the browser on each device. To move them, open "Move favorites and folders to another device" in the library, copy the code, and paste it on the other device.

## Game music

Links only: add entries to `GAME_LINKS` pointing at PDFs in your own Google Drive. Leave each Drive file's sharing on "Restricted" so only you can open it. Game soundtracks are under copyright, so the public site never hosts the sheets themselves.

All melodies included are public domain. The two-hand and fuller parts are simple arrangements made for this site.
