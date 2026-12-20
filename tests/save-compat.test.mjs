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
