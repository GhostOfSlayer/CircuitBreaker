# CHANGELOG — CIRCUIT BREAKER v14.5

## Fixed (v14.5)
- **Duplicate `DECOY` Guard (`index.html`)**: Blocked activating `DECOY` in `useItem()` when the active player already has a `DECOY` armed, preventing accidental wasted items.
- **Keyboard Focus Continuity (`index.html`)**: Preserved `#itemRow` focus slot across `render()` DOM rebuilds so keyboard/screen-reader users don't lose focus when activating items.
- **Service Worker Query-String Matching (`sw.js`)**: Added `{ ignoreSearch: true }` to static and network-fallback `cache.match()` calls and bumped `CACHE_NAME` to `circuit-breaker-v14-5`.

## Upgraded (v14.5)
- **Neo-Noir Identity & Item Rebrand (`index.html`)**: Replaced borrowed *Buckshot*-style display labels (`GLASS`, `SODA`, `FLIP`, `CUFFS`, `SAW`, `SMOKE`) with cohesive neo-noir labels (`SCAN`, `EJECT`, `INVERT`, `JAM`, `COIL`, `CELL`, `MIX`, `STEAL`, `DECOY`) across HUD, Field Manual, AI logs, and twists.
- **Magnetic Rail-Chamber Weapon (`index.html`)**: Restyled the canvas shotgun from brown wood furniture into an anodized gunmetal rail-chamber with glowing cyan/crimson/amber magnetic coil fins.
- **Desktop Shortcuts & CSS Cleanup (`index.html`)**: Added `?` (Field Manual) and `Esc` (Close modal) to the desktop side rail; removed duplicate `.ico-btn` / `.dealer-card` CSS overrides.
- **Save Continuity**: Preserved `STORAGE_KEY = 'circuit_breaker_save_v14_3'` so all existing player stats, credits, lore logs, and settings carry over seamlessly.

## External Assets to Keep in GitHub Repo Root
No new assets are required—keep your existing icons in the same directory as `index.html`, `manifest.json`, and `sw.js`:
- `icon.svg` — 512×512 SVG (`purpose: "any"`)
- `icon-192.png` — 192×192 PNG (`purpose: "any"`)
- `icon-512.png` — 512×512 PNG (`purpose: "any"`)
- `icon-512-maskable.png` — 512×512 PNG (`purpose: "maskable"`)
- `apple-touch-icon.png` — 180×180 PNG
