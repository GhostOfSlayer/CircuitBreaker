# Sound files

The main sounds are recorded CC0 files in this folder (sources in
`CREDITS.md`). Everything else, and the music, is synthesized in
`js/audio.js`. If a file is missing or will not load, the game quietly uses the
synthesized sound instead.

To swap a sound: put the new file here (`.mp3` plays everywhere, keep it under
200 KB), point to it in `SFX_FILES` in `js/audio.js`, update the list in
`OPTIONAL_ASSETS` in `sw.js`, add it to `CREDITS.md` and bump the version
(`npm run sync -- x.y.z`). Set a key to `null` to go back to the synthesized sound.

| Key | When it plays |
| --- | --- |
| `live` | Gunshot: a LIVE shell (1 damage) |
| `live2x` | Heavy gunshot: a LIVE shell with SURGE (2 damage) |
| `blank` | Blank click: a BLANK shell |
| `reload` | The shells go into the gun after the deal |
| `overload` | Electric shock: the ARC RAIL jolts someone |
| `win` | You win the duel |
| `lose` | You lose the duel |

Any other key passed to `Audio.sfx()` (such as `item_scan`, `card`, `rack`)
can be given a file the same way. Mute (the ♪ button, `M`, or Settings > Sound)
silences files too. `SFX_FILE_GAIN` in `js/audio.js` sets how loud files play
next to the synthesized sounds.
