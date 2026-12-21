// First-minute reach: one obvious PLAY button, link-preview tags, and the Share buttons.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openGame } from './harness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

let browser, context;
test.before(async () => { ({ browser, context } = await launch()); });
test.after(async () => { await browser?.close(); });

async function homeBoxes(width, height) {
  const page = await openGame(context);
  await page.setViewportSize({ width, height });
  const r = await page.evaluate(() => {
    const box = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { x: b.x, y: b.y, w: b.width, h: b.height }; };
    const area = (b) => b.w * b.h;
    const others = ['btnSolo', 'btnDaily', 'btnP2Toggle', 'btnMoreModes', 'btnDepot', 'btnRivals', 'btnLore', 'btnHomeSet'].map(box);
    return { play: box('btnCampaign'), text: document.querySelector('#btnCampaign .play-main').textContent, vw: innerWidth, vh: innerHeight, biggestOther: Math.max(...others.map(area)), playArea: area(box('btnCampaign')) };
  });
  await page.close();
  return r;
}

for (const [name, w, h] of [['phone 360x640', 360, 640], ['desktop 1440x900', 1440, 900]]) {
  test(`home (${name}): PLAY is on screen, reads PLAY and is the biggest button`, async () => {
    const r = await homeBoxes(w, h);
    assert.equal(r.text, 'PLAY');
    assert.ok(r.play.y >= 0 && r.play.y + r.play.h <= r.vh, 'PLAY is fully visible without scrolling');
    assert.ok(r.play.h >= 70, `PLAY height ${r.play.h}`);
    assert.ok(r.playArea > r.biggestOther * 1.4, 'PLAY is clearly bigger than every other button');
  });
}

test('PLAY still starts the campaign flow (CONTINUE when a run is saved)', async () => {
  const page = await openGame(context);
  const r = await page.evaluate(() => {
    const cb = window.__CB__;
    cb.stats.tutorialDone = true;
    document.getElementById('btnCampaign').click();
    return { mode: cb.G ? cb.G.mode : null, phase: cb.phase, screen: document.querySelector('.screen.active').id };
  });
  await page.close();
  assert.ok(['mapScreen', 'gameScreen'].includes(r.screen), `screen ${r.screen}`);
});

test('index.html has Open Graph and Twitter card tags with an absolute 1200x630 image that exists', async () => {
  const html = await readFile(path.join(ROOT, 'index.html'), 'utf8');
  const meta = (attr, key) => (html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`)) || [])[1];
  for (const k of ['og:title', 'og:description', 'og:image', 'og:url', 'og:type']) assert.ok(meta('property', k), k);
  for (const k of ['twitter:card', 'twitter:title', 'twitter:description', 'twitter:image']) assert.ok(meta('name', k), k);
  assert.equal(meta('name', 'twitter:card'), 'summary_large_image');
  assert.match(meta('property', 'og:image'), /^https:\/\/.+\/og-image\.jpg$/);
  assert.equal(meta('property', 'og:image'), meta('name', 'twitter:image'));
  assert.equal(meta('property', 'og:image:width'), '1200');
  assert.equal(meta('property', 'og:image:height'), '630');
  const jpg = await readFile(path.join(ROOT, 'og-image.jpg'));
  // JPEG size is in the SOF0/SOF2 marker: height then width.
  let i = 2, size = null;
  while (i < jpg.length) {
    const marker = jpg[i + 1], len = jpg.readUInt16BE(i + 2);
    if (marker === 0xc0 || marker === 0xc2) { size = [jpg.readUInt16BE(i + 7), jpg.readUInt16BE(i + 5)]; break; }
    i += 2 + len;
  }
  assert.deepEqual(size, [1200, 630]);
  assert.ok(jpg.length < 300 * 1024, 'small enough for chat apps');
});

// Runs in the page: stubs navigator.share / clipboard, taps a button, reports what was sent.
async function tapShare(page, { share, clipboard, daily, win, btn }) {
  return page.evaluate(async (o) => {
    const cb = window.__CB__;
    const sent = { shared: null, copied: null };
    Object.defineProperty(navigator, 'share', { configurable: true, value: o.share === 'ok' ? async (d) => { sent.shared = d; } : o.share === 'abort' ? async () => { const e = new Error('x'); e.name = 'AbortError'; throw e; } : undefined });
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: o.clipboard ? { writeText: async (t) => { sent.copied = t; } } : undefined });
    if (o.btn === 'btnShareRec') {
      const d = cb.dailyInfo ? cb.dailyInfo() : null;
      cb.startMatch(o.daily ? { mode: 'DAILY', stage: d.stage, caseCode: d.code, seed: d.seed, oppId: d.oppId, hp: 4 } : { mode: 'FREE', stage: 'STD', oppId: 'VEX_CAUTIOUS' });
      cb.G.p2.hp = o.win ? 0 : cb.G.p2.hp; if (!o.win) cb.G.p1.hp = 0;
      cb.endMatch(!!o.win);
    }
    const hidden = document.getElementById(o.btn).classList.contains('hidden');
    document.getElementById(o.btn).click();
    await new Promise((r) => setTimeout(r, 60));
    return { ...sent, hidden, label: document.getElementById(o.btn === 'btnShareDaily' ? 'shareDailyPill' : o.btn).textContent };
  }, { share, clipboard, daily, win, btn });
}

test('SHARE TODAY\'S DAILY uses the Web Share API with the case code and link, nothing personal', async () => {
  const page = await openGame(context);
  const r = await tapShare(page, { share: 'ok', clipboard: true, btn: 'btnShareDaily' });
  const code = await page.evaluate(() => document.getElementById('dailyLabel').textContent);
  await page.close();
  assert.equal(r.copied, null);
  assert.equal(r.shared.title, 'CIRCUIT BREAKER');
  assert.ok(r.shared.text.includes(code), 'has the public case code');
  assert.match(r.shared.text, /https?:\/\/\S+/);
  assert.doesNotMatch(r.shared.text, /bank|CR\b|wins|iron/i, 'no save data');
});

test('with no Web Share API the daily text goes to the clipboard and the button says COPIED', async () => {
  const page = await openGame(context);
  const r = await tapShare(page, { share: null, clipboard: true, btn: 'btnShareDaily' });
  await page.close();
  assert.equal(r.shared, null);
  assert.match(r.copied, /CIRCUIT BREAKER · CASE #/);
  assert.equal(r.label, 'COPIED ✓');
});

test('closing the share sheet is not an error and copies nothing', async () => {
  const page = await openGame(context);
  const r = await tapShare(page, { share: 'abort', clipboard: true, btn: 'btnShareDaily' });
  assert.equal(r.copied, null);
  assert.deepEqual(page.errors, []);
  await page.close();
});

test('the result screen offers SHARE RESULT after a win and after any Daily, but not after a lost free duel', async () => {
  const page = await openGame(context);
  const win = await tapShare(page, { share: 'ok', clipboard: true, win: true, btn: 'btnShareRec' });
  assert.equal(win.hidden, false);
  assert.match(win.shared.text, /Case closed\. Rank [SABC]\./);
  await page.close();

  const p2 = await openGame(context);
  const lostDaily = await tapShare(p2, { share: 'ok', clipboard: true, daily: true, win: false, btn: 'btnShareRec' });
  assert.equal(lostDaily.hidden, false);
  assert.match(lostDaily.shared.text, /CASE #\d{4}/);
  assert.match(lostDaily.shared.text, /Signal lost/);
  await p2.close();

  const p3 = await openGame(context);
  const lostFree = await p3.evaluate(() => {
    const cb = window.__CB__;
    cb.startMatch({ mode: 'FREE', stage: 'STD', oppId: 'VEX_CAUTIOUS' });
    cb.G.p1.hp = 0; cb.endMatch(false);
    return document.getElementById('btnShareRec').classList.contains('hidden');
  });
  assert.equal(lostFree, true);
  await p3.close();
});
