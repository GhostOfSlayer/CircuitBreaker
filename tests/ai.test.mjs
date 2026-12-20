// Rival AI: aiTurn() decisions for each personality. The rival's turn is played
// out for real (items get used, intel updates) and stopped as it pulls the trigger.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);
const ALL = ['VEX_CAUTIOUS', 'VEX_GAMBLER', 'VEX_CALC', 'MIRA', 'KNOX', 'ECHO'];

const L = (live, blank) => [...Array(live).fill('LIVE'), ...Array(blank).fill('BLANK')];

// opts: setup() options plus
//   p2MaxHp, p1Decoy, p2Decoy, scanHabit, globalSelfBlank : extra state tweaks
async function decide(oppId, opts = {}) {
  return game((T, { oppId, opts }) => {
    const cb = T.cb;
    T.start(oppId);
    const G = T.setup({ turn: 'P2', p1Hp: 4, ...opts });
    if (opts.p2MaxHp) G.p2.maxHp = opts.p2MaxHp;
    if (opts.p2Hp !== undefined) G.p2.hp = opts.p2Hp;
    if (opts.p1Decoy) G.decoyForP1 = true;
    if (opts.scanHabit) cb.stats.habits.scanUsed = opts.scanHabit;
    if (opts.globalSelfBlank) cb.stats.habits.selfBlank = opts.globalSelfBlank;
    const bluffs = G.bluffs;
    const target = T.aiDecide();
    return {
      target, chamber: G.chamber.slice(), p2: T.types('p2'), p1: T.types('p1'),
      p2Hp: G.p2.hp, overclock: G.overclock, p1Jammed: G.p1.jammed, decoyForP2: G.decoyForP2,
      decoyForP1: G.decoyForP1, rail: G.rail, intel: { ...G.aiIntel }, bluffed: G.bluffs - bluffs
    };
  }, { oppId, opts });
}

// ---------- rules every rival follows ----------

for (const id of ALL) {
  test(`${id}: shoots itself when the chamber is known to be all BLANK`, async () => {
    assert.equal((await decide(id, { chamber: L(0, 3) })).target, 'SELF');
  });
  test(`${id}: shoots P1 when the chamber is known to be all LIVE`, async () => {
    assert.equal((await decide(id, { chamber: L(2, 0) })).target, 'OPP');
  });
  test(`${id}: never peeks at hidden shell order (same intel, same choice)`, async () => {
    for (const rng of [0.1, 0.5, 0.9]) {
      const a = await decide(id, { chamber: ['LIVE', 'BLANK', 'BLANK', 'LIVE', 'BLANK'], aiRng: rng });
      const b = await decide(id, { chamber: ['BLANK', 'LIVE', 'LIVE', 'BLANK', 'BLANK'], aiRng: rng });
      assert.equal(a.target, b.target, `aiRng=${rng}`);
    }
  });
}

test('a rival with SCAN reads the real top shell and acts on it', async () => {
  const live = await decide('VEX_CAUTIOUS', { chamber: ['LIVE', 'BLANK', 'BLANK', 'LIVE'], p2Items: ['SCANNER'] });
  const blank = await decide('VEX_CAUTIOUS', { chamber: ['BLANK', 'LIVE', 'LIVE', 'BLANK'], p2Items: ['SCANNER'] });
  assert.deepEqual([live.target, live.p2], ['OPP', []]);
  assert.deepEqual([blank.target, blank.p2], ['SELF', []]);
});

test('a rival skips SCAN when the odds are already certain', async () => {
  const r = await decide('VEX_CALC', { chamber: L(0, 3), p2Items: ['SCANNER'] });
  assert.deepEqual([r.target, r.p2], ['SELF', ['SCANNER']]);
});

test("P1's DECOY corrupts the rival's SCAN: wrong read, bait counted, decoy spent", async () => {
  const r = await decide('VEX_CAUTIOUS', { chamber: ['LIVE', 'BLANK', 'BLANK', 'LIVE'], p2Items: ['SCANNER'], p1Decoy: true });
  assert.equal(r.target, 'SELF', 'thinks the LIVE is a BLANK');
  assert.equal(r.bluffed, 1);
  assert.equal(r.decoyForP1, false);
});

test('at 1 HP the rival only self-shoots when BLANK odds clear its threshold', async () => {
  // 3 BLANK / 1 LIVE = 75% blank: above the 72% default threshold
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(1, 3), p2Hp: 1 })).target, 'SELF');
  // a hot rail raises the threshold to 80%
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(1, 3), p2Hp: 1, rail: 4 })).target, 'OPP');
  // 2/3 = 66.7% blank: enough for GAMBLER (66%), not for CAUTIOUS (72%)
  assert.equal((await decide('VEX_GAMBLER', { chamber: L(1, 2), p2Hp: 1 })).target, 'SELF');
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(1, 2), p2Hp: 1 })).target, 'OPP');
});

test('when P1 is on 1 HP the rival goes for the kill at >= 34% LIVE', async () => {
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(2, 3) })).target, 'SELF');
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(2, 3), p1Hp: 1 })).target, 'OPP');
});

test('a scanned BLANK becomes a lethal INVERT when P1 is low, for any rival', async () => {
  const r = await decide('VEX_CAUTIOUS', { chamber: ['BLANK', 'LIVE', 'LIVE'], p2Items: ['SCANNER', 'INVERT'], p1Hp: 1 });
  assert.equal(r.target, 'OPP');
  assert.equal(r.chamber[0], 'LIVE');
  assert.deepEqual(r.p2, []);
});

test('CELL: heals below cap; GAMBLER waits until 2 HP', async () => {
  const caut = await decide('VEX_CAUTIOUS', { chamber: L(2, 2), p2Items: ['PATCH'], p2MaxHp: 5, p2Hp: 3 });
  const gamb3 = await decide('VEX_GAMBLER', { chamber: L(2, 2), p2Items: ['PATCH'], p2MaxHp: 5, p2Hp: 3 });
  const gamb2 = await decide('VEX_GAMBLER', { chamber: L(2, 2), p2Items: ['PATCH'], p2MaxHp: 5, p2Hp: 2 });
  const knox = await decide('KNOX', { chamber: L(2, 2), p2Items: ['PATCH'], p2Hp: 3 });
  const capped = await decide('VEX_CAUTIOUS', { chamber: L(2, 2), p2Items: ['PATCH'], p2Hp: 3 });
  assert.equal(caut.p2Hp, 4);
  assert.equal(gamb3.p2Hp, 3);
  assert.deepEqual(gamb3.p2, ['PATCH']);
  assert.equal(gamb2.p2Hp, 3);
  assert.equal(knox.p2Hp, 4);
  assert.equal(capped.p2Hp, 3, 'no heal past max-1');
});

// ---------- STEAL preferences ----------

const P1_TRAY = ['DECOY', 'INVERT', 'JAMMER', 'PATCH', 'SCANNER', 'OVERCLOCK'];
const NO_SCAN = P1_TRAY.filter((t) => t !== 'SCANNER');
const stolen = (r, tray = P1_TRAY) => tray.filter((t) => !r.p1.includes(t));

test('STEAL: KNOX grabs CELL when hurt, otherwise JAM', async () => {
  const hurt = await decide('KNOX', { chamber: L(2, 0), p1Items: P1_TRAY, p2Items: ['HIJACK'], p2Hp: 3 });
  const full = await decide('KNOX', { chamber: L(2, 0), p1Items: P1_TRAY, p2Items: ['HIJACK'] });
  assert.deepEqual(stolen(hurt), ['PATCH']);
  assert.deepEqual(stolen(full), ['JAMMER']);
});

test('STEAL: MIRA grabs SCAN, then DECOY', async () => {
  const a = await decide('MIRA', { chamber: L(2, 0), p1Items: P1_TRAY, p2Items: ['HIJACK'] });
  const b = await decide('MIRA', { chamber: L(2, 0), p1Items: NO_SCAN, p2Items: ['HIJACK'] });
  assert.deepEqual(stolen(a), ['SCANNER']);
  assert.deepEqual(stolen(b, NO_SCAN), ['DECOY']);
});

test('STEAL: other rivals grab SCAN, then COIL', async () => {
  for (const id of ['VEX_CAUTIOUS', 'VEX_GAMBLER', 'VEX_CALC', 'ECHO']) {
    const a = await decide(id, { chamber: L(2, 0), p1Items: P1_TRAY, p2Items: ['HIJACK'] });
    const b = await decide(id, { chamber: L(2, 0), p1Items: NO_SCAN, p2Items: ['HIJACK'] });
    assert.deepEqual(stolen(a), ['SCANNER'], id);
    assert.deepEqual(stolen(b, NO_SCAN), ['OVERCLOCK'], id);
  }
});

test('STEAL is skipped when P1 has nothing stealable', async () => {
  const r = await decide('KNOX', { chamber: L(2, 0), p1Items: ['HIJACK'], p2Items: ['HIJACK'] });
  assert.deepEqual([r.p1, r.p2], [['HIJACK'], ['HIJACK']]);
});

// ---------- DECOY ----------

test('DECOY: armed only vs a P1 SCAN, at 65% odds (MIRA bluffs anyway at 85%)', async () => {
  const base = { chamber: L(2, 0), p2Items: ['DECOY'] };
  assert.equal((await decide('VEX_CAUTIOUS', { ...base, p1Items: ['SCANNER'], aiRng: 0.6 })).decoyForP2, true);
  assert.equal((await decide('VEX_CAUTIOUS', { ...base, p1Items: ['SCANNER'], aiRng: 0.7 })).decoyForP2, false);
  assert.equal((await decide('VEX_CAUTIOUS', { ...base, aiRng: 0.0 })).decoyForP2, false, 'no P1 SCAN, no decoy');
  assert.equal((await decide('MIRA', { ...base, aiRng: 0.8 })).decoyForP2, true, 'MIRA bluffs without a P1 SCAN');
  assert.equal((await decide('MIRA', { ...base, aiRng: 0.9 })).decoyForP2, false);
});

test('DECOY: ECHO and others adapt when P1 scans often', async () => {
  const base = { chamber: L(2, 0), p2Items: ['DECOY'], p1Items: ['SCANNER'] };
  assert.equal((await decide('ECHO', { ...base, aiRng: 0.9 })).decoyForP2, false);
  assert.equal((await decide('ECHO', { ...base, aiRng: 0.9, scanHabit: 2 })).decoyForP2, true, 'ECHO 92%');
  assert.equal((await decide('VEX_CALC', { ...base, aiRng: 0.75, scanHabit: 2 })).decoyForP2, true, 'others 78%');
  assert.equal((await decide('VEX_CALC', { ...base, aiRng: 0.8, scanHabit: 2 })).decoyForP2, false);
});

// ---------- per-personality targeting ----------

test('VEX_CAUTIOUS: self-shoots only when BLANKs outnumber LIVEs', async () => {
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(2, 3) })).target, 'SELF');
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(2, 2) })).target, 'OPP');
});

test('VEX_CAUTIOUS: EJECTs a LIVE-heavy chamber when on 2 HP or less', async () => {
  const low = await decide('VEX_CAUTIOUS', { chamber: L(3, 1), p2Items: ['EJECT'], p2Hp: 2 });
  const healthy = await decide('VEX_CAUTIOUS', { chamber: L(3, 1), p2Items: ['EJECT'] });
  assert.deepEqual([low.p2, low.chamber.length], [[], 3]);
  assert.deepEqual([healthy.p2, healthy.chamber.length], [['EJECT'], 4]);
});

test('VEX_GAMBLER: coin-flips into a self-shot on even odds', async () => {
  assert.equal((await decide('VEX_GAMBLER', { chamber: L(2, 2), aiRng: 0.5 })).target, 'SELF');
  assert.equal((await decide('VEX_GAMBLER', { chamber: L(2, 2), aiRng: 0.7 })).target, 'OPP');
  assert.equal((await decide('VEX_GAMBLER', { chamber: L(3, 1), aiRng: 0.0 })).target, 'OPP');
});

test('VEX_GAMBLER: arms COIL on even odds where CAUTIOUS would not', async () => {
  const g = await decide('VEX_GAMBLER', { chamber: L(2, 2), p2Items: ['OVERCLOCK'], aiRng: 0.9 });
  const c = await decide('VEX_CAUTIOUS', { chamber: L(2, 2), p2Items: ['OVERCLOCK'] });
  assert.deepEqual([g.target, g.overclock], ['OPP', true]);
  assert.deepEqual([c.target, c.overclock], ['OPP', false]);
});

test('VEX_CALC: SCAN -> INVERT a BLANK -> COIL -> 2 damage', async () => {
  const r = await game((T) => {
    const cb = T.cb;
    T.start('VEX_CALC');
    const G = T.setup({ turn: 'P2', chamber: ['BLANK', 'LIVE', 'LIVE'], p2Items: ['SCANNER', 'INVERT', 'OVERCLOCK'], p1Hp: 4 });
    const target = T.aiDecide();
    const mid = { target, top: G.chamber[0], overclock: G.overclock, items: T.types('p2'), rail: G.rail };
    T.shoot(target, true);
    return { ...mid, p1Hp: G.p1.hp };
  });
  assert.deepEqual(r, { target: 'OPP', top: 'LIVE', overclock: true, items: [], rail: 1, p1Hp: 2 });
});

test('VEX_CALC: keeps INVERT on a scanned BLANK when it has no COIL to follow up', async () => {
  const r = await decide('VEX_CALC', { chamber: ['BLANK', 'LIVE', 'LIVE'], p2Items: ['SCANNER', 'INVERT'] });
  assert.deepEqual([r.target, r.p2], ['SELF', ['INVERT']]);
});

test('MIRA: INVERTs a BLANK-heavy chamber blind and fires at P1', async () => {
  const r = await decide('MIRA', { chamber: L(1, 4), p2Items: ['INVERT'] });
  const plain = await decide('VEX_CAUTIOUS', { chamber: L(1, 4), p2Items: ['INVERT'] });
  // L(1, 4) puts the LIVE on top, so MIRA's blind INVERT turns it into a BLANK
  assert.deepEqual([r.target, r.p2, r.chamber[0]], ['OPP', [], 'BLANK']);
  assert.deepEqual([plain.target, plain.p2], ['SELF', ['INVERT']]);
});

test('KNOX: armored, only self-shoots with 2+ more BLANKs than LIVEs', async () => {
  assert.equal((await decide('KNOX', { chamber: L(2, 3) })).target, 'OPP');
  assert.equal((await decide('KNOX', { chamber: L(1, 3) })).target, 'SELF');
});

test('KNOX and ECHO JAM P1 even on BLANK-leaning odds; others only when LIVE-leaning', async () => {
  const knox = await decide('KNOX', { chamber: L(2, 3), p2Items: ['JAMMER'] });
  assert.deepEqual([knox.target, knox.p1Jammed], ['OPP', true]);
  const echo = await decide('ECHO', { chamber: L(2, 3), p2Items: ['JAMMER'], matchSelfBlank: 1 });
  assert.deepEqual([echo.target, echo.p1Jammed], ['OPP', true]);
  const caut = await decide('VEX_CAUTIOUS', { chamber: L(2, 2), p2Items: ['JAMMER'] });
  assert.deepEqual([caut.target, caut.p1Jammed], ['OPP', true]);
  const cautLean = await decide('VEX_CAUTIOUS', { chamber: L(2, 3), p2Items: ['JAMMER'], p1Hp: 1 });
  assert.deepEqual([cautLean.target, cautLean.p1Jammed], ['OPP', false]);
});

test('a rival does not waste JAM on a shot it knows is lethal', async () => {
  const r = await decide('KNOX', { chamber: L(2, 0), p2Items: ['JAMMER'], p1Hp: 1 });
  assert.deepEqual([r.target, r.p1Jammed, r.p2], ['OPP', false, ['JAMMER']]);
});

test('ECHO: mirrors P1 habits (self-shot threshold and EJECT on coin-flip odds)', async () => {
  assert.equal((await decide('ECHO', { chamber: L(2, 3) })).target, 'SELF');
  assert.equal((await decide('ECHO', { chamber: L(2, 3), matchSelfBlank: 1 })).target, 'OPP', 'player likes self-shots');
  assert.equal((await decide('ECHO', { chamber: L(1, 3), matchSelfBlank: 1 })).target, 'SELF');
  const ej = await decide('ECHO', { chamber: L(2, 2), p2Items: ['EJECT'] });
  const noEj = await decide('ECHO', { chamber: L(2, 2), p2Items: ['EJECT'], matchSelfBlank: 1 });
  assert.deepEqual([ej.p2, ej.chamber.length], [[], 3]);
  assert.deepEqual([noEj.p2, noEj.chamber.length], [['EJECT'], 4]);
});

test('MIX: a hurt rival facing a LIVE-heavy chamber rerolls it and vents the rail', async () => {
  const r = await decide('VEX_CAUTIOUS', { chamber: L(3, 1), p2Items: ['SCRAMBLE'], p2Hp: 2, rail: 3 });
  assert.deepEqual(r.p2, []);
  assert.equal(r.chamber.length, 4);
  assert.equal(r.rail, 1);
  const healthy = await decide('VEX_CAUTIOUS', { chamber: L(3, 1), p2Items: ['SCRAMBLE'] });
  assert.deepEqual(healthy.p2, ['SCRAMBLE']);
});
