// The rules, the rivals and the run, without a page.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { ROOT } from './harness.mjs';
const require = createRequire(import.meta.url), Brain = require('../js/brain.js'), Duel = require('../js/duel.js'), Run = require('../js/run.js'), { RIVALS, BOSSES } = require('../js/rivals.js');
Brain.load((await readFile(path.join(ROOT, 'js/table.js'), 'utf8')).match(/"(.+)"/)[1]);
const at = (o, set) => Object.assign(Duel.create(o), set);
const shoot = (d, s, flip) => { Duel.send(d, s); return Duel.answer(d, flip); };

test('the current hits whoever the line points at after both turns', () => {
  assert.deepEqual(Brain.resolve(0b0011, 0, false, -1, 2), { mask: 0b0011, hitsOther: true, dmg: 2 });
  assert.equal(Brain.resolve(0b0011, 0, false, 0, 2).hitsOther, false, 'a found line turns back on the sender');
  assert.deepEqual(Brain.resolve(0b0011, 2, true, -1, 3), { mask: 0b0111, hitsOther: true, dmg: 2 }, 'a secret turn costs 1');
  assert.equal(Brain.resolve(0b0011, 0, true, 0, 2).hitsOther, true, 'two turns on one line cancel out');
});
test('with best play the opening is close to even', () => {
  const { HP, HOLD, START: { rail } } = Brain, m = 1;
  const v = Math.max(...[1, 2, 3].map((i) => 1 - Brain.value(15 ^ (m | 1 << i), -1, Math.min(5, rail + HOLD), HP, HP)), Brain.send(m, -1, rail, HP, HP, 1).val, Brain.send(m, -1, rail, HP, HP, 2).val);
  assert.ok(v > 0.4 && v < 0.6, `first player wins ${v}`);
});
test('a switch adds 3 to the rail, a send adds 1 and burns its line, and the same is true for side 1', () => {
  const d = at({}, { mask: 1, rail: 2 }); Duel.turn(d, 1); assert.deepEqual([d.mask, d.rail, d.turn], [3, 5, 1]);
  const r = shoot(d, { line: 2, L: 3 }, -1); assert.deepEqual([r.who, r.dealt, d.hp[0], d.rail, d.hot, d.turn], [0, 3, 4, 3, 2, 0]);
  assert.ok(!Duel.sendable(d, 0).includes(2));
});
test('KNOX keeps its warning and the calculator gives its real odds', () => {
  const knox = RIVALS.find((r) => r.warn), calc = RIVALS.find((r) => r.odds);
  for (let n = 0; n < 300; n++) { const m = n % 16, hot = n % 5 - 1, rail = 1 + n % 5; if (!Brain.canStrike(m, hot, rail)) continue; const a = Brain.act(m, hot, rail, 4, 4, knox, true); assert.ok(a.L === 3 && !a.secret && m >> a.line & 1 && a.line !== hot); }
  let back = 0; for (let n = 0; n < 1500; n++) if (!Brain.resolve(0b0111, 0, false, Brain.defend(0b0111, -1, 3, 7, 7, 2, 1, 0.6, calc, [0, 0, 0, 0]), 2).hitsOther) back++;
  assert.ok(Math.abs(back / 1500 - Brain.risk(0b0111, -1, 3, 7, 7, 2, 0, false)) < 0.06);
});
test('every rival speaks as often and as truly as rivals.js says, and never names a line that is out', () => {
  for (const r of [...RIVALS, ...BOSSES]) {
    let said = 0, honest = 0; const x = { ...Brain.PLAIN, out: 8 };
    for (let n = 0; n < 2000; n++) { const c = Brain.call(0, 1, r, 0.6, x); if (c >= 0) { assert.ok(c !== 1 && c !== 3); said++; if (c === 0) honest++; } }
    assert.ok(Math.abs(said / 2000 - r.talk) < 0.06, r.id); if (said) assert.ok(Math.abs(honest / said - (r.truth === 'mirror' ? 0.6 : r.truth)) < 0.1, r.id);
  }
});
test('the nine aids', () => {
  const kit = (id, set = {}, o = {}) => { const d = at({ ...o, bag: [[id], []] }, { mask: 0b0011, rail: 3, ...set }); return [d, Duel.use(d, 0, id)]; };
  let [d] = kit('GROUND'); assert.equal(d.rail, 1); [d] = kit('CHARGE'); assert.equal(d.rail, 5); [d] = kit('CELL', { hp: [4, 7] }); assert.equal(d.hp[0], 6);
  [d] = kit('BRIDGE'); assert.ok(d.turn === 0 && [0b0111, 0b1011].includes(d.mask));
  [d] = kit('SURGE'); assert.equal(shoot(d, { line: 0, L: 2 }, -1).dealt, 3); assert.equal(d.surge[0], 0);
  [d] = kit('FUSE'); let r = shoot(d, { line: 0, L: 2 }, 0); assert.ok(r.fused && d.hp[0] === 7 && !d.fuse[0]);
  [d] = kit('CUT'); assert.ok(d.cut === 2 || d.cut === 3); const c = d.cut; Duel.turn(d, 5 - c); assert.ok(d.cut === c && !Duel.sendable(d, 1).includes(c)); shoot(d, { line: 5 - c, L: 1 }, -1); assert.equal(d.cut, -1);
  [d] = kit('DECOY'); Duel.send(d, { line: 0, L: 1, claim: 1 }); assert.equal(Duel.rivalAnswers(d, RIVALS[5]), 1);
  d = at({ bag: [['SCAN'], []] }, { mask: 0b0011, rail: 3, turn: 1 }); Duel.send(d, { line: 2, L: 1 }); r = Duel.use(d, 0, 'SCAN'); assert.equal(r.line, 3); assert.equal(d.bag[0].length, 0); assert.equal(Duel.use(d, 0, 'SCAN'), null);
});
test('the six special lines work, and only for the player', () => {
  const lines = (l) => [l, null, null, null], mk = (l, set = {}) => at({ lines: lines(l) }, { mask: 0b0001, rail: 4, ...set });
  let d = mk('PROOF'); shoot(d, { line: 0, L: 1 }, -1); assert.equal(d.hot, -1);
  d = mk('HEAVY'); assert.equal(shoot(d, { line: 0, L: 2 }, -1).dealt, 3); d = mk('HEAVY'); assert.equal(shoot(d, { line: 0, L: 2 }, 0).dealt, 2, 'coming back it is not heavier');
  d = mk('SHIELD', { mask: 0, turn: 1 }); assert.equal(shoot(d, { line: 0, L: 2 }, -1).dealt, 1);
  d = mk('SPRING'); r2(shoot(d, { line: 0, L: 1 }, 0), 0); assert.equal(d.mask & 1, 1);
  d = mk('SIPHON', { hp: [5, 7] }); shoot(d, { line: 0, L: 2 }, -1); assert.equal(d.hp[0], 6);
  d = mk('RELAY', { mask: 0, rail: 1 }); assert.equal(Duel.turn(d, 0).length, 2);
  function r2(r, who) { assert.equal(r.who, who); }
});
test('each boss breaks its one rule and each table twist does what it says', () => {
  const who = (id) => BOSSES.find((b) => b.id === id);
  let d = at({ rule: 'LOCK' }, { mask: 0b1111, rail: 3, turn: 1 }); Duel.rivalActs(d, { ...who('WARDEN'), skill: 0, need: 0 }); if (d.phase === 'defend') Duel.answer(d, -1);
  assert.ok(d.lock >= 0 || d.phase === 'over'); assert.ok(!Duel.sendable(d, 0).includes(d.lock) && Duel.sendable(d, 0).length > 0); Duel.send(d, { line: Duel.sendable(d, 0)[0], L: 1 }); Duel.answer(d, -1); assert.equal(d.lock, -1);
  d = at({ rule: 'COPY', bag: [['FUSE'], []] }, {}); Duel.use(d, 0, 'FUSE'); Duel.turn(d, Duel.turnable(d, 0)[0]); Duel.rivalActs(d, who('MIMIC')); assert.ok(d.fuse[1]);
  d = Duel.create({ rule: 'HOTRAIL' }); assert.equal(d.rail, 5); shoot(d, { line: 0, L: 3 }, -1); assert.equal(d.rail, 3);
  assert.equal(Duel.create({ twist: 'HOT' }).rail, 5); d = at({ twist: 'SLOW' }, { mask: 1, rail: 2 }); Duel.turn(d, 1); assert.equal(d.rail, 3);
  d = at({ twist: 'OVER' }, { mask: 1 }); assert.equal(shoot(d, { line: 0, L: 1 }, -1).dealt, 2);
  d = Duel.create({ twist: 'DEAD' }); assert.equal(Duel.sendable(d, 0).length, 3); assert.ok(!Duel.turnable(d, 0).includes(d.dead));
});
test('thousands of random moves never break a duel', () => {
  const pick = (a) => a[Math.random() * a.length | 0], all = [...RIVALS, ...BOSSES];
  for (let n = 0; n < 400; n++) {
    const who = all[n % 9]; let d = Duel.create({ rule: who.rule, twist: who.boss ? '' : ['', ...Duel.TWISTS][n % 5], bag: [Duel.ITEMS.slice().sort(() => Math.random() - 0.5), []], lines: [0, 1, 2, 3].map(() => pick([null, ...Duel.LINES])) }), turns = 0;
    while (d.phase !== 'over') {
      d = JSON.parse(JSON.stringify(d)); assert.ok(++turns < 1500, 'it ends');
      for (const id of d.bag[0].slice()) if (Math.random() < 0.2) Duel.use(d, 0, id);
      assert.ok(d.rail >= 1 && d.rail <= 5 && d.mask >= 0 && d.mask < 16 && d.hp.every((h, s) => h >= 0 && h <= d.max[s]));
      if (d.phase === 'defend') { Duel.answer(d, pick([-1, ...[0, 1, 2, 3].filter((i) => Duel.canAnswer(d, i))])); continue; }
      if (d.turn) { Duel.rivalActs(d, who); if (d.sent) { assert.ok(!Duel.blocked(d, d.sent.line)); assert.ok(d.sent.L <= d.rail); } continue; }
      const t = Duel.turnable(d, 0); if (t.length && Math.random() < 0.4) { Duel.turn(d, pick(t)); continue; }
      const s = Duel.sendable(d, 0); assert.ok(s.length); const L = 1 + Math.random() * Math.min(3, d.rail) | 0; Duel.send(d, { line: pick(s), L, secret: L > 1 && Math.random() < 0.4, claim: pick([-1, ...s]) });
      const f = Duel.rivalAnswers(d, who); assert.ok(f === -1 || Duel.canAnswer(d, f), `${who.id} turned ${f}`); Duel.answer(d, f);
    }
  }
});
test('a run is the same for everyone with the same seed, and it carries lives, aids and lines', () => {
  const sweep = (run) => { const seen = []; while (run.step !== 'over') { if (run.step === 'reward') { seen.push(run.offer); Run.take(run, 0, run.lines.indexOf(null)); } else { seen.push(run.paths); const d = Run.sit(run, 0); d.phase = 'over'; d.winner = 0; d.hp = [3, 0]; Run.settle(run); } run = JSON.parse(JSON.stringify(run)); } return [seen, run]; };
  const [a, ra] = sweep(Run.create({ day: '2026-12-24' })), [b] = sweep(Run.create({ day: '2026-12-24' })), [c] = sweep(Run.create({ day: '2026-12-25' }));
  assert.deepEqual(a, b); assert.notDeepEqual(a, c); assert.equal(ra.beat.length, 4);
  for (let seed = 0; seed < 200; seed++) { const [s, r] = sweep(Run.create({ seed })); assert.deepEqual([2, 5, 8].map((i) => r.beat[i]), ['WARDEN', 'MIMIC', 'OVERSEER']); assert.ok(r.bag.length <= Run.BAG && r.over === 'won'); assert.ok(s.every((x) => x.length >= 1 && x.length <= 3)); assert.ok(r.beat.every((id, i) => id !== r.beat[i - 1])); }
});
test('rivals learn how you call: a liar stops being believed, and the climb carries that to the next table', () => {
  const who = { ...RIVALS[0], skill: 0 }, turned = (trust, claim) => { let n = 0; for (let k = 0; k < 400; k++) if (Brain.defend(0b0011, -1, 1, 7, 7, 1, claim, trust, who, [0, 0, 0, 0]) === claim) n++; return n / 400; };
  assert.ok(turned(0.8, 1) > 0.95 && turned(0.2, 1) < 0.05); assert.equal(Brain.defend(0b0001, -1, 1, 7, 7, 1, 0, 0, who, [0, 0, 0, 0]), 0, 'the only line that can hit is still turned');
  const run = Run.create({ seed: 1 }), d = Run.sit(run, 0); assert.equal(Duel.repute(d), 0);
  for (let k = 0; k < 3; k++) { Object.assign(d, { mask: 0b1111, rail: 5, turn: 0, hot: -1, hp: [7, 7] }); shoot(d, { line: 0, L: 1, claim: 1 }, 1); } assert.equal(Duel.repute(d), -1);
  Object.assign(d, { phase: 'over', winner: 0 }); Run.settle(run); Run.take(run, 0, 0); assert.equal(Duel.repute(Run.sit(JSON.parse(JSON.stringify(run)), 0)), -1);
  for (let k = 0; k < 6; k++) { Object.assign(d, { phase: 'choose', mask: 0b1111, rail: 5, turn: 0, hot: -1, hp: [7, 7] }); shoot(d, { line: 0, L: 1, claim: 0 }, 1); } assert.equal(Duel.repute(d), 1, 'a reputation can turn');
});
test('a reward can always be taken, also with a full panel, a full bag and all lives', () => {
  for (let seed = 0; seed < 500; seed++) for (const at of [4, 5, 6, 7]) {
    const run = Object.assign(Run.create({ seed }), { at, lines: ['PROOF', 'HEAVY', 'SPRING', 'SIPHON'], bag: ['SCAN', 'FUSE', 'GROUND', 'CELL'] });
    assert.ok(Run.offer(run).some((o) => o.kind === 'max'));
  }
});
