// Settings > Reduced Motion: the switch is visible on <html> and really stops the page's own pulses.
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, openGame, installHelpers } from './harness.mjs';

test('Reduced Motion adds a class on <html> and stops the PLAY pulse; turning it off brings both back', async () => {
  const { browser, context } = await launch();
  try {
    const page = await openGame(context);
    await installHelpers(page);
    const read = () => page.evaluate(() => ({ cls: document.documentElement.classList.contains('reduced-motion'), anim: getComputedStyle(document.querySelector('.play-btn')).animationName, on: window.__CB__.prefs.reducedMotion }));
    await page.evaluate(() => { window.__CB__.prefs.reducedMotion = false; syncPrefs(); });
    assert.deepEqual(await read(), { cls: false, anim: 'playPulse', on: false });
    await page.click('#btnHomeSet');
    await page.click('#btnMotion');
    assert.deepEqual(await read(), { cls: true, anim: 'none', on: true });
    await page.click('#btnMotion');
    assert.deepEqual(await read(), { cls: false, anim: 'playPulse', on: false });
    assert.deepEqual(page.errors, []);
  } finally { await browser.close(); }
});
