# Sound files (optional)

Every sound in CircuitBreaker is synthesized in code (`js/audio.js`), so this
folder can stay empty. To replace a sound with a real recording:

1. Put the file here, for example `assets/sfx/gunshot.ogg`. Use a sound you
   may use freely, such as a **CC0** file (freesound.org lets you filter by
   CC0 licence). `.ogg`, `.mp3` and `.wav` all work; `.mp3` plays everywhere,
   including iPhone. Keep each file short and small (under ~100 KB).
2. Open `js/audio.js` and write the path next to the sound in `SFX_FILES`:

   ```js
   const SFX_FILES = {
     live: './assets/sfx/gunshot.mp3',   // gunshot
     ...
   ```

3. Optional, for offline play: add the same path to `OPTIONAL_ASSETS` in
   `sw.js` and bump `CACHE_NAME`.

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
can be given a file the same way. If a file is missing or will not load, the
game quietly uses the synthesized sound instead. Mute (the ♪ button, `M`, or
Settings > Sound) silences files too. `SFX_FILE_GAIN` in `js/audio.js` sets how
loud files play next to the synthesized sounds.
