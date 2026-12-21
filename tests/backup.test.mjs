// Settings sheet, save export/import with validation, backup of the old save, delete confirmation.
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, openGame } from './harness.mjs';

async function withGame(fn, { save = null } = {}) {
  const { browser, context } = await launch();
  try {
    if (save) await context.addInitScript((b) => { localStorage.setItem('circuit_breaker_save_v14_3', JSON.stringify({ version: 14.3, data: b })); }, save);
    const page = await openGame(context);
    const out = await fn(page);
    assert.deepEqual(page.errors, []);
    return out;
  } finally { await browser.close(); }
}
const SAVE = { cb13_stats: { ver: 14.3, bank: 820, wins: 4, iron: 1, bluffs: 2, lore: [1, 2, 4], mem: {}, tutorialDone: true, perks: ['KIT_SCAN'], record: { VEX_CAUTIOUS: { w: 2, l: 1 } } }, cb13_prefs: { ver: 14.3, mute: true, hand: 'L' } };

test('export is a small JSON that parses back to the same progress', () => withGame(async (page) => {
  const r = await page.evaluate(() => {
    const text = Backup.text();
    const p = Backup.parse(text);
    return { size: text.length, ok: p.ok, bank: p.data.cb13_stats.bank, lore: p.data.cb13_stats.lore, perks: p.data.cb13_stats.perks, mute: p.data.cb13_prefs.mute, hand: p.data.cb13_prefs.hand, name: Backup.filename(new Date('2026-03-04T10:00:00Z')) };
  });
  assert.ok(r.size < 5000);
  assert.deepEqual({ ok: r.ok, bank: r.bank, lore: r.lore, perks: r.perks, mute: r.mute, hand: r.hand }, { ok: true, bank: 820, lore: [1, 2, 4], perks: ['KIT_SCAN'], mute: true, hand: 'L' });
  assert.equal(r.name, 'circuitbreaker-save-2026-03-04.json');
}, { save: SAVE }));

test('parse() refuses bad input with a reason and never throws', () => withGame(async (page) => {
  const r = await page.evaluate(() => {
    const good = JSON.parse(Backup.text());
    const mut = (f) => { const c = JSON.parse(JSON.stringify(good)); f(c); return Backup.parse(JSON.stringify(c)).error; };
    return {
      empty: Backup.parse('').error, spaces: Backup.parse('   ').error, junk: Backup.parse('{nope').error,
      array: Backup.parse('[1]').error, other: Backup.parse('{"hello":1}').error,
      huge: Backup.parse('x'.repeat(BACKUP_MAX_BYTES + 1)).error,
      nonString: Backup.parse(null).error,
      newer: mut((c) => { c.schema = 99; }),
      bankStr: mut((c) => { c.data.cb13_stats.bank = '999'; }),
      bankNeg: mut((c) => { c.data.cb13_stats.bank = -5; }),
      bankInf: mut((c) => { c.data.cb13_stats.bank = 1e12; }),
      lore: mut((c) => { c.data.cb13_stats.lore = ['a']; }),
      perks: mut((c) => { c.data.cb13_stats.perks = [1]; }),
      record: mut((c) => { c.data.cb13_stats.record = { X: { w: 'a', l: 1 } }; }),
      run: mut((c) => { c.data.cb13_stats.run = { v: 1 }; }),
      hand: mut((c) => { c.data.cb13_prefs.hand = 'X'; }),
      vol: mut((c) => { c.data.cb13_prefs.master = 7; }),
      noStats: mut((c) => { delete c.data.cb13_stats; })
    };
  });
  assert.deepEqual(r, {
    empty: 'empty', spaces: 'empty', junk: 'not-json', array: 'not-a-save', other: 'not-a-save', huge: 'too-big', nonString: 'empty',
    newer: 'too-new', bankStr: 'bad-stats', bankNeg: 'bad-stats', bankInf: 'bad-stats', lore: 'bad-stats', perks: 'bad-stats', record: 'bad-stats',
    run: 'bad-stats', hand: 'bad-prefs', vol: 'bad-prefs', noStats: 'bad-stats'
  });
}, { save: SAVE }));

test('prototype-polluting keys in a file are dropped', () => withGame(async (page) => {
  const r = await page.evaluate(() => {
    const text = Backup.text().replace('"mem":{}', '"mem":{"__proto__":{"polluted":true},"ok":1}');
    const p = Backup.parse(text);
    return { ok: p.ok, polluted: ({}).polluted === true, mem: p.data.cb13_stats.mem };
  });
  assert.deepEqual(r, { ok: true, polluted: false, mem: { ok: 1 } });
}, { save: SAVE }));

test('importing a bad file leaves the save untouched; a good one replaces it and keeps the old one as backup', () => withGame(async (page) => {
  const before = await page.evaluate(() => localStorage.getItem('circuit_breaker_save_v14_3'));
  const bad = await page.evaluate(() => {
    const ok = Backup.importText('{"format":"circuitbreaker-save","schema":14.3,"data":{"cb13_stats":{"bank":"lots"}}}');
    return { ok, now: localStorage.getItem('circuit_breaker_save_v14_3'), backup: localStorage.getItem(BACKUP_KEY), msg: $('bkStatus').textContent, err: $('bkStatus').classList.contains('err') };
  });
  assert.equal(bad.ok, false);
  assert.equal(bad.now, before);
  assert.equal(bad.backup, null);
  assert.match(bad.msg, /damaged/);
  assert.ok(bad.err);
  const good = await page.evaluate(() => {
    Backup.reload = () => {}; // keep the page for inspection
    const incoming = JSON.stringify({ format: 'circuitbreaker-save', schema: 14.3, app: '1.0.0', data: { cb13_stats: { bank: 55, wins: 9, lore: [1, 3] } } });
    const ok = Backup.importText(incoming);
    const live = JSON.parse(localStorage.getItem('circuit_breaker_save_v14_3')).data;
    return { ok, bank: live.cb13_stats.bank, wins: live.cb13_stats.wins, backup: localStorage.getItem(BACKUP_KEY) };
  });
  assert.deepEqual({ ok: good.ok, bank: good.bank, wins: good.wins }, { ok: true, bank: 55, wins: 9 });
  assert.equal(good.backup, before);
}, { save: SAVE }));

test('an imported save loads on the next start, and restore() puts the old save back', () => withGame(async (page) => {
  // The test harness clears localStorage on every navigation, so check the stored bytes and boot a fresh page from them.
  const stored = await page.evaluate(() => {
    Backup.reload = () => {};
    Backup.importText(JSON.stringify({ format: 'circuitbreaker-save', schema: 14.3, data: { cb13_stats: { bank: 55, wins: 9, lore: [1, 3], tutorialDone: true } } }));
    return { live: localStorage.getItem('circuit_breaker_save_v14_3'), backup: localStorage.getItem(BACKUP_KEY) };
  });
  const boot = async (raw) => {
    const { browser, context } = await launch();
    try {
      await context.addInitScript((r) => { localStorage.setItem('circuit_breaker_save_v14_3', r); }, raw);
      const p2 = await openGame(context);
      const bank = await p2.evaluate(() => window.__CB__.stats.bank);
      assert.deepEqual(p2.errors, []);
      return bank;
    } finally { await browser.close(); }
  };
  assert.equal(await boot(stored.live), 55);
  const restored = await page.evaluate(() => { const ok = Backup.restore(); return { ok, live: localStorage.getItem('circuit_breaker_save_v14_3'), backup: localStorage.getItem(BACKUP_KEY) }; });
  assert.equal(restored.ok, true);
  assert.equal(await boot(restored.live), 820);
  assert.equal(restored.backup, stored.live, 'the imported save is now the backup, so a restore can be undone');
}, { save: SAVE }));

test('the import sheet: pasting bad text shows a message, nothing changes', () => withGame(async (page) => {
  await page.evaluate(() => document.getElementById('btnHomeSet').click());
  await page.click('#btnSetBackup');
  assert.equal(await page.evaluate(() => document.getElementById('bkModal').classList.contains('open')), true);
  assert.equal(await page.locator('#bkRestore').isDisabled(), true);
  await page.fill('#bkText', 'hello');
  await page.click('#bkImportText');
  assert.match(await page.textContent('#bkStatus'), /not a readable save/);
  assert.equal(await page.evaluate(() => window.__CB__.stats.bank), 820);
}, { save: SAVE }));

test('Delete progress asks first; cancel changes nothing; confirm resets progress, keeps settings and a backup', () => withGame(async (page) => {
  await page.evaluate(() => document.getElementById('btnHomeSet').click());
  await page.click('#btnResetData');
  assert.equal(await page.evaluate(() => document.getElementById('delModal').classList.contains('open')), true);
  assert.equal(await page.evaluate(() => window.__CB__.stats.bank), 820, 'opening the sheet deletes nothing');
  await page.click('#btnDelCancel');
  assert.equal(await page.evaluate(() => window.__CB__.stats.bank), 820);
  assert.equal(await page.evaluate(() => Backup.hasBackup()), false);
  await page.evaluate(() => document.getElementById('btnHomeSet').click());
  await page.click('#btnResetData');
  await page.click('#btnDelConfirm');
  const r = await page.evaluate(() => ({ bank: window.__CB__.stats.bank, wins: window.__CB__.stats.wins, mute: window.__CB__.prefs.mute, hand: window.__CB__.prefs.hand, backup: Backup.hasBackup(), home: document.getElementById('stCr').textContent }));
  assert.deepEqual(r, { bank: 0, wins: 0, mute: true, hand: 'L', backup: true, home: '0' });
  const back = await page.evaluate(() => { Backup.restore(); return JSON.parse(localStorage.getItem('circuit_breaker_save_v14_3')).data.cb13_stats.bank; });
  assert.equal(back, 820);
}, { save: SAVE }));

test('reduced motion starts ON when the device asks for it, and the Settings sheet is grouped', async () => {
  const { browser, context } = await launch();
  try {
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('http://circuitbreaker.test/');
    await page.waitForFunction(() => Boolean(window.__CB__));
    assert.equal(await page.evaluate(() => window.__CB__.prefs.reducedMotion), true);
    const secs = await page.evaluate(() => [...document.querySelectorAll('#setModal .set-sec')].map((e) => e.textContent));
    assert.deepEqual(secs, ['LANGUAGE', 'SOUND', 'GAMEPLAY', 'SAVE', 'ABOUT']);
  } finally { await browser.close(); }
});
