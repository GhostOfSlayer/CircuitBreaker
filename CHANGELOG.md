# CHANGELOG — v14.3 Director's Audit Patch

## Fixed
- **Turn-stealing round reload:** `fire()` and `EJECT`/`SODA` (both player and AI) now advance the turn (and trigger cuff resolution / 1v1 privacy curtain before exposing the incoming seat's hand) via `passTurnAndReload()` before calling `dealRound()` when the chamber hits 0 shells.
- **Inverted decoy bluff credit:** Victim of an enemy `DECOY` no longer receives `G.bluffs`, `stats.bluffs`, Lore #6, or boosted end-of-match rank; local 1v1 baits no longer inflate solo career stats.
- **Item slot pointer/keyboard bug:** Item slots now track `pointerId` + `pointerdown` origin before inspecting and activate on `click`, eliminating drag-release accidental triggers and restoring native keyboard `Enter`/`Space` and screen-reader access.
- **MIRA stale-count self-shoot bug:** `aiTurn()` now tracks `flippedUncertainBlankHeavy` when `MIRA` flips an uncertain blank-heavy rack so she fires at the opponent instead of shooting herself.
- **Solo `FLIP` polarity leak:** `render()` now masks `L:x B:y` whenever `G.invertedTop` is active in solo too (matching 1v1 fairness).
- **Dead code & contradictions:** Removed unreachable `aiTurn()` lines 1902–1909, consolidated duplicate `ITEM_DESC.SCRAMBLE`/`ITEM_SUB.SCRAMBLE` definitions, documented lingering `DECOY` persistence, removed unused `#mutatorPill`, `--bg2`, and `--green`, and wired up previously dead `updateBark()`.
- **Shortcut & modal guards:** `P` now routes through `openModal('pauseModal')` (canceling active holds/inspect timers) and toggles resume cleanly; added `role="dialog" aria-modal="true"`, `aria-labelledby`, `aria-live="polite"`, `aria-pressed`, and modal Tab focus trapping with focus restoration.
- **Safe HTML & clock exploits:** Escaped text in `pushLog()`, capped `CLUB 5s` item clock grace to `+2.0s` total per turn (`+1.0s` × max 2), separated `homeRain` and `arenaRain` arrays, gated `drawHome()` behind `!isOverlayBlocking()`, isolated `ROBOT` item-lock randomness onto its own `G.lockRng` stream, added Daily replay CR claim guard (`stats.lastDailyPaid`), made in-match toast/banner/scan/flash timers pause-aware, and added clipboard error feedback.
- **PWA / GitHub Pages:** Added palette-matched `icon.svg`, switched `sw.js` to resilient per-asset precaching (`Promise.allSettled`), awaited `cache.put()` via `event.waitUntil()`, added `{ ignoreSearch: true }` to `caches.match()`, prevented `undefined` offline SWR responses, aligned `manifest.json` `id`/`start_url`/`theme_color`, removed competitor title text from metadata and footer, synced the `v14.3` badge & storage migration, and fixed `swReg === null` / `swReg.installing` checks in the SW Update button.

## Upgraded
- **Sequential AI turn queue:** AI executes each item one beat at a time (`~0.46–0.52s` apart) with distinct SFX and readable toasts instead of dumping every item in a single frame.
- **Smarter AI math:** Stops wasting `SAW` on 1-HP targets or bad odds, stops ejecting known `LIVE` shells, stops scanning deterministic racks (`l === 0 || b === 0`), stops cuffing lethal shots, and avoids wasting `DECOY` when no `SCANNER` is held (except `MIRA` bluffing).
- **Live `ECHO` adaptation:** Tracks per-match `G.matchHabits` weighted 70/30 over career `stats.habits`.
- **Audio & game feel:** Cached reusable 1s white-noise `AudioBuffer` warmed during `unlock()`, distinct synthesized SFX for every item, heavier `2x SAW` blast + pump follow-up, true double-thump 1-HP heartbeat, `hitStop` on `LIVE` shots (`0.06s` 1x / `0.11s` 2x), flying shell-eject arc animation, and dynamic gun pivot clamping so `AIM_DOWN` muzzle flashes and smoke stay visible on canvas across mobile heights.
- **Mobile ergonomics:** Added `env(safe-area-inset-left/right)`, larger touch targets on `.ico-btn` (`40px` / `38px` compact), and improved micro-type legibility.

## External Assets Checklist (All Included in Archive Root)
- `index.html` — Full patched v14.3 Director's Cut build
- `manifest.json` — Aligned PWA manifest for GitHub Pages
- `sw.js` — Resilient offline Service Worker (`circuit-breaker-v14-3`)
- `icon.svg` — Palette-matched vector icon
- `icon-192.png` — 192×192 px PNG (opaque RGB)
- `icon-512.png` — 512×512 px PNG (opaque RGB)
- `icon-512-maskable.png` — 512×512 px PNG (opaque RGB, safe-zone verified)
- `apple-touch-icon.png` — 180×180 px PNG (opaque RGB)
- `CHANGELOG.md` — Summary of fixes and upgrades
