// Serves the real game to headless Chromium. Timers run faster (speed), nothing else is changed.
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { chromium } from 'playwright';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };

// files(url) may return (or promise) a replacement body, to stand in for another version of the site.
export async function launch(files = () => null) {
  const server = http.createServer(async (q, s) => {
    let f = decodeURIComponent(q.url.split('?')[0]); if (f.endsWith('/')) f += 'index.html';
    const swap = await files(f), body = swap !== null ? swap : await readFile(path.join(ROOT, f)).catch(() => undefined);
    s.writeHead(body === undefined ? 404 : 200, { 'content-type': TYPES[path.extname(f)] || 'text/plain' }); s.end(body);
  });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch(), url = `http://localhost:${server.address().port}/`;
  const open = async ({ w = 360, h = 640, locale = 'el-GR', speed = 60, ls = {}, q = '', sw = 'block', touch = false } = {}) => {
    const context = await browser.newContext({ viewport: { width: w, height: h }, locale, serviceWorkers: sw, hasTouch: touch, isMobile: touch }), page = await context.newPage();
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

// One random but legal tap. Returns what kind, or '' when the page is busy. `sit` = false leaves the pot instead.
export const tap = (page, stay = true) => page.evaluate((stay) => {
  const all = (s) => [...document.querySelectorAll(s)].filter((x) => !x.disabled && x.offsetParent), pick = (a) => a[Math.random() * a.length | 0], hit = (el) => { if (el) el.click(); return el ? el.dataset.do || 'aid' : ''; };
  if (document.querySelector('#box').open) { const h = document.querySelector('#box h2').textContent; return document.querySelector('#box [data-go], #box [data-do=more]') ? 'box:' + h : ''; }
  const end = all('#path [data-do=ended]')[0]; if (end) return hit(end); // the whole night was won
  if (App.screen === 'path') return hit(stay ? pick(all('#path [data-do=take], #path [data-do=sit]')) : all('#path [data-do=leave]')[0] || all('#path [data-do=sit]')[0]);
  const aids = all('#bag button'), use = all('#acts [data-do=use]')[0]; if (use) return hit(use); if (all('#acts [data-do=cancel]')[0]) return hit(all('#acts [data-do=cancel]')[0]);
  if (aids.length && Math.random() < 0.35) return hit(pick(aids)); return hit(pick(all('#acts button')));
}, stay);
// Taps until a dialog opens. check() runs after every tap.
export async function playOn(page, check = async () => {}, stay = true) {
  for (let idle = 0; idle < 900;) { const r = await tap(page, stay); if (r.startsWith('box:')) return r.slice(4); if (r) idle = 0; else { idle++; await page.waitForTimeout(4); } await check(); }
  throw new Error('stuck: ' + await page.evaluate(() => App.where() + ' ' + Table.mode));
}
// A message relay in a few lines, standing in for the public MQTT brokers. drop = chance to lose a message.
export async function relay(drop = 0) {
  const server = http.createServer(), all = new Set(), seen = [];
  server.on('upgrade', (q, s) => {
    s.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Protocol: mqtt\r\nSec-WebSocket-Accept: ' + createHash('sha1').update(q.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64') + '\r\n\r\n');
    const me = { topic: '', send: (b) => s.write(Buffer.concat([b.length < 126 ? Buffer.from([130, b.length]) : Buffer.from([130, 126, b.length >> 8, b.length & 255]), b])) }; all.add(me); s.on('close', () => all.delete(me)); s.on('error', () => all.delete(me));
    let buf = Buffer.alloc(0);
    s.on('data', (x) => {
      buf = Buffer.concat([buf, x]);
      for (;;) {
        if (buf.length < 6) return; let n = buf[1] & 127, k = 2; if (n === 126) { n = buf.readUInt16BE(2); k = 4; } if (buf.length < k + 4 + n) return;
        const op = buf[0] & 15, mask = buf.subarray(k, k + 4), p = Buffer.from(buf.subarray(k + 4, k + 4 + n)); buf = buf.subarray(k + 4 + n); for (let i = 0; i < n; i++) p[i] ^= mask[i % 4]; if (op === 8) { s.end(); return; }
        let j = 1; while (p[j++] & 128); const type = p[0] >> 4; // our packets always start a frame
        if (type === 1) me.send(Buffer.from([0x20, 2, 0, 0])); if (type === 8) { const l = p.readUInt16BE(j + 2); me.topic = p.toString('utf8', j + 4, j + 4 + l); me.send(Buffer.from([0x90, 3, p[j], p[j + 1], 0])); }
        if (type === 3) { const l = p.readUInt16BE(j), topic = p.toString('utf8', j + 2, j + 2 + l); seen.push(p.toString('latin1')); for (const o of all) if (o.topic === topic && Math.random() >= drop) { const half = p.length >> 1; o.send(p.subarray(0, half)); o.send(p.subarray(half)); } } // in two pieces, as real networks do
      }
    });
  });
  await new Promise((r) => server.listen(0, r)); return { url: `ws://localhost:${server.address().port}/mqtt`, seen, close: () => { server.close(); server.closeAllConnections(); } };
}
