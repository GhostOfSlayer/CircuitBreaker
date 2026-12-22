// The real page on a small phone: every mode is played to its end by random taps.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, playOn, tap } from './harness.mjs';
let g; before(async () => { g = await launch(); }); after(() => g.close());
const DONE = { 'panel-done': '3' };
const fits = (page) => async () => {
  const r = await page.evaluate(() => ({ wide: document.documentElement.scrollWidth - innerWidth, bad: /undefined|NaN|null|\[object/.exec(document.body.innerText)?.[0] })); assert.ok(r.wide <= 0, 'no sideways scroll'); assert.equal(r.bad, undefined);
};
test('a new player goes through three lessons into the climb', async () => {
  const p = await g.open(); await p.click('[data-do=learn]');
  for (let k = 0; k < 3; k++) { await p.click('#box [data-go]'); await playOn(p, fits(p)); if (k < 2) await p.click('#box [data-go]'); }
  await p.click('#box [data-go]'); assert.equal(await p.evaluate(() => App.screen), 'path'); assert.deepEqual(p.errors, []);
});
for (const [locale, letter] of [['el-GR', /[α-ω]/], ['en-GB', /^[^α-ωΑ-Ω]*$/]]) test(`the climb, the Daily and every rival in ${locale}`, async () => {
  const p = await g.open({ locale, ls: DONE }), check = async () => { await fits(p)(); if (locale === 'en-GB') assert.match((await p.evaluate(() => document.body.innerText)).replace('Ελληνικά', ''), letter); };
  assert.match(await p.innerText('.pitch'), letter);
  for (let k = 0; k < 4; k++) { await p.click('[data-do=climb]'); await playOn(p, check); await p.click('#box [data-do=home]'); await p.waitForSelector('#home:not([hidden])'); }
  await p.click('[data-do=daily]'); await playOn(p, check); await p.click('#box [data-do=home]'); await p.waitForSelector('#home:not([hidden])');
  assert.match(await p.innerText('[data-do=daily]'), /\d+ (πόντοι|points)/);
  // with every rival open, from the table of each boss too
  await p.evaluate(() => { localStorage.setItem('panel-book', JSON.stringify(Object.fromEntries([...RIVALS, ...BOSSES].map((r) => [r.id, { w: 1, l: 0, said: 3, honest: 2 }])))); }); await p.reload();
  for (let i = 0; i < 9; i++) { await p.click('[data-do=duel]'); await p.click(`#box [data-v="${i}"]`); await playOn(p, check); await p.click('#box [data-do=home]'); await p.waitForSelector('#home:not([hidden])'); }
  assert.deepEqual(p.errors, []);
});
test('a strong run reaches the top: the page handles all nine tables, rewards and the higher voltage', async () => {
  const p = await g.open({ ls: DONE }); await p.click('[data-do=climb]');
  for (let i = 0; i < 4000; i++) {
    await p.evaluate(() => { if (App.run && App.run.duel) { App.run.duel.hp[0] = 7; App.run.duel.hp[1] = Math.min(1, App.run.duel.hp[1]); } });
    const r = await tap(p); if (r.startsWith('box:')) break; if (!r) await p.waitForTimeout(4);
  }
  assert.match(await p.innerText('#box'), /κορυφή[\s\S]*Ξεκλείδωσες τάση 1/); await p.click('#box [data-go]'); assert.match(await p.innerText('#box h2'), /Τάση 1/); await p.click('#box [data-go]'); assert.equal(await p.evaluate(() => App.run.volt), 1); assert.deepEqual(p.errors, []);
});
test('closing the game loses nothing: a run continues from the same point', async () => {
  const p = await g.open({ ls: DONE }); await p.click('[data-do=climb]'); await p.click('[data-path="0"]');
  for (let k = 0; k < 12; k++) {
    await tap(p); await p.waitForTimeout(30); if (await p.evaluate(() => !App.run || App.run.step !== 'duel' || $('box').open)) break;
    const a = await p.evaluate(() => { const r = JSON.parse(localStorage.getItem('panel-run')); return [r.duel.hp, r.at]; });
    await p.reload(); await p.click('[data-do=resume]'); const b = await p.evaluate(() => [App.run.duel ? App.run.duel.hp : null, App.run.at]); if (b[0]) assert.deepEqual(b[1], a[1]);
  }
  await p.goBack(); assert.equal(await p.evaluate(() => App.screen), 'home', 'the back button goes home'); assert.deepEqual(p.errors, []);
});
test('1 v 1 hides the phone between players and never shows where the current is', async () => {
  const p = await g.open({ ls: DONE }); await p.click('[data-do=pvp]');
  for (let i = 0; i < 3000; i++) {
    const r = await tap(p);
    if (r.startsWith('box:')) { if (await p.evaluate(() => Table.duel.phase === 'over' && /Κέρδισε/.test($('box').innerText))) break; if (await p.evaluate(() => Boolean(Table.duel.sent))) assert.equal(await p.locator('#panel .sel, #panel .flow').count(), 0); await p.click('#box [data-go]'); }
    else if (!r) await p.waitForTimeout(4);
  }
  assert.match(await p.innerText('#box h2'), /Κέρδισε ο Παίκτης [12]/); assert.deepEqual(p.errors, []);
});
test('language and sound are remembered, and every button is big enough to tap', async () => {
  const p = await g.open({ ls: DONE }); await p.click('[data-do=lang]'); await p.click('[data-do=sound]'); await p.reload();
  assert.match(await p.innerText('#home'), /New climb[\s\S]*Sound: off/); await p.click('[data-do=climb]'); await p.click('[data-path="0"]'); await p.click('[data-do=send]');
  const small = await p.evaluate(() => [...document.querySelectorAll('#table button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.textContent)); assert.deepEqual(small, []);
});
test('a new climb asks before it erases the saved one', async () => {
  const p = await g.open({ ls: DONE }), seed = () => p.evaluate(() => JSON.parse(localStorage.getItem('panel-run')).seed);
  await p.click('[data-do=climb]'); await p.click('#path [data-home]'); await p.waitForSelector('#home:not([hidden])'); const a = await seed();
  await p.click('[data-do=climb]'); assert.match(await p.innerText('#box'), /Έχεις ανοιχτή διαδρομή/); await p.click('#box [data-do=back]'); assert.equal(await seed(), a);
  await p.click('[data-do=climb]'); await p.click('#box [data-go]'); assert.equal(await p.evaluate(() => App.run.seed), a); await p.click('#path [data-home]'); await p.waitForSelector('#home:not([hidden])');
  await p.click('[data-do=climb]'); await p.click('#box [data-do=fresh]'); assert.equal(await p.evaluate(() => App.screen), 'path'); assert.notEqual(await seed(), a); assert.deepEqual(p.errors, []);
});
test('a climb that was saved on a locked reward goes on', async () => {
  const p = await g.open({ ls: DONE });
  await p.evaluate(() => { const r = Run.create({ seed: 1 }); Object.assign(r, { at: 6, beat: Array(7).fill('KNOX'), lines: ['HEAVY', 'PROOF', 'SPRING', 'SIPHON'], bag: ['SCAN', 'FUSE', 'GROUND', 'CELL'], step: 'reward', offer: [{ kind: 'items', ids: ['SCAN', 'CUT'] }, { kind: 'heal' }, { kind: 'items', ids: ['CELL', 'CUT'] }] }); localStorage.setItem('panel-run', JSON.stringify(r)); });
  await p.reload(); await p.click('[data-do=resume]'); await p.click('[data-skip]'); assert.deepEqual(await p.evaluate(() => [App.run.at, App.run.step, App.run.bag.length]), [7, 'path', 4]); assert.deepEqual(p.errors, []);
});
test('the send button is on screen in a 1280x720 window, and the first lightning starts at the line', async () => {
  const p = await g.open({ w: 1280, h: 720, ls: DONE }); await p.click('[data-do=climb]'); await p.click('[data-path="0"]'); await p.click('[data-do=send]');
  assert.ok(await p.evaluate(() => document.querySelector('[data-do=fire]').getBoundingClientRect().bottom <= innerHeight));
  await p.click('#leave'); await p.waitForSelector('#home:not([hidden])'); await p.evaluate(() => { window.bolts = []; Fx.bolt = (pts) => window.bolts.push(pts); });
  await p.click('[data-do=lessons]'); await p.click('#box [data-go]'); await p.click('#panel .line.can'); await p.click('[data-do=fire]'); await p.waitForFunction(() => window.bolts.length);
  assert.ok(await p.evaluate(() => { const b = $('panel').getBoundingClientRect(); return window.bolts[0][0][0] >= b.left; })); assert.deepEqual(p.errors, []);
});
