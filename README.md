<div align="center">

<img src="assets/readme/hero.jpg" alt="CIRCUIT BREAKER: three rain-soaked rivals in a neon-lit chamber" width="100%">

# CIRCUIT BREAKER

**A neo-noir tactical chamber duel. Read the rival. Bluff the rail. Break the circuit.**

[![PLAY NOW](https://img.shields.io/badge/%E2%96%B6%20PLAY%20NOW-ghostofslayer.github.io-f5c35e?style=for-the-badge&labelColor=0c0914)](https://ghostofslayer.github.io/CircuitBreaker/)

[![Version](https://img.shields.io/badge/version-17.17.1-cf4fb5?style=flat-square&labelColor=0c0914)](CHANGELOG.md)
[![Tests](https://img.shields.io/github/actions/workflow/status/GhostOfSlayer/CircuitBreaker/tests.yml?branch=main&label=tests&style=flat-square&labelColor=0c0914)](https://github.com/GhostOfSlayer/CircuitBreaker/actions/workflows/tests.yml)
[![PWA](https://img.shields.io/badge/PWA-installable%20%C2%B7%20offline-54c6ff?style=flat-square&labelColor=0c0914)](#-install-and-play-offline)
[![No build step](https://img.shields.io/badge/build%20step-none-42e695?style=flat-square&labelColor=0c0914)](#-run-it-locally)
[![Free](https://img.shields.io/badge/price-free-f5c35e?style=flat-square&labelColor=0c0914)](https://ghostofslayer.github.io/CircuitBreaker/)

</div>

---

## 🎯 The pitch

You sit across a table from a rival. Between you: a shotgun, a chamber of **LIVE** and **BLANK** shells you cannot see, and a **shared energy rail** that bites whoever fills it. Every rival has a personality and a *tell*. Some lie, some never speak, one copies you. Learn who you are playing, then bend the odds with your items.

Free, in your browser, on phone or desktop. No account, no ads, no download.

## 📸 Screenshots

<div align="center">
<img src="assets/readme/desktop-duel.jpg" alt="A duel on desktop" width="100%">
</div>

<table>
  <tr>
    <td align="center"><img src="assets/readme/phone-duel.jpg" alt="A duel on a phone" width="100%"><br><sub>Duel</sub></td>
    <td align="center"><img src="assets/readme/campaign-map.jpg" alt="Campaign map with branching paths" width="100%"><br><sub>Campaign map</sub></td>
    <td align="center"><img src="assets/readme/rivals.jpg" alt="Rivals dossier with each rival's tell" width="100%"><br><sub>Rivals dossier</sub></td>
    <td align="center"><img src="assets/readme/mod-bay.jpg" alt="Mod Bay: pick an upgrade for the run" width="100%"><br><sub>Mod Bay</sub></td>
  </tr>
</table>

## ✨ Features

**🎭 Rivals with tells.** Six rival personalities: VEX-9 (Cautious, Gambler, Calc), MIRA-0, KNOX and ECHO. As your turn starts, a rival may call the next shell. KNOX is honest, a VEX-9 is right about 8 times in 10, MIRA lies half the time, and ECHO reads your habits and baits you. A Rivals dossier records what you have learned.

**⚡ The HOT RAIL.** The rail is shared. Every BLANK fired charges it, and whoever fills it takes a jolt. Nine items bend it: SCAN, EJECT, SPLICE, SURGE, GROUND, SHUNT, FUSE, CELL and DECOY.

**🗺️ Campaign.** A branching, seeded map of 8 floors: duels, elites, shops, rests and events. HP, items and credits carry through the run.
- **Mods** are permanent run upgrades that pair with an item (SCAN + HUNTER, SHUNT + FEEDBACK, SURGE + CAPACITOR and more), so you build a style.
- **Bosses** break the rules: WARDEN is plated, MIMIC copies your items, OVERSEER runs the rail hot.

**🪜 Solo ladder.** Nine sectors where items unlock gradually and the 8-second CLUB clock arrives late.

**📅 Daily case.** One seeded duel, the same for everyone that day. Share your result with a friend (only the public case code, the result and the link are shared).

**🔥 More modes.** Ironman (4 stages and a forced 2x SURGE finale), Free Duel, and local 1v1 pass-and-play with a turn clock. A Supply Depot spends banked credits on run perks.

**🎓 Guided first round.** A short hands-on tutorial at the table, skippable and replayable from Settings.

## 🕹️ How to play

1. Each round the chamber is loaded with a known number of **LIVE** and **BLANK** shells, in a hidden order.
2. On your turn, **shoot your rival**, or **shoot yourself**. A BLANK on yourself keeps your turn. A LIVE costs you health.
3. Use **items** first: peek with SCAN, swap shells with SPLICE, drain the rail with GROUND.
4. Every BLANK charges the **shared rail**. Whoever fills it takes a jolt, so aim it at your rival.
5. Read your rival's call, then trust it or don't. Last one standing wins.

## 📲 Install and play offline

CIRCUIT BREAKER is a **PWA**. Open the game once, then use your browser's *Install* or *Add to Home Screen*. After that it runs fullscreen and **offline**, and saves stay on your device.

## 💻 Run it locally

There is no build step. The game is `index.html`, `css/` and `js/`.

```sh
git clone https://github.com/GhostOfSlayer/CircuitBreaker.git
cd CircuitBreaker
python3 -m http.server 8080    # or any static server, then open http://localhost:8080
```

Opening `index.html` straight from disk also works.

### Tests

Gameplay tests run the real page in headless Chromium (Playwright).

```sh
npm install
npx playwright install chromium   # first time only
npm test
```

More in [tests/README.md](tests/README.md). Code layout: [js/README.md](js/README.md). Release notes: [CHANGELOG.md](CHANGELOG.md).

## 🧰 Tech stack

- Vanilla **HTML, CSS and JavaScript** (classic scripts, no framework, no bundler)
- **Canvas** table and **SVG** art, with painted portraits in `assets/art/`
- Procedural **Web Audio** for sound and music
- **Service worker** and web manifest for offline play and install
- **Playwright** tests, run in GitHub Actions
- Hosted on **GitHub Pages**. Anonymous, cookie-free usage counts via GoatCounter (skipped offline, on localhost and with Do Not Track; nothing from your save is sent)

## 📄 License

- **Source code:** [MIT](LICENSE).
- **Art is not MIT.** The portraits and paintings in `assets/art/`, and images made from them (app icons, share image, screenshots), are **AI-generated** and **all rights reserved** by the owner, Dimitrios ([GhostOfSlayer](https://github.com/GhostOfSlayer)).
- **Sounds are not MIT.** Each recorded sound keeps the terms listed in the credits file in [`assets/sfx/`](assets/sfx/).

## 🙏 Credits

- Designed and built by **[GhostOfSlayer](https://github.com/GhostOfSlayer)**, with code written together with **Claude** (Anthropic AI).
- **Art note:** the rival portraits and scene paintings are **AI-generated** and curated by the author. The item icons, shells and fallback portraits are SVG made in code. The main sound effects are CC0 recordings ([CREDITS.md](assets/sfx/CREDITS.md)); the rest and the music are synthesized in the browser.
- **Inspired by [Buckshot Roulette](https://store.steampowered.com/app/2835570/Buckshot_Roulette/)** by Mike Klubnika. CIRCUIT BREAKER is an independent fan-inspired game with its own setting, rules and characters, and is not affiliated with it.

<div align="center"><sub>▶ <a href="https://ghostofslayer.github.io/CircuitBreaker/">ghostofslayer.github.io/CircuitBreaker</a></sub></div>
