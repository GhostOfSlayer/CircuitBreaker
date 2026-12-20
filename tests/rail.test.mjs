// HOT RAIL: the shared ARC RAIL charges +1 on every BLANK fired, and whoever
// fills it takes a JOLT (-1 HP, rail resets) unless a FUSE absorbs it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);

test('rail constants: 4 segments, 1 jolt damage, SURGE costs 2, SHUNT adds 2', async () => {
  const c = await game((T) => { const k = T.cb.consts; return [k.RAIL_MAX, k.JOLT_DMG, k.SURGE_COST, k.SHUNT_GAIN]; });
  assert.deepEqual(c, [4, 1, 2, 2]);
});

test('chargeRail clamps at 0 and resets after filling, with no jolt when nobody caused it', async () => {
  const r = await game((T) => {
    T.start(); const cb = T.cb, G = cb.G; G.rail = 0;
    const seen = [];
    cb.chargeRail(2); seen.push(G.rail);
    cb.chargeRail(-5); seen.push(G.rail);
    cb.chargeRail(3); seen.push(G.rail);
    const res = cb.chargeRail(1); seen.push(G.rail);
    return { seen, res, hp: [G.p1.hp, G.p2.hp] };
  });
  assert.deepEqual(r.seen, [2, 0, 3, 0]);
  assert.equal(r.res, null);
  assert.deepEqual(r.hp, [4, 4]);
});

test('every BLANK fired charges the rail by 1, at self or at the rival', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'BLANK', 'LIVE'], rail: 1 });
    T.shoot('SELF');
    const afterSelf = T.cb.G.rail;
    T.cb.flush(() => T.cb.phase === 'TURN');
    T.shoot('OPP');
    return { afterSelf, afterOpp: T.cb.G.rail };
  });
  assert.deepEqual(r, { afterSelf: 2, afterOpp: 3 });
});

test('a LIVE shot never touches the rail', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK'], rail: 3, p2Hp: 4 });
    T.shoot('OPP');
    return { hp: T.cb.G.p2.hp, p1: T.cb.G.p1.hp, rail: T.cb.G.rail };
  });
  assert.deepEqual(r, { hp: 3, p1: 4, rail: 3 });
});

test('a self-shot BLANK that fills the rail jolts the shooter, resets it, and still keeps the turn', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE', 'BLANK'], rail: 3, p1Hp: 4 });
    T.shoot('SELF');
    T.cb.flush(() => T.cb.phase === 'TURN' || T.cb.G.turn === 'P2');
    return { hp: T.cb.G.p1.hp, rail: T.cb.G.rail, turn: T.cb.G.turn, log: document.getElementById('railLog').textContent };
  });
  assert.deepEqual([r.hp, r.rail, r.turn], [3, 0, 'P1']);
  assert.match(r.log, /JOLT/);
});

test('a BLANK fired at the rival on a hot rail jolts the shooter, not the target', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE', 'BLANK'], rail: 3, p1Hp: 4, p2Hp: 4 });
    T.shoot('OPP');
    return { p1: T.cb.G.p1.hp, p2: T.cb.G.p2.hp, rail: T.cb.G.rail };
  });
  assert.deepEqual(r, { p1: 3, p2: 4, rail: 0 });
});

test('the rival gets jolted by its own blank', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ turn: 'P2', chamber: ['BLANK', 'LIVE'], rail: 3, p2Hp: 4 });
    T.shoot('SELF', true);
    return { p1: T.cb.G.p1.hp, p2: T.cb.G.p2.hp, rail: T.cb.G.rail };
  });
  assert.deepEqual(r, { p1: 4, p2: 3, rail: 0 });
});

test('an armed FUSE absorbs the jolt and burns out', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE', 'BLANK'], rail: 3, p1Hp: 4, p1Fuse: true });
    T.shoot('SELF');
    return { hp: T.cb.G.p1.hp, rail: T.cb.G.rail, fuse: T.cb.G.p1.fuse };
  });
  assert.deepEqual(r, { hp: 4, rail: 0, fuse: false });
});

test("the rival's FUSE does not protect P1", async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE'], rail: 3, p1Hp: 4, p2Fuse: true });
    T.shoot('SELF');
    return { hp: T.cb.G.p1.hp, p2Fuse: T.cb.G.p2.fuse };
  });
  assert.deepEqual(r, { hp: 3, p2Fuse: true });
});

test('a jolt at 1 HP ends the match against the shooter', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE', 'LIVE'], rail: 3, p1Hp: 1 });
    T.shoot('SELF');
    T.cb.flush(() => T.cb.phase === 'GAMEOVER');
    return { phase: T.cb.phase, hp: T.cb.G.p1.hp, stamp: document.getElementById('recStamp').textContent };
  });
  assert.equal(r.phase, 'GAMEOVER');
  assert.equal(r.hp, 0);
  assert.match(r.stamp, /TERMINATED/);
});

test('a rival that jolts itself to 0 HP loses (solo run advances to the next sector)', async () => {
  const r = await game((T) => {
    const cb = T.cb;
    cb.launchSoloNow();
    cb.flush(() => cb.phase === 'TURN');
    T.setup({ turn: 'P2', chamber: ['BLANK', 'LIVE'], rail: 3, p2Hp: 1 });
    T.shoot('SELF', true);
    cb.flush(() => cb.G.sectorIndex === 1);
    return cb.G.sectorIndex;
  });
  assert.equal(r, 1);
});

test('the blind 1-HP self-blank bonus is not paid when that blank jolts you', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE', 'LIVE'], rail: 3, p1Hp: 2 });
    const cr = T.cb.G.runCr;
    T.shoot('SELF');
    return { hp: T.cb.G.p1.hp, cr: T.cb.G.runCr - cr };
  });
  assert.deepEqual(r, { hp: 1, cr: 0 });
});

test('the trigger labels warn when the next blank would jolt you', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE'], rail: 3 });
    const G = T.cb.G;
    T.cb.beginTurn(true); // re-renders the console for P1's turn
    const hot = { self: document.getElementById('subSelf').textContent, opp: document.getElementById('subOpp').textContent, chips: document.getElementById('tellRow').textContent };
    G.p1.fuse = true; T.cb.beginTurn(true);
    const fused = document.getElementById('subSelf').textContent;
    return { hot, fused };
  });
  assert.match(r.hot.self, /JOLT/);
  assert.match(r.hot.opp, /JOLT/);
  assert.match(r.hot.chips, /NEXT BLANK JOLTS/);
  assert.equal(r.fused, 'BLANK = KEEP TURN');
});
