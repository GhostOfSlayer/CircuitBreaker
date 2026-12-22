# The panel duel (work in progress)

A separate page for the new core of CIRCUIT BREAKER: `panel/index.html`. Nothing in the live game links to it or loads it, and it saves under its own `panel-` keys. The text is Greek only for now.

| File | What it holds |
| --- | --- |
| `brain.js` | The rules (`resolve`) and how a rival thinks. No page code, so node can test it. |
| `table.js` | Win chances for every position, solved offline with exactly those rules. Must be solved again if the rules change. |
| `rivals.js` | The six rivals: habits, how often they speak, how often it is true, their lines. |
| `game.js` | The page: three lessons, the duel, the rivals list. |

Rail: a turn that ends with a switch adds 3, one that ends with a send adds 1 (`HOLD` and `SENT`, max 5). The first player opens with one line on the rival and 2 on the rail, which the solver puts at even odds.

Tests: `node --test tests/panel.test.mjs`. Paintings come from `assets/art/`.
