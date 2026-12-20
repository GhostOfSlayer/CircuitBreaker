# CHANGELOG — CIRCUIT BREAKER v15.0

## Originality & Core Mechanic
- **Shared Energy Rail (`ARC RAIL` 0/4)**: Diegetic 4-segment energy rail drawn on the table and mirrored in the HUD (`RAIL x/4`) across all modes (Solo, Ironman, Daily, Free Duel, 1v1).
  - `+1` charge on every `BLANK` shot, `EJECT`, `INVERT`, or `STEAL`.
  - `-2` charge on `MIX` (new counterplay vent option).
  - At `4/4` (`OVERLOAD READY`), the next `LIVE` shell triggers **RAIL OVERLOAD** for `+1` bonus damage (up to `3 DMG` combined with `COIL`), extra hit-stop/SFX/banner, and resets the rail to `0/4`.
- **Rebalanced Items**: Weighted spawn pool lowers `JAM` and `STEAL` frequency (`0.60` vs `1.10–1.15`). Both `JAM` and `STEAL` are capped at **1 use per round per side**, and `STEAL` can no longer steal another `STEAL`.

## Full Neo-Noir Label Sweep
- Replaced all remaining live legacy strings (`GLASS`, `SODA`, `FLIP`, `CUFFS`/`CUFFED`, `SAW`, `SMOKE`, `DEALER`) in toasts, action log, `lastAction`, Field Manual, Lore, Ironman card, opponent blurbs, tell chips, and copy receipt with: `SCAN`, `EJECT`, `INVERT`, `JAM`/`JAMMED`, `COIL`, `CELL`, and `RIVAL`.
- Kept internal CSS classes, DOM IDs, audio keys, and `STORAGE_KEY = 'circuit_breaker_save_v14_3'` intact for zero breakage and seamless save continuity.

## Stability, Input & Audio
- Wrapped `loop()` in `try / catch / finally` so runtime errors recover cleanly instead of freezing the game.
- Added a **2.5s stuck-turn watchdog** that recovers `RESOLVING` / `DEAL_CLOSING` stalls automatically.
- Added keyboard activation (`Enter` / `Space`) directly on focused shoot buttons (`btnOpp`, `btnSelf`) in addition to `F` / `S`.
- Added early-release feedback toast when letting go of a `HOLD` trigger before `0.4s`.
- Added crisp `chargeClick` SFX at trigger charge start and `overload` SFX for Rail Overload blasts.
- Suspended `AudioContext` on `visibilitychange` (`document.hidden`) and resynced `nextNoteTime` on return so music stops cleanly in background without note bursts.

## Tension & AI
- Increased pre-shot pause from `0.28s` to `0.62s` on the final shell or when either player is at `1 HP`.
- Added pulsing crimson screen-edge vignette (`low-hp-fx`) when the active player is at `1 HP` (respecting Reduced Motion).
- Made AI HP-aware & rail-aware: avoids risky self-shots at `1 HP` unless odds exceed `72%` (`66%` Gambler, `80%` when Rail Overload is armed), attacks aggressively when P1 is at `1 HP`, avoids wasting `COIL` on lethal overload/1-HP targets, uses `MIX` defensively to vent `4/4` rail at low HP, and tracks `scanUsed`/`flipUsed`/`decoyUsed` habits for `ECHO` decoy baiting.

## Mobile, UI & UX
- Raised all CSS and inline `font-size` values below `11px` to `11px`.
- Set shoot trigger buttons to `52px` height.
- Honored `prefers-reduced-motion` on first launch (when no saved prefs exist).
- Added a 3-step **First-Run Quick Briefing** modal before the first Solo run (with Skip / Next / Start Duel).
- Added 2-step inline **Reset Data** button inside Settings (no blocking `confirm()`).

## PWA & Service Worker (`sw.js` & `manifest.json`)
- Scoped cache cleanup strictly to `circuit-breaker-*` prefix so other repos on the same `github.io` origin are untouched.
- Added `3.5s` network timeout fallback to cache for slow/stalled connections.
- Restricted HTML navigation cache writes strictly to app entry routes (`scopePath` and `scopePath + 'index.html'`) so unrelated subpaths cannot overwrite cached `index.html`.
- Bumped cache to `circuit-breaker-v15-0`.
- Added `shortcuts` to `manifest.json` (`Solo`, `Daily`, `Ironman`, `1v1`) and URL `?mode=` launch handling in `index.html`.

## Manual Follow-Ups
- **Recorded SFX / adaptive music stems**: Optionally layer original or properly licensed MP3/OGG/WAV assets over the procedural Web Audio synthesizer.
- **Manifest `screenshots`**: Capture real mobile (`540x960`) and desktop (`1280x720`) PNG screenshots after deployment and add them to `manifest.json` (omitted here to prevent broken 404 entries).
- **Physical device QA**: Test touch hold/drag cancel, haptics, background/foreground audio recovery, and safe-area insets on small phones and tablets.
