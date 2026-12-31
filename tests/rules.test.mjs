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
test('a dead lever raises the rail and gives an aid to whoever pulled, and pulling it rightly costs the hider a life', () => {
  let d = at({}, false); D.pull(d, true); assert.deepEqual([d.hp, d.rail, d.bag[0].length, d.bag[1].length], [[5, 4], 2, 1, 0]); D.hide(d, false, true); const r = D.pull(d, true); assert.deepEqual([d.hp, r.caught, r.wrong], [[4, 4], true, false], 'and yours, when a lamp reads you');
  d = at({ set: { rail: 5 } }, false); D.pull(d, false); assert.deepEqual([d.rail, d.bag[0].length, d.bag[1].length], [5, 0, 1]);
});
test('a wrong "You pull" costs a life, on either side, and no blind habit wins', () => {
  let d = at({}, false), r = D.pull(d, false); assert.deepEqual([d.hp, r.wrong, r.who], [[4, 5], true, 1]); D.hide(d, false, true); D.pull(d, false); assert.deepEqual(d.hp, [4, 4]);
  d = at({ set: { hp: [1, 5] } }, false); D.pull(d, false); assert.deepEqual([d.phase, d.winner], ['over', 1]); d = at({ perks: ['SPARE'], set: { hp: [1, 5] } }, false); assert.ok(D.pull(d, false).spared); assert.equal(d.hp[0], 1);
  for (const w of [...RIVALS, ...BOSSES]) { let n = 0; for (let i = 0; i < 700; i++) n += play(D.create({ floor: w.floor, rule: w.rule }), w, 'push', 'dead'); assert.ok(n / 700 < 0.55, `${w.id} ${n / 700}`); }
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
  d = at({ rule: 'BARS', hp: [9, 9] }, false); D.pull(d, false); D.hide(d, false, true); D.pull(d, true); D.hide(d, true, true); assert.equal(D.canPush(d, 0), false); D.pull(d, true); D.hide(d, true, true); D.pull(d, true); D.hide(d, true, true); assert.ok(D.canPush(d, 0));
  d = at({ floor: 3 }); D.pull(d, false); assert.equal(d.rail, 3);
});
test('every lamp lies and gives itself away as often as rivals.js says', () => {
  for (const w of [...RIVALS, ...BOSSES].flatMap((w) => w.sign === 'pair' ? [w] : (w.sign === 'copy' || w.sign === 'number' ? ['lie', 'truth'] : ['lie', 'truth', 'live']).map((mean) => ({ ...w, mean })))) {
    let lies = 0, cause = 0, hit = 0, slip = 0; const N = 9000;
    for (let i = 0; i < N; i++) { const d = D.create(); d.seen[1] = 2; d.lied = i % 2 === 0; d.liar = i % 2; D.rivalHides(d, w); const l = d.lever, lie = l.live !== l.claim; lies += lie;
      if (w.sign === 'pair') { assert.equal(lie, d.liar === 0); continue; } const c = w.sign === 'copy' ? d.lied === (w.mean === 'lie') : w.mean === 'truth' ? !lie : w.mean === 'live' ? l.live : lie, on = w.sign === 'copy' ? lie : w.sign === 'number' ? l.number % 2 === 1 : l.sign; if (c) { cause++; hit += on; } else slip += on; }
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
test('a night is the same for one seed, never repeats a lamp, and the pot grows', () => {
  const sweep = (run) => { const ids = []; while (run.step !== 'over') { if (run.step === 'reward') Run.take(run, 0); else { ids.push(run.id); const d = Run.sit(run); d.phase = 'over'; d.winner = 0; Run.settle(run); } run = JSON.parse(JSON.stringify(run)); } return [ids, run]; };
  for (let seed = 0; seed < 300; seed++) { const [ids, r] = sweep(Run.create({ seed })); assert.deepEqual([ids[0], ids[2], ids[4], ids[6]], ['DIM', 'CAGE', 'TWIN', 'ARC']); assert.equal(new Set(ids).size, 7); assert.deepEqual([r.over, Run.score(r)], ['won', 12800]); assert.deepEqual(sweep(Run.create({ seed }))[0], ids); ids.forEach((id) => assert.ok(rivalById(id))); }
  assert.deepEqual([1, 2, 7].map(Run.pot), [1600, 2900, 12800]); assert.deepEqual(sweep(Run.create({ day: '2027-01-01' }))[0], sweep(Run.create({ day: '2027-01-01' }))[0]);
});
test('hiding is a real choice: over a whole night neither "never current" nor "always current" beats mixing them', () => {
  const night = (hides, answer) => { let n = 0; for (let i = 0; i < 1500; i++) { const run = Run.create({ seed: i }); while (run.step !== 'over') { if (run.step === 'reward') Run.take(run, 0); else { play(Run.sit(run), Run.rival(run), answer, hides); Run.settle(run); } } n += run.over === 'won'; } return n / 1500; };
  for (const answer of ['learn', 'eyes']) { const mix = night('mix', answer), dead = night('dead', answer), live = night('live', answer); assert.ok(mix > dead + 0.08 && mix > live + 0.08, `${answer} ${mix} ${dead} ${live}`); }
});
test('every night deals new signs, the same for one seed; the first night keeps those the first table teaches', () => {
  const seen = {}; for (let seed = 0; seed < 400; seed++) { const s = Run.deal(seed); assert.deepEqual(s, Run.deal(seed)); assert.notEqual(s.VERA[0], 'smile', 'her calm face smiles'); for (const id in s) (seen[id] = seen[id] || new Set()).add(s[id].join()); }
  assert.ok(seen.DIM.size === 12 && seen.VERA.size === 9 && seen.GLINT.size === 2 && seen.NIXIE.size === 2 && seen.ARC.size === 3);
  const first = Run.rival(Run.create({ first: true })); assert.deepEqual([first.sign, first.mean], ['flicker', 'lie']); assert.deepEqual(Run.create({ day: '2027-01-01', own: ['BAIT'] }).own, [], 'the Daily is the same for everyone');
});
test('what the shop sells', () => {
  let d = at({ perks: ['BAIT'], turn: 0 }, true, false); D.pull(d, true); assert.equal(d.hp[1], 2); d = at({ perks: ['BAIT'], turn: 0 }, true, true); D.pull(d, true); assert.equal(d.hp[1], 4, 'only after a lie'); d = at({ perks: ['BAIT'] }, true, false); D.pull(d, false); assert.equal(d.hp[1], 4, 'only your own lie');
  d = at({ perks: ['HONOR'], turn: 0, set: { hp: [3, 5] } }, false, false); assert.ok(D.pull(d, false).healed); assert.deepEqual(d.hp, [5, 4]); d = at({ perks: ['HONOR'], turn: 0, set: { hp: [3, 5] } }, false, true); assert.ok(!D.pull(d, false).healed);
  d = at({ perks: ['DARE'], set: { rail: 2 } }, false); D.pull(d, true); assert.equal(d.hp[1], 3); d = at({ perks: ['BAIT'], turn: 0 }, false, true); D.pull(d, false); assert.equal(d.hp[1], 2, 'a dead lever passed off as live');
  for (let seed = 0; seed < 200; seed++) { const run = Run.create({ seed, own: ['WHISPER'] }); let s = Run.sit(run); s.phase = 'over'; s.winner = 0; Run.settle(run); assert.equal(run.offer[0], 'WHISPER'); Run.take(run, 0); while (run.step !== 'over') { if (run.step === 'reward') { Run.take(run, 0); continue; } s = Run.sit(run); const w = Run.rival(run); if (w.sign === 'pair') assert.equal(s.hint, s.liar ? 'left' : 'right'); else assert.equal(s.hint === w.mean, w.sign === 'copy' || w.sign === 'number'); s.phase = 'over'; s.winner = 0; Run.settle(run); } }
});
test('a lamp shows its sign by its second lever, and the first two times it is never wrong', () => {
  for (const w of [...RIVALS, ...BOSSES].filter((x) => !['pair', 'copy', 'number'].includes(x.sign))) for (const mean of ['lie', 'truth', 'live']) for (let i = 0; i < 300; i++) {
    const d = D.create({ hp: [99, 99] }); let shown = 0; for (let k = 0; k < 2; k++) { D.rivalHides(d, { ...w, mean }); const l = d.lever, lie = l.live !== l.claim; assert.equal(l.sign, mean === 'live' ? l.live : mean === 'lie' ? lie : !lie); shown += l.sign; D.pull(d, true); D.hide(d, false, false); D.pull(d, true); } assert.ok(shown, `${w.id} ${mean}`);
  }
});
test('TWIN mostly trembles when it swaps, and only then', () => {
  let swaps = 0, told = 0; const N = 6000; for (let seed = 0; seed < N; seed++) { const d = D.create({ rule: 'PAIR', seed: seed * 7919 }), was = d.liar; D.hide(d, true, true); const r = D.pull(d, true), swap = d.liar !== was; swaps += swap; told += r.twitch === swap; }
  assert.ok(Math.abs(swaps / N - 0.5) < 0.03 && Math.abs(told / N - D.TWITCH) < 0.03, `${swaps / N} ${told / N}`);
});
test('leaving is right for a player who does not read the signs, staying for one who does', () => {
  const N = 2500, coins = (answer, stop) => { let c = 0; for (let i = 0; i < N; i++) { const run = Run.create({ seed: i * 31 }); while (run.step !== 'over') { if (run.step === 'reward') { if (run.at >= stop) Run.leave(run); else Run.take(run, 0); } else { play(Run.sit(run), Run.rival(run), answer); Run.settle(run); } } c += Run.score(run); } return c / N; };
  assert.ok(coins('word', 2) > coins('word', 9) * 1.3); assert.ok(coins('learn', 9) > coins('learn', 2) * 1.3);
});
test('a lamp shows how much it believes you, and acts on it', () => {
  const mood = (w, words) => { const d = D.create({ hp: [99, 99], turn: 0 }); for (const lie of words) { D.hide(d, false, lie); D.pull(d, true); d.turn = 0; } return D.mood(d, w); }, dim = rivalById('DIM'), vera = rivalById('VERA');
  assert.deepEqual([mood(dim, []), mood(dim, [true]), mood(dim, [true, true]), mood(dim, [true, true, false, false])], [0, 1, 2, 0]); assert.deepEqual([mood(vera, []), mood(vera, [false, false, false])], [2, 0], 'trust can be earned');
  assert.equal(D.mood({ ...D.create(), word: undefined, seen: [4, 0], lies: [4, 0] }, dim), 2, 'a duel saved before 19.6');
  for (const w of [...RIVALS, ...BOSSES]) { const seen = [0, 0, 0], did = [0, 0, 0]; for (let i = 0; i < 1500; i++) { const d = D.create({ hp: [9, 9], floor: w.floor, turn: 0 }); d.word = [[3, 0], [1, 1], [0, 3]][i % 3]; const m = D.mood(d, w), claim = i % 2 === 0; D.hide(d, true, claim); seen[m]++; did[m] += D.rivalPulls(d, w) === !claim; } assert.ok(did[0] / seen[0] > 0.8 && did[2] / seen[2] < 0.2, `${w.id} ${did} ${seen}`); }
});
test('the lamps of a Daily make the same moves for everyone who plays the same way', () => {
  const run = (day) => { const r = Run.create({ day }), log = []; while (r.step !== 'over') { if (r.step === 'reward') { Run.take(r, 0); continue; } const d = Run.sit(r), w = Run.rival(r); while (d.phase !== 'over') { const a = D.actor(d); if (a === 1) { delete d.known; const luck = D.luck(d, 1); for (let id; (id = D.rivalAid(d, w, luck));) { D.use(d, 1, id); log.push(id); } } if (d.phase === 'hide') { if (a) D.rivalHides(d, w, D.luck(d, 0)); else D.hide(d, d.rounds % 3 === 0, d.rounds % 4 < 2); log.push({ ...d.lever }); } else { const self = a ? D.rivalPulls(d, w, D.luck(d, 2)) : d.rounds % 2 === 0 || !D.canPush(d, 0); D.pull(d, self); log.push(self); } } Run.settle(r); } return log; };
  const logs = new Set(); for (let i = 1; i < 29; i++) { const day = `2027-02-${String(i).padStart(2, '0')}`; assert.deepEqual(run(day), run(day)); logs.add(JSON.stringify(run(day))); } assert.ok(logs.size > 25, 'and another day is another game');
  let live = 0; for (let i = 0; i < 4000; i++) { const d = D.create({ seed: i * 7919 }); d.rounds = i % 9; live += D.luck(d, 0)() < 0.5; } assert.ok(Math.abs(live / 4000 - 0.5) < 0.04);
});
test('every lamp has three things to say, every sign a hint and a meaning', () => {
  for (const w of [...RIVALS, ...BOSSES]) { assert.equal(w.mood.length, 3); assert.equal(w.tale.length, 3); for (const x of [...w.mood, ...w.tale]) assert.ok(x.length === 2 && x[0] && x[1]); }
  assert.equal(Run.rival(Run.create({ hard: 1 })).blind, true); assert.equal(Run.rival(Run.create()).blind, undefined);
});
test('as ARC your light trembles when you lie, and showing the opposite costs a hold', () => {
  const d = D.create({ hp: [12, 9], turn: 0, floor: 3, light: { hold: 1 } }), w = rivalById('DIM'); assert.deepEqual([D.mood(d, w, 0), D.mood(d, w, 1)], [0, 2], 'at first everyone believes the calm light and not the trembling one');
  assert.ok(D.show(d, true, false, 0)); assert.equal(d.light.hold, 0); assert.deepEqual([d.lever.live, d.lever.claim], [true, false]); D.pull(d, true); assert.equal(d.hp[1], 6); assert.ok(D.mood(d, w, 0) > 0, 'a calm lie is remembered'); assert.equal(D.mood(d, w, 1), 2, 'but only for the calm light');
  d.turn = 0; assert.equal(D.show(d, true, false, 0), false, 'nothing left to spend'); assert.ok(D.show(d, true, false, 1)); assert.equal(d.light.hold, 1);
  assert.equal(D.create().light, undefined);
});
test("ARC's night: one set of lives, the city pays for more, NYX comes last, and reading and hiding are what win", () => {
  const night = (seed, how) => { const run = Run.create({ arc: true, ...(seed === undefined ? {} : { seed }) }); while (run.step !== 'over') { if (run.step === 'reward') { const hp = run.hp, city = run.city, low = run.at === 4, i = low ? run.offer.indexOf('DARK') : run.hp <= 5 && city ? 0 : 1; assert.equal(run.offer.includes('DARK'), low); const p = run.offer[i]; Run.take(run, i); if (low) assert.deepEqual([run.hp, run.city], [hp, city - 1]); if (p === 'DRAIN') assert.deepEqual([run.hp, run.city], [Math.min(12, hp + 4), city - 1]); continue; } const at = run.hp, d = Run.sit(run); assert.deepEqual([d.hp[0], d.max[0], d.rail], [at, 12, 3]); if (how) play(d, Run.rival(run), ...how); else { d.phase = 'over'; d.winner = 0; } Run.settle(run); } return run; };
  for (let s = 0; s < 200; s++) { const r = night(s); assert.equal(r.over, 'won'); assert.equal(new Set(r.beat).size, 7); assert.deepEqual([r.beat[0], r.beat[6]], ['DIM', 'NYX']); }
  const rate = (how) => { let n = 0; for (let i = 0; i < 500; i++) n += night(undefined, how).over === 'won'; return n / 500; }; const good = rate(['learn', 'arc']); assert.ok(good > 0.3 && good < 0.7, `${good}`); assert.ok(rate(['learn', 'arcnat']) < 0.1); assert.ok(rate(['coin', 'arcmix']) < 0.05);
});
test('each lamp reads ARC in its own way, and most dare not pull after live levers in a row', () => {
  const at = (id, set = {}) => { const d = D.create({ hp: [12, 12], turn: 0, floor: 3, light: { hold: 4 } }); Object.assign(d.light, set.light); return Object.assign(d, { ...set, light: d.light }); }, m = (id, set) => [0, 1].map((k) => D.mood(at(id, set), rivalById(id), k));
  assert.deepEqual([m('DIM'), m('FLICK'), m('NIXIE'), m('NIXIE', { seen: [1, 0] }), m('GLINT')], [[0, 2], [2, 0], [0, 2], [2, 0], [1, 1]]); assert.deepEqual(m('AMPER', { word: [0, 4] }), [2, 2]); assert.deepEqual(m('AMPER', { word: [4, 0] }), [0, 0], 'only the word counts');
  assert.deepEqual(m('VERA', { light: { last: 0 } }), [2, 2]); assert.deepEqual(m('GLINT', { light: { was: [1, 0] } }), [2, 0]);
  for (const [id, n] of [['DIM', 1], ['FLICK', 0], ['VERA', 2], ['NYX', 2]]) { const d = at(id), w = rivalById(id); d.hp = [99, 99]; for (let k = 1; k < 4; k++) { d.turn = 0; d.light.hold = 4; D.show(d, true, true, 0); D.pull(d, true); assert.equal(D.wary(d, w), Boolean(n) && k >= n, `${id} ${k}`); } let pulls = 0; for (let i = 0; i < 400; i++) { const e = structuredClone(d); e.turn = 0; D.show(e, true, false, 0); pulls += D.rivalPulls(e, w); } if (n) assert.ok(pulls < 100, `${id} ${pulls}`); d.turn = 0; D.show(d, false, false, 0); D.pull(d, true); assert.equal(D.wary(d, w), false); }
  assert.equal(D.wary(D.create(), rivalById('DIM')), false, 'only when you are ARC');
  const run = Run.create({ arc: true }); Object.assign(run, { step: 'reward', at: 4, hp: 9, offer: ['GIVE', 'DARK'], beat: ['DIM', 'FLICK', 'AMPER', 'VERA'] }); Run.take(run, 0); assert.deepEqual([run.hp, run.city], [6, 7]);
});

const nights = (hides, N, answer = 'learn') => { let n = 0; for (let i = 0; i < N; i++) { const run = Run.create(); while (run.step !== 'over') { if (run.step === 'reward') Run.take(run, Math.random() * run.offer.length | 0); else { play(Run.sit(run), Run.rival(run), answer, hides); Run.settle(run); } } n += run.over === 'won'; } return n / N; };
test('no fixed recipe carries a night: whoever adapts wins at least 15 in 100 more, and between 50 and 70 in all', () => {
  const good = nights('adapt', 8000), known = nights('recipe', 3000), acts = [[true, false], [true, true], [false, false], [false, true]]; assert.ok(good >= 0.5 && good <= 0.7, `adapts ${good}`); assert.ok(known <= good - 0.15, `the recipe ${known}, adapts ${good}`);
  for (const a of acts) for (const b of acts) for (const c of acts) { const p = nights([a, b, c], 400); assert.ok(p <= good - 0.15, `${JSON.stringify([a, b, c])} ${p}, adapts ${good}`); }
});
test('a lamp catches what you repeat, tells it before you choose, acts on it, and forgets when you change', () => {
  const vera = rivalById('VERA'), flick = rivalById('FLICK'), seen = (...did) => Object.assign(D.create({ hp: [99, 99], turn: 0 }), { did });
  assert.equal(D.expects(seen([2, 1]), vera), null, 'once is not a habit for her'); assert.deepEqual(D.expects(seen([2, 1], [2, 1]), vera), { live: true, heard: false }); assert.deepEqual(D.expects(seen([2, 0, 1], [2, 0]), vera), { live: false, heard: true }); assert.equal(D.expects(seen([2, 1], [2, 0]), vera), null); assert.equal(D.expects(seen([0, 1], [0, 1]), vera), null, 'only what you did when trusted as much as now');
  const d = seen([0, 1]); d.word = [3, 0]; assert.deepEqual(D.expects(d, flick), { live: true, heard: false }, 'for him once is enough to bet on');
  for (const w of [...RIVALS, ...BOSSES]) for (const live of [0, 1]) for (const m of [0, 2]) { let as = 0; for (let i = 0; i < 1200; i++) { const e = seen([m, live], [m, live], [m, live]); e.word = m ? [0, 3] : [3, 0]; assert.equal(D.expects(e, w).live, Boolean(live)); D.hide(e, true, i % 2 === 0, { felt: m }); as += D.rivalPulls(e, w) === !live; } assert.ok(Math.abs(as / 1200 - w.habit[1]) < 0.05, `${w.id} ${as / 1200}`); }
  const e = D.create({ hp: [99, 99], turn: 0 }); for (const live of [true, true, false]) { D.hide(e, live, live, { felt: 0 }); D.pull(e, true); e.turn = 0; } D.hide(e, true, true, { felt: 1 }); D.pull(e, true); assert.deepEqual(e.did, [[0, 1], [0, 1], [0, 0]]); assert.equal(D.expects(Object.assign(e, { word: [3, 0] }), rivalById('DIM')), null);
  assert.equal(D.expects(Object.assign(D.create({ light: { hold: 2 } }), { did: [[0, 1], [0, 1], [0, 1]] }), rivalById('DIM')), null, "not in ARC's night"); assert.equal(D.expects(D.create(), vera), null, 'a duel saved before 20');
  for (const w of [...RIVALS, ...BOSSES]) { assert.equal(w.caught.length, 2); for (const x of w.caught) assert.ok(x[0] && x[1]); }
});
test('the lamps of one night tell each other what you do', () => {
  const run = Run.create({ seed: 4 }), d = Run.sit(run); d.did = [[0, 1], [0, 1], [0, 1]]; d.phase = 'over'; d.winner = 0; Run.settle(run); Run.take(run, 0); assert.deepEqual(Run.sit(run).did, [[0, 1, 1], [0, 1, 1], [0, 1, 1]]); assert.equal(Run.create({ seed: 4 }).did, undefined, 'a new night starts clean');
});
