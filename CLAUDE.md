# CIRCUIT BREAKER: rules for whoever works on it

The owner, Dimitrios, writes in Greek. Answer in simple Greek, briefly. What the game is and what each file holds: `README.md`.

## Before you start
- Read `docs/PLANO_20.md`: it says where the work on version 20 stands. Work on branch `v20`; tick a box only when it is done and tested.
- **Never merge to `main` without his OK for that merge: `main` is the live site.** Do not touch the GitHub Pages settings.

## What stays as it is
- The "Machine" look, the lamps and their characters, the story, the name, Greek and English, the feedback form, privacy, the licences.
- No libraries, no build step, no ads, no accounts, no server of our own. Classic scripts that share one scope.
- Old saves and nights left halfway go on. A new field in a duel or a night is optional when read, and `Backup.valid` in `js/settings.js` knows it.
- The first load stays under 1 MB (a test measures it), and moving things use `transform` and `opacity`.

## The creator's decisions: do not change without asking him
- The game is one lever, one lie and a sign. The first rule stays as simple as it is, and the first lesson takes up to 40 seconds.
- Playing against strangers: no. A server of our own: no.
- Everything is free: no ads, no accounts, no payments.
- Signs change every night. The game says which sign to watch, never what it means (not even that on the hard night).
- A good player wins 50-70% of normal nights, and no fixed recipe comes near that (`tests/rules.test.mjs` checks it).
- Phones play upright. Computers get their own wide layout.
- No fast, strong flashes over the whole screen.
- A version that goes live, and every merge to `main`, waits for his OK. So does every STOP (ΣΤΑΣΗ) in a plan.

## How the code is written
- Every text on screen is `[Greek, English]`, in `js/text.js` or `js/rivals.js`. Plain words, no jargon.
- `js/duel.js` and `js/run.js` never touch the page, so that the tests and `tools/balance.mjs` can play thousands of games.
- A lamp's decisions use only `Duel.luck`: the Daily is the same for everyone, and reloading changes nothing.
- The mood a lamp shows is never a lie: what it shows is what it acts on.
- "Less motion" (`Prefs.calm()`, `.calm` in the CSS) holds everywhere.
- Pictures are 3D renders from `tools/render/`; nothing is drawn by hand.

## Checking
- `npm test`. After changing numbers also `npm run balance`. After changing how it looks, `npm run shots -- <folder> DIM,TWIN` and look at the pictures (320x568, 360x640, 390x844, 1024x500, 1366x650, 1280x720, 1920x1080).
- Tests and reviews never send a real comment (replace `Feedback.post`) and are never counted as players: play on localhost, not on the live site.
- No passwords, keys or signing keys in the repo or in a report.
- `npm run sync` after adding a file or a picture; `npm run sync -- 20.0.0` for a new version.
