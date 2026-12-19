# CHANGELOG — CIRCUIT BREAKER v14.4

## Fixed
- **State Machine (`index.html`)**: Locked `phase = 'RESOLVING'` immediately when `SODA` (`EJECT`) empties the final shell and added `!G.chamber.length` guard in `useItem()` to prevent double-eject, empty-chamber `FLIP` corruption, or duplicate reload rounds.
- **Fair AI Belief Model (`index.html`)**: Replaced direct reads of hidden `G.chamber` counts in `aiTurn()` with an honest interval belief tracker (`G.aiIntel = { minLive, maxLive }`) seeded strictly from publicly visible manifest cards and deal rules (minimum 1 LIVE / 1 BLANK), tracking pre-flip bounds across `FLIP`, `SODA`, `MIX`, and shots. Also fixed double-`FLIP` to accurately toggle `G.invertedTop` back off and restore pre-flip intel.
- **AI Combat Logic (`index.html`)**: Enabled lethal `FLIP` conversions across all 6 rivals, evaluated planned `SAW` lethality *before* spending `CUFFS`, prioritized `HIJACK` targets per AI archetype, and eliminated stale post-flip `curL`/`curB` odds.
- **1v1 Integrity (`index.html`)**: Silenced the tell-tale `DECOY` SFX in local Pass & Play and credited `G.bluffs` on `wasBaited` so the 1v1 Case Closed receipt tracks decoy baits accurately.
- **Task Scheduler (`index.html`)**: Replaced in-place backwards mutation of `tasks` inside `loop()` with a snapshot-based queue to avoid same-frame ticking on newly scheduled tasks.
- **UX & Hotkeys (`index.html`)**: Combined `FREQ` tray-scramble notices into shot toasts instead of overwriting combat/CR alerts; wired the advertised `?` help hotkey (toggles Field Manual); added `pointerup` cleanup on item inspect timers; corrected `stats.habits.selfBlank` to increment only on blank self-shots; surfaced `+1 HP` recovery on Solo sector transitions and Home card description.
- **Audio (`index.html`)**: Fixed mid-waveform pop on `stopCharge()` via a 25ms gain fade, paused music when `pauseModal` is open, added metallic dry-fire click to blanks and a rising hammer-cock cue to shot telegraphs, and replaced `setInterval` bass playback with a `currentTime` lookahead beat sequencer with kick and hi-hat tension layers.
- **Service Worker (`sw.js`)**: Eliminated asynchronous `event.waitUntil()` calls inside `.then()` callbacks, normalized cache keys to `origin + pathname`, buffered/stripped `res.redirected` responses (clearing `content-encoding`/`content-length` on decoded buffers) for GitHub Pages subpath safety, refreshed both `'./index.html'` and `'./'` on navigation, skipped `/sw.js`, separated critical vs optional assets, added `.catch()` safety on SWR cache open, and bumped cache to `circuit-breaker-v14-4`.

## Upgraded
- **Daily Contract (`index.html`)**: Seeded rival `oppId` deterministically from the daily UTC hash alongside stage and RNG streams.
- **Dialogue (`index.html`)**: Added rival-specific bark pools for `KNOX`, `MIRA`, and `ECHO`.
- **Accessibility & Mobile CSS (`index.html`)**: Raised `9px–9.5px` micro-labels to `10px`, expanded key tap targets to `40–42px` (with matched `dealer-card` clearance), added compact landscape phone styles (`max-height: 500px`), added crimson `hurt` vignette on solo player damage, added `<label>` / `aria-label` attributes on audio sliders, added `aria-expanded`/`aria-controls` on Home drawers, restored focus to underlying modals when closing stacked dialogs, and toggled native `disabled` on console triggers.
- **Manifest (`manifest.json`)**: Added `"lang": "en"` and `"display_override": ["standalone", "minimal-ui"]`.
- **Storage Continuity**: Kept `STORAGE_KEY = 'circuit_breaker_save_v14_3'` so existing player credits, wins, lore logs, and preferences carry over seamlessly.

## Included Assets (Archive Root — Ready for GitHub Upload)
- `index.html` — Full patched v14.4 Director's Cut build
- `sw.js` — Spec-compliant offline Service Worker (`circuit-breaker-v14-4`)
- `manifest.json` — Updated PWA manifest
- `icon.svg` — 512×512 SVG (`purpose: "any"`)
- `icon-192.png` — 192×192 PNG (RGB, `purpose: "any"`)
- `icon-512.png` — 512×512 PNG (RGB, `purpose: "any"`)
- `icon-512-maskable.png` — 512×512 PNG (RGB, `purpose: "maskable"`, safe-zone verified)
- `apple-touch-icon.png` — 180×180 PNG (RGB)
- `CHANGELOG.md` — Summary of v14.4 fixes and upgrades

## Recommended Manual Follow-Up
- **Optional Rebrand**: Swap remaining *Buckshot*-borrowed display labels (`GLASS`, `SODA`, `FLIP`, `CUFFS`, `SAW`, `SMOKE`) for neo-noir labels (`SCAN`, `EJECT`, `INVERT`, `JAM`, `COIL`, `CELL`), restyle the shotgun wood furniture into steel/coil accents, and consider a search-unique title such as *SHUNT // 09*, *COLD COIL*, or *POLARITY ZERO*.
