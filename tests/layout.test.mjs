// Responsive layout: desktop uses a wide side-by-side duel screen, phones keep the column.
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, openGame } from './harness.mjs';

let browser, context;
test.before(async () => { ({ browser, context } = await launch()); });
test.after(async () => { await browser?.close(); });

async function duelBoxes(width, height) {
  const page = await openGame(context);
  await page.setViewportSize({ width, height });
  const r = await page.evaluate(() => {
    const cb = window.__CB__;
    cb.startMatch({ mode: 'SOLO', stage: 'STD', oppId: 'VEX_CAUTIOUS' });
    const box = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
    return { app: box('appRoot'), scene: box('arenaBox'), console: box('consolePanel'), rail: box('sideRail'), vw: innerWidth };
  });
  await page.close();
  return r;
}

test('desktop (1440x900): arena and console sit side by side and the app is wider than a phone', async () => {
  const b = await duelBoxes(1440, 900);
  assert.ok(b.app.w > 800, `app width ${b.app.w}`);
  assert.ok(b.console.x >= b.scene.x + b.scene.w - 1, 'console is right of the arena');
  assert.ok(b.scene.w > 500 && b.scene.h > 700, 'arena fills the stage');
  assert.ok(b.rail.x >= b.app.x + b.app.w, 'side rail stays beside the app');
  assert.ok(b.rail.x + b.rail.w <= b.vw, 'side rail is inside the window');
});

test('phone (390x780): console stays below the arena, no side rail', async () => {
  const b = await duelBoxes(390, 780);
  assert.ok(b.app.w <= 390);
  assert.ok(b.console.y >= b.scene.y + b.scene.h - 1, 'console is below the arena');
  assert.equal(b.rail.w, 0, 'side rail hidden');
});

test('tablet landscape (1024x768) keeps the stacked duel layout', async () => {
  const b = await duelBoxes(1024, 768);
  assert.ok(b.console.y >= b.scene.y + b.scene.h - 1);
});
