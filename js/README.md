# Game code

The game has no build step. `index.html` holds the page markup, `css/style.css`
the styles, and the files below the code. They are **classic scripts** (not ES
modules), loaded in this order, and they share one top-level scope: a
`const`, `let` or `function` declared at the top of one file can be used in any
other file. This keeps the game working when opened straight from disk
(`file://`) and lets every file read and change shared state such as `G`.

| Order | File | What it holds |
| --- | --- | --- |
| 1 | `core.js` | Save storage and migration, app-update prompt, `$()`, `readStore`/`writeStore`, `roundRectPath` |
| 2 | `data.js` | Rules constants and game data: items, campaign mods and bosses, opponents, stages, Solo sectors, perks, lore, prefs/stats, `makeRng` |
| 3 | `characters.js` | Characters for every rival and boss: bio, play style, dialogue, tells: the rival's call on the next shell as your turn starts, with per-rival honesty (`rivalRead`), pre-shot aim lines (`rivalAimLine`), opening lines (`charIntro`) |
| 4 | `art.js` | SVG art: items, shells, card backs, rival portraits and faces; loader for the painted art in `assets/art/` (`artImg`, `artKey`, `artFaceHTML`) with the SVG kept as fallback |
| 5 | `audio.js` | Procedural Web Audio (`Audio.sfx`, music); `SFX_FILES` swaps in recorded files from `assets/sfx/` |
| 6 | `arena.js` | Canvas drawing: home screen, table, gun, effects, the animated rival |
| 7 | `match.js` | Match state, dealing, the HOT RAIL, turns, rival barks and tells (`maybeRivalRead`, `settleRivalRead`, `showRivalAim`) |
| 8 | `ai.js` | `aiTurn()`: the rival's decisions for every personality |
| 9 | `actions.js` | `useItem()`, `fire()`, passing the turn, `endMatch()` |
| 10 | `ui.js` | DOM rendering, input, settings, Supply Depot, button wiring |
| 11 | `campaign.js` | Campaign mode: seeded branching map, rewards, shop, rest, events, saving the run (`stats.run`) |
| 12 | `tutorial.js` | The guided first round: scripted load, hints, which controls each step allows, first-run flag |
| 13 | `main.js` | Game loop and start-up; must stay last |

Rules for changes:

- Code that runs while a file loads may only use names from the same file or
  earlier files. Code inside functions can use names from any file.
- Top-level names must be unique across all files.
- A new file needs a `<script src="...?v=VERSION">` tag in `index.html` (before `main.js`), then
  `npm run sync` to add it to `sw.js`; `tests/files.test.mjs` checks both.
- On every release run `npm run sync 1.2.3`: it sets the `?v=`, title and badge in `index.html`,
  `APP_VERSION` in `core.js` and the generated block in `sw.js` (`CACHE_NAME` and the file lists,
  including every webp in `assets/art/`). Never edit that block by hand; a test fails if it is out of date.
