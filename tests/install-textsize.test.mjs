// INSTALL button and Settings → Text Size.
import test from 'node:test';
import assert from 'node:assert/strict';
import { useGame } from './harness.mjs';

const game = useGame(test);

test('text size cycles Normal, Large, Extra large, scales the text and is saved', async () => {
  const r = await game(() => {
    const size = () => parseFloat(getComputedStyle($('btnHomeFeedback')).fontSize);
    const base = size();
    const seen = [];
    for (let i = 0; i < 3; i++) { $('btnTextSize').click(); seen.push([$('btnTextSize').textContent, prefs.textSize, Math.round(size() / base * 100)]); }
    return seen;
  });
  assert.deepEqual(r, [['Large', 'l', 115], ['Extra large', 'xl', 130], ['Normal', 'n', 100]]);
});

test('text size travels with export/import and a wrong value is refused', async () => {
  const r = await game(() => {
    const file = (v) => JSON.stringify({ format: BACKUP_FORMAT, schema: SCHEMA_VER, data: { cb13_prefs: { textSize: v }, cb13_stats: {} } });
    return [Backup.parse(file('xl')).data.cb13_prefs.textSize, Backup.parse(file('huge')).error];
  });
  assert.deepEqual(r, ['xl', 'bad-prefs']);
});

test('INSTALL uses the browser dialog when there is one, and hides after accepting', async () => {
  const r = await game(async () => {
    Install.done = false; Install.refresh();
    const before = $('btnInstall').hidden;
    let asked = 0;
    const e = new Event('beforeinstallprompt', { cancelable: true });
    e.prompt = async () => { asked++; };
    e.userChoice = Promise.resolve({ outcome: 'accepted' });
    dispatchEvent(e);
    await Install.run();
    return { before, asked, held: e.defaultPrevented, after: $('btnInstall').hidden, row: $('installRow').hidden };
  });
  assert.deepEqual(r, { before: false, asked: 1, held: true, after: true, row: true });
});

test('without a browser dialog INSTALL shows the steps for the device', async () => {
  const r = await game(async () => {
    Install.done = false; Install.prompt = null; Install.refresh();
    $('btnInstall').click();
    return {
      open: $('installModal').classList.contains('open'),
      iphone: Install.steps('iPhone'), ipad: Install.steps('Macintosh', 5), android: Install.steps('Android'), pc: Install.steps('Windows NT')
    };
  });
  assert.equal(r.open, true);
  assert.match(r.iphone, /iPhone/);
  assert.equal(r.ipad, r.iphone);
  assert.match(r.android, /Android/);
  assert.match(r.pc, /Chrome or Edge/);
});
