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

// The campaign map must show all 8 floors (boss included) without scrolling on
// a phone, so the glowing start nodes are never hidden below the fold.
for (const [w, h] of [[360, 740], [390, 780], [412, 915], [1280, 800]]) {
  test(`campaign map fits without scrolling at ${w}x${h}`, async () => {
    const page = await openGame(context);
    await page.setViewportSize({ width: w, height: h });
    const r = await page.evaluate(() => {
      window.__CB__.Campaign.start(7);
      const sc = document.getElementById('mapScroll').getBoundingClientRect();
      const scroll = document.getElementById('mapScroll');
      const outside = [...document.querySelectorAll('.map-node')].filter((n) => {
        const b = n.getBoundingClientRect();
        return b.top < sc.top - 0.5 || b.bottom > sc.bottom + 0.5 || b.left < sc.left - 0.5 || b.right > sc.right + 0.5;
      }).map((n) => n.dataset.node);
      const sizes = [...document.querySelectorAll('.map-node:not(.t-boss)')].map((n) => n.getBoundingClientRect().height);
      return { overflow: scroll.scrollHeight - scroll.clientHeight, outside, minNode: Math.min(...sizes) };
    });
    await page.close();
    assert.ok(r.overflow <= 1, `map scrolls by ${r.overflow}px`);
    assert.deepEqual(r.outside, []);
    assert.ok(r.minNode >= 38, `nodes stay tappable (${r.minNode}px)`);
  });
}
