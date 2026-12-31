// The files, the offline cache, players of the old game, and the two things that leave the phone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { launch, ROOT } from './harness.mjs';
const read = (f) => readFile(path.join(ROOT, f), 'utf8');

test('index.html, the files in js/ and the offline list agree', async () => {
  const html = await read('index.html'), sw = await read('sw.js'), tags = [...html.matchAll(/<script src="\.\/(js\/[\w-]+\.js)\?v=([\d.]+)">/g)], disk = (await readdir(path.join(ROOT, 'js'))).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f);
  assert.deepEqual(tags.map((m) => m[1]).sort(), disk.sort()); assert.equal(tags.at(-1)[1], 'js/main.js'); assert.equal(new Set(tags.map((m) => m[2])).size, 1);
  for (const f of [...disk, 'css/style.css']) { assert.ok(sw.includes(`'./${f}'`), f); if (f.endsWith('.js')) assert.match(await read(f), /^(\/\/.*\n)*('use strict';)/, f); }
  const { plan, currentVersion } = await import('../tools/sync-version.mjs'); assert.deepEqual(Object.keys(plan(ROOT, currentVersion(ROOT)).files), [], 'run `npm run sync`');
  for (const m of sw.matchAll(/'\.\/([\w./-]+\.\w+)'/g)) await readFile(path.join(ROOT, m[1]));
  const man = JSON.parse(await read('manifest.json')); for (const i of [...man.icons, ...man.screenshots]) await readFile(path.join(ROOT, i.src));
});
test('someone with the old game installed gets the new one, keeps the old save, and can then play offline', async () => {
  // Stand-ins for v17.17.3: a cache-everything worker with the old cache name, and an old page.
  let old = true;
  const g = await launch((f) => !old ? null : f === '/index.html' ? '<title>old</title><script>navigator.serviceWorker.register("./sw.js")</script>' : f === '/sw.js' ? `self.addEventListener('install',e=>e.waitUntil(caches.open('circuit-breaker-v17-17-3').then(c=>c.add('./index.html')).then(()=>self.skipWaiting())));self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));self.addEventListener('fetch',e=>e.respondWith(fetch(e.request).catch(()=>caches.match('./index.html'))));` : null);
  try {
    const save = '{"version":14,"data":{"credits":900}}', p = await g.open({ sw: 'allow', speed: 1, ls: { circuit_breaker_save_v14_3: save } });
    await p.waitForFunction(() => navigator.serviceWorker.controller); old = false; await p.reload();
    assert.match(await p.innerText('#box'), /Καινούργιο παιχνίδι/); await p.click('#box .main');
    const ready = () => p.evaluate(async () => { const k = await caches.keys(); return k.length === 1 && k[0] === `circuit-breaker-v${APP_VERSION.replace(/\./g, '-')}` && navigator.serviceWorker.controller?.state === 'activated'; });
    for (let i = 0; !await ready(); i++) { assert.ok(i < 100, 'the new cache replaces the old one'); await p.waitForTimeout(200); }
    assert.equal(await p.evaluate(() => localStorage.getItem('circuit_breaker_save_v14_3')), save);
    await p.context().setOffline(true); await p.reload(); assert.equal(await p.locator('#box[open]').count(), 0, 'told only once'); p.errors.length = 0;
    await p.click('[data-do=night]'); await p.waitForFunction(() => $('face').complete && $('face').naturalWidth > 0); await p.waitForSelector('#acts [data-do=you]'); assert.deepEqual(p.errors, []);
  } finally { await g.close(); }
});
test('usage counts carry only a name, and feedback carries no personal data', async () => {
  const g = await launch();
  try {
    const p = await g.open({ ls: { 'panel-learned': 'true', 'panel-news19': 'true', 'panel-news20': 'true', 'panel-notes': '{"DIM":{"w":7}}' } });
    const r = await p.evaluate(() => ({ url: Analytics.url('night_start'), local: Analytics.send('x'), ok: Analytics.allowed({ protocol: 'https:', hostname: 'ghostofslayer.github.io', online: true }), dnt: Analytics.allowed({ protocol: 'https:', hostname: 'a.io', dnt: '1' }), form: Feedback.formReady(), details: Feedback.details() }));
    assert.equal(r.url, 'https://circuitbreaker-game.goatcounter.com/count?p=event-night_start&t=night_start&e=true'); assert.deepEqual([r.local, r.ok, r.dnt, r.form], [false, true, false, true]); assert.doesNotMatch(r.details, /Mozilla|"w"|@/);
    await p.evaluate(() => { Feedback.post = async (c, d) => { window.sentText = [c, d]; }; }); await p.click('[data-do=feedback]'); await p.click('#box .main'); assert.match(await p.innerText('#fbStatus'), /σύντομο/);
    await p.fill('#fbText', 'Μου άρεσε ο DIM'); await p.click('#box .main'); await p.waitForFunction(() => /Στάλθηκε/.test($('fbStatus').textContent)); assert.equal((await p.evaluate(() => window.sentText))[0], 'Μου άρεσε ο DIM');
  } finally { await g.close(); }
});
test('nothing of the first games is left in the files that players download', async () => {
  const files = ['index.html', 'manifest.json', 'css/style.css', ...(await readdir(path.join(ROOT, 'js'))).map((f) => 'js/' + f)];
  for (const f of files) assert.doesNotMatch(await read(f), /KNOX|MIRA|ECHO|VEX|WARDEN|MIMIC|OVERSEER|shotgun|assets\/(art|sfx)/, f);
  assert.deepEqual((await readdir(path.join(ROOT, 'assets'))).sort(), ['lamps', 'readme', 'ui']);
});
test('offline the machine and the lives are drawn, and a slow new version never runs with old scripts', async () => {
  let next = false; const g = await launch(async (f) => { if (!next || !/\.(html|js)$/.test(f)) return null; if (f === '/js/core.js') await new Promise((r) => setTimeout(r, 4500)); return (await read(f.slice(1))).replace(/(\?v=|VERSION = ')[\d.]+/g, '$199.0.0'); });
  try {
    const p = await g.open({ sw: 'allow', speed: 1, ls: { 'panel-learned': 'true' } }); await p.waitForFunction(() => navigator.serviceWorker.controller); await p.waitForFunction(async () => (await caches.keys()).length === 1 && navigator.serviceWorker.controller.state === 'activated');
    await p.context().setOffline(true); assert.deepEqual(await p.evaluate(() => Promise.all(['machine', 'lever', 'life', 'hole', 'rail-1'].map((x) => fetch(`./assets/ui/${x}.webp`, { cache: 'no-store' }).then((r) => r.ok, () => false)))), Array(5).fill(true));
    await p.context().setOffline(false); next = true; await p.reload(); assert.equal(await p.evaluate(() => APP_VERSION), '99.0.0'); assert.deepEqual(p.errors, []);
  } finally { await g.close(); }
});
