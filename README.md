# Keyboard songbook

A small static site of keyboard sheets: public domain hymns, Christmas carols, classical pieces, folk songs and one-hand practice drills, drawn with abcjs. Each song can be shown three ways:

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
- `app.js`: the page itself (library, playback, settings). Extra Drive links for the game shelf live in `GAME_LINKS` at the top.
- `games.js`: the locked game shelf (password screen, sheet list, sheet viewer using pdf.js).
- `games/`: the locked game sheets. `key.json` holds the public key and the password-protected private key; `index.json` lists the sheets with their titles sealed; each `.bin` file is one sealed PDF.
- `tools/lock-sheets.mjs`: locks new PDFs for the shelf.

## Sound delay

Bluetooth speakers and car audio play sound a little late. The page times the lit notes to what you hear, using the delay the browser reports plus the "Sound delay" slider. If the lit notes run ahead of the music, slide it to the right until they match. The setting is remembered on that device.

## Favorites and folders

These are saved in the browser on each device. To move them, open "Move favorites and folders to another device" in the library, copy the code, and paste it on the other device.

## Game music

Game soundtracks are under copyright, so the game sheets are never stored here as readable files. Each PDF is encrypted before it goes into `games/`, and the site opens it only after the shelf password is typed on that device. The password itself is not in this repository.

How the lock works: the password unlocks a private key (PBKDF2-SHA256, 600,000 rounds, then AES-GCM). Each sheet and its title are sealed to the matching public key (ECDH P-256, HKDF-SHA256, AES-256-GCM). The device remembers the unlocked key in its browser storage until you tap "Forget the password on this device".

To add sheets, put the PDFs in a folder named by their source id, list them in a tab-separated file (`id`, `game`, `title`), and run:

```
node tools/lock-sheets.mjs add list.tsv path/to/pdfs
```

Adding needs only the public key, not the password. Sheets already on the shelf are skipped. Keep the plain PDFs out of this repository.

Converted songs (game sheets turned into notation) are sealed the same way with `node tools/lock-sheets.mjs addsong songs.jsonl`. Each one holds its ABC header, one list of bars per voice and a melody line; the page lays out the lines itself so clef changes show correctly. Once the shelf is unlocked they join the library with sound, levels, favorites and folders, and each links to its original PDF.

All melodies included are public domain. The two-hand and fuller parts are simple arrangements made for this site.
