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
      p2Hp: G.p2.hp, overclock: G.overclock, p2Fuse: G.p2.fuse, decoyForP2: G.decoyForP2,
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
  // on a hot rail any blank would jolt it to death, so it points the gun at P1
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(1, 3), p2Hp: 1, rail: 3 })).target, 'OPP');
  // 2/3 = 66.7% blank: enough for GAMBLER (66%), not for CAUTIOUS (72%)
  assert.equal((await decide('VEX_GAMBLER', { chamber: L(1, 2), p2Hp: 1 })).target, 'SELF');
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(1, 2), p2Hp: 1 })).target, 'OPP');
});

test('when P1 is on 1 HP the rival goes for the kill at >= 34% LIVE', async () => {
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(2, 3) })).target, 'SELF');
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(2, 3), p1Hp: 1 })).target, 'OPP');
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

test('SURGE: GAMBLER spends 2 RAIL on even odds where CAUTIOUS would not; nobody surges without charge', async () => {
  const g = await decide('VEX_GAMBLER', { chamber: L(2, 2), p2Items: ['SURGE'], aiRng: 0.9, rail: 2 });
  const c = await decide('VEX_CAUTIOUS', { chamber: L(2, 2), p2Items: ['SURGE'], rail: 2 });
  const poor = await decide('VEX_GAMBLER', { chamber: L(3, 1), p2Items: ['SURGE'], aiRng: 0.9, rail: 1 });
  assert.deepEqual([g.target, g.overclock, g.rail], ['OPP', true, 0]);
  assert.deepEqual([c.target, c.overclock, c.rail], ['OPP', false, 2]);
  assert.deepEqual([poor.overclock, poor.p2], [false, ['SURGE']]);
});

test('VEX_CALC: SCAN a LIVE -> SURGE -> 2 damage, rail spent', async () => {
  const r = await game((T) => {
    T.start('VEX_CALC');
    const G = T.setup({ turn: 'P2', chamber: ['LIVE', 'BLANK', 'BLANK'], p2Items: ['SCANNER', 'SURGE'], p1Hp: 4, rail: 3 });
    const target = T.aiDecide();
    const mid = { target, overclock: G.overclock, items: T.types('p2'), rail: G.rail };
    T.shoot(target, true);
    return { ...mid, p1Hp: G.p1.hp };
  });
  assert.deepEqual(r, { target: 'OPP', overclock: true, items: [], rail: 1, p1Hp: 2 });
});

// ---------- HOT RAIL ----------

test('on a hot rail a rival stops self-shooting into likely blanks (a FUSE makes it safe again)', async () => {
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(1, 3) })).target, 'SELF');
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(1, 3), rail: 3 })).target, 'OPP');
  assert.equal((await decide('VEX_CAUTIOUS', { chamber: L(1, 3), rail: 3, p2Fuse: true })).target, 'SELF');
});

test('GROUND: a rival drains a hot rail first (GAMBLER only when hurt)', async () => {
  const c = await decide('VEX_CAUTIOUS', { chamber: L(1, 3), p2Items: ['GROUND'], rail: 3 });
  assert.deepEqual([c.p2, c.rail, c.target], [[], 0, 'SELF']);
  const cool = await decide('VEX_CAUTIOUS', { chamber: L(1, 3), p2Items: ['GROUND'], rail: 2 });
  assert.deepEqual(cool.p2, ['GROUND']);
  const g = await decide('VEX_GAMBLER', { chamber: L(1, 3), p2Items: ['GROUND'], rail: 3 });
  const gHurt = await decide('VEX_GAMBLER', { chamber: L(1, 3), p2Items: ['GROUND'], rail: 3, p2Hp: 2 });
  assert.deepEqual(g.p2, ['GROUND']);
  assert.deepEqual(gHurt.p2, []);
});

test('SPLICE: a scanned BLANK on a hot rail gets spliced away before firing', async () => {
  const r = await decide('VEX_CAUTIOUS', { chamber: ['BLANK', 'LIVE', 'LIVE'], p2Items: ['SCANNER', 'SPLICE'], rail: 3 });
  assert.deepEqual([r.p2, r.chamber[0], r.target], [[], 'LIVE', 'OPP']);
  const cold = await decide('VEX_CAUTIOUS', { chamber: ['BLANK', 'LIVE', 'LIVE'], p2Items: ['SCANNER', 'SPLICE'] });
  assert.deepEqual([cold.p2, cold.target], [['SPLICE'], 'SELF'], 'a cold rail keeps the safe self-shot');
});

test('SHUNT: used right before a sure hit so P1 inherits a hot rail', async () => {
  const sure = await decide('VEX_CAUTIOUS', { chamber: L(2, 0), p2Items: ['SHUNT'], rail: 1 });
  assert.deepEqual([sure.target, sure.p2, sure.rail], ['OPP', [], 3]);
  const unsure = await decide('VEX_CAUTIOUS', { chamber: L(2, 2), p2Items: ['SHUNT'], rail: 1 });
  assert.deepEqual(unsure.p2, ['SHUNT']);
});

test('FUSE: KNOX and CAUTIOUS arm it early, others wait for a warm rail', async () => {
  const fuseOf = async (id, rail) => (await game((T, { id, rail }) => {
    T.start(id); T.setup({ turn: 'P2', chamber: ['LIVE', 'LIVE'], p2Items: ['FUSE'], rail });
    T.aiDecide();
    return T.cb.G.p2.fuse;
  }, { id, rail }));
  assert.equal(await fuseOf('KNOX', 0), true);
  assert.equal(await fuseOf('VEX_CAUTIOUS', 0), true);
  assert.equal(await fuseOf('VEX_GAMBLER', 0), false);
  assert.equal(await fuseOf('VEX_GAMBLER', 2), true);
});

test('KNOX: armored, only self-shoots with 2+ more BLANKs than LIVEs', async () => {
  assert.equal((await decide('KNOX', { chamber: L(2, 3) })).target, 'OPP');
  assert.equal((await decide('KNOX', { chamber: L(1, 3) })).target, 'SELF');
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
