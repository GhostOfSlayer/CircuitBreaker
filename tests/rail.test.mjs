// ARC RAIL: charges from blanks and items, adds +1 damage to a LIVE shot when full.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);

test('RAIL_MAX is 4 and chargeRail clamps between 0 and 4', async () => {
  const r = await game((T) => {
    T.start(); const cb = T.cb, G = cb.G; G.rail = 0;
    const seen = [];
    cb.chargeRail(3); seen.push(G.rail);
    cb.chargeRail(5); seen.push(G.rail);
    cb.chargeRail(-2); seen.push(G.rail);
    cb.chargeRail(-9); seen.push(G.rail);
    return { max: cb.consts.RAIL_MAX, seen };
  });
  assert.equal(r.max, 4);
  assert.deepEqual(r.seen, [3, 4, 2, 0]);
});

test('every BLANK fired charges the rail by 1', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'BLANK', 'LIVE'], rail: 1 });
    T.shoot('SELF');
    return T.cb.G.rail;
  });
  assert.equal(r, 2);
});

test('a LIVE shot below full rail does normal damage and leaves the rail alone', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK'], rail: 3, p2Hp: 4 });
    T.shoot('OPP');
    return { hp: T.cb.G.p2.hp, rail: T.cb.G.rail };
  });
  assert.deepEqual(r, { hp: 3, rail: 3 });
});

test('a LIVE shot at full rail overloads: +1 damage, rail resets to 0', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK'], rail: 4, p2Hp: 4 });
    T.shoot('OPP');
    return { hp: T.cb.G.p2.hp, rail: T.cb.G.rail, action: T.cb.G.lastAction };
  });
  assert.equal(r.hp, 2);
  assert.equal(r.rail, 0);
  assert.match(r.action, /OVERLOAD/);
});

test('rail overload with COIL is capped at 2 damage', async () => {
  const r = await game((T) => {
    T.start('KNOX'); T.setup({ chamber: ['LIVE', 'BLANK'], rail: 4, p2Hp: 5, p1Items: ['OVERCLOCK'] });
    T.cb.useItem(0);
    T.shoot('OPP');
    return { hp: T.cb.G.p2.hp, rail: T.cb.G.rail };
  });
  assert.deepEqual(r, { hp: 3, rail: 0 });
});

test('overload also hits the shooter on a LIVE self-shot', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['LIVE', 'BLANK'], rail: 4, p1Hp: 4 });
    T.shoot('SELF');
    return { hp: T.cb.G.p1.hp, rail: T.cb.G.rail };
  });
  assert.deepEqual(r, { hp: 2, rail: 0 });
});

test('the rival triggers overload too', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ turn: 'P2', chamber: ['LIVE', 'BLANK'], rail: 4, p1Hp: 4 });
    T.shoot('OPP', true);
    return { hp: T.cb.G.p1.hp, rail: T.cb.G.rail };
  });
  assert.deepEqual(r, { hp: 2, rail: 0 });
});

test('EJECT, INVERT and STEAL each add 1; MIX vents 2 (never below 0)', async () => {
  const r = await game((T) => {
    T.start();
    T.setup({ chamber: ['LIVE', 'BLANK', 'LIVE', 'BLANK'], p1Items: ['EJECT', 'INVERT', 'HIJACK', 'SCRAMBLE', 'SCRAMBLE'], p2Items: ['SCANNER'] });
    const cb = T.cb, G = cb.G, seen = [];
    for (let i = 0; i < 5; i++) { cb.useItem(0); seen.push(G.rail); }
    return seen;
  });
  assert.deepEqual(r, [1, 2, 3, 1, 0]);
});

test('a full rail filling up from a blank is reached and then spent on the next LIVE', async () => {
  const r = await game((T) => {
    T.start(); T.setup({ chamber: ['BLANK', 'LIVE', 'BLANK'], rail: 3, p2Hp: 4 });
    T.shoot('SELF');       // BLANK on self: rail 3 -> 4, P1 keeps the turn
    T.cb.flush(() => T.cb.phase === 'TURN');
    const railFull = T.cb.G.rail;
    T.shoot('OPP');        // LIVE: 1 + 1 overload
    return { railFull, hp: T.cb.G.p2.hp, rail: T.cb.G.rail };
  });
  assert.deepEqual(r, { railFull: 4, hp: 2, rail: 0 });
});
