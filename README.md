<div align="center">

<img src="assets/readme/hero.jpg" alt="CIRCUIT BREAKER: four switches and three rivals lit by the current" width="100%">

# CIRCUIT BREAKER: The Panel

**A bluffing duel on an electrical panel. Hide the current. Lie about it. Find theirs.**

[![PLAY NOW](https://img.shields.io/badge/%E2%96%B6%20PLAY%20NOW-ghostofslayer.github.io-ff5a3c?style=for-the-badge&labelColor=061a1f)](https://ghostofslayer.github.io/CircuitBreaker/)

[![Version](https://img.shields.io/badge/version-18.1.0-ffc56b?style=flat-square&labelColor=061a1f)](CHANGELOG.md)
[![Tests](https://img.shields.io/github/actions/workflow/status/GhostOfSlayer/CircuitBreaker/tests.yml?branch=main&label=tests&style=flat-square&labelColor=061a1f)](https://github.com/GhostOfSlayer/CircuitBreaker/actions/workflows/tests.yml)

</div>

Free, in your browser, on phone or desktop, in Greek and English. No account, no ads.

<table><tr>
<td><img src="assets/readme/phone-duel.jpg" alt="Hiding the current"></td><td><img src="assets/readme/phone-shot.jpg" alt="The current runs"></td><td><img src="assets/readme/phone-climb.jpg" alt="Choosing the next table"></td><td><img src="assets/readme/phone-home.jpg" alt="Home screen"></td>
</tr></table>

## How to play

1. Four lines run between you and your rival. Each switch points at one of you, and both of you see it.
2. On your turn, **turn a switch** toward your rival (the shared rail gains 3), or **send** a load of 1 to 3 through a line only you know. You may name a line, true or not.
3. Your rival may turn one switch. Then the current runs and hits **whoever the line points at now**.
4. The line you used is burnt for one turn. With a load of 2 or 3 you can turn your own line secretly, for 1 less damage.

## Modes

- **The Climb:** nine tables and three bosses. After each win, choose a special line, two aids or a repair.
- **Daily:** four tables, the same for everyone, one scored try.
- **Duel:** six rivals. One never lies, one mostly does, one is as honest as you are. The rivals page keeps count of what you heard.
- **1 v 1** on one phone.

## Code

No build step: `index.html`, `css/` and classic scripts in `js/` that share one scope.

| File | What it holds |
| --- | --- |
| `js/duel.js` | The rules of one duel: aids, special lines, bosses, 1 v 1. Plain data in, plain data out |
| `js/brain.js`, `js/table.js` | How a rival thinks, and the solved win chance of every position |
| `js/rivals.js`, `js/text.js` | The rivals, and every word on screen as `[Greek, English]` |
| `js/run.js` | The Climb and the Daily |
| `js/table-ui.js`, `js/main.js` | The duel on screen, and everything around it |
| `js/sound.js`, `js/fx.js` | Sound and lightning |
| `js/core.js`, `js/feedback.js`, `js/analytics.js`, `js/install.js`, `sw.js` | Saving, language, the feedback form, anonymous counts, install and offline play |

```sh
npm install && npx playwright install chromium   # first time only
npm test
npm run sync -- 18.0.1        # new version everywhere
npm run balance               # how often a careful player wins, after changing numbers
npm run solve                 # rebuild js/table.js after changing the basic rules
python tools/render/parts.py  # rebuild the machine parts in assets/ui/ (needs Blender's bpy, see the file)
```

Anonymous, cookie-free counts go to GoatCounter (skipped offline, on localhost and with Do Not Track). Nothing from your save is sent.

## License and credits

- **Source code:** [MIT](LICENSE).
- **Art is not MIT.** The paintings in `assets/art/`, and images made from them, are **AI-generated**, curated by the author, and all rights reserved by Dimitrios ([GhostOfSlayer](https://github.com/GhostOfSlayer)).
- **Sound:** made in the browser, plus one CC0 recording ([credits](assets/sfx/CREDITS.md)). **Fonts:** Commissioner and Sofia Sans Condensed, SIL Open Font License.
- Designed and built by **[GhostOfSlayer](https://github.com/GhostOfSlayer)**, with code written together with **Claude** (Anthropic AI).
