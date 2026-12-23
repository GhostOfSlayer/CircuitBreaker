// The rules, the lamps and the night, without a browser.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { play } from '../tools/balance.mjs';
const require = createRequire(import.meta.url), D = require('../js/duel.js'), Run = require('../js/run.js'), { RIVALS, BOSSES, rivalById } = require('../js/rivals.js');
const at = (o = {}, live = true, claim = true) => { const { set, ...c } = o, d = D.create({ seed: 1, ...c }); Object.assign(d, set); D.hide(d, live, claim); return d; };

test('a live lever takes as many lives as the rail shows from whoever pulls, and the rail falls', () => {
  let d = at({ set: { rail: 3 } }), r = D.pull(d, true); assert.deepEqual([d.hp, d.rail, r.who, d.turn, d.phase], [[2, 5], 1, 0, 0, 'hide']);
  d = at({ set: { rail: 3 } }); D.pull(d, false); assert.deepEqual(d.hp, [5, 2]);
  d = at({ set: { rail: 5 } }); D.pull(d, false); assert.deepEqual([d.phase, d.winner], ['over', 0]);
});
test('a dead lever raises the rail and gives an aid to whoever pulled', () => {
  let d = at({}, false); D.pull(d, true); assert.deepEqual([d.hp, d.rail, d.bag[0].length, d.bag[1].length], [[5, 5], 2, 1, 0]);
  d = at({ set: { rail: 5 } }, false); D.pull(d, false); assert.deepEqual([d.rail, d.bag[0].length, d.bag[1].length], [5, 0, 1]);
});
test('a wrong "You pull" costs a life, on either side, and no blind habit wins', () => {
  let d = at({}, false), r = D.pull(d, false); assert.deepEqual([d.hp, r.wrong, r.who], [[4, 5], true, 1]); D.hide(d, false, true); D.pull(d, false); assert.deepEqual(d.hp, [4, 4]);
  d = at({ set: { hp: [1, 5] } }, false); D.pull(d, false); assert.deepEqual([d.phase, d.winner], ['over', 1]); d = at({ perks: ['SPARE'], set: { hp: [1, 5] } }, false); assert.ok(D.pull(d, false).spared); assert.equal(d.hp[0], 1);
  for (const w of [...RIVALS, ...BOSSES]) { let n = 0; for (let i = 0; i < 700; i++) n += play(D.create({ floor: w.floor, rule: w.rule }), w, 'trick'); assert.ok(n / 700 < 0.55, `${w.id} ${n / 700}`); }
});
test('a lamp stops putting current in for someone who always says "You pull"', () => {
  const live = (row) => { let n = 0; for (let i = 0; i < 4000; i++) { const d = D.create(); d.row = row; D.rivalHides(d, rivalById('DIM')); n += d.lever.live; } return n / 4000; }; assert.ok(live(2) > 0.48 && live(3) < 0.22); assert.ok(live(undefined) > 0.48, 'an older save');
  const d = at(); D.pull(d, false); D.hide(d, true, true); D.pull(d, false); assert.equal(d.row, 1, 'only your own answers count'); D.hide(d, false, true); D.pull(d, true); assert.equal(d.row, 0);
});
test('the six aids', () => {
  const w = (id, o = {}, live) => { const d = at({ bag: [[id], []], ...o }, live); assert.ok(D.use(d, 0, id)); assert.equal(d.bag[0].length, 0); return d; };
  assert.equal(w('SURGE').rail, 3); assert.equal(w('GROUND', { set: { rail: 4 } }).rail, 1); assert.equal(w('CELL', { set: { hp: [2, 5] } }).hp[0], 3);
  let d = w('FUSE', { set: { rail: 4 } }); assert.ok(D.pull(d, true).fused); assert.deepEqual([d.hp[0], d.fuse[0]], [5, false]);
  d = w('MIRROR', { set: { rail: 2 } }); D.pull(d, true); assert.deepEqual(d.hp, [3, 3]);
  d = D.create({ turn: 0, bag: [['TESTER', 'CELL'], []] }); assert.equal(D.use(d, 0, 'TESTER'), false, 'only when answering'); assert.equal(D.use(d, 0, 'CELL'), false, 'not when whole');
});
test('what you keep and what the bosses do', () => {
  let d = at({ perks: ['OVERLOAD'], set: { rail: 3 } }); D.pull(d, false); assert.equal(d.hp[1], 1);
  d = at({ perks: ['SPARE'], set: { rail: 5 } }); assert.ok(D.pull(d, true).spared); assert.equal(d.hp[0], 1);
  d = at({ rule: 'BARS' }, false); D.pull(d, false); D.hide(d, false, true); D.pull(d, true); D.hide(d, true, true); assert.equal(D.canPush(d, 0), false); D.pull(d, true); D.hide(d, true, true); D.pull(d, true); D.hide(d, true, true); assert.ok(D.canPush(d, 0));
  d = at({ floor: 3 }); D.pull(d, false); assert.equal(d.rail, 3);
});
test('every lamp lies and gives itself away as often as rivals.js says', () => {
  for (const w of [...RIVALS, ...BOSSES]) {
    let lies = 0, cause = 0, hit = 0, slip = 0; const N = 9000;
    for (let i = 0; i < N; i++) { const d = D.create(); d.lied = i % 2 === 0; d.liar = i % 2; D.rivalHides(d, w); const l = d.lever, lie = l.live !== l.claim; lies += lie;
      if (w.sign === 'pair') { assert.equal(lie, d.liar === 0); continue; } const c = w.sign === 'copy' ? d.lied : w.sign === 'honest' ? !lie : w.sign === 'live' ? l.live : lie, on = w.sign === 'copy' ? lie : w.sign === 'number' ? l.number % 2 === 1 : l.sign; if (c) { cause++; hit += on; } else slip += on; }
    if (w.sign === 'pair') continue; const near = (a, b, what) => assert.ok(Math.abs(a - b) < 0.04, `${w.id} ${what} ${a} ${b}`); near(hit / cause, w.hit, 'hit'); near(slip / (N - cause), w.slip, 'slip'); if (w.sign !== 'copy') near(lies / N, w.lie, 'lie');
  }
});
test('reading the lamps is what wins', () => {
  for (const w of [...RIVALS, ...BOSSES]) { const rate = (k) => { let n = 0; for (let i = 0; i < 700; i++) n += play(D.create({ floor: w.floor, rule: w.rule }), w, k); return n / 700; }; const coin = rate('coin'), eyes = rate('eyes'); assert.ok(eyes > 0.62 && eyes > coin + 0.25, `${w.id} ${coin} ${eyes}`); }
});
test('thousands of duels end, and two phones with one seed agree', () => {
  for (let i = 0; i < 1500; i++) {
    const seed = i * 977, a = D.create({ seed, turn: i % 2 }), b = D.create({ seed, turn: i % 2 }); let n = 0;
    while (a.phase !== 'over') { assert.ok(++n < 400); const live = Math.random() < 0.4, self = Math.random() < 0.5; for (const d of [a, b]) { D.hide(d, live, true); D.pull(d, self); } const s = D.actor(a), id = a.bag[s][0]; if (id && Math.random() < 0.5) assert.equal(D.use(a, s, id), D.use(b, s, id)); assert.ok(a.rail >= 1 && a.rail <= 5 && a.bag.every((x) => x.length <= D.BAG)); }
    assert.deepEqual(a, b);
  }
});
test('whatever you keep, every reward can be taken, and it is in the bag even when that is full', () => {
  for (let seed = 0; seed < 300; seed++) { const run = Run.create({ seed }); for (let i = 0; i < 6; i++) { const d = Run.sit(run); d.phase = 'over'; d.winner = 0; Run.settle(run); assert.ok(run.offer.length && run.offer.every(Boolean)); Run.take(run, run.offer[0] === 'BODY' && run.offer.length > 1 ? 1 : 0); } }
  const run = Run.create(); run.perks = ['LENS', 'FUSED']; run.bag = ['CELL', 'CELL', 'CELL', 'CELL']; assert.deepEqual(Run.sit(run).bag[0], ['TESTER', 'FUSE', 'CELL', 'CELL']);
});
test('a night is the same for one seed, never repeats a lamp, and the pot doubles', () => {
  const sweep = (run) => { const ids = []; while (run.step !== 'over') { if (run.step === 'reward') Run.take(run, 0); else { ids.push(run.id); const d = Run.sit(run); d.phase = 'over'; d.winner = 0; Run.settle(run); } run = JSON.parse(JSON.stringify(run)); } return [ids, run]; };
  for (let seed = 0; seed < 300; seed++) { const [ids, r] = sweep(Run.create({ seed })); assert.deepEqual([ids[0], ids[2], ids[4], ids[6]], ['DIM', 'CAGE', 'TWIN', 'ARC']); assert.equal(new Set(ids).size, 7); assert.deepEqual([r.over, Run.score(r)], ['won', 12800]); assert.deepEqual(sweep(Run.create({ seed }))[0], ids); ids.forEach((id) => assert.ok(rivalById(id))); }
  assert.deepEqual([1, 2, 7].map(Run.pot), [100, 200, 6400]); assert.deepEqual(sweep(Run.create({ day: '2027-01-01' }))[0], sweep(Run.create({ day: '2027-01-01' }))[0]);
});
