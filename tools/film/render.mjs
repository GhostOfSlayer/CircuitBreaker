// node tools/film/render.mjs <out folder> <w>x<h> <pictures per frame> <times, as 0,1.5,3 or all or 4-5> [bake]
// Draws frames of film.html without a graphics card. "all" and ranges go through every frame, skip what exists, so it can be stopped and run again.
import { mkdir, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
const [out = 'film-out', wh = '960x540', n = '4', times = '0', bake = '160', part = '0/1'] = process.argv.slice(2), [w, h] = wh.split('x').map(Number), [pi, pn] = part.split('/').map(Number);
const DUR = 12, FPS = 24, range = times === 'all' ? [0, DUR] : /^[\d.]+-[\d.]+$/.test(times) ? times.split('-').map(Number) : null;
const list = range ? Array.from({ length: Math.round((range[1] - range[0]) * FPS) }, (_, k) => Math.round(range[0] * FPS) + k).map((f) => [f / FPS, `f${String(f).padStart(4, '0')}`]) : times.split(',').map((t) => [+t, `t${(+t).toFixed(2)}`]);
await mkdir(out, { recursive: true });
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('console', (m) => m.type() === 'error' && console.log(m.text())); p.on('pageerror', (e) => console.log(e.message));
await p.route(/^https?:/, (r) => r.abort()); const t0 = Date.now(); await p.goto('file://' + path.resolve(import.meta.dirname, 'film.html') + `?shot&bake=${bake}`); await p.waitForFunction(() => Film.ready || Film.error, null, { timeout: 600000, polling: 200 }); const err = await p.evaluate(() => Film.error); if (err) { console.log(err); process.exit(1); } console.log('ready', (Date.now() - t0) / 1000);
for (const [k, [t, name]] of list.entries()) {
  if (k % pn !== pi) continue; const f = path.join(out, name + '.png'); if (range && await access(f).then(() => 1, () => 0)) continue; const a = Date.now();
  const d = await p.evaluate(([t, n, w, h]) => { Film.frame(t, n, w, h, n > 1 ? 10 : 24, 20); return document.getElementById('c').toDataURL('image/png'); }, [t, +n, w, h]); await writeFile(f, Buffer.from(d.split(',')[1], 'base64')); if (!range || k % 24 === 0) console.log(name, (Date.now() - a) / 1000);
}
await b.close();
