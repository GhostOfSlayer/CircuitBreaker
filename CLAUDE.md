# CIRCUIT BREAKER: rules for whoever works on it

The owner, Dimitrios, writes in Greek. Answer in simple Greek, briefly. What the game is and what each file holds: `README.md`.

## Κανόνες (υπερισχύουν από όλους τους άλλους)
- **ΚΟΙΤΑ ΠΡΙΝ ΠΕΙΣ «ΕΤΟΙΜΟ»:** μετά από κάθε αλλαγή που φαίνεται, τρέξε το παιχνίδι, βγάλε εικόνες σε κινητό και υπολογιστή και κοίταξέ τες. Ψάξε για κομμένα κείμενα, κουμπιά εκτός οθόνης, πράγματα που περνούν το ένα μέσα από το άλλο, άδειες ή μαύρες περιοχές και ό,τι χάλασε δίπλα. Διόρθωσε και ξανακοίτα, χωρίς να ρωτήσεις.
- **ΟΜΟΡΦΙΑ:** στα γραφικά δεν κάνουμε οικονομία. Opus 5.6 με effort High. Γράψε τα 5 χειρότερα πράγματα που βλέπεις, διόρθωσέ τα και ξανά, τουλάχιστον 3 γύρους. Για τα υπόλοιπα, το φθηνότερο μοντέλο που αρκεί. Ποτέ Fable 5.2.
- **ΔΟΚΙΜΑΣΤΕΣ:** μία φορά πριν από κάθε ΣΤΑΣΗ και πριν από κάθε δημοσίευση, τρέξε το `playtest-lab` με 2 παίκτες Haiku 5.5: έναν που παίζει πρώτη φορά και έναν βιαστικό στο κινητό. Να μη διαβάζουν κώδικα. Κράτα μόνο προβλήματα που ξαναδοκίμασες και ισχύουν. Αν δεν έχεις τον browser που ζητάει, χρησιμοποίησε Playwright.
- **ΣΤΑΣΗ:** όπου το γράφει το πλάνο, σταμάτα και περίμενε το οκ του. Αλλού προχώρα μόνος σου.
- **MERGE:** μόνος σου μόνο μικρές διορθώσεις που περνάνε τα tests. Αν το merge δημοσιεύει το παιχνίδι ή ανήκει σε μεγάλη έκδοση, περίμενε το οκ του. Εδώ το `main` είναι το ζωντανό site: ό,τι αλλάζει το παιχνίδι περιμένει.
- **ΣΥΝΕΧΕΙΑ:** αν υπάρχει πλάνο με δικό του branch, συνέχισε από εκεί και όχι από το `main`. Μετά από διακοπή, δες `git status`, commits και πλάνο πριν συνεχίσεις.
- **ΑΣΦΑΛΕΙΑ:** ποτέ κωδικοί ή κλειδιά στο repo. Σε κάθε δοκιμή μπλόκαρε τη φόρμα σχολίων και τη μέτρηση παικτών.
- **ΕΙΛΙΚΡΙΝΕΙΑ:** μη λες «δοκιμάστηκε» για κάτι που είδες μόνο στον κώδικα. Ήχο, αίσθηση στο χέρι και αληθινό κινητό τα κρίνει ο ίδιος, γι' αυτό γράφε του πάντα τι πρέπει να δοκιμάσει.

## Before you start
- Version 21 is live; its plan is finished (`docs/PLANO_OMORFIA.md`). If a newer `docs/PLANO_*.md` is running, go on from its own branch.
- **A merge to `main` that changes the game needs his OK for that merge: `main` is the live site.** Do not touch the GitHub Pages settings.

## What stays as it is
- The "Machine" look, the lamps and their characters, the story, the name, Greek and English, the feedback form, privacy, the licences.
- No libraries, no build step, no ads, no accounts, no server of our own. Classic scripts that share one scope.
- Old saves and nights left halfway go on. A new field in a duel or a night is optional when read, and `Backup.valid` in `js/settings.js` knows it.
- The first load stays under 1 MB (a test measures it), and moving things use `transform` and `opacity`.

## Αποφάσεις του δημιουργού που δεν αλλάζουν χωρίς ερώτηση
- The game is one lever, one lie and a sign. The first rule stays as simple as it is, and the first lesson takes up to 40 seconds.
- Playing against strangers: no. A server of our own: no.
- Everything is free: no ads, no accounts, no payments.
- Signs change every night. The game says which sign to watch, never what it means (not even that on the hard night).
- A good player wins 50-70% of normal nights, and no fixed recipe comes near that (`tests/rules.test.mjs` checks it).
- Phones play upright. Computers get their own wide layout.
- No fast, strong flashes over the whole screen.
- A version that goes live, and every merge to `main` that changes the game, waits for his OK. So does every STOP (ΣΤΑΣΗ) in a plan.

## How the code is written
- Every text on screen is `[Greek, English]`, in `js/text.js` or `js/rivals.js`. Plain words, no jargon.
- `js/duel.js` and `js/run.js` never touch the page, so that the tests and `tools/balance.mjs` can play thousands of games.
- A lamp's decisions use only `Duel.luck`: the Daily is the same for everyone, and reloading changes nothing.
- The mood a lamp shows is never a lie: what it shows is what it acts on.
- "Less motion" (`Prefs.calm()`, `.calm` in the CSS) holds everywhere.
- Pictures are 3D renders from `tools/render/` and `tools/film/`; nothing is drawn by hand.

## Checking
- Tools in `.claude/skills/` (players never get them; where they disagree with this file or a plan, ours win): `playtest-lab` (player testers) and `web-game-playtest` (play and screenshots through Playwright).
- Neither tool blocks the feedback form: block every `https:` request in the browser you play with, as `tests/harness.mjs` does. Personas have no `mcp__Claude_Browser` here, so drive them with Playwright.
- `npm test`. After changing numbers also `npm run balance`. After changing how it looks, `npm run shots -- <folder> DIM,TWIN` and look at the pictures (320x568, 360x640, 390x844, 1024x500, 1366x650, 1280x720, 1920x1080).
- Tests and reviews never send a real comment (replace `Feedback.post`) and are never counted as players: play on localhost, not on the live site.
- No passwords, keys or signing keys in the repo or in a report.
- `npm run sync` after adding a file or a picture; `npm run sync -- 20.0.0` for a new version.
