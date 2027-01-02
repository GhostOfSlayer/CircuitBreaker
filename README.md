<div align="center">

<img src="assets/readme/hero.jpg" alt="CIRCUIT BREAKER: a grinning light bulb with a card in its hat" width="100%">

# CIRCUIT BREAKER

**Lamps lie. Their light does not.**

[![PLAY NOW](https://img.shields.io/badge/%E2%96%B6%20PLAY%20NOW-ghostofslayer.github.io-ff5a3c?style=for-the-badge&labelColor=061a1f)](https://ghostofslayer.github.io/CircuitBreaker/)

[![Version](https://img.shields.io/badge/version-21.0.1-ffc56b?style=flat-square&labelColor=061a1f)](CHANGELOG.md)
[![Tests](https://img.shields.io/github/actions/workflow/status/GhostOfSlayer/CircuitBreaker/tests.yml?branch=main&label=tests&style=flat-square&labelColor=061a1f)](https://github.com/GhostOfSlayer/CircuitBreaker/actions/workflows/tests.yml)

</div>

Free, in your browser, on phone or desktop, in Greek and English. No account, no ads. You can install it and play offline.

*Οι λάμπες λένε ψέματα. Το φως τους όχι. Παίζεται και στα ελληνικά.*

<table><tr>
<td><img src="assets/readme/phone-duel.jpg" alt="VERA says the lever is dead"></td><td><img src="assets/readme/phone-hit.jpg" alt="The current hits FLICK"></td><td><img src="assets/readme/phone-pot.jpg" alt="Leave with the pot or stay"></td><td><img src="assets/readme/phone-home.jpg" alt="Home screen"></td>
</tr></table>

On a computer the room fills the window:

<img src="assets/readme/desktop-duel.jpg" alt="TWIN on a computer screen: one of them believes you, the other does not" width="100%">

## The lamps

<table><tr>
<td align="center"><img src="assets/lamps/DIM-sly.webp" alt="DIM" width="100"><br><b>DIM</b></td>
<td align="center"><img src="assets/lamps/FLICK-sly.webp" alt="FLICK" width="100"><br><b>FLICK</b></td>
<td align="center"><img src="assets/lamps/AMPER-sly.webp" alt="AMPER" width="100"><br><b>AMPER</b></td>
<td align="center"><img src="assets/lamps/CAGE-sly.webp" alt="CAGE" width="100"><br><b>CAGE</b></td>
</tr><tr>
<td align="center"><img src="assets/lamps/VERA-sly.webp" alt="VERA" width="100"><br><b>VERA</b></td>
<td align="center"><img src="assets/lamps/TWIN-sly.webp" alt="TWIN" width="100"><br><b>TWIN</b></td>
<td align="center"><img src="assets/lamps/GLINT-sly.webp" alt="GLINT" width="100"><br><b>GLINT</b></td>
<td align="center"><img src="assets/lamps/NIXIE-sly.webp" alt="NIXIE" width="100"><br><b>NIXIE</b></td>
</tr></table>

Each has its own room, its own way of lying and its own way of reading you.

## How to play

1. One of you secretly makes the lever **live** or leaves it **dead**, then says which. It may be a lie.
2. The other answers: **I pull** or **You pull**.
3. Live: whoever pulls loses as many lives as the rail shows, and the rail falls.
4. Dead: whoever was outplayed loses a life (the one who said "You pull", or the hider if the answer was "I pull"). Whoever pulled gets an aid and the rail climbs. Then the other one hides.

Every lamp has a sign: it flickers, grins, glows, takes long. It may mean a lie, the truth or current, and it changes every night. The game takes notes; you find out what they mean.

When you hide, the lamp shows whether it believes you. It remembers your lies: earn its trust, then spend it. Do the same thing every time and it catches you, and says so: then do the opposite.

Most nights hold one rare event: a power cut, a double bet, or a lamp that begs for mercy.

**Controls on a computer:** the number on each button plays it; arrows and Enter work everywhere, Esc pauses, F is full screen. With a gamepad: X and Y for the two answers, the cross and A for the rest, B back, Start to pause.

## Modes

- **The night:** seven lamps, three of them bosses. The pot grows with every win. Leave with it and spend it in the shop, or stay and risk it all. Winning opens the hard night.
- **ARC's night:** you are the boss. Seven lamps come for you and read your light. Opens once you beat CAGE.
- **Friend online:** send a link. No account. Best of three, a rematch in one tap, and a few quick words.
- **Same screen:** two players take turns.
- **Daily:** three lamps that make the same moves for everyone, one scored try, and a picture of how it went to send.

## Code

No build step: `index.html`, `css/` and classic scripts in `js/` that share one scope.

| File | What it holds |
| --- | --- |
| `js/duel.js` | The rules of one duel. Plain data in, plain data out |
| `js/rivals.js`, `js/text.js` | The lamps and how each gives itself away, and every word on screen as `[Greek, English]` |
| `js/run.js` | The night and the Daily |
| `js/net.js` | Online play: encrypted moves over free public MQTT relays |
| `js/scene.js` | Every table in the light of the film: pictures of each light, added up live (WebGL 2), and the one live thing of each room |
| `js/table-ui.js`, `js/main.js` | The duel on screen, and everything around it |
| `js/sound.js`, `js/fx.js` | Sound, music and lightning |
| `js/life.js` | The eyes of a lamp that waits. Never a sign |
| `js/keys.js` | Keyboard, gamepad, full screen |
| `js/card.js` | The picture of a finished Daily |
| `js/settings.js` | Settings, backup of progress, update check |
| `js/core.js`, `js/feedback.js`, `js/analytics.js`, `js/install.js`, `sw.js` | Saving, language, the feedback form, anonymous counts, install and offline play |

```sh
npm install && npx playwright install chromium   # first time only
npm test
npm run sync -- 20.0.1        # new version everywhere
npm run balance               # how often each kind of player wins, after changing numbers
```

All pictures are 3D renders made by scripts: the small things by Blender in `tools/render/` (see `common.py`), the lamps, the rooms and the machine by `tools/film/`. There, `cast.py` renders the lamps (Blender), `layers.mjs` and `rooms.js` the rooms, `pack.py` turns both into the layers of `assets/ui/film/`, and `compose.py` adds the layers up into the portraits of `assets/lamps/` (`-calm`, `-sly`, `-hurt`, `-off`, `-rest` for a lamp that has gone out, `-room` behind it) and the last picture, `assets/ui/end.webp`. After new portraits run `tools/render/eyes.py`.

**Online play** has no server of its own. Both players connect to public test relays (EMQX, HiveMQ, Mosquitto), which see only encrypted bytes; the key is in the part of the link that browsers never send. These relays are free and come with no promise that they stay up.

Anonymous, cookie-free counts go to GoatCounter (skipped offline, on localhost and with Do Not Track). Nothing from your save is sent.

## License and credits

- **Source code:** [MIT](LICENSE). **Pictures** are not MIT: all rights reserved by Dimitrios ([GhostOfSlayer](https://github.com/GhostOfSlayer)).
- **Sound** is made in the browser. **Fonts:** Commissioner and Sofia Sans Condensed, SIL Open Font License.
- Designed and built by **[GhostOfSlayer](https://github.com/GhostOfSlayer)**, with code written together with **Claude** (Anthropic AI).
