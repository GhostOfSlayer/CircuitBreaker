// The table in the light of the film (js/scene.js): it only shows what the page already says, and the game never depends on it.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { launch } from './harness.mjs';
import { night, STATES } from '../tools/shots.mjs';
let g; before(async () => { g = await launch(); }); after(() => g.close());
const old = (id) => ({ 'panel-learned': 'true', 'panel-news19': 'true', 'panel-news20': 'true', 'panel-night': JSON.stringify(night(id)) }), up = (p) => p.waitForFunction(() => Scene.on, null, { timeout: 60000 });

test('the film pictures are not part of the first load, and come with the first touch', async () => {
  const p = await g.open({ ls: old('DIM') }), film = () => p.evaluate(() => performance.getEntriesByType('resource').filter((e) => /ui\/film\//.test(e.name)).reduce((n, e) => n + e.encodedBodySize, 0) / 1024);
  await p.waitForTimeout(400); assert.equal(await film(), 0); await STATES.answer(p); await up(p); const kb = await film(); assert.ok(kb > 200 && kb < 700, `${kb | 0} KB`); assert.deepEqual(p.errors, []); await p.context().close();
});
test('the sign of the lamp is as clear as on the page: dark wire, grin, glow', async () => {
  const p = await g.open({ w: 390, h: 844, ls: old('DIM') }); await STATES.answer(p); await up(p);
  const r = await p.evaluate(async () => { const look = async (cls, pose, back = 5) => { $('lamp').className = cls; $('face').src = Table.art('DIM', pose); await new Promise((r) => setTimeout(r, 20000)); /* the page fades its dark picture; the clock runs 60 times faster */ Scene.still(20, (s) => { s.cls = cls; s.clsAt = 20 - back; }); const s = Scene.state(), g = document.getElementById('film').getContext('webgl2'), l = $('lamp').getBoundingClientRect(), c = document.getElementById('film'), b = c.getBoundingClientRect(), k = c.width / b.width, w = Math.round(l.width * 0.42 * k), h = Math.round(l.height * 0.26 * k), d = new Uint8Array(w * h * 4); g.readPixels(Math.round((l.left - b.left + l.width * 0.29) * k), Math.round((b.bottom - l.top - l.height * 0.53) * k), w, h, g.RGBA, g.UNSIGNED_BYTE, d); let hot = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 235 && d[i + 1] > 170) hot++; return [s.face, hot / (w * h)]; }; return { calm: await look('', 'calm'), dim: await look('dim', 'calm'), sly: await look('', 'sly'), glow: await look('surge', 'calm', 0.4) }; });
  assert.ok(r.calm[0] > 0.9 && r.calm[1] > 0.03, JSON.stringify(r)); assert.ok(r.dim[0] < 0.01 && r.dim[1] === 0, JSON.stringify(r)); assert.ok(r.sly[1] > r.calm[1] * 1.3, JSON.stringify(r)); assert.ok(r.glow[0] > 2.5 && r.glow[1] > r.calm[1] * 1.1, JSON.stringify(r)); assert.deepEqual(p.errors, []); await p.context().close();
});
test('the tubes show the danger one by one, and the lever lies on the side of whoever pulls', async () => {
  const p = await g.open({ w: 390, h: 844, ls: old('DIM') }); await STATES.answer(p); await up(p);
  for (const n of [0, 1, 3, 5]) assert.equal(await p.evaluate((n) => { $('stage').dataset.rail = n; Scene.still(20); return Scene.state().rail.filter((x) => x > 0.5).length; }, n), n);
  for (const [at, want] of [['near', 66], ['far', -52], ['rest', 0]]) { const a = await p.evaluate((at) => { $('lever').dataset.at = at; Scene.still(20); Scene.still(23); return Scene.state().ang; }, at); assert.ok(Math.abs(a - want) < 1, `${at} ${a}`); } await p.context().close();
});
test('without WebGL 2 the table looks as before', async () => {
  const p = await g.open({ ls: old('DIM') }); await p.evaluate(() => { HTMLCanvasElement.prototype.getContext = ((f) => function (k, ...a) { return k === 'webgl2' ? null : f.call(this, k, ...a); })(HTMLCanvasElement.prototype.getContext); }); await STATES.answer(p); await p.waitForTimeout(300);
  assert.deepEqual(await p.evaluate(() => [Scene.on, document.body.classList.contains('film'), getComputedStyle($('machine')).visibility]), [false, false, 'visible']); assert.deepEqual(p.errors, []); await p.context().close();
});
test('a lost picture card or a lost duel never stops the game, and a won one ends under the stars', async () => {
  const p = await g.open({ ls: old('DIM') }); await STATES.answer(p); await up(p);
  await p.evaluate(() => { window.card = document.getElementById('film').getContext('webgl2').getExtension('WEBGL_lose_context'); window.card.loseContext(); }); await p.waitForFunction(() => !Scene.on && !document.body.classList.contains('film')); await p.evaluate(() => window.card.restoreContext()); await up(p);
  await p.evaluate(() => { window.end = 0; const t = setInterval(() => { const s = Scene.state(); if (s && s.endAt) window.end++; }, 20); void t; });
  for (let i = 0; i < 4000 && await p.evaluate(() => App.screen === 'table'); i++) { await p.evaluate(() => { Table.duel.hp = [9, 1]; const b = document.querySelector('#acts button:not(:disabled)'); if (b) b.click(); }); await p.waitForTimeout(3); }
  assert.ok(await p.evaluate(() => window.end) > 0); assert.equal(await p.evaluate(() => Scene.on || document.body.classList.contains('film')), false); assert.deepEqual(p.errors, []); await p.context().close();
});
test('every lamp has its room and sits in it: the pictures are there for phones and computers, and nothing breaks', async () => {
  const p = await g.open({ w: 320, h: 568, ls: old('DIM') }), ids = await p.evaluate(() => [...RIVALS, ...BOSSES, GUEST].map((x) => x.id)); assert.equal(ids.length, 10); await STATES.answer(p);
  for (const id of ids) {
    const q = `room-${id === 'DIM' ? '' : id + '-'}`; for (const f of [...['F', 'C', 'N', 'A', 'mask', 'bend', 'face'].map((x) => `ui/film/${id}-${x}`), ...['tall', 'wide'].flatMap((r) => ['F', 'C', 'N', 'city', 'when', ...(id === 'DIM' ? [] : ['X'])].map((x) => `ui/film/${q}${r}-${x}`)), ...['calm', 'sly', 'hurt', 'off', 'rest', 'room', 'eyes'].map((x) => `lamps/${id}-${x}`)]) assert.ok(existsSync(new URL(`../assets/${f}.webp`, import.meta.url)), f);
    await p.evaluate((id) => { Table.close(); Table.open({ duel: Duel.create({}), who: rivalById(id), dark: 0.5, save() {}, done() {} }); }, id); await p.waitForFunction((id) => Scene.on && $('name').textContent === id, id, { timeout: 60000 });
    const light = await p.evaluate(() => { $('lamp').className = ''; $('face').src = $('face').src.replace(/-\w+\.webp/, '-calm.webp'); Scene.still(performance.now() / 1000 + 9); const s = Scene.state(); return [s.own.every(Number.isFinite), s.rail.every(Number.isFinite), document.getElementById('film').getContext('webgl2').getError()]; }); assert.deepEqual(light, [true, true, 0], id);
  }
  assert.deepEqual(p.errors, []); await p.context().close();
});
