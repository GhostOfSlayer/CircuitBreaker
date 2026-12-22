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
| 2 | `feedback.js` | `Feedback`: the FEEDBACK sheet (comment + version, rough device type, window size, last 10 JS errors). Sends to a Google Form set in `FEEDBACK_FORM` (top of the file); while that is empty it shares or copies the report. Loaded second so its error log sees every later script |
| 2b | `install.js` | `Install`: the INSTALL APP button (browser install dialog, or written steps), hidden when already installed. Listens for `beforeinstallprompt` at load, so it loads early |
| 3 | `backup.js` | `Backup`: save export (JSON file or text), import with validation, the kept backup of the previous save, Delete progress. Needs `validCampaignRun` and `makeDefaultPrefs` only when called, so it loads early |
| 4 | `analytics.js` | `Analytics`: anonymous GoatCounter counts (open, play, share, first duel...); skipped offline, on localhost or with Do Not Track; change `ANALYTICS_CODE` or set it to `''` to switch off |
| 5 | `data.js` | Rules constants and game data: items, campaign mods and bosses, opponents, stages, Solo sectors, perks, lore, prefs/stats, `makeRng` |
| 6 | `characters.js` | Characters for every rival and boss: bio, play style, dialogue, tells: the rival's call on the next shell as your turn starts, with per-rival honesty (`rivalRead`), pre-shot aim lines (`rivalAimLine`), opening lines (`charIntro`) |
| 7 | `art.js` | SVG art: items, shells, card backs, rival portraits and faces; loader for the painted art in `assets/art/` (`artImg`, `artKey`, `artFaceHTML`) with the SVG kept as fallback |
| 8 | `audio.js` | Procedural Web Audio (`Audio.sfx`, music); `SFX_FILES` swaps in recorded files from `assets/sfx/` |
| 9 | `arena.js` | Canvas drawing: home screen, table, gun, effects, the animated rival |
| 10 | `match.js` | Match state, dealing, the HOT RAIL, turns, rival barks and tells (`maybeRivalRead`, `settleRivalRead`, `showRivalAim`) |
| 11 | `ai.js` | `aiTurn()`: the rival's decisions for every personality |
| 12 | `actions.js` | `useItem()`, `fire()`, passing the turn, `endMatch()` |
| 13 | `ui.js` | DOM rendering, input, settings, Supply Depot, button wiring |
| 14 | `campaign.js` | Campaign mode: seeded branching map, rewards, shop, rest, events, saving the run (`stats.run`) |
| 15 | `tutorial.js` | The guided first round: scripted load, hints, which controls each step allows, first-run flag |
| 16 | `main.js` | Game loop and start-up; must stay last |

Rules for changes:

- Code that runs while a file loads may only use names from the same file or
  earlier files. Code inside functions can use names from any file.
- Top-level names must be unique across all files.
- A new file needs a `<script src="...?v=VERSION">` tag in `index.html` (before `main.js`), then
  `npm run sync` to add it to `sw.js`; `tests/files.test.mjs` checks both.
- On every release run `npm run sync 1.2.3`: it sets the `?v=`, title and badge in `index.html`,
  `APP_VERSION` in `core.js` and the generated block in `sw.js` (`CACHE_NAME` and the file lists,
  including every webp in `assets/art/`). Never edit that block by hand; a test fails if it is out of date.

- Language files (loaded after `data.js`, before `characters.js`): `lang-el.js` (menus, settings, items, toasts), `lang-el-story.js` (rivals, lore, bosses, MODs, Campaign events, match log, receipt) and `i18n.js` (the lookup). Names of items, rivals, MODs and rules stay in English on purpose. `tests/lang-coverage.test.mjs` fails if a text has no Greek.
- Text for players: write it in English. In code, `t('Rail is {0}', x)` when a value is inside; plain strings and anything in `index.html` are swapped automatically while Greek is on. Add the Greek to `js/lang-el.js` or, for story and Campaign text, `js/lang-el-story.js` (same `{0}` placeholders; a text with a value inside that is not built with `t()` needs a pattern in `EL_PATTERNS`). Store language-neutral data, not finished English, when the text is shown later (see `turningPointText`). Do not read `textContent` to decide game logic (it may be Greek): use a flag or `dataset`.
