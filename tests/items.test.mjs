// Player items, used through the real useItem() path on P1's turn.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);

test('SCAN shows the real top shell', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK', 'BLANK'], p1Items: ['SCANNER'] });
    T.cb.useItem(0);
    return { txt: document.getElementById('holoTxt').textContent, items: T.types('p1'), scanned: T.cb.G.scannedThisTurn };
  });
  assert.equal(r.txt, 'NEXT: LIVE');
  assert.deepEqual(r.items, []);
  assert.equal(r.scanned, true);
});

test('SCAN into an enemy DECOY shows the wrong shell, consumes the DECOY and marks P1 baited', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK', 'BLANK'], p1Items: ['SCANNER'] });
    T.cb.G.decoyForP2 = true;
    T.cb.useItem(0);
    const G = T.cb.G;
    const out = { txt: document.getElementById('holoTxt').textContent, decoy: G.decoyForP2, baited: G.p1Baited };
    T.shoot('OPP');
    out.lastAction = G.lastAction; out.baitedAfter = G.p1Baited;
    return out;
  });
  assert.equal(r.txt, 'NEXT: BLANK');
  assert.equal(r.decoy, false);
  assert.equal(r.baited, true);
  assert.match(r.lastAction, /\[BAITED!\]/);
  assert.equal(r.baitedAfter, false);
});

test('EJECT racks out the top shell, +1 RAIL, and updates the rival intel', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK', 'LIVE', 'BLANK'], p1Items: ['EJECT'] });
    T.cb.useItem(0);
    const G = T.cb.G;
    return { chamber: G.chamber, rail: G.rail, ejected: G.ejected, intel: G.aiIntel };
  });
  assert.deepEqual(r.chamber, ['BLANK', 'LIVE', 'BLANK']);
  assert.equal(r.rail, 1);
  assert.equal(r.ejected, 1);
  assert.deepEqual(r.intel, { minLive: 1, maxLive: 1 });
});

test('EJECTing the last shell reloads a new round', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK'], p1Items: ['EJECT'] });
    const before = T.cb.G.rounds;
    T.cb.useItem(0);
    T.cb.flush(() => T.cb.G.rounds > before);
    return { rounds: T.cb.G.rounds - before, len: T.cb.G.chamber.length };
  });
  assert.equal(r.rounds, 1);
  assert.ok(r.len >= 3);
});

test('INVERT flips the top shell polarity, +1 RAIL, and widens rival intel', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK', 'BLANK'], p1Items: ['INVERT'] });
    T.cb.useItem(0);
    const G = T.cb.G;
    return { top: G.chamber[0], rail: G.rail, inverted: G.invertedTop, intel: G.aiIntel };
  });
  assert.equal(r.top, 'BLANK');
  assert.equal(r.rail, 1);
  assert.equal(r.inverted, true);
  assert.deepEqual(r.intel, { minLive: 0, maxLive: 2 });
});

test('JAM makes the rival skip its next turn, once per round, no back-to-back', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE', 'LIVE', 'BLANK'], p1Items: ['JAMMER', 'JAMMER'] });
    const cb = T.cb, G = cb.G;
    cb.useItem(0);
    const out = { jammed: G.p2.jammed, items: T.types('p1') };
    cb.useItem(0); // second JAM same round: refused
    out.itemsAfterSecond = T.types('p1');
    T.shoot('OPP'); // BLANK at opponent: turn would pass to the rival
    cb.flush(() => cb.phase === 'TURN');
    out.turnAfter = G.turn; out.p2LastJammed = G.p2.lastJammed; out.p2Jammed = G.p2.jammed;
    return out;
  });
  assert.equal(r.jammed, true);
  assert.deepEqual(r.items, ['JAMMER']);
  assert.deepEqual(r.itemsAfterSecond, ['JAMMER'], 'second JAM in one round is refused');
  assert.equal(r.turnAfter, 'P1', 'rival was skipped');
  assert.equal(r.p2LastJammed, true);
  assert.equal(r.p2Jammed, false);
});

test('STEAL takes the first unlocked non-STEAL item, +1 RAIL, once per round', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK', 'BLANK'], p1Items: ['HIJACK', 'HIJACK'], p2Items: ['HIJACK', 'SCANNER', 'PATCH'] });
    const cb = T.cb, G = cb.G;
    G.p2.items[1].locked = true; // locked SCANNER can't be taken
    cb.useItem(0);
    const out = { p1: T.types('p1'), p2: T.types('p2'), rail: G.rail };
    cb.useItem(0);
    out.p1After = T.types('p1');
    return out;
  });
  assert.deepEqual(r.p1, ['HIJACK', 'PATCH']);
  assert.deepEqual(r.p2, ['HIJACK', 'SCANNER']);
  assert.equal(r.rail, 1);
  assert.deepEqual(r.p1After, ['HIJACK', 'PATCH'], 'second STEAL in one round is refused');
});

test('STEAL is refused when the rival only holds STEAL items', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK'], p1Items: ['HIJACK'], p2Items: ['HIJACK'] });
    T.cb.useItem(0);
    return [T.types('p1'), T.types('p2')];
  });
  assert.deepEqual(r, [['HIJACK'], ['HIJACK']]);
});

test('COIL doubles the next LIVE hit and cannot be stacked', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); T.setup({ chamber: ['LIVE', 'BLANK', 'BLANK'], p1Items: ['OVERCLOCK', 'OVERCLOCK'], p2Hp: 4 });
    const cb = T.cb, G = cb.G;
    cb.useItem(0); cb.useItem(0);
    const left = T.types('p1');
    T.shoot('OPP');
    return { left, p2Hp: G.p2.hp, overclock: G.overclock };
  });
  assert.deepEqual(r.left, ['OVERCLOCK'], 'second COIL refused');
  assert.equal(r.p2Hp, 2);
  assert.equal(r.overclock, false, 'COIL is spent by the shot');
});

test('COIL is wasted on a BLANK', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE', 'BLANK'], p1Items: ['OVERCLOCK'], p2Hp: 4 });
    T.cb.useItem(0); T.shoot('OPP');
    return { p2Hp: T.cb.G.p2.hp, overclock: T.cb.G.overclock };
  });
  assert.deepEqual(r, { p2Hp: 4, overclock: false });
});

test('CELL heals +1 but caps at max-1 HP in solo', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); T.setup({ chamber: ['LIVE', 'BLANK'], p1Items: ['PATCH', 'PATCH'], p1Hp: 2 });
    const cb = T.cb, G = cb.G;
    cb.useItem(0);
    const hp1 = G.p1.hp;
    cb.useItem(0);
    return { hp1, hp2: G.p1.hp, max: G.p1.maxHp, left: T.types('p1') };
  });
  assert.equal(r.hp1, 3);
  assert.equal(r.max, 4);
  assert.equal(r.hp2, 3, 'capped at max-1');
  assert.deepEqual(r.left, ['PATCH'], 'refused CELL is kept');
});

test('MIX rerolls the same number of shells, vents 2 RAIL and clears the enemy DECOY', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'LIVE', 'LIVE', 'BLANK', 'BLANK'], p1Items: ['SCRAMBLE'], rail: 3 });
    const G = T.cb.G;
    G.decoyForP2 = true;
    T.cb.useItem(0);
    return { len: G.chamber.length, rail: G.rail, decoy: G.decoyForP2, intel: G.aiIntel };
  });
  assert.equal(r.len, 5);
  assert.equal(r.rail, 1);
  assert.equal(r.decoy, false);
  assert.deepEqual(r.intel, { minLive: 1, maxLive: 4 });
});

test('DECOY arms a trap for the rival and cannot be armed twice', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK'], p1Items: ['DECOY', 'DECOY'] });
    T.cb.useItem(0); T.cb.useItem(0);
    return { armed: T.cb.G.decoyForP1, left: T.types('p1') };
  });
  assert.equal(r.armed, true);
  assert.deepEqual(r.left, ['DECOY']);
});

test('items are blocked outside P1 turn and when locked by the ROBOT rule', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK'], p1Items: ['SCANNER'] });
    T.cb.G.p1.items[0].locked = true;
    T.cb.useItem(0);
    const locked = T.types('p1');
    T.cb.G.p1.items[0].locked = false;
    T.cb.phase = 'RESOLVING';
    T.cb.useItem(0);
    return { locked, resolving: T.types('p1') };
  });
  assert.deepEqual(r.locked, ['SCANNER']);
  assert.deepEqual(r.resolving, ['SCANNER']);
});
