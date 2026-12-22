// node tools/balance.mjs [games]: how often four kinds of player win. Run it after changing numbers in js/.
//  trick: always leaves the lever dead and always answers "You pull". It must never be a sure win.
//  coin: answers at random.   word: believes what is said and plays fairly.   eyes: knows every sign and trusts it.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), D = require('../js/duel.js'), R = require('../js/run.js'), { RIVALS, BOSSES } = require('../js/rivals.js'), rnd = Math.random;
// Chance that the lever is live, for someone who knows how this rival gives itself away.
export function read(d, w) {
  const { claim, sign, number } = d.lever, p = Math.max(0.1, Math.min(0.85, 1.2 / (1.2 + d.rail) + w.hot));
  if (w.sign === 'pair') return d.swapped ? p : (d.liar ? claim : !claim) ? 1 : 0;
  const like = (live) => { const lie = claim !== live; if (w.sign === 'copy') return (lie === d.lied) ? w.hit : 1 - w.hit;
    const on = w.sign === 'number' ? number % 2 === 1 : sign, cause = w.sign === 'honest' ? !lie : w.sign === 'live' ? live : lie, q = cause ? w.hit : w.slip; return (lie ? w.lie : 1 - w.lie) * (on ? q : 1 - q); };
  const a = p * like(true), b = (1 - p) * like(false); return a / (a + b);
}
export function play(d, w, kind) {
  for (let g = 0; d.phase !== 'over' && g < 500; g++) {
    const me = D.actor(d) === 0;
    if (!me) { d.known = undefined; for (let id; (id = D.rivalAid(d, w)); ) { if (id === 'TESTER') d.known = d.lever.live; D.use(d, 1, id); } if (d.phase === 'hide') D.rivalHides(d, w); else { const r = D.pull(d, D.rivalPulls(d, w)); d.swapped = r.live; } delete d.known; continue; }
    if (kind !== 'coin') for (const id of ['CELL', d.rail > 2 ? 'FUSE' : '', d.hp[0] <= d.rail ? 'GROUND' : '']) D.use(d, 0, id);
    if (d.phase === 'hide') { const live = kind !== 'trick' && rnd() < 1.2 / (1.2 + d.rail); D.hide(d, live, rnd() < 0.5 ? live : !live); continue; }
    let live = kind === 'coin' ? 0.5 : kind === 'trick' ? 1 : kind === 'word' ? (d.lever.claim ? 0.7 : 0.4) : read(d, w); if (kind !== 'coin' && live > 0.1 && live < 0.9 && D.use(d, 0, 'TESTER')) live = d.lever.live ? 1 : 0;
    if (live > 0.8) D.use(d, 0, 'SURGE');
    const self = kind === 'coin' ? rnd() < 0.5 : (1 - live) * 2.2 > live * 2 * d.rail; const r = D.pull(d, self || !D.canPush(d, 0)); d.swapped = r.live;
  }
  return d.winner === 0;
}
if (process.argv[1].endsWith('balance.mjs')) {
  const N = +process.argv[2] || 3000, pct = (x) => (100 * x).toFixed(0).padStart(3) + '%'; let rounds = 0;
  for (const w of [...RIVALS, ...BOSSES]) console.log(w.id.padEnd(6), ['trick', 'coin', 'word', 'eyes'].map((k) => { let n = 0; for (let i = 0; i < N; i++) { const d = D.create({ floor: w.floor, rule: w.rule }); n += play(d, w, k); rounds += d.rounds; } return `${k} ${pct(n / N)}`; }).join('  '));
  console.log('rounds per duel', (rounds / N / 36).toFixed(1));
  for (const [name, o] of [['night', {}], ['hard', { hard: 1 }], ['daily', { day: 'x' }]]) for (const k of ['trick', 'coin', 'word', 'eyes']) {
    const got = Array(8).fill(0); for (let i = 0; i < N; i++) { const run = R.create(o.day ? { day: 'x' + i } : o); while (run.step !== 'over') { if (run.step === 'reward') { R.take(run, rnd() * 2 | 0); continue; } play(R.sit(run), R.rival(run), k); R.settle(run); } got[run.at]++; }
    let c = N; console.log(name.padEnd(6), k, 'reaches', got.map((n) => { const s = pct(c / N); c -= n; return s; }).join(' '));
  }
}
