// The game is split into css/style.css and classic scripts in js/. These checks
// keep index.html, the files on disk and the offline cache (sw.js) in step.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, openGame } from './harness.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFile(path.join(ROOT, f), 'utf8');

test('index.html loads every js/ file once, ending with main.js, and no inline game code', async () => {
  const html = await read('index.html');
  const tags = [...html.matchAll(/<script src="\.\/(js\/[\w-]+\.js)\?v=([\d.]+)"><\/script>/g)];
  const srcs = tags.map((m) => m[1]);
  assert.equal([...html.matchAll(/<script src=/g)].length, tags.length, 'every script tag carries ?v=');
  assert.equal(new Set(tags.map((m) => m[2])).size, 1, 'one version for all scripts');
  const onDisk = (await readdir(path.join(ROOT, 'js'))).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f);
  assert.deepEqual([...srcs].sort(), onDisk.sort());
  assert.equal(new Set(srcs).size, srcs.length);
  assert.equal(srcs.at(-1), 'js/main.js');
  assert.equal(srcs[0], 'js/core.js');
  assert.doesNotMatch(html, /<script>/);
  assert.doesNotMatch(html, /<style>/);
  assert.match(html, new RegExp(`<link rel="stylesheet" href="\\./css/style\\.css\\?v=${tags[0][2].replace(/\./g, '\\.')}" />`));
});

test('every js/ file runs in strict mode', async () => {
  for (const f of await readdir(path.join(ROOT, 'js'))) {
    if (!f.endsWith('.js')) continue;
    assert.match(await read('js/' + f), /^(\/\/.*\n)*'use strict';/, f);
  }
});

test('the asset version in index.html matches the service worker cache name', async () => {
  const html = await read('index.html');
  const sw = await read('sw.js');
  const v = html.match(/\.js\?v=([\d.]+)"/)[1];
  const cache = sw.match(/CACHE_NAME = 'circuit-breaker-v([\d-]+)'/)[1];
  assert.equal(cache, v.replace(/\./g, '-'));
  assert.match(html, new RegExp(`<span class="badge">v${v.replace(/\./g, '\\.')} `));
});

test('the service worker precaches the stylesheet and every script for offline play', async () => {
  const sw = await read('sw.js');
  const block = sw.slice(sw.indexOf('const CODE_FILES'), sw.indexOf('];', sw.indexOf('const CODE_FILES')));
  const files = ['css/style.css', ...(await readdir(path.join(ROOT, 'js'))).filter((f) => f.endsWith('.js')).map((f) => 'js/' + f)];
  for (const f of files) assert.ok(block.includes(`'./${f}'`), `${f} missing from CODE_FILES`);
  assert.match(sw, /const CRITICAL_ASSETS = \['\.\/', '\.\/index\.html'\];/);
});

test('versions and the sw.js file lists match tools/sync-version.mjs (run `npm run sync` after adding art or bumping)', async () => {
  const { plan, currentVersion } = await import('../tools/sync-version.mjs');
  const v = currentVersion(ROOT);
  assert.deepEqual(Object.keys(plan(ROOT, v).files), [], 'generated files are out of date');
  const html = await read('index.html');
  assert.equal(html.match(/\.js\?v=([\d.]+)"/)[1], v);
  assert.match(await read('js/art.js'), /const ART_V = APP_VERSION;/);
  // A bump would touch the README version badge, index.html, core.js and sw.js, and nothing else.
  assert.deepEqual(Object.keys(plan(ROOT, '99.0.0').files).sort(), ['README.md', 'index.html', 'js/core.js', 'sw.js']);
  assert.match(plan(ROOT, '99.0.0').files['README.md'], /badge\/version-99\.0\.0-/);
  assert.match(plan(ROOT, '99.0.0').files['sw.js'], /const CACHE_NAME = 'circuit-breaker-v99-0-0';/);
});

let browser, context;
before(async () => { ({ browser, context } = await launch()); });
after(async () => { await browser?.close(); });

test('the split game boots with styles applied and no page errors', async () => {
  const page = await openGame(context);
  const state = await page.evaluate(() => ({
    phase: window.__CB__.phase,
    bg: getComputedStyle(document.body).backgroundColor,
    soloBtn: Boolean(document.getElementById('btnSolo'))
  }));
  assert.equal(state.phase, 'HOME');
  assert.equal(state.bg, 'rgb(12, 9, 20)');
  assert.ok(state.soloBtn);
  assert.deepEqual(page.errors.map((e) => e.message), []);
  await page.close();
});
