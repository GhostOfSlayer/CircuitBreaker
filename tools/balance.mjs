// node tools/balance.mjs [games]: a careful, not perfect player climbs with random sensible choices.
// Prints how often each rival is beaten and how far the climb gets. Use it after touching numbers in js/.
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), at = (f) => new URL('../js/' + f, import.meta.url);
const B = require('../js/brain.js'), D = require('../js/duel.js'), R = require('../js/run.js'), { RIVALS } = require('../js/rivals.js');
B.load(readFileSync(at('table.js'), 'utf8').match(/"(.+)"/)[1]);
const N = +process.argv[2] || 600, rnd = Math.random, pick = (a) => a[rnd() * a.length | 0];

export function play(d, who) {
  for (let guard = 0; d.phase !== 'over' && guard < 400; guard++) {
    if (d.phase === 'defend') { // the rival has sent
      if (d.hp[0] <= d.sent.L + 1) D.use(d, 0, 'FUSE'); D.use(d, 0, 'SCAN');
      const v = D.view(d, 1), c = [0, 1, 2, 3].filter((i) => !D.blocked(d, i) && i !== d.ruled && v >> i & 1);
      const said = d.sent.claim, trust = d.sent.strike ? 0 : who.truth === 'mirror' ? 0.5 : who.truth; // someone who has learned the rivals
      D.answer(d, said >= 0 && c.includes(said) && rnd() < trust ? said : c.length ? pick(c) : -1);
    } else if (d.turn === 1) D.rivalActs(d, who);
    else {
      for (const id of d.bag[0].slice()) if (['CHARGE', 'BRIDGE', 'CUT', 'SURGE'].includes(id) && rnd() < 0.3 || id === 'CELL' && d.hp[0] <= d.max[0] - 2 || id === 'GROUND' && d.vow || id === 'DECOY' && rnd() < 0.3) D.use(d, 0, id);
      const s = D.sendable(d, 0), live = s.filter((i) => d.mask >> i & 1), own = s.filter((i) => !(d.mask >> i & 1)), t = D.turnable(d, 0);
      if (live.length < 2 && t.length && !(d.vow && d.rail > 2)) { D.turn(d, pick(t)); continue; }
      const L = Math.min(d.rail, d.vow ? 3 : rnd() < 0.4 ? 3 : 2), secret = L > 1 && own.length > 0 && (!live.length || rnd() < 0.4), from = secret ? own : live.length ? live : s;
      const fav = from.filter((i) => ['HEAVY', 'SIPHON', 'PROOF', 'SPRING'].includes(d.lines[i])), line = fav.length && rnd() < 0.5 ? pick(fav) : pick(from);
      D.send(d, { line, L, secret, claim: d.decoy ? pick(s.filter((i) => i !== line).concat(line)) : rnd() < 0.5 ? -1 : pick(s) });
      D.answer(d, D.rivalAnswers(d, who));
    }
  }
  return d.winner === 0;
}
if (process.argv[1].endsWith('balance.mjs')) {
  const pct = (x) => (x * 100).toFixed(0) + '%';
  for (const r of RIVALS) { let w = 0; for (let i = 0; i < N; i++) w += play(D.create({ bag: [['SCAN', 'GROUND', 'FUSE'], []] }), r); console.log(r.id.padEnd(13), pct(w / N)); }
  for (const [name, o] of [['Climb', {}], ['Climb, volt 3', { volt: 3 }], ['Daily', { day: 'x' }]]) {
    const beat = Array(9).fill(0), sat = Array(9).fill(0); let won = 0;
    for (let i = 0; i < N; i++) {
      const run = R.create(o.day ? { day: 'x' + i } : o);
      while (run.step !== 'over') {
        if (run.step === 'reward') { R.take(run, run.hp < run.max - 3 && run.offer.some((x) => x.kind === 'heal') ? run.offer.findIndex((x) => x.kind === 'heal') : rnd() * run.offer.length | 0, rnd() * 4 | 0); continue; }
        const a = run.at; sat[a]++; if (play(R.sit(run, rnd() * run.paths.length | 0), R.rival(run))) beat[a]++; R.settle(run);
      }
      won += run.over === 'won';
    }
    console.log(name.padEnd(13), 'finished', pct(won / N), '| per table', sat.map((s, i) => s ? pct(beat[i] / s) : '').join(' '));
  }
}
