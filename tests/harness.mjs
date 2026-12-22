// Serves the real game to headless Chromium. Timers run faster (speed), nothing else is changed.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.mp3': 'audio/mpeg' };

// files(url) may return a replacement body, to stand in for another version of the site.
export async function launch(files = () => null) {
  const server = http.createServer(async (q, s) => {
    let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
    const swap = files(f), body = swap !== null ? swap : await readFile(path.join(ROOT, f)).catch(() => undefined);
    s.writeHead(body === undefined ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); s.end(body);
  });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch(), url = `http://localhost:${server.address().port}/`;
  const open = async ({ w = 360, h = 640, locale = 'el-GR', speed = 60, ls = {}, q = '', sw = 'block' } = {}) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, locale, serviceWorkers: sw }), page = await context.newPage();
    page.errors = []; page.on('pageerror', (e) => page.errors.push(e.message)); page.on('response', (r) => { if (r.status() >= 400) page.errors.push(`${r.status()} ${r.url()}`); });
    await context.route(/^https:/, (r) => r.abort());
    await page.addInitScript(({ speed, ls }) => {
      const s = window.setTimeout; window.setTimeout = (f, ms, ...a) => s(f, ms / speed, ...a);
      if (!localStorage.seeded) { localStorage.seeded = 1; for (const k in ls) localStorage.setItem(k, ls[k]); }
    }, { speed, ls });
    await page.goto(url + q); return page;
  };
  return { open, url, close: async () => { await browser.close(); server.close(); server.closeAllConnections(); } };
}

// One random but legal tap. Returns what kind, or '' when the page is busy.
export const tap = (page) => page.evaluate(() => {
  const all = (s) => [...document.querySelectorAll(s)].filter((x) => !x.disabled && x.offsetParent), pick = (a) => a[Math.random() * a.length | 0], one = (s) => all(s)[0];
  if (document.querySelector('#box').open) { const go = one('#box [data-go]'); return go ? 'box:' + document.querySelector('#box h2').textContent : ''; }
  const card = pick(all('#path [data-take], #path [data-path], #path [data-slot]')); if (card) { card.click(); return 'card'; }
  if (one('[data-do=next]')) { one('[data-do=next]').click(); return 'next'; }
  if (one('[data-do=use]') && Math.random() < 0.7) { one('[data-do=use]').click(); return 'aid'; }
  if (one('[data-do=noitem]')) { one('[data-do=noitem]').click(); return 'no aid'; }
  if (one('[data-item]') && !one('[data-do=noitem]') && Math.random() < 0.3) { pick(all('[data-item]')).click(); return 'aid?'; }
  const lines = all('#panel .line'), fire = document.querySelector('[data-do=fire]'), answer = document.querySelector('[data-do=answer]');
  if (fire) { pick(lines).click(); pick(all('[data-load]'))?.click(); if (Math.random() < 0.4) one('[data-do=secret]')?.click(); pick(all('[data-claim]'))?.click(); document.querySelector('[data-do=fire]').click(); return 'send'; }
  if (answer) { if (answer.disabled || Math.random() < 0.8) pick(lines).click(); document.querySelector('[data-do=answer]').click(); return 'guess'; }
  if (one('[data-do=back]') && lines.length) { pick(lines).click(); return 'turned'; }
  const c = pick(all('[data-do=turn], [data-do=send]')); if (c) { c.click(); return 'choice'; }
  return '';
});
// Plays until a dialog opens. check() runs after every tap.
export async function playOn(page, check = async () => {}) {
  for (let idle = 0; idle < 800;) { const r = await tap(page); if (r.startsWith('box:')) return r.slice(4); if (r) idle = 0; else { idle++; await page.waitForTimeout(4); } await check(); }
  throw new Error('stuck: ' + await page.evaluate(() => App.where() + ' ' + Table.mode));
}
