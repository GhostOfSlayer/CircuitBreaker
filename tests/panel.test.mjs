// The panel duel (panel/): the rules in brain.js, and one full pass through the page in a phone-sized window.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const Brain = require('../panel/brain.js');
const RIVALS = require('../panel/rivals.js');
Brain.load((await readFile(path.join(ROOT, 'panel/table.js'), 'utf8')).match(/"(.+)"/)[1]);

test('panel: the current hits whoever the line points at after both turns', () => {
  assert.deepEqual(Brain.resolve(0b0011, 0, false, -1, 2), { mask: 0b0011, hitsOther: true, dmg: 2 });
  assert.equal(Brain.resolve(0b0011, 0, false, 0, 2).hitsOther, false, 'a found line turns back on the sender');
  assert.deepEqual(Brain.resolve(0b0011, 2, true, -1, 3), { mask: 0b0111, hitsOther: true, dmg: 2 }, 'a secret turn costs 1');
  assert.equal(Brain.resolve(0b0011, 0, true, 0, 2).hitsOther, true, 'two turns on one line cancel out');
});

test('panel: with best play the opening is close to even', () => {
  const { HP, HOLD, START: { rail } } = Brain, m = 1; // one line on the rival
  const v = Math.max(...[1, 2, 3].map((i) => 1 - Brain.value(15 ^ (m | 1 << i), -1, Math.min(Brain.MAX, rail + HOLD), HP, HP)), Brain.send(m, -1, rail, HP, HP, 1).val, Brain.send(m, -1, rail, HP, HP, 2).val);
  assert.ok(v > 0.4 && v < 0.6, `first player wins ${v}`);
});

test('panel: KNOX keeps its warning and the calculator gives real odds', () => {
  const knox = RIVALS.find((r) => r.warn);
  for (let n = 0; n < 300; n++) {
    const m = n % 16, hot = n % 5 - 1, rail = 1 + n % 5;
    if (Brain.canStrike(m, hot, rail)) {
      const a = Brain.act(m, hot, rail, 4, 4, knox, true);
      assert.ok(a.type === 'send' && a.L === 3 && !a.secret && m >> a.line & 1 && a.line !== hot);
    }
  }
  const calc = RIVALS.find((r) => r.odds); let back = 0; // what it says about your send is how it really defends
  for (let n = 0; n < 1500; n++) if (!Brain.resolve(0b0111, 0, false, Brain.defend(0b0111, -1, 3, 7, 7, 2, 1, 0.6, calc, [0, 0, 0, 0]), 2).hitsOther) back++;
  assert.ok(Math.abs(back / 1500 - Brain.risk(0b0111, -1, 3, 7, 7, 2, 0, false)) < 0.06);
  const easy = Brain.found(0b0001, -1, 3, 7, 7, 1), hard = Brain.found(0b1111, -1, 3, 7, 7, 1);
  assert.ok(hard > 0.15 && hard < 0.35 && easy > hard, `${easy} ${hard}`);
});

test('panel: every rival only makes legal moves and speaks as often and as truly as rivals.js says', () => {
  for (const r of RIVALS) {
    let said = 0, honest = 0;
    for (let n = 0; n < 1500; n++) {
      const m = n % 16, hot = n % 5 - 1, rail = 1 + n % 5;
      if (n < 400) {
        const a = Brain.act(m, hot, rail, 1 + n % 5, 5 - n % 5, r);
        if (a.type === 'hold') { assert.ok(rail < Brain.MAX); assert.ok(a.flip === -1 ? m === 15 : !(m >> a.flip & 1)); }
        else { assert.notEqual(a.line, hot); assert.ok(a.L >= 1 && a.L <= Math.min(3, rail)); if (a.secret) assert.ok(a.L > 1); }
      }
      const line = (hot + 1) % 4, c = Brain.call(line, hot, r, 0.6);
      if (c >= 0) { assert.notEqual(c, hot); said++; if (c === line) honest++; }
    }
    assert.ok(Math.abs(said / 1500 - r.talk) < 0.07, r.id);
    if (said) assert.ok(Math.abs(honest / said - (r.truth === 'mirror' ? 0.6 : r.truth)) < 0.1, r.id);
  }
});

test('panel: the lessons and every rival can be played to the end on a phone without errors', async () => {
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage({ viewport: { width: 360, height: 640 } });
    const errors = []; page.on('pageerror', (e) => errors.push(e.message));
    await page.route(/^https:/, (r) => r.abort());
    await page.addInitScript(() => { const s = setTimeout; window.setTimeout = (f, ms) => s(f, ms / 40); });
    const step = () => page.evaluate(() => {
      const q = (s) => [...document.querySelectorAll(s)].filter((x) => !x.disabled), pick = (a) => a[Math.random() * a.length | 0];
      const open = document.querySelector('dialog[open]');
      if (open) return open.id;
      const next = document.querySelector('[data-do=next]'); if (next) { next.click(); return 'next'; }
      if (document.querySelector('[data-do=fire],[data-do=answer]')) {
        pick(q('.line')).click(); q('[data-load]').at(-1)?.click();
        document.querySelector('[data-do=fire],[data-do=answer]').click(); return 'move';
      }
      const send = q('[data-do=send]')[0]; if (send) { send.click(); return 'send'; }
      return '';
    });
    const toEnd = async () => {
      for (let idle = 0; idle < 500;) {
        const r = await step(); if (r === 'end') return;
        if (r) idle = 0; else { idle++; await page.waitForTimeout(5); }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll');
      }
      assert.fail('the duel is stuck');
    };
    await page.goto('file://' + path.join(ROOT, 'panel/index.html'));
    for (let lesson = 1; lesson <= 3; lesson++) { await page.click('#go'); await toEnd(); if (lesson < 3) await page.click('#again'); }
    await page.click('#list');
    assert.ok(await page.locator('#rivals button:disabled').count() >= 4, 'later rivals start locked');
    await page.evaluate((ids) => localStorage.setItem('panel-book', JSON.stringify(Object.fromEntries(ids.map((id) => [id, { w: 1, l: 0, said: 4, honest: 2 }])))), RIVALS.map((r) => r.id));
    await page.reload(); // the lessons are done, so it opens on the rivals list
    for (let i = 0; i < RIVALS.length; i++) {
      await page.click(`#rivals button[data-r="${i}"]`); await toEnd();
      assert.match(await page.getAttribute('#face', 'src'), new RegExp(RIVALS[i].id));
      await page.click('#list');
    }
    assert.deepEqual(errors, []);
  } finally { await browser.close(); }
});
