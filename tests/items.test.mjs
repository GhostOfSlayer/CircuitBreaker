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

test('EJECT racks out the top shell, leaves the rail alone, and updates the rival intel', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK', 'LIVE', 'BLANK'], p1Items: ['EJECT'] });
    T.cb.useItem(0);
    const G = T.cb.G;
    return { chamber: G.chamber, rail: G.rail, ejected: G.ejected, intel: G.aiIntel };
  });
  assert.deepEqual(r.chamber, ['BLANK', 'LIVE', 'BLANK']);
  assert.equal(r.rail, 0);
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

test('SPLICE swaps the next two shells and leaves the rail and rival intel alone', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK', 'BLANK'], p1Items: ['SPLICE'], rail: 1 });
    T.cb.useItem(0);
    const G = T.cb.G;
    return { chamber: G.chamber, rail: G.rail, intel: G.aiIntel, items: T.types('p1') };
  });
  assert.deepEqual(r.chamber, ['BLANK', 'LIVE', 'BLANK']);
  assert.equal(r.rail, 1);
  assert.deepEqual(r.intel, { minLive: 1, maxLive: 1 });
  assert.deepEqual(r.items, []);
});

test('SPLICE is refused on the last shell', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE'], p1Items: ['SPLICE'] });
    T.cb.useItem(0);
    return T.types('p1');
  });
  assert.deepEqual(r, ['SPLICE']);
});

test('SURGE spends 2 RAIL for a 2-damage LIVE, needs the charge, and cannot stack', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); T.setup({ chamber: ['LIVE', 'BLANK', 'BLANK'], p1Items: ['SURGE', 'SURGE'], p2Hp: 4, rail: 1 });
    const cb = T.cb, G = cb.G;
    cb.useItem(0);
    const poor = { items: T.types('p1'), overclock: G.overclock };
    G.rail = 3;
    cb.useItem(0);
    const armed = { rail: G.rail, overclock: G.overclock };
    cb.useItem(0);
    const left = T.types('p1');
    T.shoot('OPP');
    return { poor, armed, left, p2Hp: G.p2.hp, overclock: G.overclock };
  });
  assert.deepEqual(r.poor, { items: ['SURGE', 'SURGE'], overclock: false }, 'refused below 2 RAIL');
  assert.deepEqual(r.armed, { rail: 1, overclock: true });
  assert.deepEqual(r.left, ['SURGE'], 'second SURGE refused');
  assert.equal(r.p2Hp, 2);
  assert.equal(r.overclock, false, 'SURGE is spent by the LIVE shot');
});

test('SURGE stays armed through a BLANK and boosts the next LIVE, whoever fires it', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE', 'BLANK'], p1Items: ['SURGE'], p1Hp: 4, rail: 2 });
    const cb = T.cb, G = cb.G;
    cb.useItem(0);
    T.shoot('OPP');             // BLANK: turn passes, SURGE still armed
    const after = G.overclock;
    cb.tasks.length = 0; G.turn = 'P2';
    T.shoot('OPP', true);       // the rival fires the LIVE at P1
    return { after, p1Hp: G.p1.hp, overclock: G.overclock };
  });
  assert.deepEqual(r, { after: true, p1Hp: 2, overclock: false });
});

test('GROUND drains the rail to 0 and is refused on an empty rail', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK'], p1Items: ['GROUND', 'GROUND'], rail: 3 });
    T.cb.useItem(0);
    const rail = T.cb.G.rail;
    T.cb.useItem(0);
    return { rail, left: T.types('p1') };
  });
  assert.deepEqual(r, { rail: 0, left: ['GROUND'] });
});

test('SHUNT pushes the rail +2 but stops at 3/4 and never jolts its user', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK'], p1Items: ['SHUNT', 'SHUNT', 'SHUNT'], rail: 0 });
    const cb = T.cb, G = cb.G, seen = [];
    cb.useItem(0); seen.push(G.rail);
    cb.useItem(0); seen.push(G.rail);
    cb.useItem(0); seen.push(G.rail);
    return { seen, hp: G.p1.hp, left: T.types('p1') };
  });
  assert.deepEqual(r.seen, [2, 3, 3]);
  assert.equal(r.hp, 4);
  assert.deepEqual(r.left, ['SHUNT'], 'refused on a hot rail');
});

test('FUSE arms a personal shield and cannot be armed twice', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK'], p1Items: ['FUSE', 'FUSE'] });
    T.cb.useItem(0); T.cb.useItem(0);
    return { fuse: T.cb.G.p1.fuse, rival: T.cb.G.p2.fuse, left: T.types('p1'), chips: document.getElementById('tellRow').textContent };
  });
  assert.deepEqual([r.fuse, r.rival, r.left], [true, false, ['FUSE']]);
  assert.match(r.chips, /FUSE: YOU/);
});

test('the item pool has 9 items and 5 of them are the new rail items', async () => {
  const r = await game((T) => T.cb.consts.ITEMS);
  assert.equal(r.length, 9);
  for (const k of ['SPLICE', 'SURGE', 'GROUND', 'SHUNT', 'FUSE']) assert.ok(r.includes(k), k);
  for (const k of ['INVERT', 'JAMMER', 'OVERCLOCK', 'SCRAMBLE', 'HIJACK']) assert.ok(!r.includes(k), k);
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
