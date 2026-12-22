import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, openGame } from './harness.mjs';

let browser, context;
before(async () => { ({ browser, context } = await launch()); });
after(async () => { await browser?.close(); });

async function withPage(fn, { touch = false, save = null } = {}) {
  const page = await context.newPage();
  await page.addInitScript(({ touch, save }) => {
    if (touch) {
      const real = window.matchMedia.bind(window);
      window.matchMedia = (q) => q === '(pointer: coarse)' ? { matches: true } : real(q);
    }
    if (save) localStorage.setItem('circuit_breaker_save_v14_3', JSON.stringify({ version: 14.3, data: save }));
  }, { touch, save });
  await page.goto('http://circuitbreaker.test/');
  await page.waitForFunction(() => Boolean(window.__CB__));
  try { await fn(page); } finally { await page.close(); }
}
const trigger = (page) => page.evaluate(() => window.__CB__.prefs.trigger);
const focused = (page) => page.evaluate(() => document.activeElement && document.activeElement.id);

test('a new player on a touch screen starts on TAP, a mouse player on HOLD', async () => {
  await withPage(async (page) => assert.equal(await trigger(page), 'tap'), { touch: true });
  await withPage(async (page) => assert.equal(await trigger(page), 'hold'));
});

test('existing players keep HOLD or TAP as they had it', async () => {
  await withPage(async (page) => assert.equal(await trigger(page), 'hold'), { touch: true, save: { cb13_prefs: { trigger: 'hold' } } });
  await withPage(async (page) => assert.equal(await trigger(page), 'hold'), { touch: true, save: { cb13_stats: { wins: 3 } } });
  await withPage(async (page) => assert.equal(await trigger(page), 'tap'), { save: { cb13_prefs: { trigger: 'tap' } } });
});

test('Escape closes a sheet and focus returns to the button that opened it', () => withPage(async (page) => {
  for (const [opener, modal] of [['btnRivals', 'rivalsModal'], ['btnHomeSet', 'setModal'], ['btnHomeFeedback', 'fbModal']]) {
    await page.focus(`#${opener}`);
    await page.keyboard.press('Enter');
    await page.waitForFunction((id) => document.getElementById(id).contains(document.activeElement), modal, { polling: 50 });
    await page.keyboard.press('Escape');
    assert.equal(await page.locator(`#${modal}.open`).count(), 0, modal);
    assert.equal(await focused(page), opener, modal);
  }
}));

test('a sheet opened over another returns focus inside the first', () => withPage(async (page) => {
  await page.evaluate(() => window.__CB__.startMatch({ mode: 'SOLO', stage: 'STD', oppId: 'VEX_CAUTIOUS' }));
  await page.evaluate(() => document.getElementById('btnPause').click());
  await page.waitForFunction(() => document.activeElement.id === 'btnPauseClose', null, { polling: 50 });
  await page.focus('#btnPauseLog');
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => document.getElementById('logModal').contains(document.activeElement), null, { polling: 50 });
  await page.keyboard.press('Escape');
  assert.equal(await focused(page), 'btnPauseLog');
}));

test('Tab shows a visible focus ring', () => withPage(async (page) => {
  await page.keyboard.press('Tab');
  assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'solid');
}));

test('typing in the feedback box does not trigger game shortcuts', () => withPage(async (page) => {
  await page.evaluate(() => document.getElementById('btnHomeFeedback').click());
  await page.click('#fbComment');
  await page.keyboard.type('more music?');
  assert.equal(await page.evaluate(() => window.__CB__.prefs.mute), false);
  assert.equal(await page.locator('#helpModal.open').count(), 0);
}));

test('Escape never throws away a reward, and still cancels the boss intro', () => withPage(async (page) => {
  await page.evaluate(() => {
    const cb = window.__CB__;
    cb.Campaign.start(5);
    const n = cb.Campaign.available()[0];
    cb.Campaign.offerReward(n, 10);
  });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#choiceModal.open').count(), 1);
  await page.evaluate(() => {
    const cb = window.__CB__;
    cb.Campaign.openBossIntro(cb.Campaign.run.map.at(-1)[0]);
  });
  await page.keyboard.press('Escape');
  assert.equal(await page.locator('#choiceModal.open').count(), 0);
}));
