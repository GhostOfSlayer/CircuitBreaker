// Saves written before the Supply Depot / longer Solo ladder must keep loading.
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, openGame } from './harness.mjs';

async function loadWith(key, bundle, version) {
  const { browser, context } = await launch();
  try {
    await context.addInitScript(([k, b, v]) => {
      localStorage.setItem(k, JSON.stringify({ version: v, data: b }));
    }, [key, bundle, version]);
    const page = await openGame(context);
    const r = await page.evaluate(() => {
      const s = window.__CB__.stats;
      return { bank: s.bank, wins: s.wins, perks: s.perks, lore: s.lore, tutorialDone: s.tutorialDone, home: document.getElementById('stCr').textContent };
    });
    assert.deepEqual(page.errors, []);
    return r;
  } finally { await browser.close(); }
}

test('a v14.3 save without perks loads with its bank intact and no perks', async () => {
  const r = await loadWith('circuit_breaker_save_v14_3',
    { cb13_stats: { ver: 14.3, bank: 820, wins: 4, iron: 1, bluffs: 2, lore: [1, 2, 4], mem: {}, tutorialDone: true } }, 14.3);
  assert.deepEqual(r, { bank: 820, wins: 4, perks: [], lore: [1, 2, 4], tutorialDone: true, home: '820' });
});

test('an older v14.2 save is migrated and keeps its credits', async () => {
  const r = await loadWith('circuit_breaker_save_v14_2',
    { cb13_stats: { ver: 14.2, bank: 310, wins: 1, lore: [1, 2], mem: {} } }, 14.2);
  assert.equal(r.bank, 310);
  assert.equal(r.wins, 1);
  assert.deepEqual(r.perks, []);
});

test('unknown or malformed perks in a save are dropped', async () => {
  const r = await loadWith('circuit_breaker_save_v14_3',
    { cb13_stats: { ver: 14.3, bank: 5, wins: 0, lore: [1], mem: {}, perks: ['KIT_SCAN', 'BOGUS'] } }, 14.3);
  assert.deepEqual(r.perks, ['KIT_SCAN']);
});

test('an old save with FIELD KIT and MED KIT still starts Solo with SCAN and CELL under the new item set', async () => {
  const { browser, context } = await launch();
  try {
    await context.addInitScript(() => {
      localStorage.setItem('circuit_breaker_save_v14_3', JSON.stringify({ version: 14.3, data: {
        cb13_stats: { ver: 14.3, bank: 0, wins: 2, lore: [1, 2, 3], mem: {}, perks: ['KIT_SCAN', 'KIT_CELL'], tutorialDone: true,
          habits: { selfBlank: 3, oppShot: 5, scanUsed: 4, flipUsed: 2, decoyUsed: 1 } }
      } }));
    });
    const page = await openGame(context);
    const r = await page.evaluate(() => {
      const cb = window.__CB__;
      cb.launchSoloNow();
      cb.flush(() => cb.phase === 'TURN');
      return { start: cb.G.p1.items.slice(0, 2).map((x) => x.type), known: cb.G.p1.items.every((x) => cb.consts.ITEMS.includes(x.type)), habits: cb.stats.habits };
    });
    assert.deepEqual(page.errors, []);
    assert.deepEqual(r.start, ['SCANNER', 'PATCH']);
    assert.ok(r.known);
    assert.equal(r.habits.flipUsed, 2);
  } finally { await browser.close(); }
});
