// Campaign: seeded branching map, fights that carry HP/items/credits, rewards,
// shop, rest, events, boss, payouts and saving the run between sessions.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame, launch, openGame } from './harness.mjs';

const game = useGame(test);

test('maps are deterministic per seed and always well formed', async () => {
  const r = await game((T) => {
    const { CAMPAIGN_FLOORS, CAMPAIGN_LANES } = T.cb.campaignConsts;
    const problems = [];
    const same = JSON.stringify(T.cb.genCampaignMap(1234)) === JSON.stringify(T.cb.genCampaignMap(1234));
    const differs = JSON.stringify(T.cb.genCampaignMap(1234)) !== JSON.stringify(T.cb.genCampaignMap(1235));
    for (let seed = 1; seed <= 300; seed++) {
      const map = T.cb.genCampaignMap(seed);
      const flat = map.flat();
      const byId = Object.fromEntries(flat.map((n) => [n.id, n]));
      const bad = (msg) => problems.push(`seed ${seed}: ${msg}`);
      if (map.length !== CAMPAIGN_FLOORS) bad('floor count');
      if (!map[0].every((n) => n.type === 'DUEL')) bad('floor 1 must be duels');
      if (!map[CAMPAIGN_FLOORS - 2].every((n) => n.type === 'REST')) bad('floor before boss must be rests');
      if (map[CAMPAIGN_FLOORS - 1].length !== 1 || map[CAMPAIGN_FLOORS - 1][0].type !== 'BOSS') bad('single boss');
      if (!flat.some((n) => n.type === 'SHOP')) bad('no shop');
      if (map[1].some((n) => ['ELITE', 'SHOP', 'REST'].includes(n.type))) bad('floor 2 too harsh');
      for (const fl of map.slice(0, -1)) if (fl.length < 3 || fl.length > CAMPAIGN_LANES) bad('floor width');
      for (const n of flat) {
        if (n.floor < CAMPAIGN_FLOORS - 1 && !n.next.length) bad(`${n.id} is a dead end`);
        for (const id of n.next) {
          const m = byId[id];
          if (!m || m.floor !== n.floor + 1) bad(`${n.id} -> ${id} skips a floor`);
          else if (m.type !== 'BOSS' && Math.abs(m.lane - n.lane) > 1) bad(`${n.id} -> ${id} jumps lanes`);
        }
        if (['DUEL', 'ELITE', 'BOSS'].includes(n.type) && !(n.oppId && n.stage && n.hp >= 3)) bad(`${n.id} has no rival`);
      }
      for (const n of flat) if (n.floor > 0 && !flat.some((p) => p.next.includes(n.id))) bad(`${n.id} unreachable`);
      // Paths between two floors never cross.
      for (let f = 0; f < CAMPAIGN_FLOORS - 2; f++) {
        const edges = map[f].flatMap((a) => a.next.map((id) => [a.lane, byId[id].lane]));
        for (const [a1, b1] of edges) for (const [a2, b2] of edges) if ((a2 - a1) * (b2 - b1) < 0) bad(`crossing on floor ${f + 1}`);
      }
    }
    return { same, differs, problems: [...new Set(problems)].slice(0, 10) };
  });
  assert.ok(r.same, 'same seed, same map');
  assert.ok(r.differs, 'different seed, different map');
  assert.deepEqual(r.problems, []);
});

test('a new campaign is saved and opens the map on floor 1', async () => {
  const r = await game((T) => {
    T.cb.Campaign.start(42);
    const run = T.cb.Campaign.run;
    const stored = JSON.parse(localStorage.getItem('circuit_breaker_save_v14_3')).data.cb13_stats.run;
    return {
      phase: T.cb.phase, mapShown: document.getElementById('mapScreen').classList.contains('active'),
      hp: run.hp, maxHp: run.maxHp, cr: run.cr, items: run.items, seed: run.seed,
      avail: T.cb.Campaign.available().map((n) => n.floor),
      openNodes: document.querySelectorAll('.map-node.open').length,
      storedSeed: stored && stored.seed, enterLocked: T.cb.Campaign.enter('BOSS')
    };
  });
  assert.equal(r.phase, 'MAP');
  assert.ok(r.mapShown);
  assert.deepEqual({ hp: r.hp, maxHp: r.maxHp, cr: r.cr, items: r.items, seed: r.seed }, { hp: 5, maxHp: 5, cr: 0, items: [], seed: 42 });
  assert.ok(r.avail.length >= 3 && r.avail.every((f) => f === 0));
  assert.equal(r.openNodes, r.avail.length);
  assert.equal(r.storedSeed, 42);
  assert.equal(r.enterLocked, false, 'cannot jump to the boss');
});

test('Supply Depot kits start the campaign with their items', async () => {
  const r = await game((T) => {
    T.cb.stats.perks = ['KIT_SCAN', 'KIT_CELL'];
    T.cb.Campaign.start(7);
    return T.cb.Campaign.run.items;
  });
  assert.deepEqual(r, ['SCANNER', 'PATCH']);
});

test('a duel uses the run HP, max HP, items and credits, and hides RESTART', async () => {
  const r = await game((T) => {
    const C = T.cb.Campaign;
    C.start(99);
    Object.assign(C.run, { hp: 3, maxHp: 6, items: ['FUSE'], cr: 40 });
    const node = C.available()[0];
    C.enter(node.id);
    const G = T.cb.G;
    return {
      mode: G.mode, p1: [G.p1.hp, G.p1.maxHp], p2: [G.p2.hp, G.p2.maxHp], items: G.p1.items.map((x) => x.type).slice(0, 1),
      runCr: G.runCr, node: G.campaignNode, wanted: node.id, nodeHp: node.hp, pending: C.run.pending,
      restartHidden: document.getElementById('btnRestart').classList.contains('hidden'),
      pool: G.itemPool
    };
  });
  assert.equal(r.mode, 'CAMPAIGN');
  assert.deepEqual(r.p1, [3, 6]);
  assert.deepEqual(r.p2, [r.nodeHp, r.nodeHp]);
  assert.deepEqual(r.items, ['FUSE']);
  assert.equal(r.runCr, 40);
  assert.equal(r.node, r.wanted);
  assert.equal(r.pending, r.wanted);
  assert.ok(r.restartHidden);
  assert.deepEqual(r.pool, ['SCANNER', 'EJECT', 'PATCH']);
});

test('winning a duel returns to the map with +1 HP, credits and a component to pick', async () => {
  const r = await game((T) => {
    const C = T.cb.Campaign;
    C.start(5);
    const node = C.available()[0];
    C.enter(node.id);
    const G = T.cb.G;
    G.p1.hp = 2; G.p1.items = []; G.runCr = 12; G.p2.hp = 0;
    T.cb.endMatch(true);
    const run = C.run;
    const modal = document.getElementById('choiceModal').classList.contains('open');
    const labels = [...document.querySelectorAll('#choiceOpts .choice-opt b')].map((b) => b.textContent);
    const afterWin = { phase: T.cb.phase, hp: run.hp, cr: run.cr, at: run.at, pending: run.pending, visited: run.visited.slice() };
    document.querySelector('#choiceOpts .choice-opt').click();
    return { node: node.id, afterWin, modal, labels, items: run.items.slice(), closed: !document.getElementById('choiceModal').classList.contains('open'),
      next: C.available().map((n) => n.floor), duelCr: T.cb.campaignConsts.CAMPAIGN_DUEL_CR };
  });
  assert.equal(r.afterWin.phase, 'MAP');
  assert.equal(r.afterWin.hp, 3);
  assert.equal(r.afterWin.cr, 12 + r.duelCr);
  assert.equal(r.afterWin.at, r.node);
  assert.equal(r.afterWin.pending, null);
  assert.deepEqual(r.afterWin.visited, [r.node]);
  assert.ok(r.modal);
  assert.equal(r.labels.length, 4, '3 components + skip');
  assert.match(r.labels[3], /SKIP/);
  assert.equal(r.items.length, 1);
  assert.ok(r.closed);
  assert.ok(r.next.length && r.next.every((f) => f === 1));
});

test('skipping the component pays credits instead', async () => {
  const r = await game((T) => {
    const C = T.cb.Campaign;
    C.start(6);
    C.enter(C.available()[0].id);
    T.cb.G.runCr = 0; T.cb.G.p1.items = []; T.cb.G.p2.hp = 0;
    T.cb.endMatch(true);
    const opts = [...document.querySelectorAll('#choiceOpts .choice-opt')];
    opts[opts.length - 1].click();
    return { cr: C.run.cr, items: C.run.items.length, want: T.cb.campaignConsts.CAMPAIGN_DUEL_CR + T.cb.campaignConsts.CAMPAIGN_SKIP_CR };
  });
  assert.equal(r.cr, r.want);
  assert.equal(r.items, 0);
});

test('losing a duel ends the run and banks half the run credits', async () => {
  const r = await game((T) => {
    const C = T.cb.Campaign;
    T.cb.stats.bank = 100;
    C.start(8);
    C.enter(C.available()[0].id);
    T.cb.G.runCr = 50; T.cb.G.p1.hp = 0;
    T.cb.endMatch(false);
    return { run: C.run, bank: T.cb.stats.bank, receipt: document.getElementById('receiptModal').classList.contains('open'),
      again: document.getElementById('btnRecAgain').textContent, rows: document.getElementById('recRows').textContent };
  });
  assert.equal(r.run, null);
  assert.equal(r.bank, 125);
  assert.ok(r.receipt);
  assert.equal(r.again, 'NEW CAMPAIGN');
  assert.match(r.rows, /Floor Reached1\/8/);
});

test('beating the boss wins the run with the campaign bonus', async () => {
  const r = await game((T) => {
    const C = T.cb.Campaign;
    T.cb.stats.bank = 0; const wins = T.cb.stats.wins;
    C.start(9);
    const run = C.run;
    const rest = run.map[6][0];
    run.at = rest.id; run.visited = [rest.id];
    C.enter('BOSS');
    const intro = document.getElementById('choiceTitle').textContent;
    [...document.querySelectorAll('#choiceOpts .choice-opt')].find((b) => /SIT DOWN/.test(b.textContent)).click();
    const G = T.cb.G;
    const def = T.cb.BOSSES[G.boss];
    const boss = { hp: G.p2.maxHp, stage: G.stage === def.stage, twist: G.twist, tag: G.sectorTag, name: G.oppDef.name === def.name, intro: intro === `BOSS · ${def.name}` };
    G.runCr = 100; G.p2.hp = 0;
    T.cb.endMatch(true);
    return { boss, run: C.run, bank: T.cb.stats.bank, wins: T.cb.stats.wins - wins, stamp: document.getElementById('recStamp').textContent,
      rows: document.getElementById('recRows').textContent, bonus: T.cb.campaignConsts.CAMPAIGN_WIN_BONUS };
  });
  assert.deepEqual(r.boss, { hp: 6, stage: true, twist: null, tag: 'FLOOR 8/8 · BOSS', name: true, intro: true });
  assert.equal(r.run, null);
  assert.equal(r.bank, 100 + r.bonus);
  assert.equal(r.wins, 1);
  assert.match(r.stamp, /VICTORY/);
  assert.match(r.rows, /Floor Reached8\/8/);
});

test('the shop sells items, repairs and reinforcement for run credits', async () => {
  const r = await game((T) => {
    const C = T.cb.Campaign;
    C.start(11);
    const run = C.run;
    const shop = run.map[0][0]; shop.type = 'SHOP';
    Object.assign(run, { cr: 200, hp: 3, maxHp: 5, items: [] });
    C.enter(shop.id);
    const btns = () => [...document.querySelectorAll('#choiceOpts .choice-opt')];
    const first = btns()[0].querySelector('b').textContent;
    btns()[0].click();
    const afterItem = { cr: run.cr, items: run.items.slice(), sold: btns()[0].disabled };
    btns().find((b) => /REPAIR/.test(b.textContent)).click();
    btns().find((b) => /REINFORCE/.test(b.textContent)).click();
    const after = { cr: run.cr, hp: run.hp, maxHp: run.maxHp };
    btns().find((b) => /LEAVE/.test(b.textContent)).click();
    return { first, afterItem, after, at: run.at, shopId: shop.id, prices: T.cb.campaignConsts.SHOP_PRICES };
  });
  const item = r.afterItem.items[0];
  assert.ok(item);
  assert.match(r.first, new RegExp(`${r.prices[item]} CR`));
  assert.equal(r.afterItem.cr, 200 - r.prices[item]);
  assert.ok(r.afterItem.sold, 'each offer sells once');
  assert.deepEqual(r.after, { cr: 200 - r.prices[item] - 30 - 90, hp: 5, maxHp: 6 });
  assert.equal(r.at, r.shopId);
});

test('rests heal 2 HP (capped) or add 1 max HP', async () => {
  const r = await game((T) => {
    const C = T.cb.Campaign;
    const out = [];
    for (const pick of ['PATCH UP', 'REINFORCE']) {
      C.start(12);
      const run = C.run;
      const rest = run.map[0][0]; rest.type = 'REST';
      Object.assign(run, { hp: 4, maxHp: 5 });
      C.enter(rest.id);
      [...document.querySelectorAll('#choiceOpts .choice-opt')].find((b) => b.textContent.includes(pick)).click();
      out.push({ hp: run.hp, maxHp: run.maxHp, at: run.at === rest.id });
      document.querySelector('#choiceOpts .choice-opt').click();
    }
    return out;
  });
  assert.deepEqual(r, [{ hp: 5, maxHp: 5, at: true }, { hp: 4, maxHp: 6, at: true }]);
});

test('every event option applies safely: HP stays at 1+, credits never go negative', async () => {
  const r = await game((T) => {
    const out = [];
    for (const ev of T.cb.campaignConsts.CAMPAIGN_EVENTS) {
      ev.options.forEach((o, i) => {
        for (const roll of [0.1, 0.9]) {
          const run = { hp: 2, maxHp: 5, cr: 30, items: [] };
          const allowed = o.ok ? o.ok(run) : true;
          if (!allowed) continue;
          const msg = o.apply(run, () => roll);
          out.push({ id: `${ev.id}/${i}`, ok: typeof msg === 'string' && msg.length > 0 && run.hp >= 1 && run.cr >= 0 && run.items.length <= 6 });
        }
      });
    }
    return out;
  });
  assert.ok(r.length >= 12);
  assert.deepEqual(r.filter((x) => !x.ok), []);
});

test('an event is fixed per node and completes the node once chosen', async () => {
  const r = await game((T) => {
    const C = T.cb.Campaign;
    C.start(13);
    const run = C.run;
    const ev = run.map[0][0]; ev.type = 'EVENT';
    C.enter(ev.id);
    const t1 = document.getElementById('choiceTitle').textContent;
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    C.enter(ev.id);
    const t2 = document.getElementById('choiceTitle').textContent;
    const opts = [...document.querySelectorAll('#choiceOpts .choice-opt')];
    opts[opts.length - 1].click();
    return { t1, t2, at: run.at === ev.id, result: document.getElementById('choiceText').textContent };
  });
  assert.equal(r.t1, r.t2);
  assert.ok(r.at);
  assert.ok(r.result.length > 0);
});

test('abandoning banks half the run credits and clears the run', async () => {
  const r = await game((T) => {
    T.cb.stats.bank = 0;
    T.cb.Campaign.start(14);
    T.cb.Campaign.run.cr = 81;
    T.cb.Campaign.abandon();
    return { run: T.cb.Campaign.run, bank: T.cb.stats.bank, phase: T.cb.phase, pill: document.getElementById('campaignPill').textContent };
  });
  assert.deepEqual(r, { run: null, bank: 40, phase: 'HOME', pill: 'START' });
});

test('the home card offers CONTINUE while a run is saved', async () => {
  const r = await game((T) => {
    const pill = () => document.getElementById('campaignPill').textContent;
    const before = pill();
    T.cb.Campaign.start(15);
    document.getElementById('btnMapMenu').click();
    [...document.querySelectorAll('#choiceOpts .choice-opt')].find((b) => /EXIT/.test(b.textContent)).click();
    return { before, after: pill(), phase: T.cb.phase, desc: document.getElementById('campaignDesc').textContent };
  });
  assert.equal(r.before, 'START');
  assert.equal(r.after, 'CONTINUE');
  assert.equal(r.phase, 'HOME');
  assert.match(r.desc, /Floor 1\/8 · HP 5\/5 · 0 CR/);
});

async function loadWithRun(run) {
  const { browser, context } = await launch();
  try {
    await context.addInitScript((r) => {
      localStorage.setItem('circuit_breaker_save_v14_3', JSON.stringify({ version: 14.3, data: { cb13_stats: { ver: 14.3, bank: 77, wins: 2, lore: [1], mem: {}, tutorialDone: true, perks: [], run: r } } }));
    }, run);
    const page = await openGame(context);
    const r = await page.evaluate(() => {
      const cb = window.__CB__;
      const out = { bank: cb.stats.bank, pill: document.getElementById('campaignPill').textContent, run: cb.Campaign.run };
      if (cb.Campaign.run) { document.getElementById('btnCampaign').click(); out.phase = cb.phase; out.avail = cb.Campaign.available().map((n) => n.id); }
      return out;
    });
    assert.deepEqual(page.errors, []);
    return r;
  } finally { await browser.close(); }
}

test('a saved run survives closing the app and resumes on the map', async () => {
  const { browser, context } = await launch();
  let saved;
  try {
    const page = await openGame(context);
    saved = await page.evaluate(() => {
      const C = window.__CB__.Campaign;
      C.start(321);
      const first = C.available()[0];
      C.run.at = first.id; C.run.visited = [first.id]; C.run.hp = 4; C.run.cr = 55;
      C.save();
      return JSON.parse(localStorage.getItem('circuit_breaker_save_v14_3')).data.cb13_stats.run;
    });
  } finally { await browser.close(); }
  const r = await loadWithRun(saved);
  assert.equal(r.bank, 77);
  assert.equal(r.pill, 'CONTINUE');
  assert.equal(r.run.cr, 55);
  assert.equal(r.run.hp, 4);
  assert.equal(r.phase, 'MAP');
  const first = saved.map[0].find((n) => n.id === saved.at);
  assert.deepEqual(r.avail, first.next);
});

test('a broken saved run is dropped without touching the rest of the save', async () => {
  const r = await loadWithRun({ v: 1, map: 'nope' });
  assert.equal(r.run, null);
  assert.equal(r.bank, 77);
  assert.equal(r.pill, 'START');
});

test('the first two floors mix three gentle rivals', async () => {
  const floors = await game((T) => {
    const out = [];
    for (let seed = 1; seed <= 40; seed++) {
      const map = T.cb.genCampaignMap(seed);
      out.push(map.slice(0, 2).map((fl) => fl.filter((n) => n.type === 'DUEL').map((n) => `${n.oppId}/${n.stage}/${n.hp}`)));
    }
    return out;
  });
  for (const [first, second] of floors) {
    assert.equal(new Set(first).size, first.length, 'floor 1 never repeats a rival');
    for (const f of [...first, ...second]) assert.match(f, /^(VEX_CAUTIOUS|VEX_GAMBLER|MIRA)\/STD\/3$/);
  }
});
