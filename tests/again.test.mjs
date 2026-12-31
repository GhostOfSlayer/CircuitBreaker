// Reasons to come back: rare events of a night, the Daily's picture, and a friend.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { launch, playOn, relay } from './harness.mjs';
import { night } from '../tools/shots.mjs';
const require = createRequire(import.meta.url), Duel = require('../js/duel.js'), Run = require('../js/run.js');
let g; before(async () => { g = await launch(); }); after(() => g.close());
const old = { 'panel-learned': 'true', 'panel-news19': 'true', 'panel-news20': 'true' }, at = (id, ev) => ({ ...old, 'panel-night': JSON.stringify({ ...night(id), ...(ev ? { ev } : {}) }) });
const ok = (p) => p.evaluate(() => Backup.valid('night', JSON.parse(localStorage['panel-night'])));

test('most nights hold one rare event, never the first night, the Daily or ARC\'s', () => {
  const n = { '': 0, OUTAGE: 0, DOUBLE: 0, MERCY: 0 }; for (let seed = 1; seed <= 3000; seed++) { const r = Run.create({ seed }); n[r.ev ? r.ev.id : '']++; if (r.ev) assert.ok(r.ev.at > 0 && r.ev.at < 6 && (r.ev.id !== 'MERCY' || r.ev.at % 2)); assert.deepEqual(Run.create({ seed }).ev, r.ev); }
  assert.ok(n[''] > 300 && n[''] < 600 && n.OUTAGE > 700 && n.DOUBLE > 700 && n.MERCY > 700, JSON.stringify(n)); assert.equal(Run.create({ first: true }).ev, undefined); assert.equal(Run.create({ day: '2026-12-31' }).ev, undefined); assert.equal(Run.create({ arc: true }).ev, undefined);
});
test('a power cut holds the danger for four turns, a bet costs two lives and pays, and mercy gives one reward', () => {
  const start = (id, k) => { const r = { ...Run.create({ seed: 9 }), at: 1, id: 'FLICK', ev: { at: 1, id } }; Run.sit(r, k); return r; }, win = (r) => { r.duel.phase = 'over'; r.duel.winner = 0; return Run.settle(r); };
  const d = start('OUTAGE').duel; for (let i = 0; i < 6; i++) { d.hp = [9, 9]; Duel.hide(d, false, true); Duel.pull(d, true); assert.equal(d.rail, i < 4 ? 1 : i - 2); }
  const plain = win(start('DOUBLE')), bet = start('DOUBLE', true); assert.equal(bet.duel.hp[1], 9); win(bet); assert.equal(Run.score(bet), Run.score(plain) + 1500); assert.equal(start('OUTAGE', true).duel.hp[1], 7);
  const m = start('MERCY'); assert.equal(Duel.begs(m.duel), false); m.duel.rounds = 3; m.duel.hp[1] = 1; assert.ok(Duel.begs(m.duel)); Duel.mercy(m.duel, true); assert.equal(m.duel.winner, 0); Run.settle(m); assert.equal(m.offer.length, 1); assert.deepEqual(m.spared, ['FLICK']);
  const no = start('MERCY'); no.duel.rounds = 3; no.duel.hp[1] = 1; Duel.mercy(no.duel, false); assert.equal(Duel.begs(no.duel), false); assert.notEqual(no.duel.phase, 'over');
});
test('the events are told before you sit, survive a reload and a backup, and mercy shows the lamp still lit', async () => {
  let p = await g.open({ ls: at('AMPER', { at: 1, id: 'DOUBLE' }) }); await p.click('[data-do=cont]'); assert.match(await p.innerText('.rare'), /Διπλό στοίχημα/); await p.click('[data-do=bet]'); await p.waitForSelector('#acts [data-do=me]'); assert.equal(await p.evaluate(() => Table.duel.max[1]), 9); assert.ok(await ok(p)); assert.deepEqual(p.errors, []); await p.context().close();
  p = await g.open({ ls: at('AMPER', { at: 1, id: 'OUTAGE' }) }); await p.click('[data-do=cont]'); assert.match(await p.innerText('.rare'), /Διακοπή/); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); assert.ok(await p.isVisible('.outage')); assert.ok(await ok(p)); await p.context().close();
  p = await g.open({ ls: at('AMPER', { at: 1, id: 'MERCY' }) }); await p.click('[data-do=cont]'); assert.equal(await p.$('.rare'), null); await p.click('[data-do=sit]'); await p.waitForSelector('#acts [data-do=me]'); await p.evaluate(() => { const d = Table.duel; d.hp = [6, 1]; d.fuse = [false, true]; d.lever.live = true; document.querySelector('#acts [data-do=you]').click(); });
  await p.waitForSelector('#acts [data-do=spare]'); assert.ok(await ok(p)); await p.reload(); await p.click('[data-do=cont]'); await p.click('#acts [data-do=spare]'); await p.waitForFunction(() => App.screen === 'path'); assert.match(await p.innerText('#path h2'), /Χάρισες/); assert.equal(await p.locator('#path .card').count(), 1); assert.match(await p.getAttribute('.trail [alt=AMPER]', 'src'), /calm/); assert.ok(await ok(p)); assert.deepEqual(p.errors, []); await p.context().close();
});
test('after the Daily there is a picture to send, and it never tells a sign', async () => {
  const p = await g.open({ ls: old }); await p.evaluate(() => { window.said = []; const f = CanvasRenderingContext2D.prototype.fillText; CanvasRenderingContext2D.prototype.fillText = function (s, ...a) { window.said.push(s); return f.call(this, s, ...a); }; navigator.canShare = () => true; navigator.share = async (x) => { window.sent = x; }; });
  await p.click('[data-do=daily]'); await playOn(p); await p.waitForSelector('#card:not([hidden])'); await p.click('#box [data-do=picture]'); await p.waitForFunction(() => window.sent);
  const [said, size, type, text] = await p.evaluate(() => [said.join('|'), sent.files[0].size, sent.files[0].type, sent.text]); assert.match(said, /CIRCUIT BREAKER/); assert.match(said, /πόντοι/); assert.ok(size > 20000 && size < 900000, 'size ' + size); assert.equal(type, 'image/jpeg');
  const cues = await p.evaluate(() => ['flicker', 'smile', 'glow', 'slow', 'copy', 'number'].flatMap((s) => [T(TEXT.watch, s), ...['lie', 'truth', 'live'].map((m) => T(TEXT.meant, s, m))])); for (const c of cues) assert.ok(!said.includes(c) && !text.includes(c)); assert.deepEqual(p.errors, []); await p.context().close();
});
test('friends: a score to two, a rematch in one tap, quick words, and a line that drops and comes back', async () => {
  const r = await relay(), a = await g.open({ ls: old }), aim = (p) => p.evaluate((u) => { Net.relays = [u]; const i = window.setInterval; window.setInterval = (f, ms) => i(f, ms / 40); }, r.url); await aim(a); await a.click('[data-do=online]'); const b = await g.open({ q: new URL(await a.innerText('.link')).hash, ls: old }); await aim(b); await b.click('[data-do=join]');
  try {
    const on = () => Promise.all([a, b].map((p) => p.waitForFunction(() => App.screen === 'table' && !$('box').open))); await on();
    await a.click('#talk'); await a.click('#cheers [data-do=c2]'); await b.waitForFunction(() => $('cheer').textContent === 'Χα!'); assert.ok(await a.evaluate(() => Net.room.log.every((x) => x.t !== 'c')));
    await a.context().setOffline(true); await a.waitForFunction(() => /γραμμή σου/.test($('line').textContent) && !$('line').hidden); await a.context().setOffline(false); await a.waitForFunction(() => /γύρισε/.test($('line').textContent));
    const wins = [0, 0]; let title = '';
    for (let i = 0; Math.max(...wins) < 2; i++) {
      await Promise.all([a, b].map((p) => p.evaluate(() => { Table.duel.hp = [2, 2]; }))); await Promise.all([playOn(a), playOn(b)]); wins[await a.evaluate(() => Table.duel.winner)]++; assert.match(await a.innerText('#box .score'), new RegExp(`${wins[0]} - ${wins[1]}`)); assert.match(await b.innerText('#box .score'), new RegExp(`${wins[1]} - ${wins[0]}`)); title = await a.innerText('#box h2');
      await a.click('#box [data-do=more]'); await b.waitForFunction(() => /έτοιμος/.test($('onState').textContent)); await b.click('#box [data-do=more]'); await on();
    }
    assert.match(title, wins[0] > 1 ? /Κέρδισες τα τρία/ : /κέρδισε τα τρία/); assert.match(await a.innerText('#tag'), /0 - 0/); assert.deepEqual([...a.errors, ...b.errors], []);
  } finally { r.close(); }
});
test('what is new is told once to someone who played before, never to a new player, and the shortcut still opens the Daily after it', async () => {
  const seen = (p) => p.evaluate(() => $('box').open && $('box').innerText), v19 = { 'panel-learned': 'true', 'panel-news19': 'true', 'panel-notes': '{"DIM":{"w":2,"l":1}}' };
  let p = await g.open({ ls: v19 }); assert.match(await seen(p), /Τι νέο έχει/); assert.ok(!/πληκτρολόγιο/.test(await seen(p)), 'a phone is not told about keys'); await p.click('#box .main'); assert.equal(await seen(p), false); assert.ok(await p.isVisible('#home [data-do=night]')); await p.reload(); assert.equal(await seen(p), false); assert.equal(await p.evaluate(() => localStorage['panel-notes']), v19['panel-notes']); assert.deepEqual(p.errors, []); await p.context().close();
  p = await g.open({ w: 1366, h: 650, locale: 'en-US', ls: v19 }); assert.match(await seen(p), /What is new[^]*keyboard/); await p.keyboard.press('Escape'); assert.equal(await seen(p), false); await p.context().close();
  p = await g.open(); assert.equal(await seen(p), false); await p.evaluate(() => localStorage.setItem('panel-learned', 'true')); await p.reload(); assert.equal(await seen(p), false, 'someone who started after it'); await p.context().close();
  p = await g.open({ ls: v19, q: '?mode=daily' }); assert.match(await seen(p), /Τι νέο έχει/); await p.click('#box .main'); await p.waitForFunction(() => App.screen === 'path'); assert.deepEqual(p.errors, []); await p.context().close();
});
