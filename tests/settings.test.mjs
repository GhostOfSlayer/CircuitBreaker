// Settings: what you choose is kept, progress can be saved, brought back and deleted, and a new version is offered.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { launch, playOn, ROOT } from './harness.mjs';
let g, newer = false; const sw = await readFile(path.join(ROOT, 'sw.js'), 'utf8');
before(async () => { g = await launch((f) => newer && f === '/sw.js' ? sw.replace(/const VERSION = '[\d.]+'/, "const VERSION = '99.0.0'") : null); }); after(() => g.close());
const night = { v: 3, seed: 1, day: '', hard: 0, at: 1, perks: ['BODY'], beat: ['DIM'], bag: [], left: 3, step: 'path', id: 'FLICK', duel: null, offer: null, over: '' };
const ls = { 'panel-learned': 'true', 'panel-news19': 'true', 'panel-news20': 'true', 'panel-night': JSON.stringify(night), 'panel-top': '{"pot":800,"won":false}', 'panel-notes': '{"DIM":{"w":2,"l":1,"n":3,"lies":1,"on":1,"hit":1,"a":[0,0,0,0],"L":[],"T":[]}}', circuit_breaker_save_v14_3: '{}', other: '1' };
const open = async (p) => { await p.click('[data-do=settings]'); await p.waitForSelector('#box .set'); };

test('what you choose in Settings is kept', async () => {
  const p = await g.open({ ls }); await open(p);
  for (const v of ['lang:en', 'sound:false', 'vib:false', 'calm:true', 'text:xl']) await p.click(`#box [data-v="${v}"]`);
  await p.fill('[data-pref=vol]', '0.4'); await p.fill('[data-pref=hum]', '0'); await p.reload(); await open(p);
  assert.deepEqual(await p.evaluate(() => [Lang.code, Sound.on, Prefs.vib, Prefs.calm(), Prefs.text, Prefs.vol, Prefs.hum, document.documentElement.classList.contains('calm'), getComputedStyle(document.body).fontSize]), ['en', false, false, true, 'xl', 0.4, 0, true, '20.8px']);
  assert.deepEqual(p.errors, []);
});
test('progress is saved, deleted, brought back and imported; a bad file changes nothing', async () => {
  const p = await g.open({ ls }), now = () => p.evaluate(() => [store.get('night'), store.get('top'), store.get('notes')]), was = await now();
  await open(p); await p.click('[data-do=backup]'); const [file] = await Promise.all([p.waitForEvent('download'), p.click('[data-do=file]')]); const text = await readFile(await file.path(), 'utf8');
  for (const [bad, say] of [['', /τίποτα/], ['{', /δεν είναι/], ['{"format":"circuitbreaker-save","schema":14,"data":{"cb13_stats":{}}}', /παλιό/], [text.replace('"pot":800', '"pot":"<img src=x>"'), /χαλασμένο/], [text.replace('"id":"FLICK"', '"id":"NOPE"'), /χαλασμένο/], [text.replace('"L":[]', '"L":["<b>"]'), /χαλασμένο/]]) { await p.fill('#bkText', bad); await p.click('[data-do=paste]'); assert.match(await p.innerText('#bkState'), say, bad); }
  assert.deepEqual(await now(), was);
  await p.click('#box [data-do=back]'); await p.click('[data-do=wipe]'); await Promise.all([p.waitForEvent('load'), p.click('[data-do=yes]')]);
  assert.deepEqual(await now(), [null, null, null]); assert.deepEqual(await p.evaluate(() => [localStorage.circuit_breaker_save_v14_3, localStorage.other, store.get('news19')]), [undefined, '1', true]);
  await open(p); await p.click('[data-do=backup]'); await Promise.all([p.waitForEvent('load'), p.click('[data-do=undo]')]); assert.deepEqual(await now(), was);
  await p.evaluate(() => localStorage.removeItem('panel-night')); await open(p); await p.click('[data-do=backup]'); await Promise.all([p.waitForEvent('load'), p.setInputFiles('#bkPick', { name: 'x.json', mimeType: 'application/json', buffer: Buffer.from(text) })]);
  assert.deepEqual(await now(), was); await p.click('[data-do=cont]'); assert.match(await p.innerText('.face'), /FLICK/); assert.deepEqual(p.errors, []);
});
test('a backup taken in the middle of a duel is accepted', async () => {
  const p = await g.open({ ls: { 'panel-learned': 'true', 'panel-news19': 'true', 'panel-news20': 'true' } }); await p.click('[data-do=night]'); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]');
  assert.equal(await p.evaluate(() => Backup.parse(Backup.text()).error), undefined); await p.click('#acts [data-do=me]'); await p.waitForSelector('#acts [data-do=live]'); assert.equal(await p.evaluate(() => Backup.parse(Backup.text()).error), undefined);
  await p.click('#leave'); await p.click('[data-do=cont]'); await playOn(p); assert.equal(await p.evaluate(() => Backup.parse(Backup.text()).error), undefined);
});
test('a new version is offered, and large letters still fit the table', async () => {
  const p = await g.open({ ls: { ...ls, 'panel-prefs': '{"text":"xl"}' } }); await open(p); await p.click('[data-do=update]'); await p.waitForFunction(() => /τελευταία/.test($('upState').textContent));
  newer = true; await p.click('[data-do=update]'); await p.waitForFunction(() => /99\.0\.0/.test($('upState').textContent)); await Promise.all([p.waitForEvent('load'), p.click('[data-do=update]')]); newer = false;
  assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.click('[data-do=cont]'); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]');
  assert.equal(await p.evaluate(() => [...document.querySelectorAll('#desk button, #name, #tag, .say')].filter((b) => b.offsetParent).filter((b) => { const r = b.getBoundingClientRect(); return r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.left < -1 || b.scrollWidth > b.clientWidth + 2; }).map((b) => b.textContent).join()), ''); assert.deepEqual(p.errors, []);
});
test('pause holds the table, and offers the rules and the settings; feedback shows what goes with it', async () => {
  const p = await g.open({ ls, speed: 1 }); await p.click('[data-do=cont]'); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); await p.click('#acts [data-do=me]'); await p.click('#menu');
  const was = await p.evaluate(() => $('msg').textContent + Table.duel.rounds + Table.mode); await p.waitForTimeout(6000); assert.equal(await p.evaluate(() => $('msg').textContent + Table.duel.rounds + Table.mode), was);
  await p.click('#box [data-do=how]'); await p.keyboard.press('Escape'); await p.click('#box [data-do=settings]'); assert.equal(await p.locator('#box [data-do=wipe], #box [data-v^=lang]').count(), 0);
  await p.click('#box [data-v="text:l"]'); await p.click('#box [data-do=back]'); await p.click('#box [data-do=close]'); await p.waitForFunction(() => Table.mode !== 'wait');
  await p.click('#menu'); await p.click('#box [data-do=settings]'); await p.fill('[data-pref=hum]', '0.5'); await p.waitForTimeout(1200); await p.keyboard.press('Escape'); await p.keyboard.press('Escape'); await p.waitForTimeout(500); assert.ok(await p.evaluate(() => Sound.humG.gain.value > 0.008), 'the hum comes back');
  await p.click('#leave'); await p.click('[data-do=feedback]'); await p.click('#box summary'); assert.match(await p.innerText('#fbData'), /Version: [\s\S]*Last moves/); assert.deepEqual(p.errors, []);
});
