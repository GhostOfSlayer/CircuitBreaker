// The real page in a real browser, tapped at random to the end of every mode.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, playOn, tap, relay } from './harness.mjs';
let g; before(async () => { g = await launch(); }); after(() => g.close());
const learned = { 'panel-learned': 'true', 'panel-news19': 'true' }, clean = (p) => assert.deepEqual(p.errors, []);
// Nothing on the table may be cut off, and the buttons must be on screen.
const fits = async (p) => { const bad = await p.evaluate(() => { if (App.screen !== 'table' || $('box').open) return ''; const o = [], H = innerHeight; for (const b of document.querySelectorAll('#desk button, #name, #tag, .say')) { if (!b.offsetParent) continue; const r = b.getBoundingClientRect(); if (r.bottom > H + 1 || r.right > innerWidth + 1 || r.left < -1 || b.scrollWidth > b.clientWidth + 2) o.push(b.textContent); } return o.join(', '); }); assert.equal(bad, ''); };

test('a new player learns at the first table: the first lie is caught, and the night goes on', async () => {
  const p = await g.open(); await p.click('[data-do=night]'); await p.waitForSelector('#acts [data-do=you]'); assert.match(await p.innerText('#msg'), /τρεμόπαιξε/); assert.ok(await p.isDisabled('#acts [data-do=me]'));
  await p.click('#acts [data-do=you]'); await p.waitForSelector('#acts [data-do=live]'); assert.equal(await p.evaluate(() => Table.duel.hp[1]), 2); await p.click('[data-do=dead]'); await p.click('[data-do=say1]');
  const end = await playOn(p, () => fits(p)); assert.ok(end); assert.ok(await p.evaluate(() => store.get('learned') && Table.notes.DIM.n > 0)); clean(p);
});
for (const locale of ['el-GR', 'en-GB']) test(`the night, the Daily, every lamp and one phone for two, in ${locale}`, async () => {
  const p = await g.open({ locale, ls: { ...learned, 'panel-notes': JSON.stringify(Object.fromEntries(['DIM', 'FLICK', 'AMPER', 'VERA', 'GLINT', 'NIXIE', 'CAGE', 'TWIN', 'ARC'].map((x) => [x, { w: 1, l: 1, n: 0, lies: 0, on: 0, hit: 0, a: [0, 0, 0, 0], L: [], T: [] }]))) } }), check = () => fits(p);
  for (const mode of ['night', 'daily', 'pvp']) { await p.click(`#home [data-do=${mode}]`); if (mode === 'pvp') for (let i = 0; i < 400 && !await p.evaluate(() => Table.duel.phase === 'over'); i++) { if (await p.locator('#box[open] [data-go]').count()) await p.evaluate(() => document.querySelector('#box [data-go]').click()); await tap(p); await check(); await p.waitForTimeout(8); } await playOn(p, check); await p.click('#box [data-do=home]'); }
  await p.click('[data-do=list]'); for (let i = 0; i < 9; i++) { await p.click(`#box [data-v="${i}"]`); await playOn(p, check); await p.click('#box [data-do=list]'); } clean(p);
});
test('leaving with the pot, a whole night won, and the hard night after it', async () => {
  const p = await g.open({ ls: learned }), win = () => p.evaluate(() => { const r = App.run; if (r.step === 'path') Run.sit(r); r.duel.phase = 'over'; r.duel.winner = 0; r.duel.hp = [2, 0]; store.set('night', r); });
  await p.click('[data-do=night]'); await win(); await p.reload(); await p.click('[data-do=cont]'); await p.waitForSelector('[data-do=leave]'); assert.match(await p.innerText('.pot'), /100/); await p.click('[data-do=leave]'); assert.match(await p.innerText('#box'), /100/); await p.click('#box [data-go]');
  for (let i = 0; i < 7; i++) { await win(); await p.reload(); await p.click('[data-do=cont]'); if (i < 6) await p.click('[data-do=take]'); } await p.waitForSelector('#box .score'); assert.match(await p.innerText('#box'), /12\.800/); await p.click('#box [data-go]'); await p.click('[data-do=hard]'); assert.equal(await p.evaluate(() => App.run.hard), 1); clean(p);
});
test('closing the game loses nothing', async () => {
  const p = await g.open({ ls: learned }); await p.click('[data-do=night]'); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); const was = await p.evaluate(() => JSON.stringify(Table.duel)); await p.reload(); await p.click('[data-do=cont]'); await p.waitForSelector('#acts [data-do=me]'); assert.equal(await p.evaluate(() => JSON.stringify(Table.duel)), was); clean(p);
  await p.goBack(); assert.ok(await p.isVisible('#home'));
});
test('two phones with one link play a duel and a rematch over a relay that loses messages', async () => {
  const r = await relay(0.25), a = await g.open({ ls: learned }), aim = (p) => p.evaluate((u) => { Net.relays = [u, 'ws://localhost:9/mqtt']; }, r.url); await aim(a);
  await a.evaluate(() => { const i = window.setInterval; window.setInterval = (f, ms) => i(f, ms / 40); }); await a.click('[data-do=online]'); await a.click('#box [data-v=VERA]'); const link = await a.innerText('.link'); assert.match(link, /#r=[0-9a-f]{20}$/);
  const b = await g.open({ q: new URL(link).hash, ls: { ...learned, 'panel-mylamp': '"NIXIE"' } }); assert.equal(await b.evaluate(() => location.hash), ''); await aim(b); await b.evaluate(() => { const i = window.setInterval; window.setInterval = (f, ms) => i(f, ms / 40); }); await b.click('[data-do=join]');
  try {
    for (let round = 0; round < 2; round++) {
      await Promise.all([a, b].map((p) => p.waitForFunction(() => App.screen === 'table' && !$('box').open)));
      const ends = await Promise.all([playOn(a, () => fits(a)), playOn(b, () => fits(b))]); assert.notEqual(ends[0], ends[1]);
      const state = (p) => p.evaluate(() => { const { hp, rail, bag, winner, rounds, seed } = Table.duel; return { hp, rail, bag, winner, rounds, seed }; }); assert.deepEqual(await state(a), await state(b)); assert.match(await b.getAttribute('#face', 'src'), /VERA/); assert.match(await a.getAttribute('#face', 'src'), /NIXIE/);
      if (!round) await Promise.all([a.click('#box [data-do=more]'), b.click('#box [data-do=more]')]);
    }
    assert.ok(r.seen.length > 10 && r.seen.every((m) => !/claim|live|salt|VERA/.test(m)), 'the relay sees only scrambled bytes'); clean(a); clean(b);
  } finally { r.close(); }
});
test('language and sound are remembered, and every button is big enough to tap', async () => {
  const p = await g.open({ locale: 'en-US', ls: learned }); await p.click('[data-do=sound]'); await p.click('[data-do=lang]'); await p.reload(); assert.match(await p.innerText('#home'), /Ήχος: όχι[\s\S]*English/);
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.textContent)), []);
  assert.ok(await p.evaluate(() => document.documentElement.scrollHeight - innerHeight) <= 40); clean(p);
});
