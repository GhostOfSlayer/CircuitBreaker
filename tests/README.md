# Gameplay tests

Automated checks for the game logic in `js/`: shell loading odds, every
item, the HOT RAIL, and the rival AI (`aiTurn()`) for each personality.

The game still has no build step. The tests load the real `index.html`,
`css/` and `js/` in headless Chromium; `tests/harness.mjs` adds a small hook
script to the page in memory (never on disk) so tests can reach the game's
top-level names, and it pauses the real-time loop so tests can step the game's
task queue deterministically.

## Run

```sh
npm install
npx playwright install chromium   # first time only
npm test
```

Set `CB_CHROMIUM_PATH` to use an existing Chromium binary instead.

## Files

| File | Covers |
| --- | --- |
| `shells.test.mjs` | Chamber size and LIVE/BLANK odds, manifest cards that show the counts but not the firing order, rival intel per stage, seeded determinism, item roll weights |
| `items.test.mjs` | SCAN, EJECT, SPLICE, SURGE, GROUND, SHUNT, FUSE, CELL, DECOY used by the player |
| `reach.test.mjs` | Home PLAY button, Open Graph / Twitter card tags and `og-image.jpg`, Share buttons (Web Share API, clipboard fallback, no personal data) |
| `rail.test.mjs` | HOT RAIL: blanks charge it, whoever fills it is jolted, FUSE, KOs from a jolt, trigger warnings |
| `progression.test.mjs` | 9-sector Solo ladder, gradual item pools, Supply Depot perks, CLUB 8s clock, 2-damage shot cap |
| `rival-anim.test.mjs` | Rival body pose (hit flinch, low-HP panic, victory bounce, defeat slump, reduced motion) and what triggers it |
| `layout.test.mjs` | Desktop side-by-side duel layout vs phone column vs tablet |
| `save-compat.test.mjs` | Older saves (v14.2, v14.3) load with credits and perks intact under the new item set |
| `tutorial.test.mjs` | Guided first round: every step and what it allows, skip, replay from Settings, first-run flag in new and old saves, nothing recorded, hints fit on phone and desktop |
| `campaign.test.mjs` | Campaign map generation (300 seeds), duels carrying HP/items/credits, rewards, shop, rest, events, boss, payouts, save and resume |
| `bosses.test.mjs` | Campaign bosses: WARDEN plate, MIMIC mirror, OVERSEER hot house, map/intro, old saved maps; VEX-9 style labels and the MIMIC badge on the map |
| `mods.test.mjs` | Campaign MODS: each of the 9 item upgrades, player-only, MOD BAY after elites, shop mod, reward bias, old runs |
| `characters.test.mjs` | Characters: full sheet for every rival/boss, tells (call on the next shell at the start of your turn, stays up until the shell leaves, TRUE/LIE in the log; KNOX always true, MIRA half, GAMBLER 8/10, CALC silent, ECHO says how it reads you), rematch intros, per-rival record and last word, RIVALS dossier, old saves |
| `files.test.mjs` | `index.html` loads every `js/` file (main.js last), strict mode, offline precache in `sw.js`, versions match `tools/sync-version.mjs`, clean boot |
| `feedback.test.mjs` | Feedback sheet: form config check, coarse device text (no raw user agent), error log, report preview, Google Form POST body, fallback to share/copy when no form is set |
| `backup.test.mjs` | Save backup: export/parse round trip, every kind of bad file refused with a reason and the save untouched, prototype keys dropped, old save kept on import/delete and restorable, Delete progress confirmation, reduced motion default, grouped Settings |
| `install-textsize.test.mjs` | INSTALL button (browser dialog or written steps) and Settings → Text Size (cycle, scaling, export/import) |
| `howto.test.mjs` | HOW TO PLAY: home button, basic rules in English and Greek |
| `lang.test.mjs` | Language: browser detection, saved choice beats the browser, EL/EN switch swaps the page and restores English exactly, text written later (toasts, tutorial, share text) is Greek, untranslated text stays English, dictionary placeholders, language in export/import |
| `analytics.test.mjs` | Analytics: only anonymous event names go out, once-only "first" events, nothing offline, on localhost or with Do Not Track, wired to PLAY, share, tutorial, first duel, campaign floors, install; privacy note in Settings |
| `sw.test.mjs` | Service worker on a real local server: each painting downloaded once on a first visit, none from the network on a cached launch, offline play |
| `art.test.mjs` | Painted art: every webp exists and is precached, mood -> calm/smirk/hurt, duel portrait and boss paintings, table drawing, SVG fallback, preloading only the current and next rival |
| `audio.test.mjs` | Sound effects: gunshot, blank click, reload, shock, win, lose all play; mute silences them and is saved; the deal plays reload; files in `SFX_FILES` replace a sound and missing files fall back |
| `ai.test.mjs` | `aiTurn()` targeting and item use for VEX CAUTIOUS/GAMBLER/CALC, MIRA, KNOX, ECHO |

The hook is inserted just before `</body>`, after the game's scripts. See
`js/README.md` for how the game files fit together.
