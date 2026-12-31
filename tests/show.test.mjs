// The show: living lamps, the wait before the lever, bosses that come in and go out, and the music.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch } from './harness.mjs';
import { night } from '../tools/shots.mjs';
let g; before(async () => { g = await launch(); }); after(() => g.close());
const at = (id, more = {}) => ({ 'panel-learned': 'true', 'panel-news19': 'true', 'panel-news20': 'true', 'panel-night': JSON.stringify(night(id)), ...more });
const sit = async (p) => { await p.click('[data-do=cont]'); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); };

test('a calm lamp looks around and blinks; one that shows a sign, or a game with less motion, does not', async () => {
  const p = await g.open({ ls: at('DIM') }); await sit(p);
  const show = (cls, pose = 'calm') => p.evaluate(async ([cls, pose]) => { $('lamp').className = cls; Life.set(pose === 'calm' && !/dim|flick|surge|recoil/.test(cls), 1); await new Promise((r) => requestAnimationFrame(r)); return [Life.on, getComputedStyle($('face')).opacity]; }, [cls, pose]);
  await p.waitForFunction(() => { Life.set(true, 1); return Life.on; }); assert.deepEqual(await show(''), [true, '0']);
  assert.ok(await p.evaluate(async () => { const e = $('life').querySelector('i'); let moved = 0, shut = 0; const o = new MutationObserver((all) => { for (const m of all) { if (/scale/.test(m.oldValue)) shut = 1; if (/translate: -?[1-9]/.test(m.oldValue)) moved = 1; } }); o.observe(e, { attributes: true, attributeOldValue: true }); for (let i = 0; i < 400 && !(moved && shut); i++) await new Promise((r) => requestAnimationFrame(r)); o.disconnect(); return moved && shut; }), 'moves and blinks');
  assert.equal((await show('flick'))[0], false); assert.equal((await show('surge'))[0], false); assert.equal((await show('', 'sly'))[0], false);
  await p.evaluate(() => Prefs.set('calm', true)); assert.deepEqual(await show(''), [false, '1']); assert.deepEqual(p.errors, []); await p.context().close();
});

test('every lamp has its eyes, and the portrait put together looks the same as the one it replaces', async () => {
  const p = await g.open({ w: 390, h: 844, ls: at('DIM') }); await sit(p);
  for (const id of ['DIM', 'FLICK', 'AMPER', 'CAGE', 'VERA', 'TWIN', 'GLINT', 'NIXIE', 'ARC', 'NYX']) {
    const off = await p.evaluate(async (id) => {
      Life.load(id); Life.set(false, 1); Life.set(true, 1); for (let i = 0; i < 300 && !Life.on; i++) await new Promise((r) => setTimeout(r, 600)); if (!Life.on) return 'no eyes';
      if ($('life').querySelector('canvas')) throw new Error('WebKit may leave a canvas here blank'); const a = new Image(), b = new Image(); a.src = `./assets/lamps/${id}-calm.webp`; b.src = `./assets/lamps/${id}-eyes.webp`; await a.decode(); await b.decode(); const w = a.naturalWidth, h = a.naturalHeight, n = b.naturalHeight / 2, i = $('life').querySelector('i');
      const draw = (f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.fillStyle = '#333'; g.fillRect(0, 0, w, h); f(g); return g.getImageData(0, 0, w, h).data; };
      const one = draw((g) => g.drawImage(a, 0, 0)), two = draw((g) => { g.drawImage($('life').querySelector('img'), 0, 0); g.drawImage(b, 0, n, b.naturalWidth, n, parseFloat(i.style.left) * w / 100, parseFloat(i.style.top) * h / 100, b.naturalWidth, n); }); let sum = 0; for (let k = 0; k < one.length; k++) sum += Math.abs(one[k] - two[k]); return sum / one.length;
    }, id); assert.ok(off < 1, `${id}: ${off}`);
  } assert.deepEqual(p.errors, []); await p.context().close();
});

test('before the lever everything goes silent and dark but the face; danger 5 waits longer and says so', async () => {
  const p = await g.open({ speed: 4, ls: at('DIM') }); await sit(p);
  const wait = async (rail) => { await p.waitForSelector('#acts [data-do=me]', { timeout: 20000 }); await p.evaluate((rail) => { Table.duel.rail = rail; Table.duel.hp = [9, 9]; Table.duel.lever.live = false; window.seen = []; const t = performance.now(), look = () => { const b = document.body.classList; window.seen.push([performance.now() - t, b.contains('hush'), b.contains('five'), $('lever').dataset.at, Music.quiet, $('msg').textContent]); if (window.seen.length < 4000 && !(window.seen.length > 5 && !b.contains('hush'))) requestAnimationFrame(look); }; document.querySelector('#acts [data-do=me]').click(); look(); }, rail); await p.waitForFunction(() => window.seen.length > 5 && !document.body.classList.contains('hush')); return p.evaluate(() => window.seen); };
  const one = await wait(1), still = (s) => s.filter((x) => x[1] && x[3] === 'rest'), len = (s) => still(s).at(-1)[0]; assert.ok(still(one).length > 1 && one.filter((x) => x[1]).every((x) => x[4])); assert.ok(one.every((x) => !x[2]));
  await p.evaluate(() => { const go = () => { const b = document.querySelector('#acts button:not(:disabled)'); if (Table.mode !== 'pull' && b) b.click(); if (Table.mode !== 'pull') setTimeout(go, 50); }; go(); });
  const five = await wait(5); assert.ok(five.some((x) => x[2]) && still(five).some((x) => /Πέντε/.test(x[5]))); assert.ok(len(five) > len(one) * 2, `${len(five)} ${len(one)}`); assert.deepEqual(p.errors, []); await p.context().close();
});

test('each boss comes in and goes out in its own way, also with less motion', async () => {
  for (const calm of [false, true]) for (const id of ['CAGE', 'TWIN', 'ARC']) {
    const p = await g.open({ speed: 20, ls: at(id, calm ? { 'panel-prefs': '{"calm":true}' } : {}) }); await p.evaluate(() => { window.cls = new Set(); new MutationObserver(() => $('lamp').className.split(' ').forEach((c) => window.cls.add(c))).observe($('lamp'), { attributes: true }); }); await sit(p);
    await p.evaluate(() => { Table.duel.hp = [9, 1]; Table.duel.fuse = [false, false]; Table.duel.lever.live = true; document.querySelector('#acts [data-do=you]').click(); }); await p.waitForFunction(() => App.screen === 'path', null, { timeout: 20000 });
    const seen = await p.evaluate(() => [...window.cls]); assert.ok(seen.includes('in-' + id) && seen.includes('out-' + id), `${id} ${seen}`); assert.equal(seen.includes('still'), calm); assert.equal(await p.evaluate(() => /enter|leave|hush|five|blown/.test(document.body.className)), false); assert.deepEqual(p.errors, []); await p.context().close();
  }
});

test('the music has its own volume, keeps it, and grows with the danger', async () => {
  const p = await g.open({ ls: at('DIM') }); await p.click('[data-do=settings]'); await p.fill('[data-pref=mus]', '0.3'); await p.reload(); assert.equal(await p.evaluate(() => Prefs.mus), 0.3);
  const notes = await p.evaluate(() => { let n = 0; const m = Object.assign(Object.create(Music), { note() { n++; }, hiss() { n++; } }); return [1, 3, 5].map((r) => { n = 0; m.rail = r; for (let i = 0; i < 64; i++) m.play(0, i); return n; }); }); assert.ok(notes[0] < notes[1] && notes[1] < notes[2], notes.join());
  assert.deepEqual(p.errors, []); await p.context().close();
});
