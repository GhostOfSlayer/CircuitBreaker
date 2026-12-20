// Solo ladder, gradual item introduction, Supply Depot perks, CLUB clock and damage cap.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);

test('the Solo ladder has 9 sectors and opens on a calm STD table', async () => {
  const r = await game((T) => T.cb.consts.SOLO_SECTORS.map((s) => ({ ...s })));
  assert.equal(r.length, 9);
  assert.deepEqual(
    { stage: r[0].stage, opp: r[0].oppId, twist: r[0].twist, pool: r[0].pool },
    { stage: 'STD', opp: 'VEX_CAUTIOUS', twist: null, pool: ['SCANNER', 'EJECT', 'PATCH'] }
  );
  assert.deepEqual(r.map((s) => s.label), r.map((_, i) => `SEC ${i + 1}/9`));
  // Twisted stages arrive later: no CLUB before sector 8, blind manifest only on the finale.
  assert.ok(r.slice(0, 7).every((s) => s.stage !== 'CLUB'));
  assert.equal(r[8].twist, 'BLIND_MANIFEST');
  assert.ok(r.slice(0, 8).every((s) => s.twist === null));
});

test('every item is introduced exactly once and pools only grow', async () => {
  const r = await game((T) => ({ items: T.cb.consts.ITEMS, sectors: T.cb.consts.SOLO_SECTORS }));
  const introduced = r.sectors.flatMap((s) => s.newItems);
  assert.deepEqual([...introduced].sort(), [...r.items].sort());
  assert.equal(new Set(introduced).size, introduced.length);
  let prev = [];
  for (const s of r.sectors) {
    const pool = s.pool || r.items;
    assert.ok(prev.every((k) => pool.includes(k)), `sector ${s.sector} dropped an item`);
    assert.ok(s.newItems.every((k) => pool.includes(k) && !prev.includes(k)), `sector ${s.sector} newItems`);
    prev = pool;
  }
});

test('sector 1 only deals items from its starter pool, to both sides', async () => {
  const r = await game((T) => {
    const cb = T.cb;
    cb.launchSoloNow();
    cb.flush(() => cb.phase === 'TURN' || cb.phase === 'RESOLVING');
    const intro = document.getElementById('toastBar').textContent;
    const seen = new Set([...T.types('p1'), ...T.types('p2')]);
    cb.G.p1.hp = 1; cb.G.p2.hp = 1; // CELL is only offered below the heal cap
    for (let i = 0; i < 400; i++) { seen.add(cb.rollItem(cb.G.p1)); seen.add(cb.rollItem(cb.G.p2)); }
    return { stage: cb.G.stage, tag: cb.G.sectorTag, seen: [...seen].sort(), intro };
  });
  assert.equal(r.stage, 'STD');
  assert.equal(r.tag, 'SEC 1/9');
  assert.deepEqual(r.seen, ['EJECT', 'PATCH', 'SCANNER']);
  assert.match(r.intro, /NEW: SCAN, EJECT, CELL/);
});

test('free duels and daily keep the full item pool', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS');
    const seen = new Set();
    T.cb.G.p2.hp = 1; // CELL is only offered below the heal cap
    for (let i = 0; i < 800; i++) seen.add(T.cb.rollItem(T.cb.G.p2));
    return { pool: T.cb.G.itemPool, n: seen.size };
  });
  assert.equal(r.pool, null);
  assert.equal(r.n, 9);
});

test('clearing a sector advances the run and carries the tray', async () => {
  const r = await game((T) => {
    const cb = T.cb;
    cb.launchSoloNow();
    cb.flush(() => cb.phase === 'TURN');
    T.setup({ chamber: ['LIVE', 'BLANK'], p2Hp: 1, p1Items: ['SCANNER'] });
    T.shoot('OPP');
    cb.flush(() => cb.G.sectorIndex === 1 && (cb.phase === 'TURN' || cb.phase === 'RESOLVING'));
    return { idx: cb.G.sectorIndex, tag: cb.G.sectorTag, pool: cb.G.itemPool, hasScan: T.types('p1').includes('SCANNER'), cr: cb.G.runCr };
  });
  assert.equal(r.idx, 1);
  assert.equal(r.tag, 'SEC 2/9');
  assert.deepEqual(r.pool, ['SCANNER', 'EJECT', 'PATCH', 'INVERT', 'OVERCLOCK']);
  assert.ok(r.hasScan);
  assert.ok(r.cr >= 35);
});

test('the CLUB turn clock is 8 seconds', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS', { stage: 'CLUB' });
    T.cb.flush(() => T.cb.phase === 'TURN');
    return { max: T.cb.turnMax, label: T.cb.consts.STAGES.CLUB.label };
  });
  assert.deepEqual(r, { max: 8, label: 'CLUB 8s' });
});

test('a forced-COIL table plus rail overload still deals only 2 damage', async () => {
  const r = await game((T) => {
    T.start('KNOX'); T.setup({ chamber: ['LIVE', 'BLANK'], rail: 4, p2Hp: 5 });
    T.cb.G.forcedOverclock = true;
    T.shoot('OPP');
    return T.cb.G.p2.hp;
  });
  assert.equal(r, 3);
});

test('the rival does not count on more than 2 damage when the rail is hot', async () => {
  // P1 at 2 HP, known LIVE, hot rail, rival holds COIL: 1 + overload already kills,
  // so COIL adds nothing; with the cap, the planned shot is lethal without it.
  const r = await game((T) => {
    T.start('VEX_CALC');
    T.setup({ turn: 'P2', chamber: ['LIVE', 'BLANK', 'BLANK'], rail: 4, p1Hp: 2, p2Items: ['OVERCLOCK'], intel: { minLive: 1, maxLive: 1 } });
    T.cb.G.p2.items.push({ type: 'SCANNER', locked: false });
    const target = T.aiDecide();
    return { target };
  });
  assert.equal(r.target, 'OPP');
});

test('Supply Depot: buying needs enough CR, deducts it, and is one-time', async () => {
  const r = await game((T) => {
    const cb = T.cb;
    cb.stats.bank = 100; cb.stats.perks = [];
    const tooPoor = cb.buyPerk('KIT_SCAN');
    cb.stats.bank = 400;
    const ok = cb.buyPerk('KIT_SCAN');
    const again = cb.buyPerk('KIT_SCAN');
    const unknown = cb.buyPerk('NOPE');
    const saved = JSON.parse(localStorage.getItem('circuit_breaker_save_v14_3')).data.cb13_stats;
    return { tooPoor, ok, again, unknown, bank: cb.stats.bank, perks: cb.stats.perks, savedPerks: saved.perks, savedBank: saved.bank };
  });
  assert.deepEqual(r, { tooPoor: false, ok: true, again: false, unknown: false, bank: 250, perks: ['KIT_SCAN'], savedPerks: ['KIT_SCAN'], savedBank: 250 });
});

test('the Depot lists every perk and buying from it updates BANK CR', async () => {
  const r = await game((T) => {
    const cb = T.cb;
    cb.stats.bank = 1000; cb.stats.perks = [];
    document.getElementById('btnDepot').click();
    const rows = document.querySelectorAll('#depotBody [data-perk]').length;
    document.querySelector('#depotBody [data-perk="INSURANCE"]').click();
    return { rows, bank: cb.stats.bank, shown: document.getElementById('depotBank').textContent, home: document.getElementById('stCr').textContent, perks: cb.stats.perks };
  });
  assert.deepEqual(r, { rows: 4, bank: 700, shown: '700', home: '700', perks: ['INSURANCE'] });
});

test('FIELD KIT and MED KIT put SCAN and CELL in the opening Solo tray', async () => {
  const r = await game((T) => {
    const cb = T.cb;
    cb.stats.perks = ['KIT_SCAN', 'KIT_CELL'];
    cb.launchSoloNow();
    return T.types('p1').slice(0, 2);
  });
  assert.deepEqual(r, ['SCANNER', 'PATCH']);
});

test('INSURANCE keeps all credits on a lost Solo run; HAZARD PAY adds 25% on a win', async () => {
  const r = await game((T) => {
    const cb = T.cb, out = {};
    const run = (perks, win, mode = 'SOLO') => {
      cb.stats.perks = perks; cb.stats.bank = 0; cb.stats.lastDailyPaid = '';
      T.start('VEX_CAUTIOUS', { mode });
      cb.G.runCr = 100;
      cb.endMatch(win);
      return cb.stats.bank;
    };
    out.lossPlain = run([], false);
    out.lossInsured = run(['INSURANCE'], false);
    out.winPlain = run([], true);
    out.winHazard = run(['HAZARD'], true);
    out.freeHazard = run(['HAZARD', 'INSURANCE'], false, 'FREE');
    return out;
  });
  assert.deepEqual(r, { lossPlain: 50, lossInsured: 100, winPlain: 230, winHazard: 287, freeHazard: 50 });
});
