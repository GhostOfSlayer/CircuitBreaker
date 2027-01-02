// The real page in a real browser, tapped at random to the end of every mode.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { launch, playOn, tap, relay } from './harness.mjs';
import { SIZES, STATES, night } from '../tools/shots.mjs';
let g; before(async () => { g = await launch(); }); after(() => g.close());
const learned = { 'panel-learned': 'true', 'panel-news19': 'true', 'panel-news20': 'true' }, clean = (p) => assert.deepEqual(p.errors, []);
// Nothing on the table may be cut off, and the buttons must be on screen.
const fits = async (p) => { const bad = await p.evaluate(() => { if (App.screen !== 'table' || $('box').open) return ''; const o = [], H = innerHeight; for (const a of document.getAnimations()) if (a.animationName === 'hit') a.finish(); /* measure the layout, not the shake of a strike */ for (const b of document.querySelectorAll('#desk button, #name, #tag, .say')) { if (!b.offsetParent) continue; const r = b.getBoundingClientRect(); if (r.bottom > H + 1 || r.right > innerWidth + 1 || r.left < -1 || b.scrollWidth > b.clientWidth + 2) o.push(b.textContent); } return o.join(', '); }); assert.equal(bad, ''); };

test('a new player learns at the first table: the first lie is caught, and the night goes on', async () => {
  const p = await g.open(); await p.click('[data-do=night]'); await p.waitForSelector('#acts [data-do=you]'); assert.match(await p.innerText('#msg'), /τρεμόπαιξε/); assert.ok(await p.isDisabled('#acts [data-do=me]'));
  await p.click('#acts [data-do=you]'); await p.waitForSelector('#acts [data-do=live]'); assert.equal(await p.evaluate(() => Table.duel.hp[1]), 3); await p.click('[data-do=dead]'); await p.click('[data-do=say1]');
  const end = await playOn(p, () => fits(p)); assert.ok(end); assert.ok(await p.evaluate(() => store.get('learned') && Table.notes.DIM.w + Table.notes.DIM.l > 0)); clean(p);
});
for (const locale of ['el-GR', 'en-GB']) test(`the night, the Daily, every lamp and one phone for two, in ${locale}`, async () => {
  const p = await g.open({ locale, ls: { ...learned, 'panel-notes': JSON.stringify(Object.fromEntries(['DIM', 'FLICK', 'AMPER', 'VERA', 'GLINT', 'NIXIE', 'CAGE', 'TWIN', 'ARC'].map((x) => [x, { w: 1, l: 1, n: 0, lies: 0, on: 0, hit: 0, a: [0, 0, 0, 0], L: [], T: [] }]))) } }), check = () => fits(p);
  for (const mode of ['night', 'daily', 'pvp']) { await p.click(`#home [data-do=${mode}]`); if (mode === 'pvp') for (let i = 0; i < 400 && !await p.evaluate(() => Table.duel.phase === 'over'); i++) { if (await p.locator('#box[open] [data-go]').count()) await p.evaluate(() => document.querySelector('#box [data-go]').click()); await tap(p); await check(); await p.waitForTimeout(8); } await playOn(p, check); await p.click('#box [data-do=home]'); }
  await p.click('[data-do=list]'); for (let i = 0; i < 9; i++) { await p.click(`#box [data-v="${i}"]`); await playOn(p, check); await p.click('#box [data-do=list]'); } clean(p);
});
test('leaving with the pot, a whole night won, and the hard night after it', async () => {
  const p = await g.open({ ls: learned }), win = () => p.evaluate(() => { const r = App.run; if (r.step === 'path') Run.sit(r); r.duel.phase = 'over'; r.duel.winner = 0; r.duel.hp = [2, 0]; store.set('night', r); });
  await p.click('[data-do=night]'); await win(); await p.reload(); await p.click('[data-do=cont]'); await p.waitForSelector('[data-do=leave]'); assert.match(await p.innerText('.pot'), /1\.600/); await p.click('[data-do=leave]'); assert.match(await p.innerText('#box'), /1\.600/); assert.equal(await p.evaluate(() => store.get('bank').coins), 1600); await p.click('#box [data-go]');
  for (let i = 0; i < 7; i++) { await win(); await p.reload(); await p.click('[data-do=cont]'); if (i < 6) await p.click('[data-do=take]'); } await p.waitForSelector('.end'); assert.match(await p.innerText('.end'), /αστέρια/); await p.click('[data-do=ended]'); await p.waitForSelector('#box .score'); assert.match(await p.innerText('#box'), /12\.800/); await p.click('#box [data-go]'); await p.click('[data-do=hard]'); assert.equal(await p.evaluate(() => App.run.hard), 1); clean(p);
});
test('closing the game loses nothing', async () => {
  const p = await g.open({ ls: learned }); await p.click('[data-do=night]'); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); const was = await p.evaluate(() => JSON.stringify(Table.duel)); await p.reload(); await p.click('[data-do=cont]'); await p.waitForSelector('#acts [data-do=me]'); assert.equal(await p.evaluate(() => JSON.stringify(Table.duel)), was); clean(p);
  await p.goBack(); assert.ok(await p.isVisible('#home'));
});
test('a night frozen by 19.0.0 goes on, and the home screen tells the true pot', async () => {
  const run = { v: 3, seed: 1, day: '', hard: 1, at: 6, perks: ['LENS', 'POCKET', 'FUSED', 'SPARE', 'OVERLOAD'], beat: ['DIM', 'FLICK', 'CAGE', 'AMPER', 'TWIN', 'GLINT'], bag: [], left: 9, step: 'reward', id: 'GLINT', duel: null, offer: ['BODY', null], over: '' };
  const p = await g.open({ ls: { ...learned, 'panel-night': JSON.stringify(run) } }); assert.match(await p.innerText('[data-do=cont]'), /19\.200/); await p.click('[data-do=cont]'); await p.click('[data-do=take]'); assert.match(await p.innerText('.face'), /ARC/); clean(p);
});
test('a duel left halfway in 19.0 is played on, and can be backed up', async () => {
  const p = await g.open({ ls: learned }); await p.click('[data-do=night]'); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); await p.evaluate(() => { const r = App.run; delete r.duel.put; r.duel.lever.live = true; store.set('night', r); }); await p.reload();
  assert.equal(await p.evaluate(() => Backup.parse(Backup.text()).error), undefined); await p.click('[data-do=cont]'); await p.click('#acts [data-do=you]'); await p.waitForSelector('#acts [data-do=live]'); clean(p);
});
test('a lamp forgets what its tester showed when the lever is hidden again', async () => {
  const p = await g.open({ ls: { ...learned, 'panel-notes': '{"DIM":{"w":1,"l":0,"n":0,"lies":0,"on":0,"hit":0,"a":[0,0,0,0],"L":[],"T":[]}}' } }); await p.evaluate(() => { window.stale = window.tests = 0; const f = Duel.rivalPulls, a = Duel.rivalAid; Duel.rivalPulls = (d, w) => { if (d.known !== undefined) { tests++; if (d.known !== d.lever.live) stale++; } return f(d, w); }; Duel.rivalAid = (d, w) => { if (d.phase === 'pull' && !d.bag[1].includes('TESTER') && d.known === undefined && tests < 3) d.bag[1] = ['TESTER']; d.rail = Math.max(2, d.rail); d.hp = [50, 50]; d.max = [50, 50]; return tests < 3 ? a(d, { ...w, wit: 1 }) : ''; }; });
  await p.click('[data-do=list]'); await p.click('#box [data-v="0"]'); for (let i = 0; i < 4000 && await p.evaluate(() => Table.duel.rounds < 14); i++) { await tap(p); await p.waitForTimeout(4); } assert.deepEqual(await p.evaluate(() => [tests >= 3, stale]), [true, 0]); clean(p);
});
test('a first night left halfway goes on, a tester is not forgotten, and a question cannot be pushed away', async () => {
  const p = await g.open(); await p.click('[data-do=night]'); await p.waitForSelector('#acts [data-do=you]'); await p.evaluate(() => { Table.duel.bag[0].push('TESTER'); Table.duel.rounds = 3; }); await p.click('#acts [data-do=you]', { trial: true }); await p.evaluate(() => document.querySelector('#acts [data-do=you]').click());
  await p.click('#leave'); await p.click('[data-do=cont]'); for (let i = 0; i < 4000 && !await p.evaluate(() => Table.mode === 'pull' && document.querySelector('#bag [data-item=TESTER]')); i++) { await p.evaluate(() => { const b = Table.mode === 'pull' ? document.querySelector('#acts [data-do=me]') : document.querySelector('#acts button'); if (b) b.click(); Table.duel.hp = [3, 3]; }); await p.waitForTimeout(4); }
  await p.click('#bag [data-item=TESTER]'); await p.click('#acts [data-do=use]'); await p.waitForFunction(() => /Το δοκιμαστικό/.test($('msg').textContent)); await p.reload(); await p.click('[data-do=cont]'); await p.waitForFunction(() => /Το δοκιμαστικό/.test($('msg').textContent)); await p.click('#leave');
  await p.click('[data-do=pvp]'); await p.click('[data-do=live]'); await p.click('[data-do=say1]'); await p.waitForSelector('#box[open] [data-go]'); for (let i = 0; i < 4; i++) await p.keyboard.press('Escape'); await p.waitForTimeout(50); assert.ok(await p.isVisible('#box [data-go]')); clean(p);
});
test('two phones with one link play a duel and a rematch over a relay that loses messages', async () => {
  const r = await relay(0.25), a = await g.open({ ls: learned }), aim = (p) => p.evaluate((u) => { Net.relays = [u, 'ws://localhost:9/mqtt']; }, r.url); await aim(a);
  await a.evaluate(() => { const i = window.setInterval; window.setInterval = (f, ms) => i(f, ms / 40); }); await a.click('[data-do=online]'); await a.click('#box [data-v=VERA]'); const link = await a.innerText('.link'); assert.match(link, /#r=[0-9a-f]{20}$/);
  const b = await g.open({ q: new URL(link).hash, ls: { ...learned, 'panel-mylamp': '"NIXIE"' } }); assert.equal(await b.evaluate(() => location.hash), ''); await aim(b); await b.evaluate(() => { const i = window.setInterval; window.setInterval = (f, ms) => i(f, ms / 40); }); await b.click('[data-do=join]');
  try {
    for (let round = 0; round < 2; round++) {
      await Promise.all([a, b].map((p) => p.waitForFunction(() => App.screen === 'table' && !$('box').open)));
      const ends = await Promise.all([playOn(a, () => fits(a)), playOn(b, () => fits(b))]); assert.notEqual(ends[0], ends[1]);
      const state = (p) => p.evaluate(() => { const { hp, rail, bag, winner, rounds, seed } = Table.duel; return { hp, rail, bag, winner, rounds, seed }; }); assert.deepEqual(await state(a), await state(b)); assert.match(await b.getAttribute('#face', 'src'), /VERA/); assert.match(await a.getAttribute('#face', 'src'), /NIXIE/);
      if (!round) await Promise.all([a.click('#box [data-do=more]'), b.click('#box [data-do=more]')]);
    }
    // the 4-second beat must not write over a result
    await b.evaluate(() => { $('msg').textContent = 'result'; Table.message('late'); }); assert.equal(await b.evaluate(() => $('msg').textContent), 'result');
    assert.ok(r.seen.length > 10 && r.seen.every((m) => !/claim|live|salt|VERA/.test(m)), 'the relay sees only scrambled bytes'); clean(a); clean(b);
  } finally { r.close(); }
});
test('a friend who leaves is told to the other one, in the middle of a duel and after it', async () => {
  const r = await relay(), start = async () => {
    const a = await g.open({ ls: learned }), aim = (p) => p.evaluate((u) => { Net.relays = [u]; }, r.url); await aim(a); await a.click('[data-do=online]'); const link = await a.innerText('.link');
    const b = await g.open({ q: new URL(link).hash, ls: learned }); await aim(b); await b.click('[data-do=join]'); await Promise.all([a, b].map((p) => p.waitForFunction(() => App.screen === 'table' && !$('box').open))); return [a, b];
  };
  const [a, b] = await start(); await b.click('#leave'); await b.click('#box [data-do=home]'); await a.waitForFunction(() => /φίλος σου έφυγε/.test($('box').textContent)); await a.click('#box [data-go]'); assert.ok(await a.isVisible('#home')); clean(a); clean(b);
  const [c, d] = await start(); await Promise.all([playOn(c), playOn(d)]); await d.close(); await c.waitForFunction(() => /φίλος σου έφυγε/.test($('onState').textContent)); assert.ok(await c.isDisabled('#box [data-do=more]')); clean(c); r.close();
});
test('"your friend left" is said once, and a cancelled invitation leaves no room open', async () => {
  const r = await relay(), a = await g.open({ ls: learned }), aim = (p) => p.evaluate((u) => { Net.relays = [u]; const i = window.setInterval; window.setInterval = (f, ms) => i(f, ms / 40); }, r.url); await aim(a);
  try {
  await a.evaluate(() => { document.querySelector('[data-do=online]').click(); document.querySelector('#box [data-do=stop]').click(); }); await a.waitForTimeout(300); assert.equal(await a.evaluate(() => Net.room), null);
  await a.click('[data-do=online]'); const b = await g.open({ q: new URL(await a.innerText('.link')).hash, ls: learned }); await aim(b); await b.click('[data-do=join]'); await Promise.all([a, b].map((p) => p.waitForFunction(() => App.screen === 'table' && !$('box').open)));
  await b.click('#leave'); await b.click('#box [data-do=home]'); await a.waitForFunction(() => /φίλος σου έφυγε/.test($('box').textContent)); await a.evaluate(() => { window.again = 0; new MutationObserver(() => again++).observe($('box'), { childList: true }); }); await a.waitForTimeout(600); assert.equal(await a.evaluate(() => again), 0); clean(a); clean(b);
  } finally { r.close(); }
});
test('a connection that worked and dropped is tried again quickly, however often it drops', async () => {
  const p = await g.open({ ls: learned }), waits = await p.evaluate(async () => {
    const real = window.setTimeout, nap = () => new Promise((r) => real(r, 15)), made = [], waits = []; window.WebSocket = class { constructor() { made.push(this); } send() {} close() {} }; window.setTimeout = (f, ms) => { waits.push(ms); return real(f, 0); };
    Net.relays = ['ws://x']; await Net.open(Net.secret(), {}); for (let i = 0; i < 8; i++) { made.at(-1).onmessage({ data: new Uint8Array([0x90, 3, 0, 1, 0]).buffer }); made.at(-1).onclose(); await nap(); } made.at(-1).onclose(); await nap(); Net.close(); return waits;
  }); assert.deepEqual(waits, Array(9).fill(1500)); clean(p);
});
test('leaving a friend asks first, from the button, the back key and the pause menu', async () => {
  const r = await relay(), a = await g.open({ ls: learned }), aim = (p) => p.evaluate((u) => { Net.relays = [u]; }, r.url), asks = () => a.waitForFunction(() => $('box').open && /Να φύγεις/.test($('box').textContent)), stay = async () => { await a.click('#box .main'); assert.ok(await a.evaluate(() => App.screen === 'table' && Net.room.playing)); };
  try {
    await aim(a); await a.click('[data-do=online]'); const b = await g.open({ q: new URL(await a.innerText('.link')).hash, ls: learned }); await aim(b); await b.click('[data-do=join]'); await Promise.all([a, b].map((p) => p.waitForFunction(() => App.screen === 'table' && !$('box').open)));
    await a.click('#leave'); await asks(); await stay(); for (let i = 0; i < 2; i++) { await a.evaluate(() => history.back()); await asks(); await stay(); } await a.click('#menu'); await a.click('#box [data-do=home]'); await asks(); await a.click('#box [data-do=home]');
    assert.ok(await a.isVisible('#home')); await b.waitForFunction(() => /φίλος σου έφυγε/.test($('box').textContent)); clean(a); clean(b);
  } finally { r.close(); }
});
test('a phone on its side is asked to turn, and the lamp waits', async () => {
  const p = await g.open({ w: 844, h: 390, touch: true, ls: learned }); await p.click('[data-do=night]'); await p.click('[data-do=sit]'); assert.match(await p.innerText('#turn'), /όρθιο/); await p.waitForTimeout(700); assert.equal(await p.evaluate(() => Table.mode), 'wait');
  await p.setViewportSize({ width: 390, height: 844 }); assert.ok(await p.isHidden('#turn')); await p.waitForSelector('#acts [data-do=me]'); clean(p); const q = await g.open({ w: 844, h: 390, ls: learned }); await q.click('[data-do=night]'); await q.click('[data-do=sit]'); assert.ok(await q.isHidden('#turn'), 'a low window on a computer is left alone');
});
test('two phones with different versions do not start a duel', async () => {
  const r = await relay(), a = await g.open({ ls: learned }), b = await g.open({ ls: learned }); for (const p of [a, b]) await p.evaluate((u) => { Net.relays = [u]; }, r.url); await a.click('[data-do=online]'); const secret = (await a.innerText('.link')).split('=')[1];
  await b.evaluate((s) => Net.open(s, { lamp: 'DIM' }), secret); await a.waitForFunction(() => /διαφορετική έκδοση/.test($('box').textContent)); await a.click('#box [data-go]'); assert.ok(await a.isVisible('#home')); clean(a); r.close();
});
test('language and sound are remembered, and every button is big enough to tap', async () => {
  const p = await g.open({ locale: 'en-US', ls: learned }); await p.click('[data-do=settings]'); await p.click('#box [data-v="sound:false"]'); await p.click('#box .main'); await p.click('[data-do=lang]'); await p.reload(); assert.match(await p.innerText('#home'), /English/); assert.equal(await p.evaluate(() => Sound.on), false);
  assert.deepEqual(await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => b.offsetParent && b.getBoundingClientRect().height < 44).map((b) => b.textContent)), []);
  assert.ok(await p.evaluate(() => document.documentElement.scrollHeight - innerHeight) <= 40); clean(p);
});
test('the shop: what you walked away with buys a reward once, and the next night offers it', async () => {
  const p = await g.open({ w: 360, ls: { ...learned, 'panel-bank': '{"coins":10500,"own":[]}' } }); await p.click('[data-do=shop]'); assert.ok(await p.isDisabled('#box [data-v=DARE]')); await p.click('#box [data-v=BAIT]'); assert.ok(await p.isDisabled('#box [data-v=BAIT]')); assert.ok(await p.isDisabled('#box [data-v=WHISPER]')); assert.deepEqual(await p.evaluate(() => store.get('bank')), { coins: 500, own: ['BAIT'] });
  assert.equal(await p.evaluate(() => Backup.parse(Backup.text()).error), undefined); await p.click('#box [data-do=back]'); await p.click('[data-do=night]'); assert.match(await p.innerText('.law'), /σημάδια άλλαξαν/);
  await p.evaluate(() => { const r = App.run; Run.sit(r); r.duel.phase = 'over'; r.duel.winner = 0; store.set('night', r); }); await p.reload(); await p.click('[data-do=cont]'); assert.match(await p.innerText('#path [data-v="0"]'), /Δόλωμα/); clean(p);
});
test('at a boss too, your notes are on the table', async () => {
  const run = { v: 3, seed: 1, day: '', hard: 0, at: 2, perks: ['WHISPER'], beat: ['DIM', 'FLICK'], bag: [], left: 3, step: 'path', id: 'CAGE', duel: null, offer: null, over: '', own: [], signs: { CAGE: ['glow', 'live'] } };
  const p = await g.open({ w: 360, ls: { ...learned, 'panel-night': JSON.stringify(run) } }); await p.click('[data-do=cont]'); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); assert.match(await p.innerText('#note'), /Φήμη.*η λάμψη.*δύο φορές/s);
  await p.click('#acts [data-do=me]'); await p.waitForSelector('#acts [data-do=live]'); assert.match(await p.innerText('#note'), /ψέμα \d\/\d · ρεύμα \d\/\d/); await fits(p); clean(p);
});
test('TWIN shows whether they swapped when current ran, and the notes keep it', async () => {
  const run = { v: 3, seed: 1, day: '', hard: 0, at: 4, perks: [], beat: ['DIM', 'FLICK', 'CAGE', 'VERA'], bag: [], left: 3, step: 'path', id: 'TWIN', duel: null, offer: null, over: '', own: [], signs: {} };
  const p = await g.open({ w: 360, ls: { ...learned, 'panel-night': JSON.stringify(run) } }); await p.click('[data-do=cont]'); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); await p.evaluate(() => { window.said = []; new MutationObserver(() => said.push($('msg').textContent)).observe($('msg'), { childList: true, characterData: true, subtree: true }); Table.duel.lever.live = true; Table.duel.fuse = [false, false]; });
  await p.click('#acts [data-do=me]'); await p.waitForSelector('#acts [data-do=live]'); assert.ok(await p.evaluate(() => said.some((t) => /Μάλλον (δεν )?άλλαξαν/.test(t)))); assert.match(await p.innerText('#note'), /Τελευταία αλήθεια.*Μετά έτρεξε ρεύμα/s); assert.equal(await p.evaluate(() => Backup.parse(Backup.text()).error), undefined); await fits(p); clean(p);
});
test('the Daily does not use up the first table that teaches, and a replay is not shared as the score', async () => {
  const p = await g.open(); await p.click('[data-do=daily]'); await playOn(p); await p.click('#box [data-go]'); await playOn(p); assert.match(await p.innerText('#box'), /επανάληψη/); assert.equal(await p.locator('#box [data-do=share]').count(), 0);
  await p.click('#box [data-do=home]'); await p.click('[data-do=night]'); await p.waitForSelector('#acts [data-do=you]'); assert.match(await p.innerText('#msg'), /τρεμόπαιξε/); clean(p);
});
test('closing the game keeps a slow lamp slow, and counts a finished duel once', async () => {
  const run = { v: 3, seed: 1, day: '', hard: 0, at: 2, perks: [], beat: ['DIM', 'FLICK'], bag: [], left: 3, step: 'path', id: 'CAGE', duel: null, offer: null, over: '', own: [], signs: { CAGE: ['slow', 'lie'] } };
  const p = await g.open({ ls: { ...learned, 'panel-night': JSON.stringify(run) } }); await p.click('[data-do=cont]'); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); await p.reload();
  await p.evaluate(() => { window.said = []; new MutationObserver(() => said.push($('say').textContent)).observe($('say'), { childList: true }); }); await p.click('[data-do=cont]'); await p.waitForSelector('#acts [data-do=me]'); assert.equal(await p.evaluate(() => said[0]), '…');
  const q = await g.open({ speed: 1, ls: { ...learned, 'panel-night': JSON.stringify(run) } }); await q.evaluate(() => { const r = store.get('night'); Run.sit(r); r.duel.phase = 'over'; r.duel.winner = 0; store.set('night', r); });
  for (let i = 0; i < 2; i++) { await q.reload(); await q.click('[data-do=cont]'); await q.waitForFunction(() => Table.notes.CAGE); } assert.equal(await q.evaluate(() => store.get('notes').CAGE.w), 1); clean(p); clean(q);
});
test('the lamp says whether it believes you, the first one falls for your lie, and each tells its part of the story', async () => {
  const p = await g.open(); await p.click('[data-do=night]'); await p.click('#acts [data-do=you]'); await p.waitForSelector('#acts [data-do=live]'); assert.match(await p.innerText('#msg'), /σε πιστεύει/); await p.click('[data-do=live]'); await p.click('[data-do=say0]'); await p.waitForSelector('#acts [data-do=me]:not([disabled])'); assert.equal(await p.evaluate(() => Table.duel.hp[1]), 2);
  await p.click('#acts [data-do=me]'); await p.waitForSelector('#acts [data-do=live]'); assert.match(await p.innerText('#msg'), /δεν ξέρει αν σε πιστεύει/); assert.ok(await p.isVisible('#say')); assert.equal(await p.evaluate(() => Backup.parse(Backup.text()).error), undefined);
  await p.evaluate(() => { const r = App.run; r.duel.phase = 'over'; r.duel.winner = 0; store.set('night', r); }); await p.reload(); await p.click('[data-do=cont]'); await p.waitForSelector('.tale'); assert.match(await p.innerText('#path'), /εκατό χρόνια[\s\S]*Εκατό χρόνια ανάβω/); await p.click('#path [data-do=home]'); await p.click('[data-do=list]'); assert.match(await p.innerText('#box'), /Εκατό χρόνια ανάβω/); clean(p);
});
test('two phones see the same first moves in the Daily', async () => {
  const play = async () => { const p = await g.open({ ls: learned }), log = []; await p.click('[data-do=daily]'); await p.click('[data-do=sit]'); for (let i = 0; i < 2; i++) { await p.waitForSelector('#acts [data-do=me]:not([disabled])'); log.push(await p.evaluate(() => [App.run.id, Table.duel.lever, Table.duel.hp, Table.duel.bag])); await p.evaluate(() => document.querySelector('#acts [data-do=me]').click()); await p.waitForSelector('#acts [data-do=live]'); await p.click('[data-do=dead]'); await p.click('[data-do=say0]'); } clean(p); return log; };
  const [a, b] = await Promise.all([play(), play()]); assert.deepEqual(a, b);
});
test('a night tells which sign to watch, a loss what it meant, and a lamp says something new the next time', async () => {
  const p = await g.open({ ls: { ...learned, 'panel-notes': '{"DIM":{"w":1,"l":0,"t":1}}' } }), end = async (winner) => { await p.evaluate((w) => { const r = App.run; if (r.step === 'path') Run.sit(r); r.duel.phase = 'over'; r.duel.winner = w; store.set('night', r); }, winner); await p.reload(); await p.click('[data-do=cont]'); };
  await p.click('[data-do=night]'); assert.match(await p.innerText('#path'), /Πρόσεξε αν/); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); assert.match(await p.innerText('#note'), /Κάτι σημαίνει/); await fits(p);
  await end(0); await p.waitForSelector('.tale'); assert.match(await p.innerText('#path'), /μαύρο και ήσυχο/); assert.doesNotMatch(await p.innerText('#path'), /ήρθες να τη σβήσεις/); await p.click('[data-do=take]'); await end(1); await p.waitForSelector('#box[open]'); assert.match(await p.innerText('#box'), /σήμαινε (ψέμα|αλήθεια|ρεύμα)/);
  assert.equal(await p.evaluate(() => Backup.parse(Backup.text()).error), undefined); clean(p);
});
test('days in a row with a Daily are counted, and a missed day starts again', async () => {
  for (const [ago, was, now] of [[1, 3, 4], [2, 3, 1]]) {
    const p = await g.open({ ls: learned }); await p.evaluate(([ago, n]) => { const d = new Date(); d.setDate(d.getDate() - ago); store.set('streak', { day: Run.dayKey(d), n }); }, [ago, was]); await p.reload(); assert.equal(/Σερί 3/.test(await p.innerText('[data-do=daily]')), ago === 1);
    await p.click('[data-do=daily]'); await playOn(p); assert.equal(await p.evaluate(() => store.get('streak').n), now); assert.equal(await p.evaluate(() => Backup.parse(Backup.text()).error), undefined); clean(p);
  }
});
test("ARC's night: CAGE's key opens it, your light is read, it survives a reload and a backup, and other modes stay as they were", async () => {
  const g = await launch();
  try {
    let p = await g.open({ ls: { 'panel-learned': 'true', 'panel-news19': 'true', 'panel-news20': 'true' } }); assert.equal(await p.locator('#home [data-do=arc]').count(), 0, 'locked until CAGE is out');
    p = await g.open({ ls: { 'panel-learned': 'true', 'panel-news19': 'true', 'panel-news20': 'true', 'panel-notes': '{"CAGE":{"w":1,"l":0,"t":1}}' } });
    await p.click('#home [data-do=arc]'); await p.click('#path [data-do=sit]'); await p.waitForFunction(() => Table.mode === 'pull'); await p.click('#acts [data-do=me]'); await p.waitForFunction(() => Table.mode === 'hide');
    await p.evaluate(() => { Table.duel.hp[1] = Table.duel.max[1] = 12; });
    await p.click('#acts [data-do=live]'); assert.match(await p.innerText('#acts [data-do=say0]'), /ψέμα, −1/); await p.click('#acts [data-do=f1]'); assert.match(await p.innerText('#acts [data-do=say0]'), /ψέμα, \+1/); await p.click('#acts [data-do=f0]'); await p.click('#acts [data-do=say0]');
    assert.equal(await p.evaluate(() => Table.duel.light.hold), 1); assert.ok(await p.evaluate(() => Backup.valid('siege', store.get('siege'))));
    await p.reload(); assert.match(await p.innerText('#home [data-do=arc]'), /τραπέζι 1/); await p.click('#home [data-do=arc]'); await p.waitForFunction(() => ['pull', 'hide'].includes(Table.mode) && Table.duel.rounds > 1); assert.equal(await p.evaluate(() => App.run.arc), true);
    await p.evaluate(() => { const r = Run.create({ arc: true, seed: 3 }); Object.assign(r, { beat: ['DIM', 'FLICK', 'AMPER', 'VERA', 'NIXIE', 'GLINT'], at: 6, id: 'NYX', city: 4, hold: 4, seen: [[1, 2], [1, 0]] }); const d = Run.sit(r); d.hp[1] = 1; d.turn = 0; store.set('siege', r); }); await p.reload(); await p.click('#home [data-do=arc]');
    for (let i = 0; i < 60 && !await p.locator('#box[open]').count(); i++) { await p.evaluate(() => { const d = Table.duel; if (d.hp[0] < 12) d.hp[0] = 12; const m = Table.mode; const b = document.querySelector(m === 'hide' ? '#acts [data-do=dead]' : m === 'say' ? '#acts [data-do=say0]' : m === 'pull' ? (d.lever.live ? '#acts [data-do=you]' : '#acts [data-do=me]') : 'x'); if (b) b.click(); }); await p.waitForTimeout(60); }
    assert.match(await p.innerText('#box h2'), /μένει αναμμένη/); const s = await p.evaluate(() => [store.get('siegetop'), store.get('siege'), store.get('bank').coins, store.get('notes').DIM]); assert.deepEqual(s, [{ at: 7, city: 4 }, null, 7 * 300 + 4 * 700, undefined]); assert.deepEqual(p.errors, []);
  } finally { await g.close(); }
});
test("ARC's own line stays readable with every badge on, and losing to GLINT tells why too", async () => {
  for (const [w, text] of [[320, 'n'], [360, 'xl'], [390, 'n'], [431, 'xl']]) {
    const p = await g.open({ w, h: 844, ls: { ...learned, 'panel-prefs': JSON.stringify({ text }), 'panel-notes': '{"CAGE":{"w":1,"l":0,"t":1}}' } });
    await p.evaluate(() => { const r = Run.create({ arc: true, seed: 3 }); Object.assign(r, { beat: ['DIM', 'FLICK', 'AMPER'], at: 3, id: 'GLINT' }); const d = Run.sit(r); d.turn = 0; d.rail = 5; d.fuse = [true, true]; store.set('siege', r); }); await p.reload(); await p.click('#home [data-do=arc]'); await p.waitForSelector('#acts [data-do=live]');
    const parts = await p.evaluate(() => [...$('hp0').children, $('railT')].filter((e) => e.offsetParent).map((e) => { const q = document.createRange(); q.selectNodeContents(e); return [e.getBoundingClientRect().left, Math.max(e.getBoundingClientRect().right, q.getBoundingClientRect().right)]; }));
    parts.forEach((x, i) => assert.ok(!i || x[0] >= parts[i - 1][1] - 1, `${w} ${text} ${JSON.stringify(parts)}`));
    await p.evaluate(() => { const r = App.run; r.duel.phase = 'over'; r.duel.winner = 1; store.set('siege', r); }); await p.reload(); await p.click('#home [data-do=arc]'); await p.waitForSelector('#box[open]'); assert.match(await p.innerText('#box'), /GLINT: Έλεγε συνήθως ψέμα μετά από/); clean(p); await p.context().close();
  }
});
test("ARC's rules can be read again from the pause, from the top, and the first table fits a small phone", async () => {
  const p = await g.open({ ls: { ...learned, 'panel-notes': '{"CAGE":{"w":1,"l":0,"t":1}}' } }); await p.click('#home [data-do=arc]'); assert.ok(await p.evaluate(() => document.querySelector('#path [data-do=sit]').getBoundingClientRect().bottom <= innerHeight));
  await p.click('#path [data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); await p.click('#menu'); await p.click('#box [data-do=how]'); assert.match(await p.innerText('#box'), /DIM: Πιστεύει το φως σου/); assert.equal(await p.evaluate(() => $('box').scrollTop), 0); await p.click('#box [data-do=back]'); await p.click('#box [data-do=close]');
  await p.evaluate(() => { const r = App.run, d = r.duel; d.phase = 'hide'; d.lever = null; d.turn = 0; d.row0 = 1; store.set('siege', r); }); await p.reload(); await p.click('#home [data-do=arc]'); await p.waitForSelector('#acts [data-do=live]'); assert.match(await p.innerText('#msg'), /φοβάται το ρεύμα/); await fits(p);
  await p.evaluate(() => { const r = App.run; Object.assign(r, { at: 3, beat: ['DIM', 'FLICK', 'AMPER'], id: 'VERA' }); r.duel.phase = 'over'; r.duel.winner = 0; r.duel.hp = [8, 0]; store.set('siege', r); }); await p.reload(); await p.click('#home [data-do=arc]'); await p.waitForSelector('#path [data-do=take]'); assert.match(await p.innerText('#path'), /Πέφτει η τάση/); assert.ok(await p.evaluate(() => Backup.valid('siege', store.get('siege'))));
  await p.click('#path [data-v="1"]'); assert.match(await p.innerText('#path'), /Συνοικίες με φως: 6 από 7/); clean(p);
});

// Where the glowing eyes and mouth are in the lamp's picture, as parts of it: [left, top, right, bottom].
const FACE = { TWIN: [0.16, 0.34, 0.84, 0.51], AMPER: [0.29, 0.27, 0.7, 0.54], VERA: [0.25, 0.34, 0.75, 0.53], CAGE: [0.32, 0.28, 0.67, 0.51], ARC: [0.33, 0.28, 0.68, 0.53] }, face = (id) => FACE[id] || [0.3, 0.28, 0.7, 0.52];
for (const text of ['n', 'l']) test(`the lever and the speech never cover a face, and the buttons are on screen from 480 pixels up, with ${text === 'n' ? 'normal' : 'large'} letters`, async () => {
  const bad = []; await Promise.all([[...SIZES, [360, 480]].slice(0, 4), [...SIZES, [360, 480]].slice(4)].map(async (sizes) => { for (const [w, h] of sizes) { const p = await g.open({ w, h, ls: { ...learned, 'panel-prefs': JSON.stringify({ text }), 'panel-night': JSON.stringify(night('DIM')) } }); await STATES.answer(p); // every lamp takes the seat in turn and says everything it knows
    bad.push(...await p.evaluate(async ({ all, size }) => { const out = [], R = (x) => x.getBoundingClientRect(), hits = (a, b) => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1; document.head.append(Object.assign(document.createElement('style'), { textContent: '*{animation:none!important}' }));
      for (const [id, f] of Object.entries(all)) for (const lang of [0, 1]) { const w = rivalById(id); $('note').textContent = w.law ? w.law[lang] : ''; $('note').hidden = !w.law; const l = R($('lamp')), F = { left: l.left + l.width * f[0], top: l.top + l.height * f[1], right: l.left + l.width * f[2], bottom: l.top + l.height * f[3] }, v = R($('lever')), short = getComputedStyle($('lever')).backgroundImage.includes('short'), ball = { left: v.left + v.width * 0.4, right: v.left + v.width * 0.6, top: v.top + v.height * (short ? 0.19 : 0.01), bottom: v.bottom };
        if (id === 'NIXIE') { const n = $('number'), s = $('say'); n.hidden = s.hidden = false; n.textContent = '88'; s.className = 'say'; s.textContent = T(TEXT.sDead) + '«»'; if (hits(R(n), ball) || hits(R(n), R(s))) out.push(`${size} her number is covered`); n.hidden = true; } if (l.height < 75) out.push(`${size} ${id} is tiny: ${l.height | 0}`); if (hits(ball, F)) out.push(`${size} ${id} lever`); for (const b of document.querySelectorAll('#desk button')) if (R(b).bottom > innerHeight + 1) out.push(`${size} ${id} ${b.textContent}`);
        for (const [mood, lines] of [[1, [...w.mood, ...(w.caught || [])]], [0, [...w.meet, ...w.hurt, ...w.smug, ...w.win, ...w.lose]]]) for (const x of lines) { const s = $('say'); s.hidden = false; s.className = 'say' + (mood ? ' mood' : ''); s.textContent = '«' + x[lang] + '»'; const b = R(s); if (hits(b, F)) out.push(`${size} ${id} ${x[lang]}`); if (b.right > innerWidth || b.bottom > R($('stage')).bottom) out.push(`${size} ${id} cut: ${x[lang]}`); } } return out; }, { all: Object.fromEntries(['DIM', 'FLICK', 'AMPER', 'VERA', 'GLINT', 'NIXIE', 'CAGE', 'TWIN', 'ARC', 'NYX'].map((id) => [id, face(id)])), size: `${w}x${h}` })); clean(p); await p.context().close(); } })); assert.deepEqual([...new Set(bad)], []);
});
test('the first load stays under 1 MB', async () => {
  const p = await g.open({ q: '?fresh' }); await p.waitForFunction(() => document.readyState === 'complete' && [...document.images].every((i) => i.complete)); await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(300);
  const kb = await p.evaluate(() => performance.getEntriesByType('resource').concat(performance.getEntriesByType('navigation')).reduce((n, e) => n + e.encodedBodySize, 0) / 1024); assert.ok(kb > 300 && kb < 1000, `${kb | 0} KB`); clean(p);
});
test('a lamp that catches your habit says so, sounds it and tells what it expects; a backup keeps it', async () => {
  for (const [locale, says, expects] of [['el-GR', /Μου μίλησαν για σένα/, /περιμένει πάλι ρεύμα/], ['en-GB', /heard about you/, /expects current again/]]) {
    const p = await g.open({ locale, ls: { ...learned, 'panel-night': JSON.stringify(night('VERA', true)) } }); await p.evaluate(() => { window.again = 0; const f = Sound.again; Sound.again = (x) => { again++; f.call(Sound, x); }; }); await STATES.caught(p);
    assert.match(await p.innerText('#say'), says); assert.match(await p.innerText('#msg'), expects); assert.equal(await p.evaluate(() => again), 1); assert.ok(await p.evaluate(() => $('say').classList.contains('caught') && $('lamp').classList.contains('onto'))); assert.equal(await p.evaluate(() => Backup.parse(Backup.text()).error), undefined);
    await p.click('[data-do=dead]'); assert.ok(await p.isVisible('#say.caught')); await p.click('[data-do=say1]'); await p.waitForFunction(() => Table.duel.rounds === 2); assert.deepEqual(await p.evaluate(() => Table.duel.did.at(-1)), [2, 0]); assert.ok(await p.evaluate(() => !$('say').classList.contains('caught'))); clean(p);
  }
});
