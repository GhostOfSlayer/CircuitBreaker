// The computer: the wide layout, the keyboard, the gamepad and full screen.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from './harness.mjs';
import { night } from '../tools/shots.mjs';
let g; before(async () => { g = await launch(); }); after(() => g.close());
const old = (id) => ({ 'panel-learned': 'true', 'panel-news19': 'true', 'panel-news20': 'true', ...(id ? { 'panel-night': JSON.stringify(night(id)) } : {}) });

test('on a wide window the room fills it, the panel is at the side, and nothing hangs outside', async () => {
  for (const [w, h] of [[1024, 500], [1366, 650], [1280, 720], [1920, 1080]]) for (const big of [false, true]) {
    const p = await g.open({ w, h, ls: { ...old('TWIN'), ...(big ? { 'panel-prefs': JSON.stringify({ text: 'l' }) } : {}) } }), at = `${w}x${h}${big ? ' large' : ''}`;
    const inside = (sel) => p.evaluate((sel) => [...document.querySelectorAll(sel)].filter((x) => x.offsetParent).every((x) => { const r = x.getBoundingClientRect(); return r.left >= -1 && r.right <= innerWidth + 1 && r.top >= -1 && r.bottom <= innerHeight + 1; }), sel);
    assert.ok(await inside('#home nav button'), at + ' home');
    await p.click('[data-do=cont]'); assert.ok(await inside('#path button'), at + ' path'); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]');
    const box = await p.evaluate(() => { const r = (s) => document.querySelector(s).getBoundingClientRect(), a = r('#table'), l = r('#lamp'), d = r('#desk'); return { full: a.width === innerWidth && a.height === innerHeight, side: d.left > l.right - l.width * 0.25, big: l.height > innerHeight * 0.4 }; });
    assert.deepEqual(box, { full: true, side: true, big: true }, at); assert.ok(await inside('#desk, #acts button, #bag button, #who, #menu, #leave, .say'), at + ' table'); assert.deepEqual(p.errors, []); await p.context().close();
  }
});

test('on a big window a long dialog fits, and the ending is not squeezed into a strip', async () => {
  const notes = JSON.stringify(Object.fromEntries(['DIM', 'FLICK', 'AMPER', 'VERA', 'GLINT', 'NIXIE', 'CAGE', 'TWIN', 'ARC'].map((x) => [x, { w: 3, l: 1, t: 2 }])));
  for (const [w, h] of [[1920, 1080], [2560, 1440]]) {
    const p = await g.open({ w, h, ls: { ...old('ARC'), 'panel-notes': notes } }); await p.click('#home [data-do=list]'); const r = await p.evaluate(() => { const b = document.querySelector('#box').getBoundingClientRect(); return [b.top, innerHeight - b.bottom]; }); assert.ok(r[0] >= 0 && r[1] >= 0, `${w}: ${r}`); await p.click('#box [data-do=back]');
    await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForSelector('#acts [data-do=me]'); for (let i = 0; i < 4000 && await p.evaluate(() => App.screen === 'table'); i++) { await p.evaluate(() => { Table.duel.hp = [6, 1]; const b = document.querySelector('#acts button:not(:disabled)'); if (b) b.click(); }); await p.waitForTimeout(3); }
    assert.ok(await p.evaluate(() => document.querySelector('.end .main').offsetWidth) > 600); assert.deepEqual(p.errors, []); await p.context().close();
  }
});

test('a duel is played with the keyboard alone, and each button wears its key', async () => {
  const p = await g.open({ w: 1366, h: 650, ls: old() }); const key = (k) => p.keyboard.press(k);
  assert.equal(await p.getAttribute('#home nav .main', 'data-key'), '⏎'); await key('Enter'); await p.waitForFunction(() => App.screen !== 'home' || document.querySelector('#box').open);
  let turns = 0;
  for (let i = 0; i < 4000 && turns < 40; i++) {
    const s = await p.evaluate(() => { const vis = (x) => x.offsetParent && !x.disabled; return { box: document.querySelector('#box').open, screen: App.screen, keys: [...document.querySelectorAll('#acts button, #box[open] button, #path button')].filter(vis).map((b) => b.dataset.key || '') }; });
    if (s.box) { await key('Enter'); await p.waitForTimeout(5); if (await p.evaluate(() => App.screen === 'home')) break; continue; }
    if (s.screen === 'home') break; if (!s.keys.length) { await p.waitForTimeout(3); continue; }
    if (s.screen === 'path') { await key(s.keys.includes('⏎') ? 'Enter' : '1'); await p.waitForTimeout(5); continue; }
    turns++; const n = s.keys.find((k) => /^[1-9]$/.test(k)); await key(n || 'Enter'); await p.waitForTimeout(5);
  }
  assert.ok(turns > 3, 'turns ' + turns); assert.deepEqual(p.errors, []); await p.context().close();
});

test('Enter on the reward page does not walk away with the pot', async () => {
  const p = await g.open({ w: 1366, h: 650, ls: old('AMPER') }); await p.keyboard.press('Enter'); await p.keyboard.press('Enter'); await p.waitForSelector('#acts [data-do=me]');
  for (let i = 0; i < 4000 && await p.evaluate(() => App.screen === 'table'); i++) { await p.evaluate(() => { Table.duel.hp = [9, 1]; const b = document.querySelector('#acts button'); if (b) b.click(); }); await p.waitForTimeout(3); }
  await p.waitForSelector('#path [data-do=leave]'); await p.evaluate(() => document.activeElement.blur()); await p.keyboard.press('Enter'); await p.waitForTimeout(40); assert.ok(await p.isVisible('#path [data-do=leave]')); assert.match(await p.getAttribute('#path [data-do=leave]', 'data-key'), /^\d$/); assert.deepEqual(p.errors, []); await p.context().close();
});

test('Esc pauses and goes back, arrows move, letters open, and typing a comment presses nothing', async () => {
  const p = await g.open({ w: 1366, h: 650, ls: old('DIM') });
  await p.keyboard.press('KeyS'); assert.equal(await p.evaluate(() => document.querySelector('#box').open || App.screen), true); await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('#box').open);
  await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); assert.equal(await p.evaluate(() => document.activeElement.tagName), 'BUTTON');
  await p.click('[data-do=cont]'); await p.keyboard.press('Enter'); await p.waitForSelector('#acts [data-do=me]'); await p.keyboard.press('Escape'); await p.waitForFunction(() => document.querySelector('#box').open);
  await p.keyboard.press('Escape'); await p.waitForFunction(() => !document.querySelector('#box').open); assert.equal(await p.evaluate(() => App.screen), 'table');
  await p.goto(g.url); await p.keyboard.press('KeyC'); await p.waitForSelector('#box[open] textarea'); await p.fill('#box textarea', ''); await p.type('#box textarea', 'sl1f'); assert.equal(await p.inputValue('#box textarea'), 'sl1f'); assert.ok(await p.evaluate(() => document.querySelector('#box').open)); assert.deepEqual(p.errors, []); await p.context().close();
});

test('a gamepad plays: A sits down, X and Y answer, Start pauses, B goes back', async () => {
  const p = await g.open({ w: 1280, h: 720, ls: old('DIM') });
  await p.evaluate(() => { window.pad = Array.from({ length: 17 }, () => ({ pressed: false })); navigator.getGamepads = () => [{ buttons: window.pad, axes: [0, 0] }]; dispatchEvent(new Event('gamepadconnected')); });
  const set = (i, v) => p.evaluate(async ([i, v]) => { window.pad[i].pressed = v; for (let n = 0; n < 4; n++) await new Promise((r) => requestAnimationFrame(r)); }, [i, v]), hit = async (i) => { await set(i, true); await set(i, false); }; // frames, not milliseconds: a busy computer draws few
  await hit(0); await p.waitForFunction(() => App.screen === 'path'); await hit(0); await p.waitForSelector('#acts [data-do=me]');
  await p.waitForFunction(() => document.querySelector('#acts [data-do=me]').dataset.key === 'X' && document.querySelector('#acts [data-do=you]').dataset.key === 'Y');
  await hit(9); assert.ok(await p.evaluate(() => document.querySelector('#box').open)); await hit(1); assert.ok(!await p.evaluate(() => document.querySelector('#box').open));
  await hit(2); await p.waitForFunction(() => !document.querySelector('#acts [data-do=me]')); assert.deepEqual(p.errors, []); await p.context().close();
});

test('full screen opens and closes with F, and a phone sees no keys on its buttons', async () => {
  const p = await g.open({ w: 1366, h: 650, ls: old() }); if (await p.evaluate(() => document.fullscreenEnabled)) { await p.keyboard.press('KeyF'); await p.waitForFunction(() => document.fullscreenElement); await p.keyboard.press('KeyF'); await p.waitForFunction(() => !document.fullscreenElement); } await p.context().close();
  const q = await g.open({ touch: true, ls: old() }); assert.equal(await q.evaluate(() => document.documentElement.classList.contains('keys') || document.querySelectorAll('[data-key]').length), 0); await q.context().close();
});
