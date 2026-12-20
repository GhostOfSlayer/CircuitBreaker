// Campaign MODS: each upgrades one item for the player, so items combine into builds.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame, launch, openGame } from './harness.mjs';

const game = useGame(test);


test('every mod upgrades a real item and has a description', async () => {
  const r = await game((T) => T.cb.MOD_IDS.map((id) => ({ id, ok: T.cb.consts.ITEMS.includes(T.cb.MODS[id].pairs) && T.cb.MODS[id].desc.length > 10 })));
  assert.equal(r.length, 9);
  assert.deepEqual(r.filter((x) => !x.ok), []);
});

test('CAPACITOR: SURGE costs 1 rail instead of 2', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); const G = T.cb.G; G.mods = ['CAPACITOR'];
    T.setup({ chamber: ['BLANK', 'LIVE'], p1Items: ['SURGE'], rail: 1 });
    T.cb.useItem(0);
    const withMod = { rail: G.rail, overclock: G.overclock, left: T.types('p1').length };
    G.mods = [];
    T.setup({ chamber: ['BLANK', 'LIVE'], p1Items: ['SURGE'], rail: 1 });
    T.cb.useItem(0);
    return { withMod, without: { rail: G.rail, overclock: G.overclock, left: T.types('p1').length } };
  });
  assert.deepEqual(r.withMod, { rail: 0, overclock: true, left: 0 });
  assert.deepEqual(r.without, { rail: 1, overclock: false, left: 1 });
});

test('FEEDBACK: a rival jolt deals 1 extra damage (SHUNT + FEEDBACK)', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); const G = T.cb.G; G.mods = ['FEEDBACK'];
    T.setup({ turn: 'P2', chamber: ['BLANK', 'LIVE', 'LIVE'], rail: 3, p2Hp: 4 });
    T.shoot('SELF', true);
    const withMod = G.p2.hp;
    G.mods = [];
    T.setup({ turn: 'P2', chamber: ['BLANK', 'LIVE', 'LIVE'], rail: 3, p2Hp: 4 });
    T.shoot('SELF', true);
    return { withMod, without: G.p2.hp };
  });
  assert.deepEqual(r, { withMod: 2, without: 3 });
});

test('FEEDBACK does not make the player\'s own jolts worse', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); const G = T.cb.G; G.mods = ['FEEDBACK'];
    T.setup({ chamber: ['BLANK', 'LIVE'], rail: 3, p1Hp: 4 });
    T.shoot('SELF');
    return G.p1.hp;
  });
  assert.equal(r, 3);
});

test('HEAVY FUSE: when your FUSE eats a jolt, the rival takes 1', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); const G = T.cb.G; G.mods = ['HEAVY_FUSE'];
    T.setup({ chamber: ['BLANK', 'LIVE', 'LIVE'], rail: 3, p1Fuse: true, p1Hp: 3, p2Hp: 4 });
    T.shoot('SELF');
    return { p1: G.p1.hp, p2: G.p2.hp, fuse: G.p1.fuse };
  });
  assert.deepEqual(r, { p1: 3, p2: 3, fuse: false });
});

test('HUNTER: a SCAN that shows a real LIVE arms 2x once per round, never through a DECOY', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); const G = T.cb.G; G.mods = ['HUNTER'];
    T.setup({ chamber: ['LIVE', 'BLANK', 'LIVE'], p1Items: ['SCANNER', 'SCANNER'] });
    T.cb.useItem(0);
    const first = G.overclock;
    G.overclock = false;
    T.cb.useItem(0);
    const second = G.overclock;
    T.cb.dealRound(); T.cb.flush(() => T.cb.phase === 'TURN' || T.cb.phase === 'RESOLVING');
    T.setup({ chamber: ['LIVE', 'BLANK'], p1Items: ['SCANNER'] });
    G.decoyForP2 = true;
    T.cb.useItem(0);
    const decoyed = G.overclock;
    T.setup({ chamber: ['BLANK', 'LIVE'], p1Items: ['SCANNER'] });
    T.cb.useItem(0);
    return { first, second, decoyed, blank: G.overclock };
  });
  assert.deepEqual(r, { first: true, second: false, decoyed: false, blank: false });
});

test('HUNTER + shot: the marked LIVE deals 2 damage', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); const G = T.cb.G; G.mods = ['HUNTER'];
    T.setup({ chamber: ['LIVE', 'BLANK', 'BLANK'], p1Items: ['SCANNER'], p2Hp: 4 });
    T.cb.useItem(0);
    T.shoot('OPP');
    return G.p2.hp;
  });
  assert.equal(r, 2);
});

test('SPLICE EYE: after a SPLICE you see the new top shell', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); const G = T.cb.G; G.mods = ['SPLICE_EYE'];
    T.setup({ chamber: ['BLANK', 'LIVE', 'BLANK'], p1Items: ['SPLICE'] });
    T.cb.useItem(0);
    return { top: G.chamber[0], holo: document.getElementById('holoTxt').textContent, open: document.getElementById('scanHolo').classList.contains('open'), scanned: G.scannedThisTurn };
  });
  assert.deepEqual(r, { top: 'LIVE', holo: 'NEXT: LIVE', open: true, scanned: true });
});

test('TRAP SPRING: a baited rival takes 1 damage', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); const G = T.cb.G; G.mods = ['TRAP_SPRING'];
    T.setup({ turn: 'P2', chamber: ['BLANK', 'LIVE', 'LIVE'], p2Hp: 4 });
    G.p2Baited = true;
    T.shoot('OPP', true);
    return G.p2.hp;
  });
  assert.equal(r, 3);
});

test('RECYCLER: ejecting a LIVE salvages an item; ejecting a BLANK does not', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); T.cb.G.mods = ['RECYCLER'];
    T.setup({ chamber: ['LIVE', 'BLANK', 'BLANK'], p1Items: ['EJECT', 'EJECT'] });
    T.cb.useItem(0);
    const afterLive = T.types('p1').length;
    T.cb.useItem(0);
    return { afterLive, afterBlank: T.types('p1').length };
  });
  assert.deepEqual(r, { afterLive: 2, afterBlank: 1 });
});

test('GROUND ROD: draining 2+ charge restores 1 HP, draining 1 does not', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); const G = T.cb.G; G.mods = ['GROUND_ROD'];
    T.setup({ chamber: ['BLANK', 'LIVE'], p1Items: ['GROUND', 'GROUND'], rail: 2, p1Hp: 2 });
    T.cb.useItem(0);
    const two = G.p1.hp;
    G.rail = 1;
    T.cb.useItem(0);
    return { two, one: G.p1.hp };
  });
  assert.deepEqual(r, { two: 3, one: 3 });
});

test('OVERCHARGE: CELL heals to full instead of max-1', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); const G = T.cb.G; G.mods = ['OVERCHARGE'];
    const max = G.p1.maxHp;
    T.setup({ chamber: ['BLANK', 'LIVE'], p1Items: ['PATCH'], p1Hp: max - 1 });
    T.cb.useItem(0);
    return { hp: G.p1.hp, max };
  });
  assert.equal(r.hp, r.max);
});

test('mods only work for the player: a rival using the same items gets nothing', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); const G = T.cb.G; G.mods = ['CAPACITOR', 'OVERCHARGE'];
    T.setup({ turn: 'P2', chamber: ['BLANK', 'LIVE'], rail: 1 });
    return { cost: T.cb.surgeCost('P2'), mine: T.cb.surgeCost('P1'), has: T.cb.hasMod('CAPACITOR'), two: G.is2P };
  });
  assert.deepEqual(r, { cost: 2, mine: 1, has: true, two: false });
});

test('the duel tray stars items that a mod upgrades', async () => {
  const r = await game((T) => {
    T.start('VEX_CAUTIOUS'); T.cb.G.mods = ['CAPACITOR'];
    T.setup({ chamber: ['BLANK', 'LIVE'], p1Items: ['SURGE', 'SCANNER'] });
    T.cb.render();
    return [...document.querySelectorAll('.it-slot.modded .it-nm')].map((n) => n.textContent);
  });
  assert.deepEqual(r, ['SURGE']);
});

test('campaign: an elite win offers a MOD after the item, and the next duel uses it', async () => {
  const r = await game((T) => {
    const C = T.cb.Campaign;
    C.start(41);
    const node = C.available()[0];
    node.type = 'ELITE';
    C.enter(node.id);
    T.cb.G.p1.items = []; T.cb.G.p2.hp = 0;
    T.cb.endMatch(true);
    const skip = [...document.querySelectorAll('#choiceOpts .choice-opt')].find((b) => /SKIP/.test(b.textContent));
    skip.click();
    const title = document.getElementById('choiceTitle').textContent;
    const offers = [...document.querySelectorAll('#choiceOpts .choice-opt b')].map((b) => b.textContent);
    document.querySelector('#choiceOpts .choice-opt').click();
    const mods = C.run.mods.slice();
    const chips = document.querySelectorAll('#mapMods .map-mod').length;
    C.enter(C.available()[0].id);
    const inDuel = T.cb.G && T.cb.G.mods ? T.cb.G.mods.slice() : null;
    return { title, offers: offers.length, mods, chips, inDuel, type: C.node(C.run.pending || 'x') };
  });
  assert.equal(r.title, 'MOD BAY');
  assert.equal(r.offers, 4, '3 mods + leave');
  assert.equal(r.mods.length, 1);
  assert.equal(r.chips, 1);
  // The next node may be a non-fight; when it is a fight, it carries the mod.
  if (r.inDuel) assert.deepEqual(r.inDuel, r.mods);
});

test('campaign: mod offers skip owned mods and prefer ones whose item is unlocked', async () => {
  const r = await game((T) => {
    const run = { mods: ['CAPACITOR', 'HUNTER'] };
    const pool = ['SCANNER', 'EJECT', 'PATCH'];
    const offers = T.cb.campaignModOffers(run, pool, 3, Math.random);
    const all = T.cb.campaignModOffers({ mods: T.cb.MOD_IDS.slice() }, pool, 3, Math.random);
    return { offers, pairs: offers.map((m) => T.cb.MODS[m].pairs), all };
  });
  assert.ok(!r.offers.includes('CAPACITOR') && !r.offers.includes('HUNTER'));
  assert.ok(r.pairs.includes('EJECT') && r.pairs.includes('PATCH'), 'both unlocked-item mods are offered');
  assert.equal(r.offers.length, 3);
  assert.deepEqual(r.all, []);
});

test('campaign: the shop sells one MOD and item rewards lean toward modded items', async () => {
  const r = await game((T) => {
    const C = T.cb.Campaign;
    C.start(42);
    const run = C.run;
    run.mods = ['RECYCLER'];
    const shop = run.map[0][0]; shop.type = 'SHOP'; run.cr = 200;
    C.enter(shop.id);
    const btn = [...document.querySelectorAll('#choiceOpts .choice-opt')].find((b) => /^MOD /.test(b.querySelector('b').textContent));
    btn.click();
    const bought = run.mods.slice(); const cr = run.cr;
    const reward = C.rewardChoices(run.map[0][1]);
    return { bought, cr, reward };
  });
  assert.equal(r.bought.length, 2);
  assert.equal(r.cr, 120);
  assert.equal(r.reward[0], 'EJECT');
});

test('a campaign run saved before mods loads with an empty mod list', async () => {
  const { browser, context } = await launch();
  try {
    const page0 = await openGame(context);
    const saved = await page0.evaluate(() => { const C = window.__CB__.Campaign; C.start(5); const r = JSON.parse(JSON.stringify(C.run)); delete r.mods; return r; });
    await page0.close();
    await context.addInitScript((run) => {
      localStorage.setItem('circuit_breaker_save_v14_3', JSON.stringify({ version: 14.3, data: { cb13_stats: { ver: 14.3, bank: 0, wins: 0, lore: [1], mem: {}, tutorialDone: true, perks: [], run } } }));
    }, saved);
    const page = await openGame(context);
    const mods = await page.evaluate(() => window.__CB__.Campaign.run.mods);
    assert.deepEqual(mods, []);
    assert.deepEqual(page.errors, []);
  } finally { await browser.close(); }
});
