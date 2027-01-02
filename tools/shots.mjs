// node tools/shots.mjs [folder] [lamps, as DIM,VERA] [states]: pictures of the game at the seven sizes every change is looked at.
// One sheet per state and lamp. Needs `npm install`; nothing leaves the computer.
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { launch } from '../tests/harness.mjs';
export const SIZES = [[320, 568], [360, 640], [390, 844], [1024, 500], [1366, 650], [1280, 720], [1920, 1080]];
const LAMPS = { DIM: 0, FLICK: 1, AMPER: 1, CAGE: 2, VERA: 3, TWIN: 4, GLINT: 5, NIXIE: 5, ARC: 6 };
// A night at the table of this lamp. caught = the lamps have seen you put current in every time (Duel.expects).
export const night = (id, caught = false) => ({ ...(caught ? { did: [0, 0, 0, 2, 2, 2].map((m) => [m, 1, 1]) } : {}), v: 3, seed: 5, day: '', hard: 0, at: LAMPS[id], perks: [], beat: Object.keys(LAMPS).filter((x) => LAMPS[x] < LAMPS[id]).slice(0, LAMPS[id]), bag: ['TESTER', 'FUSE', 'CELL'], left: 9, step: 'path', id, duel: null, offer: null, over: '', own: [], signs: null });
// What the browser remembers when you sit there. NYX comes only to the last table of the night where you are ARC.
export const seat = (id, caught = false) => id === 'NYX' ? { 'panel-notes': '{"CAGE":{"w":1,"l":0,"t":1}}', 'panel-siege': JSON.stringify({ ...night('ARC'), arc: true, id, hp: 12, city: 5, hold: 3, seen: null }) } : { 'panel-night': JSON.stringify(night(id, caught)) };
export const STATES = {
  home: async () => {},
  path: async (p) => { await p.click(await p.locator('#home [data-do=cont]').count() ? '#home [data-do=cont]' : '#home [data-do=arc]'); },
  answer: async (p) => { await STATES.path(p); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); },
  hide: async (p) => { await STATES.answer(p); await p.click('#acts [data-do=me]'); await p.waitForSelector('#acts [data-do=live]'); },
  caught: async (p) => { await STATES.hide(p); }, // with night(id, true)
  say: async (p) => { await STATES.hide(p); await p.click('#acts [data-do=live]'); await p.waitForSelector('#acts [data-do=say1]'); }
};
if (process.argv[1].endsWith('shots.mjs')) {
  const out = process.argv[2] || 'shots', lamps = (process.argv[3] || 'DIM').split(','), states = (process.argv[4] || Object.keys(STATES).join()).split(','), g = await launch(); await mkdir(out, { recursive: true });
  const one = async (state, id, [w, h]) => {
    const p = await g.open({ w, h, ls: { 'panel-learned': 'true', 'panel-news19': 'true', 'panel-news20': 'true', ...seat(id, state === 'caught') } }); await STATES[state](p); await p.waitForFunction(() => [...document.images].every((i) => i.complete)); await p.waitForFunction(() => App.screen !== 'table' || Scene.on || !Scene.has($('name').textContent), null, { timeout: 60000 }); await p.waitForTimeout(600); await p.evaluate(() => { if (Scene.on) Scene.still(performance.now() / 1000); });
    const png = await p.screenshot({ type: 'jpeg', quality: 88 }); await p.context().close(); return `<figure style="margin:0"><img style="height:${h > w ? 620 : 300}px" src="data:image/jpeg;base64,${png.toString('base64')}"><figcaption>${w}x${h}</figcaption></figure>`;
  };
  await Promise.all(Array.from({ length: 2 }, async (_, k) => { for (const [i, [state, id]] of states.flatMap((s) => (s === 'home' ? lamps.slice(0, 1) : lamps).map((l) => [s, l])).entries()) if (i % 2 === k) {
    const cells = []; for (const s of SIZES) cells.push(await one(state, id, s)); const p = await g.open({ w: 1500, h: 700 }); await p.setContent(`<body style="margin:8px;background:#444;color:#fff;font:13px sans-serif;display:flex;flex-wrap:wrap;gap:8px">${cells.join('')}`); await writeFile(path.join(out, `${state}-${id}.jpg`), await p.screenshot({ type: 'jpeg', quality: 85, fullPage: true })); await p.context().close();
  } })); await g.close();
}
