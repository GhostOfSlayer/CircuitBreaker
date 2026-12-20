// Shell loading odds: how dealRound() builds the chamber and what the rival is told.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);

// Deals `n` rounds in place on a live match and returns a summary of each.
const DEAL_MANY = (T, { n, stage = 'STD', twist = null, seed = 12345 }) => {
  const cb = T.cb;
  T.start('VEX_CAUTIOUS');
  const G = cb.G;
  G.stage = stage; G.twist = twist;
  G.chamberRng = cb.makeRng(seed);
  const out = [];
  for (let i = 0; i < n; i++) {
    G.p1.items = []; G.p2.items = [];
    cb.tasks.length = 0;
    cb.dealRound();
    const live = G.chamber.filter((s) => s === 'LIVE').length;
    out.push({ len: G.chamber.length, live, intel: { ...G.aiIntel }, p1Items: G.p1.items.length, p2Items: G.p2.items.length });
  }
  return out;
};

test('every deal loads 3 to 6 shells with at least one LIVE and one BLANK', async () => {
  const deals = await game(DEAL_MANY, { n: 1500 });
  const lens = new Set();
  for (const d of deals) {
    assert.ok(d.len >= 3 && d.len <= 6, `length ${d.len}`);
    assert.ok(d.live >= 1, 'at least one LIVE');
    assert.ok(d.len - d.live >= 1, 'at least one BLANK');
    lens.add(d.len);
  }
  assert.deepEqual([...lens].sort(), [3, 4, 5, 6], 'all chamber sizes occur');
});

test('chamber sizes are roughly uniform and shells are ~50% LIVE overall', async () => {
  const deals = await game(DEAL_MANY, { n: 4000, seed: 777 });
  const byLen = { 3: 0, 4: 0, 5: 0, 6: 0 };
  let live = 0, total = 0;
  for (const d of deals) { byLen[d.len]++; live += d.live; total += d.len; }
  for (const k of Object.keys(byLen)) {
    const share = byLen[k] / deals.length;
    assert.ok(share > 0.21 && share < 0.29, `size ${k} share ${share.toFixed(3)}`);
  }
  const ratio = live / total;
  assert.ok(ratio > 0.47 && ratio < 0.53, `LIVE ratio ${ratio.toFixed(3)}`);
});

test('each deal hands both players two items, capped at six', async () => {
  const r = await game((T) => {
    const cb = T.cb; T.start('VEX_CAUTIOUS');
    const G = cb.G; const res = [];
    G.p1.items = []; G.p2.items = [];
    for (let i = 0; i < 4; i++) {
      cb.tasks.length = 0; cb.dealRound();
      res.push([G.p1.items.length, G.p2.items.length]);
    }
    return res;
  });
  assert.deepEqual(r, [[2, 2], [4, 4], [6, 6], [6, 6]]);
});

test('on an open manifest the rival knows the exact LIVE count', async () => {
  const deals = await game(DEAL_MANY, { n: 300 });
  for (const d of deals) assert.deepEqual(d.intel, { minLive: d.live, maxLive: d.live });
});

test('MIRAGE hides one shell, so the rival only knows a range of width 1', async () => {
  const deals = await game(DEAL_MANY, { n: 400, stage: 'MIRAGE' });
  for (const d of deals) {
    assert.ok(d.intel.minLive <= d.live && d.live <= d.intel.maxLive, 'range contains the truth');
    assert.ok(d.intel.maxLive - d.intel.minLive <= 1);
    assert.ok(d.intel.minLive >= 1 && d.intel.maxLive <= d.len - 1, 'deal rule bounds respected');
  }
});

test('BLIND_MANIFEST tells the rival only the deal rule (1 .. n-1 LIVE)', async () => {
  const deals = await game(DEAL_MANY, { n: 200, twist: 'BLIND_MANIFEST' });
  for (const d of deals) assert.deepEqual(d.intel, { minLive: 1, maxLive: d.len - 1 });
});

test('the same seed always deals the same chambers (Daily determinism)', async () => {
  const a = await game(DEAL_MANY, { n: 50, seed: 4242 });
  const b = await game(DEAL_MANY, { n: 50, seed: 4242 });
  const c = await game(DEAL_MANY, { n: 50, seed: 4243 });
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
});

test('rerollChamber keeps the size and the one-LIVE-one-BLANK guarantee', async () => {
  const r = await game((T) => {
    const cb = T.cb; T.start('VEX_CAUTIOUS'); cb.G.chamberRng = cb.makeRng(9);
    const out = [];
    for (let n = 1; n <= 6; n++) for (let i = 0; i < 200; i++) out.push([n, cb.rerollChamber(n)]);
    return out;
  });
  for (const [n, arr] of r) {
    assert.equal(arr.length, n);
    if (n >= 2) { assert.ok(arr.includes('LIVE')); assert.ok(arr.includes('BLANK')); }
  }
});

test('item rolls follow ITEM_WEIGHTS and respect CELL cap and forced COIL', async () => {
  const r = await game((T) => {
    const cb = T.cb; T.start('VEX_CAUTIOUS');
    const G = cb.G; G.itemRng = cb.makeRng(31337);
    const side = { hp: 1, maxHp: 4 };
    const counts = {};
    const N = 30000;
    for (let i = 0; i < N; i++) { const k = cb.rollItem(side); counts[k] = (counts[k] || 0) + 1; }
    const atCap = new Set();
    for (let i = 0; i < 2000; i++) atCap.add(cb.rollItem({ hp: 3, maxHp: 4 }));
    G.forcedOverclock = true;
    const forced = new Set();
    for (let i = 0; i < 2000; i++) forced.add(cb.rollItem(side));
    return { counts, N, weights: cb.consts.ITEM_WEIGHTS, atCap: [...atCap], forced: [...forced] };
  });
  const totalW = Object.values(r.weights).reduce((a, b) => a + b, 0);
  for (const [k, w] of Object.entries(r.weights)) {
    const expected = w / totalW, got = (r.counts[k] || 0) / r.N;
    assert.ok(Math.abs(got - expected) < 0.012, `${k}: expected ${expected.toFixed(3)} got ${got.toFixed(3)}`);
  }
  assert.ok(!r.atCap.includes('PATCH'), 'no CELL when already at max-1 HP (solo)');
  assert.ok(!r.forced.includes('OVERCLOCK'), 'no COIL under FORCED_OVERCLOCK');
});
