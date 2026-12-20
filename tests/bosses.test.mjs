// Campaign bosses: each plays by its own rule (WARDEN plate, MIMIC mirror,
// OVERSEER hot house), shows it on the table, and older saved maps still get one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);

test('every map ends in a defined boss, and all three bosses turn up across seeds', async () => {
  const r = await game((T) => {
    const seen = new Set(); const bad = [];
    for (let seed = 1; seed <= 120; seed++) {
      const boss = T.cb.genCampaignMap(seed).at(-1)[0];
      const def = T.cb.BOSSES[boss.boss];
      if (!def || boss.oppId !== def.oppId || boss.hp !== def.hp || boss.stage !== def.stage) bad.push(seed);
      else seen.add(def.id);
    }
    return { seen: [...seen].sort(), bad };
  });
  assert.deepEqual(r.bad, []);
  assert.deepEqual(r.seen, ['MIMIC', 'OVERSEER', 'WARDEN']);
});

test('a boss node saved before boss rules maps to a boss by its rival', async () => {
  const r = await game((T) => ['KNOX', 'VEX_CALC', 'ECHO', 'MIRA'].map((oppId) => T.cb.campaignBossOf({ type: 'BOSS', oppId }).id));
  assert.deepEqual(r, ['WARDEN', 'OVERSEER', 'MIMIC', 'WARDEN']);
});

test('a boss duel uses the boss name, rule tag, HP and intro, and logs its rule', async () => {
  const r = await game((T) => {
    T.start('KNOX', { boss: 'WARDEN', hp: 6 });
    const G = T.cb.G;
    return { name: G.oppDef.name, tag: G.oppDef.tag, id: G.oppDef.id, hp: G.p2.maxHp, boss: G.boss,
      log: document.getElementById('railLog').textContent, oppName: document.getElementById('oppName').textContent };
  });
  assert.deepEqual({ name: r.name, tag: r.tag, id: r.id, hp: r.hp, boss: r.boss }, { name: 'WARDEN', tag: 'BOSS · PLATED', id: 'KNOX', hp: 6, boss: 'WARDEN' });
  assert.match(r.log, /BOSS: WARDEN/);
  assert.match(r.oppName, /WARDEN · BOSS · PLATED/);
});

test('WARDEN: the first LIVE that hits it each round deals 0, the next one lands', async () => {
  const r = await game((T) => {
    T.start('KNOX', { boss: 'WARDEN', hp: 6 });
    const G = T.cb.G;
    const armorAtDeal = G.bossArmor;
    T.setup({ chamber: ['LIVE', 'LIVE', 'BLANK'], p2Hp: 6 });
    T.shoot('OPP');
    const afterFirst = { hp: G.p2.hp, armor: G.bossArmor, hits: G.hits };
    T.setup({ p2Hp: G.p2.hp });
    T.shoot('OPP');
    return { armorAtDeal, afterFirst, afterSecond: G.p2.hp, hits: G.hits };
  });
  assert.equal(r.armorAtDeal, 1);
  assert.deepEqual(r.afterFirst, { hp: 6, armor: 0, hits: 0 });
  assert.equal(r.afterSecond, 5);
  assert.equal(r.hits, 1);
});

test('WARDEN: a SURGE spent into the plate is wasted', async () => {
  const r = await game((T) => {
    T.start('KNOX', { boss: 'WARDEN', hp: 6 });
    const G = T.cb.G;
    T.setup({ chamber: ['LIVE', 'BLANK', 'BLANK'], p2Hp: 6 });
    G.overclock = true;
    T.shoot('OPP');
    return { hp: G.p2.hp, overclock: G.overclock };
  });
  assert.deepEqual(r, { hp: 6, overclock: false });
});

test('WARDEN: the plate also blocks its own self-shot and comes back every reload', async () => {
  const r = await game((T) => {
    T.start('KNOX', { boss: 'WARDEN', hp: 6 });
    const G = T.cb.G;
    T.setup({ turn: 'P2', chamber: ['LIVE', 'BLANK', 'LIVE'], p2Hp: 6 });
    T.shoot('SELF', true);
    const self = { hp: G.p2.hp, armor: G.bossArmor };
    T.cb.tasks.length = 0;
    T.cb.dealRound();
    T.cb.flush(() => T.cb.phase === 'TURN' || T.cb.phase === 'RESOLVING');
    return { self, reloaded: G.bossArmor, chip: document.body.innerHTML.includes('PLATE UP') };
  });
  assert.deepEqual(r.self, { hp: 6, armor: 0 });
  assert.equal(r.reloaded, 1);
  assert.ok(r.chip, 'plate tell is shown');
});

test('normal rivals have no plate', async () => {
  const r = await game((T) => {
    T.start('KNOX');
    const G = T.cb.G;
    T.setup({ chamber: ['LIVE', 'BLANK'], p2Hp: 5 });
    T.shoot('OPP');
    return { hp: G.p2.hp, boss: G.boss };
  });
  assert.deepEqual(r, { hp: 4, boss: null });
});

test('MIMIC: copies every item the player uses until its tray is full', async () => {
  const r = await game((T) => {
    T.start('ECHO', { boss: 'MIMIC', hp: 6 });
    T.setup({ chamber: ['BLANK', 'LIVE', 'BLANK'], p1Items: ['SCANNER', 'GROUND'], p2Items: [], rail: 2 });
    T.cb.useItem(0);
    T.cb.flush(() => T.cb.phase === 'TURN');
    const copied = T.types('p2');
    T.setup({ chamber: ['BLANK', 'LIVE', 'BLANK'], p1Items: ['GROUND'], p2Items: ['EJECT', 'EJECT', 'EJECT', 'EJECT', 'EJECT', 'EJECT'], rail: 2 });
    T.cb.useItem(0);
    T.cb.flush(() => T.cb.phase === 'TURN');
    return { copied, full: T.types('p2').length, chip: document.body.innerHTML.includes('MIRROR') };
  });
  assert.deepEqual(r.copied, ['SCANNER']);
  assert.equal(r.full, 6);
  assert.ok(r.chip);
});

test('MIMIC does not copy the rival\'s own items, and normal rivals copy nothing', async () => {
  const r = await game((T) => {
    T.start('ECHO');
    T.setup({ chamber: ['BLANK', 'LIVE'], p1Items: ['SCANNER'], p2Items: [] });
    T.cb.useItem(0);
    T.cb.flush(() => T.cb.phase === 'TURN');
    return T.types('p2');
  });
  assert.deepEqual(r, []);
});

test('OVERSEER: every reload sets the rail to 2/4, up or down', async () => {
  const r = await game((T) => {
    T.start('VEX_CALC', { boss: 'OVERSEER', hp: 6 });
    const G = T.cb.G;
    const atStart = G.rail;
    const out = [];
    for (const before of [0, 3]) {
      T.cb.tasks.length = 0;
      G.rail = before;
      T.cb.dealRound();
      out.push(G.rail);
      T.cb.flush(() => T.cb.phase === 'TURN' || T.cb.phase === 'RESOLVING');
    }
    return { atStart, out, chip: document.body.innerHTML.includes('HOT HOUSE') };
  });
  assert.equal(r.atStart, 2);
  assert.deepEqual(r.out, [2, 2]);
  assert.ok(r.chip);
});

test('the map shows the boss name and rule, and asks before the boss duel', async () => {
  const r = await game((T) => {
    const C = T.cb.Campaign;
    C.start(31);
    const def = T.cb.campaignBossOf(C.run.map.at(-1)[0]);
    const label = document.querySelector('.map-node.t-boss .mn-lbl').textContent;
    const hint = document.getElementById('mapHint').textContent;
    const run = C.run; const rest = run.map[6][0];
    run.at = rest.id; run.visited = [rest.id];
    C.enter('BOSS');
    const asked = { open: document.getElementById('choiceModal').classList.contains('open'), phase: T.cb.phase };
    [...document.querySelectorAll('#choiceOpts .choice-opt')].find((b) => /NOT YET/.test(b.textContent)).click();
    return { def: def.name, short: def.short, label, hint, asked, stillMap: T.cb.phase, pending: run.pending };
  });
  assert.equal(r.label, r.def);
  assert.equal(r.hint, `Boss: ${r.def} · ${r.short}`);
  assert.deepEqual(r.asked, { open: true, phase: 'MAP' });
  assert.equal(r.stillMap, 'MAP');
  assert.equal(r.pending, null);
});
