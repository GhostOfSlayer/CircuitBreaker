// The guided first round: shown once, skippable, replayable, teaches by playing, records nothing.
import test from 'node:test';
import assert from 'node:assert/strict';
import { launch, openGame, useGame } from './harness.mjs';

const game = useGame(test);
const SAVE = 'circuit_breaker_save_v14_3';

test('first run: SOLO opens the guided round instead of the ladder; the flag is only set once it ends', async () => {
  const r = await game(({ cb }) => {
    document.getElementById('btnSolo').click();
    return { mode: cb.G.mode, step: cb.Tutorial.step(), done: cb.stats.tutorialDone, hint: !document.getElementById('tutHint').classList.contains('hidden'), modal: Boolean(document.querySelector('.overlay.open')) };
  });
  assert.deepEqual(r, { mode: 'TUTORIAL', step: 'shells', done: false, hint: true, modal: false });
});

test('played through: each step allows only its own move, then CAMPAIGN starts', async () => {
  const r = await game(({ cb }) => {
    const $ = (id) => document.getElementById(id);
    const seen = [];
    const note = () => seen.push(cb.Tutorial.step());
    const turn = () => cb.flush(() => cb.phase === 'TURN');
    $('btnCampaign').click();
    note();
    cb.flush();
    const waits = cb.phase; // the manifest waits for the player
    $('btnSkipCards').click(); turn(); note();

    cb.fire('SELF'); cb.fire('OPP');
    const blocked1 = cb.phase === 'TURN' && cb.G.chamber.length === 5 && $('btnSelf').disabled && $('btnOpp').disabled;
    $('itemRow').children[0].click(); note();
    const holo = $('holoTxt').textContent;
    cb.fire('OPP'); cb.useItem(0);
    const blocked2 = cb.phase === 'TURN' && cb.G.p1.items.length === 1 && $('btnOpp').disabled && !$('btnSelf').disabled;

    cb.fire('SELF'); turn(); note();
    const call = cb.G.rivalRead && cb.G.rivalRead.said;
    const chip = Boolean(document.querySelector('.tell-chip.read'));
    cb.fire('SELF');
    const blocked3 = cb.phase === 'TURN';
    cb.fire('OPP');
    cb.flush(() => cb.G.turn === 'P2'); note();
    const rivalHp = cb.G.p2.hp;
    turn(); note();
    const afterRival = { hp: cb.G.p1.hp, rail: cb.G.rail, left: cb.G.chamber.length };
    cb.fire('OPP');
    const blocked4 = cb.phase === 'TURN';
    $('btnTutOk').click(); note();
    cb.fire('OPP');
    cb.flush(() => cb.phase === 'GAMEOVER');
    const end = { title: $('choiceTitle').textContent, done: cb.stats.tutorialDone, receipt: $('receiptModal').classList.contains('open') };
    document.querySelector('#choiceOpts .choice-opt').click();
    return { seen, waits, holo, blocked: [blocked1, blocked2, blocked3, blocked4], call, chip, rivalHp, afterRival, end, phase: cb.phase, run: Boolean(cb.stats.run), hint: !$('tutHint').classList.contains('hidden') };
  });
  assert.deepEqual(r.seen, ['shells', 'scan', 'self', 'tell', 'rival', 'rail', 'choice']);
  assert.equal(r.waits, 'DEALING');
  assert.equal(r.holo, 'NEXT: BLANK');
  assert.deepEqual(r.blocked, [true, true, true, true]);
  assert.equal(r.call, 'LIVE');
  assert.equal(r.chip, true);
  assert.equal(r.rivalHp, 1);
  assert.deepEqual(r.afterRival, { hp: 3, rail: 2, left: 2 });
  assert.deepEqual(r.end, { title: 'TRAINING COMPLETE', done: true, receipt: false });
  assert.equal(r.phase, 'MAP');
  assert.equal(r.run, true);
  assert.equal(r.hint, false);
});

test('the wrong final choice goes on as a normal duel, and it can be lost without harm', async () => {
  const r = await game(({ cb }) => {
    const $ = (id) => document.getElementById(id);
    const turn = () => cb.flush(() => cb.phase === 'TURN');
    const before = JSON.stringify(cb.stats);
    cb.Tutorial.start('SOLO');
    $('btnSkipCards').click(); turn();
    cb.useItem(0); cb.fire('SELF'); turn(); cb.fire('OPP'); turn();
    $('btnTutOk').click();
    cb.fire('SELF');
    cb.flush(() => cb.G.rounds === 2);
    const step = cb.Tutorial.step();
    const open = cb.Tutorial.allows('SELF') && cb.Tutorial.allows('OPP');
    const after = JSON.stringify(cb.stats);
    cb.G.p1.hp = 0; cb.endMatch(false);
    const s = cb.stats;
    return { step, open, before, after, title: $('choiceTitle').textContent, bank: s.bank, wins: s.wins, mem: s.mem, record: s.record, habits: s.habits };
  });
  assert.equal(r.step, 'free');
  assert.equal(r.open, true);
  // Using SCAN decrypts lore log 3, as it does anywhere; nothing else in the save moves.
  assert.deepEqual(JSON.parse(r.after), { ...JSON.parse(r.before), lore: [1, 3] });
  assert.equal(r.title, 'VEX-9 GOT YOU');
  assert.deepEqual([r.bank, r.wins, r.mem, r.record], [0, 0, {}, {}]);
  assert.deepEqual(r.habits, { selfBlank: 0, oppShot: 0, scanUsed: 0, flipUsed: 0, decoyUsed: 0 });
});

test('SKIP goes straight to what was pressed, and the tutorial does not come back', async () => {
  const r = await game(({ cb }) => {
    const $ = (id) => document.getElementById(id);
    $('btnSolo').click();
    $('btnTutSkip').click();
    const skipped = { mode: cb.G.mode, done: cb.stats.tutorialDone, hint: !$('tutHint').classList.contains('hidden') };
    $('btnExitMenu').click();
    $('btnCampaign').click();
    return { skipped, phase: cb.phase, saved: JSON.parse(localStorage.getItem('circuit_breaker_save_v14_3')).data.cb13_stats.tutorialDone };
  });
  assert.deepEqual(r, { skipped: { mode: 'SOLO', done: true, hint: false }, phase: 'MAP', saved: true });
});

test('leaving through the pause menu counts as skipping', async () => {
  const r = await game(({ cb }) => {
    document.getElementById('btnSolo').click();
    document.getElementById('btnExitMenu').click();
    return { phase: cb.phase, done: cb.stats.tutorialDone };
  });
  assert.deepEqual(r, { phase: 'HOME', done: true });
});

test('Settings replays it from the menu only, and it ends back at the menu', async () => {
  const r = await game(({ cb }) => {
    const $ = (id) => document.getElementById(id);
    cb.stats.tutorialDone = true;
    cb.startMatch({ mode: 'FREE', stage: 'STD', oppId: 'KNOX' });
    $('btnPauseSet').click();
    const inDuel = $('btnTutReplay').disabled;
    $('btnExitMenu').click();
    $('btnHomeSet').click();
    const onMenu = $('btnTutReplay').disabled;
    $('btnTutReplay').click();
    const mode = cb.G.mode;
    $('btnTutSkip').click();
    return { inDuel, onMenu, mode, phase: cb.phase };
  });
  assert.deepEqual(r, { inDuel: true, onMenu: false, mode: 'TUTORIAL', phase: 'HOME' });
});

test('Escape on the closing dialog moves on instead of leaving a dead table', async () => {
  const r = await game(({ cb }) => {
    cb.Tutorial.start('SOLO');
    cb.endMatch(true);
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    return { mode: cb.G.mode, open: Boolean(document.querySelector('.overlay.open')) };
  });
  assert.deepEqual(r, { mode: 'SOLO', open: false });
});

test('normal matches are not scripted: no hint, nothing locked, both trays dealt', async () => {
  const r = await game((T) => {
    const G = T.start('KNOX');
    return { step: T.cb.Tutorial.step(), all: ['SELF', 'OPP', 'SCANNER'].every((a) => T.cb.Tutorial.allows(a)), items: [G.p1.items.length, G.p2.items.length], off: document.querySelectorAll('.tut-off, .tut-focus').length };
  });
  assert.deepEqual(r, { step: null, all: true, items: [2, 2], off: 0 });
});

// The first-run flag in saves. `null` = no save at all.
for (const [name, stats, expected] of [
  ['no save: shown', null, false],
  ['tutorialDone true: not shown again', { wins: 0, mem: {}, tutorialDone: true }, true],
  ['tutorialDone false: still shown', { wins: 3, mem: {}, tutorialDone: false }, false],
  ['no flag, with wins: not shown', { wins: 1, mem: {} }, true],
  ['no flag, only losses: not shown', { wins: 0, mem: { KNOX: 'loss' } }, true],
  ['no flag, never played: shown', { wins: 0, mem: {} }, false]
]) {
  test(`first-run flag · ${name}`, async () => {
    const { browser, context } = await launch();
    try {
      if (stats) await context.addInitScript(([k, s]) => localStorage.setItem(k, JSON.stringify({ version: 14.3, data: { cb13_stats: s } })), [SAVE, { ver: 14.3, bank: 5, lore: [1], ...stats }]);
      const page = await openGame(context);
      const r = await page.evaluate(() => {
        document.getElementById('btnSolo').click();
        return { done: window.__CB__.stats.tutorialDone, mode: window.__CB__.G.mode };
      });
      assert.deepEqual(page.errors, []);
      assert.deepEqual(r, { done: expected, mode: expected ? 'SOLO' : 'TUTORIAL' });
    } finally { await browser.close(); }
  });
}

for (const [w, h] of [[360, 640], [390, 780], [740, 360], [1024, 768], [1440, 900]]) {
  test(`every hint fits at ${w}x${h}, without moving the table`, async () => {
    const { browser, context } = await launch();
    try {
      const page = await openGame(context);
      await page.setViewportSize({ width: w, height: h });
      const r = await page.evaluate(() => {
        const cb = window.__CB__;
        const $ = (id) => document.getElementById(id);
        const turn = () => cb.flush(() => cb.phase === 'TURN');
        const out = [];
        const check = () => {
          const arena = $('arenaBox').getBoundingClientRect();
          const inside = ['tutHint', 'btnOpp', 'btnSelf', 'itemRow', 'btnTutSkip'].every((id) => { const b = $(id).getBoundingClientRect(); return b.width > 0 && b.left >= -0.5 && b.top >= -0.5 && b.right <= innerWidth + 0.5 && b.bottom <= innerHeight + 0.5; });
          out.push({ step: cb.Tutorial.step(), inside, arena: Math.round(arena.height) });
        };
        cb.Tutorial.start(null); check();
        $('btnSkipCards').click(); turn(); check();
        cb.useItem(0); check();
        cb.fire('SELF'); turn(); check();
        cb.fire('OPP'); cb.flush(() => cb.G.turn === 'P2'); check();
        turn(); check();
        $('btnTutOk').click(); check();
        return out;
      });
      assert.equal(r.length, 7);
      for (const s of r) assert.ok(s.inside, `${s.step} is inside the screen`);
      assert.equal(new Set(r.map((s) => s.arena)).size, 1, `arena height changes: ${r.map((s) => `${s.step} ${s.arena}`).join(', ')}`);
    } finally { await browser.close(); }
  });
}
