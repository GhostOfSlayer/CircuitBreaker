// node tools/film/layers.mjs <out folder> [quality 0.25..1] [only, as dim,mac] [bake] [seed of the city] [room: a name of rooms.js] : draws the layers of the table, without a graphics card.
// Raw light goes to <out>/<name>.f32 (and a list, layers.json). Then `python3 tools/film/pack.py <out>` makes the pictures in assets/ui/film/.
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import path from 'node:path';
import { chromium } from 'playwright';
const [out = '/tmp/layers', q = '1', only = '', bake = '160', city = '', room = ''] = process.argv.slice(2), Z = +q; await mkdir(out, { recursive: true });
const b = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] }), p = await b.newPage(); p.on('console', (m) => m.type() === 'error' && console.log(m.text())); p.on('pageerror', (e) => console.log(e.message)); await p.route(/^https?:/, (r) => r.abort());
if (room) await p.addInitScript({ path: path.resolve(import.meta.dirname, 'rooms.js') });
await p.goto('file://' + path.resolve(import.meta.dirname, 'film.html') + `?shot&game&bake=${bake}&city=${city}&room=${room}`); await p.waitForFunction(() => Film.ready || Film.error, null, { timeout: 600000, polling: 200 }); const err = await p.evaluate(() => Film.error); if (err) { console.log(err); process.exit(1); } await p.addScriptTag({ path: path.resolve(import.meta.dirname, 'layers.js') });
const ANG = await p.evaluate(() => ANG), L = [], add = (name, o, w, h, N) => L.push([name, { ...o, w: Math.round(w * Z / 2) * 2, h: Math.round(h * Z / 2) * 2, N: Math.max(4, Math.round(N * (Z < 1 ? 0.5 : 1))) }]);
for (const lit of 'FCNA') add(`dim-${lit}`, { what: 'dim', lit, rect: 'dim' }, 900, 1220, lit === 'A' ? 10 : 20);
add('dim-uv', { what: 'uv', rect: 'dim' }, 900, 1220, 20);
for (const pose of ['calm', 'sly', 'hurt', 'sleep']) add(`face-${pose}`, { what: 'face', rect: 'face', pose }, 500, 380, 24);
for (const r of ['back', 'tall']) { const [w, h] = r === 'back' ? [1620, 792] : [900, 1100]; for (const lit of room ? 'FCNX' : 'FCN') add(`${r}-${lit}`, { what: 'back', lit, rect: r, lens: 0.1 }, w, h, room ? 14 : 20); add(`${r}-city`, { what: 'city', rect: r, lens: 0.1, lit: '' }, w, h, room ? 20 : 32); add(`${r}-cityT`, { what: 'cityT', rect: r, lens: 0.1, lit: '' }, w, h, room ? 20 : 32); }
for (const lit of 'FCNRA') add(`mac-${lit}`, { what: 'mac', lit, rect: 'mac' }, 1640, 880, lit === 'A' ? 10 : 20);
ANG.forEach((a, k) => { for (const lit of 'FC') add(`lev-${lit}-${k}`, { what: 'lev', lit, rect: 'lev', lever: a }, 320, 484, 16); add(`shade-${k}`, { what: 'mac', lit: 'F', rect: 'shade', lever: a }, 200, 192, 8); }); add('shade-no', { what: 'mac', lit: 'F', rect: 'shade' }, 200, 192, 8);
for (const [name, o, w, h] of [['metal', { kind: 'metal', hw: 2.6, hh: 2.6, key: 210, pane: 1.5, at: [40, 0, 3] }, 720, 720], ['red', { kind: 'red', hw: 2.02, hh: 0.82, paint: [0.34, 0.042, 0.014], key: 330, pane: 1.6, at: [17, 0, 5] }, 720, 292], ['dark', { kind: 'dark', hw: 2.02, hh: 0.82, paint: [0.10, 0.125, 0.125], key: 330, pane: 2.6, at: [24, 0, 2] }, 720, 292], ['plaque', { kind: 'plaque', hw: 3.1, hh: 3.1, paint: [0.055, 0.078, 0.082], key: 190, pane: 1.5, at: [80, 0, 3] }, 960, 960], ['hole', { kind: 'hole', hw: 3.1, hh: 3.1, key: 260, pane: 1.8, at: [60, 0, 4] }, 660, 660]]) L.push([`plate-${name}`, { ...o, w, h, plate: 1 }]);
const list = JSON.parse(await readFile(path.join(out, 'layers.json'), 'utf8').catch(() => '{}'));
for (const [name, o] of L) { if (only && !only.split(',').some((x) => name.startsWith(x))) continue; const t = Date.now();
  const d = await p.evaluate((o) => { const a = o.plate ? Film.plate(o) : Film.layer({ ...o, rect: RECT[o.rect] }), u = new Uint8Array(a.buffer); let s = ''; for (let k = 0; k < u.length; k += 32768) s += String.fromCharCode.apply(null, u.subarray(k, k + 32768)); return btoa(s); }, o); await writeFile(path.join(out, name + '.f32'), Buffer.from(d, 'base64')); list[name] = [o.w, o.h]; if (Date.now() - t > 3000) console.log(name, (Date.now() - t) / 1000); await writeFile(path.join(out, 'layers.json'), JSON.stringify(list)); }
await b.close();
