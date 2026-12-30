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

## How the code is written
- Every text on screen is `[Greek, English]`, in `js/text.js` or `js/rivals.js`. Plain words, no jargon.
- `js/duel.js` and `js/run.js` never touch the page, so that the tests and `tools/balance.mjs` can play thousands of games.
- A lamp's decisions use only `Duel.luck`: the Daily is the same for everyone, and reloading changes nothing.
- The mood a lamp shows is never a lie: what it shows is what it acts on.
- "Less motion" (`Prefs.calm()`, `.calm` in the CSS) holds everywhere.
- Pictures are 3D renders from `tools/render/`; nothing is drawn by hand.

## Checking
- `npm test`. After changing numbers also `npm run balance`. After changing how it looks, `npm run shots -- <folder> DIM,TWIN` and look at the pictures (320x568, 360x640, 390x844, 1024x500, 1366x650, 1280x720, 1920x1080).
- Never send a real comment through the feedback form: replace `Feedback.post` when testing.
- `npm run sync` after adding a file or a picture; `npm run sync -- 20.0.0` for a new version.
