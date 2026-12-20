# Gameplay tests

Automated checks for the game logic in `index.html`: shell loading odds, every
item, the HOT RAIL, and the rival AI (`aiTurn()`) for each personality.

The game still has no build step. The tests load the real `index.html` in
headless Chromium; `tests/harness.mjs` splices a small hook into the page source
in memory (never on disk) so tests can reach the functions inside the game's
closure, and it pauses the real-time loop so tests can step the game's task
queue deterministically.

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
| `shells.test.mjs` | Chamber size and LIVE/BLANK odds, rival intel per stage, seeded determinism, item roll weights |
| `items.test.mjs` | SCAN, EJECT, SPLICE, SURGE, GROUND, SHUNT, FUSE, CELL, DECOY used by the player |
| `rail.test.mjs` | HOT RAIL: blanks charge it, whoever fills it is jolted, FUSE, KOs from a jolt, trigger warnings |
| `progression.test.mjs` | 9-sector Solo ladder, gradual item pools, Supply Depot perks, CLUB 8s clock, 2-damage shot cap |
| `rival-anim.test.mjs` | Rival body pose (hit flinch, low-HP panic, victory bounce, defeat slump, reduced motion) and what triggers it |
| `layout.test.mjs` | Desktop side-by-side duel layout vs phone column vs tablet |
| `save-compat.test.mjs` | Older saves (v14.2, v14.3) load with credits and perks intact under the new item set |
| `ai.test.mjs` | `aiTurn()` targeting and item use for VEX CAUTIOUS/GAMBLER/CALC, MIRA, KNOX, ECHO |

If the end of the game script in `index.html` changes shape (the closing
`})();` before `</script>`), update `IIFE_END` in `harness.mjs`.
