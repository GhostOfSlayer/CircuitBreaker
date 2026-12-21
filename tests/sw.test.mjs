// Service worker and image loading, against a real local server (the other tests
// block the service worker). Counts what actually goes over the network.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp' };

let server, origin, browser;
let hits = [];
let cacheControl = 'max-age=600';
const artHits = () => hits.filter((p) => p.startsWith('/assets/art/'));
const countBy = (list) => list.reduce((m, p) => ((m[p] = (m[p] || 0) + 1), m), {});

before(async () => {
  server = http.createServer(async (req, res) => {
    const url = new URL(req.url, 'http://x');
    const rel = url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname).slice(1);
    const file = path.join(ROOT, path.normalize(rel));
    hits.push(url.pathname);
    try {
      if (!file.startsWith(ROOT + path.sep)) throw new Error('outside');
      const body = await readFile(file);
      // Like GitHub Pages: cacheable for 10 minutes (the launch test sets no-cache, as after those 10 minutes).
      res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream', 'Cache-Control': cacheControl });
      res.end(body);
    } catch {
      res.writeHead(404); res.end();
    }
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  origin = `http://127.0.0.1:${server.address().port}`;
  browser = await chromium.launch(process.env.CB_CHROMIUM_PATH ? { executablePath: process.env.CB_CHROMIUM_PATH } : {});
});
after(async () => { await browser?.close(); await new Promise((r) => server?.close(r)); });

async function openAndInstall(context) {
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(origin + '/');
  // Install finished (every precache fetch done) and the worker is active.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForTimeout(600); // main.js preloads after 400 ms
  page.errors = errors;
  return page;
}

test('first visit downloads each painting at most once, and only the next rival is preloaded by the page', async () => {
  hits = [];
  const context = await browser.newContext();
  const page = await openAndInstall(context);
  const counts = countBy(artHits());
  const twice = Object.entries(counts).filter(([, n]) => n > 1);
  assert.deepEqual(twice, [], 'downloaded twice: ' + twice.map(([p]) => p).join(', '));
  // Everything is still cached for offline play.
  const cached = await page.evaluate(async () => {
    const keys = [];
    for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) keys.push(new URL(r.url).pathname);
    return keys.filter((p) => p.startsWith('/assets/art/')).length;
  });
  const swText = await readFile(path.join(ROOT, 'sw.js'), 'utf8');
  const listed = [...swText.matchAll(/'\.\/assets\/art\/[^']+\.webp'/g)].length;
  assert.ok(listed >= 45);
  assert.equal(cached, listed);
  assert.equal(artHits().length, listed, 'one download per painting, none skipped');
  // The page itself asked only for the table, the first Solo rival and the home faces.
  const pageArt = await page.evaluate(() => Object.keys(artCache).filter((k) => !k.startsWith('faces/')).sort());
  assert.deepEqual(pageArt, ['VEX_CAUTIOUS-calm', 'VEX_CAUTIOUS-hurt', 'VEX_CAUTIOUS-smirk', 'arena', 'rail', 'shotgun']);
  assert.deepEqual(page.errors, []);
  await context.close();
});

test('once cached, a launch fetches no painting from the network, and still works offline', async (t) => {
  cacheControl = 'no-cache'; // the browser's own cache has expired: only the service worker can save the trip
  t.after(() => { cacheControl = 'max-age=600'; });
  const context = await browser.newContext();
  const first = await openAndInstall(context);
  await first.reload(); // now controlled by the worker
  await first.waitForTimeout(600);
  await first.close();

  hits = [];
  const page = await context.newPage();
  await page.goto(origin + '/');
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await page.waitForTimeout(800);
  const loaded = await page.evaluate(() => Object.values(artCache).filter((e) => e.ok).length);
  assert.ok(loaded >= 6, 'paintings shown from the cache');
  assert.deepEqual(artHits(), [], 'no painting request reached the server');

  await context.setOffline(true);
  const off = await context.newPage();
  await off.goto(origin + '/');
  await off.waitForTimeout(600);
  const ok = await off.evaluate(() => artImg('MIRA-hurt') !== undefined && Boolean(document.getElementById('btnSolo')));
  assert.ok(ok);
  await off.waitForFunction(() => Boolean(artImg('MIRA-hurt')), null, { timeout: 3000 });
  await context.close();
});
