// node tools/balance.mjs [games]: how often different players win. Run it after changing numbers in js/.
// How a player answers:
//  coin: at random.   word: believes what is said.   learn: works out what the sign means as it plays.   eyes: knows it from the start.
//  push: always "You pull".
// How a player hides: mix: current about as often as is fair, and lies half the time.   dead: never.   live: always.
//  read: like mix, but lies when the lamp believes and tells the truth when it does not.   cheat: always current, and lies the same way.
//  recipe: one fixed answer to each mood (RECIPE).   adapt: like read, but does the opposite of what a lamp that caught its habit expects.
// No blind habit may beat mix, reading (learn, eyes) must be what wins, and cheat must not beat read.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), D = require('../js/duel.js'), R = require('../js/run.js'), { RIVALS, BOSSES } = require('../js/rivals.js'), rnd = Math.random;
const fair = (rail) => 1.6 / (1.6 + rail), means = (w) => w.sign === 'copy' || w.sign === 'number' ? ['lie', 'truth'] : ['lie', 'truth', 'live'];
// How likely this lever is, if it is `live` and the sign means `mean`.
function like(l, w, lied, mean, live) {
  const lie = l.claim !== live; if (w.sign === 'copy') return lie === (lied === (mean === 'lie')) ? w.hit : 1 - w.hit;
  const on = w.sign === 'number' ? l.number % 2 === 1 : l.sign, q = (mean === 'live' ? live : mean === 'truth' ? !lie : lie) ? w.hit : w.slip; return (lie ? w.lie : 1 - w.lie) * (on ? q : 1 - q);
}
// How ARC hides.  arcnat: lets its light be.   arcmix: any lever, any word, any light.   arc: picks what the lamp will get wrong, and minds what it holds.
function arcHides(d, w, how) {
  const all = []; for (const live of [true, false]) for (const claim of [true, false]) for (const look of [0, 1]) if (D.canShow(d, live, claim, look) && (how !== 'arcnat' || look === D.natural(live, claim))) {
    const m = D.mood(d, w, look), believed = [0.85, 0.5, 0.15][m], pulls = D.wary(d, w) ? 0.15 : claim ? 1 - believed : believed, worth = live ? (2 * pulls - 1) * d.rail : 1 - 2 * pulls; all.push([worth + (look === D.natural(live, claim) ? 0.9 : 0) * (d.light.hold < d.light.max) + rnd() * 0.3, live, claim, look]);
  }
  const x = how === 'arcmix' ? all[rnd() * all.length | 0] : all.sort((p, q) => q[0] - p[0])[0]; D.show(d, x[1], x[2], x[3]);
}
// For each mood (believes, not sure, does not believe): [live, claim].
export const RECIPE = [[true, false], [false, false], [true, true]];
export function play(d, w, answer = 'eyes', hides = 'mix') {
  const know = Object.fromEntries(means(w).map((m) => [m, answer === 'eyes' ? +(m === w.mean) : d.hint && w.sign !== 'pair' && (d.hint === m) === (means(w).length > 2) ? 0 : 1])); let left = d.hint === 'left' ? 1 : d.hint === 'right' ? 0 : 0.5; // TWIN: how likely the left one is the honest one, from what was seen
  const read = () => {
    const p = Math.max(0.1, Math.min(0.85, fair(d.rail) + w.hot)); if (w.sign === 'pair') { const c = d.lever.claim, a = p * (c ? left : 1 - left), b = (1 - p) * (c ? 1 - left : left); return a / (a + b); }
    let a = 0, b = 0; for (const m in know) { a += know[m] * p * like(d.lever, w, d.lied, m, true); b += know[m] * (1 - p) * like(d.lever, w, d.lied, m, false); } return a / (a + b);
  };
  const end = (self) => {
    const l = d.lever, lied = d.lied, r = D.pull(d, self);
    if (w.sign === 'pair') { if (r.hider === 1) left = r.lie ? 0 : 1; if (r.live) { const s = r.twitch ? D.TWITCH : 1 - D.TWITCH; left = left * (1 - s) + (1 - left) * s; } } else if (r.hider === 1) for (const m in know) know[m] *= like(l, w, lied, m, r.live) + 1e-6;
  };
  for (let g = 0; d.phase !== 'over' && g < 500; g++) {
    if (D.begs(d)) { D.mercy(d, d.hp[0] < 3); continue; } // a good player spares it only when in trouble
    if (D.actor(d) === 1) { d.known = undefined; for (let id; (id = D.rivalAid(d, w)); ) { if (id === 'TESTER') d.known = d.lever.live; D.use(d, 1, id); } if (d.phase === 'hide') D.rivalHides(d, w); else end(D.rivalPulls(d, w)); delete d.known; continue; }
    if (answer !== 'coin') for (const id of ['CELL', d.rail > 2 ? 'FUSE' : '', d.hp[0] <= d.rail ? 'GROUND' : '']) D.use(d, 0, id);
    if (d.phase === 'hide' && d.light) { arcHides(d, w, hides); continue; }
    if (d.phase === 'hide') { const felt = D.mood(d, w), e = hides === 'adapt' && D.expects(d, w), fixed = Array.isArray(hides) ? hides : hides === 'recipe' && RECIPE; if (fixed) { D.hide(d, ...fixed[felt], { felt }); continue; } if (e) { D.hide(d, !e.live, rnd() < 0.5, { felt }); continue; }
      const live = hides === 'live' || hides === 'cheat' || hides !== 'dead' && rnd() < fair(d.rail), reads = ['read', 'adapt', 'cheat'].includes(hides); D.hide(d, live, (reads && felt !== 1 ? felt === 2 : rnd() < 0.5) ? live : !live, { felt }); continue; }
    let live = answer === 'push' ? 1 : answer === 'word' ? (d.lever.claim ? 0.7 : 0.4) : read(); if (answer !== 'coin' && live > 0.1 && live < 0.9 && D.use(d, 0, 'TESTER')) live = d.lever.live ? 1 : 0;
    if (live > 0.8 && answer !== 'push') D.use(d, 0, 'SURGE');
    end((answer === 'coin' ? rnd() < 0.5 : (1 - live) * 1.6 > live * d.rail) || !D.canPush(d, 0));
  }
  return d.winner === 0;
}
export const PLAYERS = [['push', 'dead'], ['coin', 'mix'], ['word', 'mix'], ['learn', 'dead'], ['learn', 'live'], ['learn', 'mix'], ['learn', 'read'], ['learn', 'cheat'], ['learn', 'recipe'], ['learn', 'adapt'], ['word', 'read'], ['eyes', 'mix'], ['eyes', 'read'], ['eyes', 'adapt']];
if (process.argv[1].endsWith('balance.mjs')) {
  const N = +process.argv[2] || 3000, pct = (x) => (100 * x).toFixed(0).padStart(3) + '%', head = PLAYERS.map((k) => k.join('/').padStart(13)).join(''); let rounds = 0;
  console.log('one table'.padEnd(10) + head);
  for (const w of [...RIVALS, ...BOSSES]) console.log(w.id.padEnd(10) + PLAYERS.map((k) => { let n = 0; for (let i = 0; i < N; i++) { const d = D.create({ floor: w.floor, rule: w.rule }), m = means(w); n += play(d, w.sign === 'pair' ? w : { ...w, mean: m[i % m.length] }, ...k); rounds += d.rounds; } return pct(n / N).padStart(13); }).join(''));
  console.log('rounds per duel', (rounds / N / 9 / PLAYERS.length).toFixed(1));
  for (const [name, o] of [['night', {}], ['bets', { bet: 1 }], ['hard', { hard: 1 }], ['daily', { day: 'x' }]]) { console.log(`\n${name}: chance to win each table, for those who get there, and the whole thing`); for (const k of PLAYERS) {
    const got = Array(8).fill(0); for (let i = 0; i < N; i++) { const run = R.create(o.day ? { day: 'x' + i } : o); while (run.step !== 'over') { if (run.step === 'reward') { R.take(run, rnd() * run.offer.length | 0); continue; } play(R.sit(run, Boolean(o.bet)), R.rival(run), ...k); R.settle(run); } got[run.at]++; }
    let c = N; const n = o.day ? 3 : 7, out = []; for (let i = 0; i < n; i++) { const left = c - got[i]; out.push(pct(c ? left / c : 0)); c = left; } console.log(k.join('/').padEnd(11), out.join(' '), ' all', pct(c / N));
  } }
}
